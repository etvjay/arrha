# ClauseProof as a single image: CKB devnet node, two Fiber nodes and the app
# all start from /app/entrypoint.sh, so the container needs no shell steps.
FROM node:22-bookworm-slim

ENV HOME=/root \
    DEBIAN_FRONTEND=noninteractive \
    NODE_ENV=production \
    PORT=8801 \
    CKB_RPC_URL=http://127.0.0.1:8114 \
    FIBER_PAYER_RPC=http://127.0.0.1:21714 \
    FIBER_PAYEE_RPC=http://127.0.0.1:21715 \
    FNN_BIN=/app/bin/fnn-cli \
    PROVIDER_KEY_PATH=/app/run/provider.key

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl openssl jq procps \
 && rm -rf /var/lib/apt/lists/*

RUN npm install -g @offckb/cli@0.5.1 && npm cache clean --force

# Pre-seed the devnet node binary where offckb looks for it, so startup never
# downloads anything and a cold container is not gated on GitHub latency.
COPY docker/bin/ckb/0.208.0/ckb /root/.local/share/offckb-nodejs/bins/0.208.0/ckb
RUN chmod 0755 /root/.local/share/offckb-nodejs/bins/0.208.0/ckb

COPY docker/bin/fnn /app/bin/fnn
COPY docker/bin/fnn-cli /app/bin/fnn-cli
COPY docker/bin/capsule-verify /app/bin/capsule-verify
RUN chmod 0755 /app/bin/fnn /app/bin/fnn-cli /app/bin/capsule-verify

WORKDIR /app/app
COPY app/package.json app/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY app/ ./
COPY docker/fund-provider.mjs /app/app/tools/fund-provider.mjs

# lib/capsule.mjs re-exports the capsule primitives from ../demo, and that file
# resolves its own imports from where it lives.
COPY demo/ /app/demo/
RUN rm -f /app/demo/provider.key && ln -s /app/app/node_modules /app/demo/node_modules

COPY docker/entrypoint.sh /app/entrypoint.sh
RUN chmod 0755 /app/entrypoint.sh && mkdir -p /app/run

EXPOSE 8801

ENTRYPOINT ["/app/entrypoint.sh"]
