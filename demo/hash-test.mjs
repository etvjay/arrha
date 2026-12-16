import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { blake2b256 } from "./capsule-lib.mjs";
import { ccc } from "@ckb-ccc/core";

const FNN = "/root/.fiber/fnn-cli";
const run = (args) => execFileSync(FNN, ["-u", "http://127.0.0.1:21715", ...args, "-o", "json"], { encoding: "utf8" });
const pre = ccc.hexFrom(crypto.randomBytes(32));
const sha = "0x" + crypto.createHash("sha256").update(Buffer.from(pre.slice(2), "hex")).digest("hex");
const blake = blake2b256(pre);
console.log("preimage", pre);
console.log("sha256", sha);
console.log("blake2b", blake);
for (const [name, hash] of [["sha256", sha], ["blake2b", blake]]) {
  try {
    run(["invoice", "new_invoice", "--amount", "100000000", "--currency", "Fibd", "--payment-hash", hash, "--expiry", "300"]);
    run(["invoice", "settle_invoice", "--payment-hash", hash, "--payment-preimage", pre]);
    console.log(name, "=> settle OK");
    break;
  } catch (e) {
    console.log(name, "=>", (e.stderr || e.message).trim().split("\n").pop());
  }
}
