// Re-export the proven capsule primitives from the demo instead of forking them.
// Frame v2 offsets, digest composition and signing live in one place.
export {
  canonicalize,
  blake2b256,
  blake160,
  publicKeyFromPrivate,
  signCapsule,
  verifyCapsule,
  capsuleDigest,
  capsuleFrame,
  capsuleHeader,
  capsuleHash,
  parseCapsuleFrame,
  CAPSULE_HEADER_LEN,
  CAPSULE_OFFSETS,
  CAPSULE_VERSION,
} from "../../demo/capsule-lib.mjs";
