import { ccc } from "@ckb-ccc/core";
import { FiberSDK } from "@ckb-ccc/fiber";

const fiber = new FiberSDK({ endpoint: "http://127.0.0.1:8227" });

const script = ccc.Script.from({
  codeHash: "0x" + "00".repeat(32),
  hashType: "type",
  args: "0x",
});

console.log("ccc keys:", Object.keys(ccc).slice(0, 12).join(","));
console.log("script hash:", script.hash());
console.log("FiberSDK endpoint:", fiber.endpoint);
console.log("smoke: ok");
