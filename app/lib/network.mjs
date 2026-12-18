// Which chain the engine is talking to, in one place. The devnet and the public
// testnet differ in four ways that matter: the RPC endpoint, the deployed
// verifier's code hash and hash type, whether secp256k1 needs a cell-dep
// override (the devnet node ships its own), and where the Fiber nodes listen.
// Everything here can be overridden by environment so one checkout can serve
// either network without a code change.

export const NETWORKS = {
  devnet: {
    name: "ckb-devnet",
    label: "devnet",
    rpcUrl: "http://127.0.0.1:8114",
    addressPrefix: "ckt",
    // The devnet node is not on a public explorer.
    explorerTxUrl: null,
    codeHash: "0xd22c08a0ae45a94f3842c18c4f73ac9147274e3d447f0d0f8cda42c4f1732fd7",
    hashType: "data2",
    codeTx: "0xadc9d6862445b0f35a2f753b80b62b58ba48bbaca03939bc5917e3acadf7b5b2",
    // Devnet deploys secp256k1 at a non-standard outpoint; without this the
    // lock check fails with -31 (ERROR_PUBKEY_BLAKE160_HASH).
    secpCellDep: {
      txHash: "0xd4db254e9012470a7d7cb3035f164dc2c9968884005fe09a4072ce692c770818",
      index: 0,
    },
    providerKeyPath: "../../demo/provider.key",
    // fnn names the native currency per chain: Fibd on the devnet, Fibt on testnet.
    currency: "Fibd",
    fiber: {
      payer: "http://127.0.0.1:21714",
      payee: "http://127.0.0.1:21715",
      supplier: "http://127.0.0.1:21716",
    },
  },
  testnet: {
    name: "ckb-testnet",
    label: "testnet",
    rpcUrl: "https://testnet.ckb.dev/rpc",
    addressPrefix: "ckt",
    explorerTxUrl: "https://pudge.explorer.nervos.org/transaction",
    // Deployed 2026-12-18 with type ID disabled, so the reference is the
    // blake2b of the binary's data and the hash type is `data2`. `data` makes
    // testnet reject every anchor with MemWriteOnExecutablePage. The binary is
    // the same one the devnet runs, so the hash matches the devnet code hash.
    codeHash: "0xd22c08a0ae45a94f3842c18c4f73ac9147274e3d447f0d0f8cda42c4f1732fd7",
    hashType: "data2",
    codeTx: "0xcc5b6bf3a596e48f9c0516846037a8458b341fd476f7c690b2ef7451c8e29e5a",
    secpCellDep: null,
    providerKeyPath: "../../run/testnet/provider.key",
    currency: "Fibt",
    fiber: {
      payer: "http://127.0.0.1:22714",
      payee: "http://127.0.0.1:22715",
      supplier: "http://127.0.0.1:22716",
    },
  },
};

const ACTIVE = process.env.CKB_NETWORK === "testnet" ? NETWORKS.testnet : NETWORKS.devnet;

export const network = {
  ...ACTIVE,
  rpcUrl: process.env.CKB_RPC_URL ?? ACTIVE.rpcUrl,
  codeHash: process.env.CAPSULE_CODE_HASH ?? ACTIVE.codeHash,
  hashType: process.env.CAPSULE_HASH_TYPE ?? ACTIVE.hashType,
  codeTx: process.env.CAPSULE_CODE_TX ?? ACTIVE.codeTx,
  currency: process.env.FIBER_CURRENCY ?? ACTIVE.currency,
  fiber: {
    payer: process.env.FIBER_PAYER_RPC ?? ACTIVE.fiber.payer,
    payee: process.env.FIBER_PAYEE_RPC ?? ACTIVE.fiber.payee,
    supplier: process.env.FIBER_SUPPLIER_RPC ?? ACTIVE.fiber.supplier,
  },
};
