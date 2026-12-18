# Where this runs, and what the public hostname is

## The shape

```
judge ──▶ https://arrha.vercel.app ──▶ Vercel edge, one catch-all rewrite
                                     └─▶ https://arrha.64-177-224-185.sslip.io
                                         └─▶ Caddy on this VPS (Let's Encrypt TLS)
                                             └─▶ app on 127.0.0.1:8801
                                                   ├─▶ CKB testnet RPC
                                                   └─▶ 3 Fiber nodes (fnn)
```

The engine is a Node process on this machine (`PORT=8801`). Vercel holds the public
name and rewrites to a hostname that resolves to this box; Caddy terminates TLS and
proxies to the app. Everything that touches money — the three Fiber nodes, the provider
key, the ledger — stays on this box.

Three paths are served on every hop: `/brief` (the one-page argument), `/settle` (the
working product) and the `/api/settle/*` JSON API. The walkthrough video is hosted on
Vimeo, so no video file is served from this box.

The origin is an `sslip.io` name, which resolves to the IP it encodes
(`arrha.64-177-224-185.sslip.io` → `64.177.224.185`) with no DNS work, and Caddy
obtains a real Let's Encrypt certificate for it. That replaced a Cloudflare quick
tunnel, whose hostname was random and died with its process.

## Why a rewrite and not a deployment

A settlement runs about ninety seconds, drives three Fiber nodes holding real channels
and funds, writes session records and receipts to a directory, and reads chain state
from a CKB RPC. A function has none of that: no persistent filesystem, no long-lived
host state, and no way to reach a Fiber node without publishing its RPC, which would
hand anyone who found it the money in the channel. A rewrite is handled at the platform
edge with no function in the path.

Measured through the public name, not on localhost:

| what | result |
|---|---|
| `GET /api/health` | 200 in 0.59 s |
| `GET /` and `/brief` | 200 in 0.35 s and 0.30 s |
| a full settlement (`app/cli/full-run.mjs https://arrha.vercel.app`) | **98.9 s** end to end — compiled, both signatures, hold paid, sheet anchored, check read `past_due`, settled, ledger drawn |

That last row is the one that matters: the ninety-second path survives the proxy. The
run is `stmxt6txar0bcdcv` — sheet `0xb74eb1886e36…`, check `0xc2b8c70671d2…`, ledger
draw `0xb0fe9a623bbf…` — and its committed copy is in `docs/evidence/testnet/`.

## The Vercel front door

`hosting/arrha/` is not the app. It is a `vercel.json` with a single catch-all rewrite
to the origin, deployed as the project `arrha` and aliased to `https://arrha.vercel.app`.
A platform-level rewrite is compiled in at deploy time, because it cannot read an
environment variable per request:

```bash
scripts/vercel-deploy.sh                                   # origin from run/tunnel.host
scripts/vercel-deploy.sh arrha.64-177-224-185.sslip.io     # or state it
```

The script refuses to deploy an origin that does not answer `/api/settle/health`,
writes `hosting/arrha/vercel.json` from the template, deploys to production with
whichever credential is present (a token at `run/vercel.token`, else the CLI session
already logged in on this box), and then polls `https://arrha.vercel.app` itself. The
generated rewrite is gitignored; the template is what is reviewed.
`scripts/swap-hostname.sh` moves every written-down link in one pass if the hostname
ever changes.

## The Caddy site

The Arrha site is a block in `/etc/caddy/Caddyfile` between `# BEGIN ARRHA` and
`# END ARRHA`. It proxies to `127.0.0.1:8801` with 300 s read and write timeouts, which
covers a full run through the proxy.

Two things to know before editing that file:

- The Caddyfile is shared with other sites on this box (the miner, mainspring,
  clausetrace, token commons, `mcp.stoalabs.xyz`). Always `cp` it to a timestamped
  backup, run `caddy validate --config /etc/caddy/Caddyfile`, and `systemctl reload
  caddy`, which keeps the old config if the new one fails.
- Caddy runs as the `caddy` user and writes each site's log as a **new** file. A log
  file created by a root `caddy validate` is owned by root and the reload then fails
  with `permission denied` on that file. Create it as `caddy:caddy` first, or drop the
  `log` block.

The miner's own `deploy.sh` rewrites the Caddyfile from a template and will remove the
Arrha block; re-append it and reload afterwards.

## The watchdog

`scripts/keep-alive.mjs` polls `http://127.0.0.1:$PORT/api/settle/health` every 20
seconds while the demo is being judged and restarts the app on the same port, with the
model key read from `/root/.env` at spawn time. It stops the previous process by the
pid it recorded, never by name pattern, and every wait has a timeout.

Every fifth tick it also checks the public hostname. It restarts a named tunnel when
`run/tunnel.token` exists. With the Caddy origin there is nothing to restart: the
hostname and its certificate survive a restart, so the app is the only moving part.

```bash
setsid nohup node scripts/keep-alive.mjs > /dev/null 2>&1 &
tail -f run/keep-alive.log
```

Tested by killing the app with `kill -9`: the log records the failure, the restart with
the new pid, and the recovery, and the page answers again in about twenty seconds. One
watcher only: an older `run/supervise.sh` from the first build was stopped, because two
supervisors racing each other is how you get two servers on one port.

The log, the app log and the recorded pid live in `run/`, which is gitignored.

## What moves if the machine restarts

Nothing here is a service manager. After a reboot the order is: `offckb node`, the
Fiber nodes, then the app. Caddy starts on boot with the certificate already on disk,
so the public name comes back as soon as the app is listening, and no deploy is needed
unless the IP changes. `app/README.md` has the process commands. That is the honest
limit of this deployment and it is stated in the submission.

## Appendix: putting it on a domain

`stoalabs.xyz` is added as a Cloudflare zone, but it is still pending activation:
the registrar at Namecheap has not moved the nameservers to `ram.ns.cloudflare.com` /
`wanda.ns.cloudflare.com`, so the Cloudflare zone is not authoritative. Its fifteen
records were recreated and checked against the old nameservers before anyone touched
anything:

```bash
scripts/dns-parity.sh ram.ns.cloudflare.com
# all 15 records answer the same from both sides; the nameserver change is safe
```

Two ways to finish it, either once the nameservers move or by adding one A record in
the current DNS panel at Namecheap (`arrha` → `64.177.224.185`):

1. Add `arrha.stoalabs.xyz` as another Caddy site block on the same proxy target. Caddy
   issues the certificate the moment the name resolves here.
2. Or run a named Cloudflare tunnel instead of the Caddy origin:
   `TUNNEL_HOSTNAME=arrha.stoalabs.xyz ./scripts/tunnel-token.sh`, which needs a
   dashboard token at `run/tunnel.token`. The token flow is used rather than
   `cloudflared tunnel login` because this box is headless, and that login finishes by
   redirecting a browser to a port on this machine.
