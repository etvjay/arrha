# Where this runs, and what the public hostname is

## The shape

```
judge ──▶ https://arrha.vercel.app ──▶ Vercel edge, one catch-all rewrite
                                     └─▶ Cloudflare quick tunnel ──▶ app on :8801
                                                                       ├─▶ CKB testnet RPC
                                                                       └─▶ 3 Fiber nodes (fnn)
```

The engine is a Node process on this machine (`PORT=8801`). Vercel holds the public
name, the Cloudflare quick tunnel is the path from the edge to here, and everything
that touches money — the three Fiber nodes, the provider key, the ledger — stays on
this box.

Four paths are served on every hop: `/brief` (the one-page argument), `/settle` (the
working product), `/settlement-demo.mp4` (the recorded run, streamed with range
support so a reviewer can scrub it), and the `/api/settle/*` JSON API.

## The Vercel front door

`hosting/arrha/` is not the app. It is a `vercel.json` with a single catch-all rewrite
to whichever tunnel host answers, deployed as the project `arrha` and aliased to
`https://arrha.vercel.app`.

Why a rewrite and not a deployment: a settlement runs about ninety seconds, drives
three Fiber nodes holding real channels and funds, writes session records and receipts
to a directory, and reads chain state from a CKB RPC. A function has none of that — no
persistent filesystem, a duration limit under the run, and no way to reach a Fiber node
without publishing its RPC, which would hand anyone who found it the money in the
channel. A rewrite is handled at the platform edge with no function in the path.

Measured through the public name, not on localhost:

| what | result |
|---|---|
| `GET /api/health` | 200 in 0.59 s |
| `GET /` and `/brief` | 200 in 0.35 s and 0.30 s |
| a full settlement (`app/cli/full-run.mjs https://arrha.vercel.app`) | **98.9 s** end to end — compiled, both signatures, hold paid, sheet anchored, check read `past_due`, settled, ledger drawn |

That last row is the one that matters: the ninety-second path survives the proxy. The
run is `stmxt6txar0bcdcv` — sheet `0xb74eb1886e36…`, check `0xc2b8c70671d2…`, ledger
draw `0xb0fe9a623bbf…` — and its committed copy is in `docs/evidence/testnet/`.

### Redeploying (the origin moves)

A rewrite target is compiled into `vercel.json` at deploy time, because a
platform-level rewrite cannot read an environment variable per request. So when the
quick tunnel restarts and mints a new hostname, the public name 502s until it is
redeployed:

```bash
scripts/vercel-deploy.sh                      # origin from run/tunnel.host
scripts/vercel-deploy.sh <new-host>           # or state it
```

The script refuses to deploy an origin that does not answer `/api/settle/health`,
writes `hosting/arrha/vercel.json` from the template, deploys to production with
whichever credential is present (a token at `run/vercel.token`, else the CLI session
already logged in on this box), and then polls `https://arrha.vercel.app` itself. It
was run end to end to prove that path: `using the CLI session for jaydearcadian`,
deployed, then `up: https://arrha.vercel.app/settle`. The generated rewrite is
gitignored; the template is what is reviewed. `scripts/swap-hostname.sh` moves every
written-down link in one pass once the new name answers.

## The watchdog

`scripts/keep-alive.mjs` polls `http://127.0.0.1:$PORT/api/settle/health` every 20
seconds while the demo is being judged and restarts the app on the same port, with the
model key read from `/root/.env` at spawn time. It stops the previous process by the
pid it recorded, never by name pattern, and every wait has a timeout.

Every fifth tick it also checks the public hostname. It restarts the tunnel only when
`run/tunnel.token` exists — a named tunnel keeps its hostname, so restarting it is
safe. With the quick tunnel there is no token file, and a new tunnel would mint a new
hostname that the Vercel rewrite does not know, so a dead quick tunnel is written to
the log for a human instead.

```bash
setsid nohup node scripts/keep-alive.mjs > /dev/null 2>&1 &
tail -f run/keep-alive.log
```

Tested by killing the app with `kill -9`: the log records the failure, the restart
with the new pid, and the recovery, and the page answers again in about twenty
seconds. One watcher only: an older `run/supervise.sh` from the first build was
stopped, because two supervisors racing each other is how you get two servers on one
port.

The log, the app log and the recorded pid live in `run/`, which is gitignored.

## What moves if the machine restarts

Nothing here is a service manager. After a reboot the order is: `offckb node`, the
Fiber nodes, the app, and then the tunnel — and because a quick tunnel comes back with
a new hostname, `scripts/vercel-deploy.sh` has to run once afterwards. `app/README.md`
has the process commands. That is the honest limit of this deployment and it is stated
in the submission.

## Appendix: putting it on a domain instead

The domain route is staged but unused. `stoalabs.xyz` is added as a Cloudflare zone and
all fifteen of its records — apex, `www`, mail, both MX, SPF, DKIM, DMARC, the cPanel
hostnames — were recreated there and checked against the old nameservers before anyone
touched anything:

```bash
scripts/dns-parity.sh ram.ns.cloudflare.com
# all 15 records answer the same from both sides; the nameserver change is safe
```

The only missing step is the registrar change at Namecheap
(`dns1/dns2.namecheaphosting.com` → `ram.ns.cloudflare.com` /
`wanda.ns.cloudflare.com`), after which a named tunnel serves the name directly with no
Vercel hop:

```bash
TUNNEL_HOSTNAME=arrha.stoalabs.xyz ./scripts/tunnel-token.sh
```

The token flow is used rather than `cloudflared tunnel login` because this box is
headless: the login flow finishes by redirecting a browser to a port on this machine,
which a browser elsewhere cannot reach.
