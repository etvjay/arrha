import { openLedgerCell, advanceLedger } from "../lib/ledger-tx.mjs";
import { decodeLedger } from "../lib/ledger.mjs";

const digest = process.argv[2];
const cap = BigInt(process.argv[3] ?? 1_480_000);
const opened = await openLedgerCell({ sheetDigest: digest, cap });
console.log("opened:", JSON.stringify(opened));
const recordHex = "0x" + (await import("../lib/ledger.mjs")).openLedger({ sheetDigest: digest, cap }).toString("hex");
const dry = await advanceLedger({ outPoint: opened.outPoint, recordHex, paymentHash: "0x" + "ab".repeat(32), cents: 250_000, dryRun: true });
console.log("dry run:", JSON.stringify({ ok: dry.ok, cycles: dry.cycles, message: dry.message }));
