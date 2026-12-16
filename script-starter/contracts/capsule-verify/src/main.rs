//! Capsule verifier (frame version 3).
//!
//! Cell data layout (little-endian where numeric):
//!
//! ```text
//! 0        4     5          9          41         73         105      113
//! +--------+-----+----------+----------+----------+----------+--------+------+------+------+------+--------+---+----------------+----+
//! | "ICAP" | ver | body_len | payment  | source   | output   | anchor | inv  | term | due  | asof | amount | v | body           |sig |
//! +--------+-----+----------+----------+----------+----------+--------+------+------+------+------+--------+---+----------------+----+
//! ```
//!
//! The header puts the commitments a consuming contract needs at fixed offsets,
//! so it never has to parse the body. The provider signature covers the header
//! and the body: `blake2b256(header || body)`.
//!
//! Version 3 adds the claim the answer makes, as integers in the header:
//! invoice date, payment terms, due date and the date the reading was made, all
//! as days since 1970-01-01, plus the amount in cents and a verdict code. The
//! script recomputes the date arithmetic and the verdict, so a capsule whose
//! stated verdict contradicts its own dates is rejected on-chain. The body
//! repeats the claim; the client checks the two agree.
//!
//! The type script args are the provider's lock args (blake160 of the provider
//! pubkey, 20 bytes).
//!
//! Rules enforced:
//!   1. framing (magic, version, exact length), non-empty body, non-zero hashes
//!   2. the signature recovers a pubkey whose blake160 equals the script args
//!   3. claim fields are in range: terms <= 365 days
//!   4. due date equals invoice date plus terms
//!   5. the verdict agrees with the dates: past due means as_of > due,
//!      within terms means as_of <= due, due today means as_of == due
//!   6. a capsule cell that is spent can only be recreated with identical data,
//!      so a capsule cannot be rewritten in place.

#![cfg_attr(not(any(feature = "library", test)), no_std)]
#![cfg_attr(not(test), no_main)]

#[cfg(any(feature = "library", test))]
extern crate alloc;

#[cfg(not(any(feature = "library", test)))]
ckb_std::entry!(program_entry);
#[cfg(not(any(feature = "library", test)))]
ckb_std::default_alloc!(16384, 1258306, 64);

use ckb_std::{
    ckb_types::{prelude::*, packed::Script},
    error::SysError,
    high_level::{load_cell_data, load_cell_type, load_script, load_transaction},
};
use k256::ecdsa::{RecoveryId, Signature, VerifyingKey};

const MAGIC: &[u8; 4] = b"ICAP";
const VERSION: u8 = 3;
const HEADER_LEN: usize = 136;
const SIG_LEN: usize = 65;
const MAX_BODY_LEN: usize = 64 * 1024;
pub const ARGS_LEN: usize = 20;

const PAYMENT_HASH: core::ops::Range<usize> = 9..41;
const SOURCE_HASH: core::ops::Range<usize> = 41..73;
const OUTPUT_HASH: core::ops::Range<usize> = 73..105;

const INVOICE_DATE: core::ops::Range<usize> = 113..117;
const TERMS_DAYS: core::ops::Range<usize> = 117..119;
const DUE_DATE: core::ops::Range<usize> = 119..123;
const AS_OF: core::ops::Range<usize> = 123..127;
const AMOUNT_CENTS: core::ops::Range<usize> = 127..135;
const VERDICT: usize = 135;

const MAX_TERMS_DAYS: u16 = 365;
const PAST_DUE: u8 = 0;
const WITHIN_TERMS: u8 = 1;
const DUE_TODAY: u8 = 2;
const NO_DATE_CLAIM: [u8; 2] = [3, 4];

#[repr(i8)]
pub enum Error {
    System = 1,
    BadArgs = 5,
    BadMagic = 6,
    BadVersion = 7,
    BadLength = 8,
    BadSignature = 9,
    ProviderMismatch = 10,
    CapsuleMutated = 11,
    MissingCapsule = 12,
    BadHeader = 13,
    ClaimRange = 14,
    ClaimArithmetic = 15,
    ClaimVerdict = 16,
}

impl From<SysError> for Error {
    fn from(_: SysError) -> Self {
        Error::System
    }
}

pub fn blake2b256(data: &[u8]) -> [u8; 32] {
    let mut hasher = ckb_hash::new_blake2b();
    hasher.update(data);
    let mut out = [0u8; 32];
    hasher.finalize(&mut out);
    out
}

