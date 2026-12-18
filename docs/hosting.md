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

A named tunnel needs two things the connected Cloudflare account does not have yet:

1. **A zone.** The account currently has zero zones, so `cloudflared tunnel route
   dns` has no hostname to bind. The domain's nameservers have to point at
   Cloudflare (or the domain has to be added there), and that is done at the
   registrar.
2. **One interactive login.** `cloudflared tunnel login` opens a browser and writes
   `~/.cloudflared/cert.pem`, which authorises the tunnel for that zone. It cannot
   be scripted from here: it needs the account holder to click.

After both, it is one command:

```bash
TUNNEL_HOSTNAME=settle.example.com ./scripts/tunnel-named.sh
```

The script creates the tunnel if it does not exist, routes the hostname, checks the
app is answering, starts the tunnel detached, and polls `https://<hostname>/api/settle/health`
until it answers. It then lists the files that still carry the old quick-tunnel
hostname so the swap is finished rather than half done.

## What still moves if the machine restarts

Nothing here is a service manager. After a reboot the order is: `offckb node`, then
the Fiber nodes, then the app, then the tunnel. `app/README.md` has those commands.
That is the honest limit of this deployment and it is stated in the submission.

## The watchdog

`scripts/keep-alive.mjs` polls `http://127.0.0.1:$PORT/api/settle/health` every 20
seconds while the demo is being judged and restarts the app on the same port, with
the model key read from `/root/.env` at spawn time, so the public hostname does not
change. It stops the previous process by the pid it recorded, never by name pattern,
and every wait has a timeout. It deliberately does **not** restart the Cloudflare
quick tunnel: a new tunnel would bring a new hostname and silently break the URL in
the submission, so a dead tunnel is written to the log for a human instead.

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
