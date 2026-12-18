import { ccc } from "@ckb-ccc/core";
import fs from "node:fs";
const client = new ccc.ClientPublicTestnet();
for (const f of ["/root/nervos/run/testnet-deploy.key", "/root/nervos/run/testnet/provider.key"]) {
  if (!fs.existsSync(f)) { console.log("missing", f); continue; }
  const raw = fs.readFileSync(f, "utf8").trim();
  const key = raw.startsWith("0x") ? raw : "0x" + raw;
  const signer = new ccc.SignerCkbPrivateKey(client, key);
  console.log(f.split("/").pop(), (await signer.getAddressObjs())[0].toString());
}
