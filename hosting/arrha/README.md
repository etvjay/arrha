# The Vercel front door

This directory is not the product. It is a `vercel.json` with one catch-all rewrite,
so `https://arrha.vercel.app/*` is served by the engine running on the demo box,
reached through a Cloudflare tunnel:

```
judge → arrha.vercel.app → Cloudflare edge → tunnel → app on :8801 → CKB testnet + 3 Fiber nodes
```

## Why it is a rewrite and not a deployment

A settlement is not a serverless request. It runs about ninety seconds end to end,
drives three Fiber nodes (`fnn`) that hold real channels and funds, writes session
records and receipts to a directory, and reads chain state from a CKB RPC. None of
that fits a function: there is no persistent filesystem, a function's own duration
limit is well under the run, and the Fiber RPCs cannot be published — anyone who can
reach a Fiber node can move the money in its channels.

So Vercel gives the product a clean hostname and the engine stays on one machine. The
alternative, rewriting the engine for a serverless host, would mean either exposing
those Fiber RPCs or pretending the money side works.

## What it costs, in honesty

- **The origin is a tunnel hostname, not an IP.** If the tunnel restarts, the hostname
  changes and this rewrite points at nothing until it is regenerated and redeployed.
  `scripts/vercel-deploy.sh` does that in one command.
- **A rewrite proxies at the platform edge, not through a function**, so there is no
  function timeout in the path — but a ninety-second request through any proxy is
  worth testing rather than assuming, and a full settlement through this host is what
  proves it.
- **Nothing here holds a secret.** The origin is a public hostname; the tunnel and the
  provider key stay on the box.

## Deploying

```bash
# with the CLI session already on the box (it prints a device URL to approve)
npx vercel@latest login

# each time the origin host changes
scripts/vercel-deploy.sh

# or pin an explicit origin
scripts/vercel-deploy.sh arrha.64-177-224-185.sslip.io
```

A token is optional: if `run/vercel.token` exists it is used, otherwise the CLI
session is. The script writes `vercel.json` from `vercel.json.tmpl`, refuses to deploy
an origin that does not answer `/api/settle/health`, deploys to production, and then
checks the public hostname itself.

`vercel.json` is generated and gitignored; the template is the thing under review.
