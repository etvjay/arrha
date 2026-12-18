// Dry-run a stored session's sheet frame against the deployed verifier, without
// spending anything. Useful when a network rejects a transaction and we need to
// know whether the script or the environment is at fault.
//   CKB_NETWORK=testnet node cli/probe-frame.mjs data/settlement/<id>.json
process.env.CKB_NETWORK = process.env.CKB_NETWORK ?? "devnet";
const [{ buildSheetCapsule }, { dryRunFrame }, fs] = await Promise.all([
  import("../lib/sheet.mjs"),
  import("../lib/chain.mjs"),
  import("node:fs"),
]);

const file = process.argv[2];
const session = JSON.parse(fs.readFileSync(file, "utf8"));
const ratifications = session.ratifications ?? {};
const capsule = buildSheetCapsule({
  compiled: session.compiled,
  ratifications,
  paymentHash: session.payment?.payment_hash,
});
const frame = Buffer.from(capsule.frameHex.replace(/^0x/, ""), "hex");
console.log(JSON.stringify({
  network: process.env.CKB_NETWORK,
  session: session.id,
  frameBytes: frame.length,
  dryRun: await dryRunFrame(frame),
}, null, 2));
