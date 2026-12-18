// Encode a CKB short address (ckt/ckb prefix) from lock args, no dependencies.
const CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];

function polymod(values) {
  let chk = 1;
  for (const v of values) {
    const top = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >> i) & 1) chk ^= GEN[i];
  }
  return chk;
}
function hrpExpand(hrp) {
  const out = [];
  for (const c of hrp) out.push(c.charCodeAt(0) >> 5);
  out.push(0);
  for (const c of hrp) out.push(c.charCodeAt(0) & 31);
  return out;
}
function toWords(bytes) {
  let acc = 0, bits = 0;
  const out = [];
  for (const b of bytes) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out.push((acc >> bits) & 31);
    }
  }
  if (bits > 0) out.push((acc << (5 - bits)) & 31);
  return out;
}
export function shortAddress(prefix, argsHex) {
  const args = Buffer.from(argsHex.replace(/^0x/, ""), "hex");
  const payload = Buffer.concat([Buffer.from([0x01]), args]);
  const data = toWords(payload);
  const values = [...hrpExpand(prefix), ...data, 0, 0, 0, 0, 0, 0];
  const mod = polymod(values) ^ 0x2bc830a3;
  const check = [];
  for (let i = 0; i < 6; i++) check.push((mod >> (5 * (5 - i))) & 31);
  return `${prefix}1${[...data, ...check].map((v) => CHARSET[v]).join("")}`;
}

if (process.argv[1]?.endsWith("shortaddr.mjs")) {
  for (const arg of process.argv.slice(2)) {
    const [prefix, args] = arg.split(":");
    console.log(shortAddress(prefix || "ckt", args));
  }
}