pub fn blake160(data: &[u8]) -> [u8; 20] {
    let hash = blake2b256(data);
    let mut out = [0u8; 20];
    out.copy_from_slice(&hash[..20]);
    out
}

fn read_u32(data: &[u8], range: core::ops::Range<usize>) -> u32 {
    u32::from_le_bytes([data[range.start], data[range.start + 1], data[range.start + 2], data[range.start + 3]])
}

fn read_u16(data: &[u8], range: core::ops::Range<usize>) -> u16 {
    u16::from_le_bytes([data[range.start], data[range.start + 1]])
}

fn read_u64(data: &[u8], range: core::ops::Range<usize>) -> u64 {
    let mut bytes = [0u8; 8];
    bytes.copy_from_slice(&data[range]);
    u64::from_le_bytes(bytes)
}

/// Check the claim the answer makes, not just the bytes around it. The dates
/// are days since the Unix epoch, so the arithmetic is exact.
fn check_claim(data: &[u8]) -> Result<(), Error> {
    let invoice = read_u32(data, INVOICE_DATE);
    let terms = read_u16(data, TERMS_DAYS);
    let due = read_u32(data, DUE_DATE);
    let as_of = read_u32(data, AS_OF);
    let amount = read_u64(data, AMOUNT_CENTS);
    let verdict = data[VERDICT];

    if terms > MAX_TERMS_DAYS {
        return Err(Error::ClaimRange);
    }

    if NO_DATE_CLAIM.contains(&verdict) {
        if due != 0 {
            return Err(Error::ClaimVerdict);
        }
        return Ok(());
    }

    if verdict > DUE_TODAY {
        return Err(Error::ClaimVerdict);
    }
    if amount == 0 || invoice == 0 || as_of == 0 {
        return Err(Error::ClaimRange);
    }

    let computed = invoice.checked_add(terms as u32).ok_or(Error::ClaimArithmetic)?;
    if computed != due {
        return Err(Error::ClaimArithmetic);
    }

    let consistent = match verdict {
        PAST_DUE => as_of > due,
        WITHIN_TERMS => as_of <= due,
        _ => as_of == due,
    };
    if !consistent {
        return Err(Error::ClaimVerdict);
    }
    Ok(())
}

struct Framed<'a> {
    body: &'a [u8],
    signature: &'a [u8],
}

fn parse(data: &[u8]) -> Result<Framed<'_>, Error> {
    if data.len() < HEADER_LEN + SIG_LEN {
        return Err(Error::BadLength);
    }
    if &data[..4] != MAGIC {
        return Err(Error::BadMagic);
    }
    if data[4] != VERSION {
        return Err(Error::BadVersion);
    }
    let body_len = u32::from_le_bytes([data[5], data[6], data[7], data[8]]) as usize;
    if body_len == 0 || body_len > MAX_BODY_LEN {
        return Err(Error::BadLength);
    }
    let total = HEADER_LEN
        .checked_add(body_len)
        .and_then(|n| n.checked_add(SIG_LEN))
        .ok_or(Error::BadLength)?;
    if total != data.len() {
        return Err(Error::BadLength);
    }
    for range in [PAYMENT_HASH, SOURCE_HASH, OUTPUT_HASH] {
        if data[range].iter().all(|b| *b == 0) {
            return Err(Error::BadHeader);
        }
    }
    let body_start = HEADER_LEN;
    let sig_start = body_start + body_len;
    Ok(Framed {
        body: &data[body_start..sig_start],
        signature: &data[sig_start..sig_start + SIG_LEN],
    })
}

fn verify(data: &[u8], provider_args: &[u8]) -> Result<(), Error> {
    let framed = parse(data)?;
    check_claim(data)?;

    let mut hasher = ckb_hash::new_blake2b();
    hasher.update(&data[..HEADER_LEN]);
    hasher.update(framed.body);
    let mut digest = [0u8; 32];
    hasher.finalize(&mut digest);

    let sig = Signature::from_slice(&framed.signature[..64]).map_err(|_| Error::BadSignature)?;
    let recid =
        RecoveryId::from_byte(framed.signature[64]).ok_or(Error::BadSignature)?;
    let key = VerifyingKey::recover_from_prehash(&digest, &sig, recid)
        .map_err(|_| Error::BadSignature)?;

    let pubkey = key.to_encoded_point(true);
    if blake160(pubkey.as_bytes()) != provider_args {
        return Err(Error::ProviderMismatch);
    }
    Ok(())
}

