// Open a ledger cell for a settled session and dry-run one draw against it.
// Prints one line per step; errors print their message only, so a failure here
// does not bury the reason in a bundled client dump.
import { advanceLedger, openLedgerCell } from "../lib/ledger-tx.mjs";
import { decodeLedger, openLedger } from "../lib/ledger.mjs";
import { loadSession } from "../lib/store.mjs";

const sessionId = process.argv[2];
if (!sessionId) {
  console.error("usage: node cli/ledger-open.mjs <session-id>");
  process.exit(1);
}

try {
  const session = loadSession(sessionId);
  const digest = session.compiled.digest;
  const cap = BigInt(session.compiled.terms.amount.cents);
  const opened = await openLedgerCell({ sheetDigest: digest, cap });
  console.log(opened.existing ? "found" : "opened", opened.txHash, "ledgerId", opened.ledgerId);
  const recordHex = "0x" + openLedger({ sheetDigest: digest, cap }).toString("hex");
  const dry = await advanceLedger({
    outPoint: opened.outPoint,
    recordHex,
    paymentHash: session.payment.paymentHash,
    cents: Number(cap),
    dryRun: true,
    inputCapacity: opened.capacity ?? 200n * 100_000_000n,
  });
  console.log("dry", JSON.stringify({ ok: dry.ok, cycles: dry.cycles, message: dry.message }));
} catch (error) {
  console.error("failed:", String(error.message).split("\n")[0].slice(0, 400));
  process.exit(1);
}
