# Where this runs, and how it gets a durable hostname

## Today

The app is a Node process on this machine (`PORT=8801`) behind a Cloudflare quick
tunnel:

```bash
cloudflared tunnel --url http://127.0.0.1:8801    # prints https://<random>.trycloudflare.com
```

The current hostname is in `README.md` and in the submission. It answers now, and
it is honest about what it is: a quick tunnel gets a random hostname, has no SLA,
and dies with the process. The page, the devnet (`127.0.0.1:8114`) and the three
Fiber nodes all live on the same box, so the tunnel is a front door, not a
deployment.

Four paths are served: `/brief` (the one-page argument), `/settle` (the working
product), `/settlement-demo.mp4` (the recorded run, streamed with range support so a
reviewer can scrub it), and the `/api/settle/*` JSON API.

Processes are started detached so they survive the shell:

```bash
cd app && PORT=8801 setsid nohup node --watch server.mjs > /tmp/settle-server.log 2>&1 &
cloudflared tunnel --url http://127.0.0.1:8801 > /tmp/cloudflared.log 2>&1 &
```

## A durable hostname

The target is `arrha.stoalabs.xyz`, on the domain `stoalabs.xyz` (registered and
hosted at Namecheap: cPanel shared hosting on `162.0.215.135`, mail on
`mx1/mx2.privateemail.com`). A Cloudflare named tunnel needs the zone in the
Cloudflare account, and the name has to be served by Cloudflare's edge, so the
domain's nameservers must move to Cloudflare. That is a registrar change and it is
the account holder's to make:

| | |
|---|---|
| nameservers to remove | `dns1.namecheaphosting.com`, `dns2.namecheaphosting.com` |
| nameservers to set | `ram.ns.cloudflare.com`, `wanda.ns.cloudflare.com` |
| where | Namecheap → Domain List → `stoalabs.xyz` → Manage → Nameservers → Custom DNS |

Nothing else on the domain is supposed to change, so every record that exists today
was recreated in the new zone first, unproxied, with the same values: the apex `A`,
`www`, `mail`, `autodiscover` and `autoconfig`, the two cPanel hostnames, the two
`MX` records, SPF, DKIM at `default._domainkey`, DMARC and the Google verification
TXT. `scripts/dns-parity.sh` asks both authorities the same fifteen questions and
refuses to call the move safe until every answer matches:

```bash
./scripts/dns-parity.sh ram.ns.cloudflare.com
# all 15 records answer the same from both sides; the nameserver change is safe
```

Once the zone is active, the tunnel itself is created in the dashboard (Zero Trust →
Networks → Tunnels → create a `cloudflared` tunnel → add the public hostname
`arrha.stoalabs.xyz` aimed at `http://localhost:8801`), which hands back a token.
Save that token to `run/tunnel.token` — gitignored, chmod 600 — and start it:

```bash
TUNNEL_HOSTNAME=arrha.stoalabs.xyz ./scripts/tunnel-token.sh
```

The token flow is used instead of `cloudflared tunnel login` because this box is
headless: the login flow finishes by redirecting a browser to a port on this machine,
which a browser elsewhere cannot reach.

Then move every written-down link in one pass, which refuses to run until the new
hostname answers:

```bash
scripts/swap-hostname.sh --dry-run julian-pool-hitachi-smith.trycloudflare.com arrha.stoalabs.xyz
scripts/swap-hostname.sh julian-pool-hitachi-smith.trycloudflare.com arrha.stoalabs.xyz
```

The script creates the tunnel if it does not exist, routes the hostname, checks the
app is answering, starts the tunnel detached, and polls `https://<hostname>/api/settle/health`
until it answers. It then lists the files that still carry the old quick-tunnel
hostname so the swap is finished rather than half done.

### Why not Vercel

Vercel can host a static page or a short function; it cannot host this product. A
settlement runs for about ninety seconds, keeps three Fiber nodes (`fnn`) with real
channels and funds, needs a writable directory for the session records and receipts,
and calls a CKB RPC that answers on chain state. A serverless deployment would have to
reach Fiber nodes hosted somewhere else, and a Fiber RPC exposed to the internet lets
anyone who finds it move the channel's money — so the honest deployment is this box
behind a tunnel, not a serverless rewrite. Vercel also does not hand out a free
`*.vercel.app` name that can be pointed at an existing subdomain; that would be a
CNAME, and the app still would not run there.


## What still moves if the machine restarts

Nothing here is a service manager. After a reboot the order is: `offckb node`, then
the Fiber nodes, then the app, then the tunnel. `app/README.md` has those commands.
That is the honest limit of this deployment and it is stated in the submission.

## The watchdog

`scripts/keep-alive.mjs` polls `http://127.0.0.1:$PORT/api/settle/health` every 20
seconds while the demo is being judged and restarts the app on the same port, with
the model key read from `/root/.env` at spawn time, so the public hostname does not
change. It stops the previous process by the pid it recorded, never by name pattern,
and every wait has a timeout.

It restarts the tunnel too, but only when `run/tunnel.token` exists — a named tunnel
keeps its hostname across a restart, so restarting it is safe. With the quick tunnel
there is no token file, and a new tunnel would bring a new hostname, so a dead quick
tunnel is written to the log for a human instead.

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