fn run() -> Result<(), Error> {
    let script = load_script()?;
    let provider_args = script.args().raw_data().to_vec();
    if provider_args.len() != ARGS_LEN {
        return Err(Error::BadArgs);
    }

    let tx = load_transaction()?;
    let outputs_len = tx.raw().outputs().len();
    let inputs_len = tx.raw().inputs().len();

    let mut output_data: alloc::vec::Vec<alloc::vec::Vec<u8>> = alloc::vec::Vec::new();
    let mut validated = 0usize;

    for i in 0..outputs_len {
        if let Some(cell_type) = load_cell_type(i, ckb_std::ckb_constants::Source::Output)? {
            if same_script(&cell_type, &script) {
                let data = load_cell_data(i, ckb_std::ckb_constants::Source::Output)?;
                verify(&data, &provider_args)?;
                output_data.push(data);
                validated += 1;
            }
        }
    }
    if validated == 0 {
        return Err(Error::MissingCapsule);
    }

    for i in 0..inputs_len {
        if let Some(cell_type) = load_cell_type(i, ckb_std::ckb_constants::Source::Input)? {
            if same_script(&cell_type, &script) {
                let data = load_cell_data(i, ckb_std::ckb_constants::Source::Input)?;
                if !output_data.iter().any(|out| out == &data) {
                    return Err(Error::CapsuleMutated);
                }
            }
        }
    }
    Ok(())
}

fn same_script(a: &Script, b: &Script) -> bool {
    a.as_slice() == b.as_slice()
}

pub fn program_entry() -> i8 {
    match run() {
        Ok(()) => 0,
        Err(err) => err as i8,
    }
}

#[cfg(test)]
mod claim_checks {
    use super::*;

    fn header(invoice: u32, terms: u16, due: u32, as_of: u32, amount: u64, verdict: u8) -> [u8; HEADER_LEN] {
        let mut h = [0u8; HEADER_LEN];
        h[INVOICE_DATE].copy_from_slice(&invoice.to_le_bytes());
        h[TERMS_DAYS].copy_from_slice(&terms.to_le_bytes());
        h[DUE_DATE].copy_from_slice(&due.to_le_bytes());
        h[AS_OF].copy_from_slice(&as_of.to_le_bytes());
        h[AMOUNT_CENTS].copy_from_slice(&amount.to_le_bytes());
        h[VERDICT] = verdict;
        h
    }

    #[test]
    fn consistent_past_due_passes() {
        assert!(check_claim(&header(20799, 30, 20829, 20844, 1_250_000, PAST_DUE)).is_ok());
        assert!(check_claim(&header(20799, 30, 20829, 20829, 1_250_000, DUE_TODAY)).is_ok());
        assert!(check_claim(&header(20799, 30, 20829, 20800, 1_250_000, WITHIN_TERMS)).is_ok());
    }

    #[test]
    fn terms_longer_than_a_year_are_out_of_range() {
        assert!(matches!(
            check_claim(&header(20799, 400, 21199, 20844, 1_250_000, PAST_DUE)),
            Err(Error::ClaimRange)
        ));
    }

    #[test]
    fn due_date_must_equal_invoice_plus_terms() {
        assert!(matches!(
            check_claim(&header(20799, 30, 20830, 20844, 1_250_000, PAST_DUE)),
            Err(Error::ClaimArithmetic)
        ));
    }

    #[test]
    fn verdict_must_agree_with_the_dates() {
        assert!(matches!(
            check_claim(&header(20799, 30, 20829, 20829, 1_250_000, PAST_DUE)),
            Err(Error::ClaimVerdict)
        ));
        assert!(matches!(
            check_claim(&header(20799, 30, 20829, 20844, 1_250_000, WITHIN_TERMS)),
            Err(Error::ClaimVerdict)
        ));
        assert!(matches!(
            check_claim(&header(20799, 30, 20829, 20828, 1_250_000, DUE_TODAY)),
            Err(Error::ClaimVerdict)
        ));
    }

    #[test]
    fn answers_without_a_date_claim_must_not_commit_a_due_date() {
        assert!(check_claim(&header(0, 0, 0, 0, 0, 3)).is_ok());
        assert!(check_claim(&header(0, 0, 0, 0, 0, 4)).is_ok());
        assert!(matches!(
            check_claim(&header(0, 0, 20829, 0, 0, 3)),
            Err(Error::ClaimVerdict)
        ));
        assert!(matches!(
            check_claim(&header(0, 0, 0, 0, 0, 9)),
            Err(Error::ClaimVerdict)
        ));
    }
}
