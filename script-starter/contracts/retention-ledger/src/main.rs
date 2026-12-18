//! Retention ledger.
//!
//! One live cell holds the retention balance for one sheet. Every settlement
//! that draws on it must consume this cell and write its successor, so the
//! chain decides whether a draw is allowed and the API does not have to be
//! trusted to remember.
//!
//! Cell data layout (little-endian):
//!
//! ```text
//! 0            32      40      48       56       64     72
//! +------------+-------+-------+--------+--------+------+---------------------+
//! | sheet hash | cap   | bal   | releas | drawn# | rsvd | drawn hashes (n*32) |
//! +------------+-------+-------+--------+--------+------+---------------------+
//! ```
//!
//! The amount drawn is not taken from the record's own words: it is read from
//! the check capsule this transaction references as a cell dep, by its fixed
//! header offsets (payment hash at 9..41, amount in cents at 127..135). A
//! record that claims a smaller draw than the frame it pays cannot be built.
//!
//! Rules:
//!   1. exactly one input and one output cell carry this type
//!   2. the output keeps the input's lock hash (control cannot change hands)
//!   3. sheet digest, cap and the reserved word are unchanged
//!   4. balance falls by exactly the draw, released rises by it, draw > 0
//!   5. balance <= cap, and released + balance does not grow
//!   6. the drawn hash is the frame's hash, appended once, count matches length
//!   7. every earlier hash survives in order
#![cfg_attr(not(any(feature = "library", test)), no_std)]
#![cfg_attr(not(test), no_main)]

#[cfg(any(feature = "library", test))]
extern crate alloc;

#[cfg(not(any(feature = "library", test)))]
ckb_std::entry!(program_entry);
#[cfg(not(any(feature = "library", test)))]
ckb_std::default_alloc!(16384, 1258306, 64);

use ckb_std::{
    ckb_constants::Source,
    ckb_types::{prelude::*, packed::Script},
    high_level::{load_cell_data, load_cell_lock_hash, load_cell_type, load_script, QueryIter},
};

const HEADER_LEN: usize = 72;
const DIGEST: core::ops::Range<usize> = 0..32;
const CAP: core::ops::Range<usize> = 32..40;
const BALANCE: core::ops::Range<usize> = 40..48;
const RELEASED: core::ops::Range<usize> = 48..56;
const DRAWN_COUNT: core::ops::Range<usize> = 56..64;
const RESERVED: core::ops::Range<usize> = 64..72;
const HASH_LEN: usize = 32;

const FRAME_MAGIC: &[u8; 4] = b"ICAP";
const FRAME_HEADER_LEN: usize = 136;
const FRAME_PAYMENT_HASH: core::ops::Range<usize> = 9..41;
const FRAME_AMOUNT_CENTS: core::ops::Range<usize> = 127..135;
const FRAME_MIN_LEN: usize = FRAME_HEADER_LEN + 65;

#[repr(i8)]
#[derive(Clone, Copy)]
pub enum Error {
    System = 1,
    NotACodeCell = 2,
    InputRecord = 10,
    OutputRecord = 11,
    IdentityChanged = 12,
    Arithmetic = 13,
    CapExceeded = 14,
    DrawnHash = 15,
    History = 16,
    NoDraw = 17,
    AmbiguousDraw = 18,
}

impl From<ckb_std::error::SysError> for Error {
    fn from(_: ckb_std::error::SysError) -> Self {
        Error::System
    }
}

fn read_u64(data: &[u8], range: core::ops::Range<usize>) -> u64 {
    let mut bytes = [0u8; 8];
    bytes.copy_from_slice(&data[range]);
    u64::from_le_bytes(bytes)
}

struct Record<'a> {
    digest: &'a [u8],
    cap: u64,
    balance: u64,
    released: u64,
    drawn: &'a [u8],
}

fn parse(data: &[u8], err: Error) -> Result<Record<'_>, Error> {
    if data.len() < HEADER_LEN {
        return Err(err);
    }
    let count = read_u64(data, DRAWN_COUNT) as usize;
    let expected = count.checked_mul(HASH_LEN).ok_or(err)?;
    if data.len() != HEADER_LEN + expected {
        return Err(err);
    }
    if data[RESERVED].iter().any(|b| *b != 0) {
        return Err(err);
    }
    Ok(Record {
        digest: &data[DIGEST],
        cap: read_u64(data, CAP),
        balance: read_u64(data, BALANCE),
        released: read_u64(data, RELEASED),
        drawn: &data[HEADER_LEN..],
    })
}

fn has(record: &Record<'_>, hash: &[u8]) -> bool {
    record.drawn.chunks(HASH_LEN).any(|h| h == hash)
}

/// The frame this draw pays: the referenced capsule whose payment hash the
/// ledger has not already counted. Exactly one, or the draw is refused.
fn draw_from_deps(input: &Record<'_>) -> Result<(u64, [u8; HASH_LEN]), Error> {
    let mut found: Option<(u64, [u8; HASH_LEN])> = None;
    for data in QueryIter::new(load_cell_data, Source::CellDep) {
        if data.len() < FRAME_MIN_LEN || &data[..4] != FRAME_MAGIC {
            continue;
        }
        let mut hash = [0u8; HASH_LEN];
        hash.copy_from_slice(&data[FRAME_PAYMENT_HASH]);
        if has(input, &hash) {
            continue;
        }
        if found.is_some() {
            return Err(Error::AmbiguousDraw);
        }
        found = Some((read_u64(&data, FRAME_AMOUNT_CENTS), hash));
    }
    found.ok_or(Error::NoDraw)
}

fn same_script(a: &Script, b: &Script) -> bool {
    a.as_slice() == b.as_slice()
}

fn find_cell(script: &Script, source: Source) -> Result<alloc::vec::Vec<usize>, Error> {
    let mut hits = alloc::vec::Vec::new();
    let mut index = 0usize;
    loop {
        match load_cell_type(index, source) {
            Ok(Some(cell_type)) => {
                if same_script(&cell_type, script) {
                    hits.push(index);
                }
            }
            Ok(None) => {}
            Err(ckb_std::error::SysError::IndexOutOfBound) => break,
            Err(err) => return Err(err.into()),
        }
        index += 1;
    }
    Ok(hits)
}

fn run() -> Result<(), Error> {
    let script = load_script()?;
    let inputs = find_cell(&script, Source::Input)?;
    let outputs = find_cell(&script, Source::Output)?;
    // Creation writes the first record: no cell carries the type yet, so the
    // script has to judge the opening balances instead of a transition.
    if inputs.is_empty() {
        if outputs.len() != 1 {
            return Err(Error::IdentityChanged);
        }
        let opening_data = load_cell_data(outputs[0], Source::Output)?;
        let opening = parse(&opening_data, Error::OutputRecord)?;
        if opening.balance != opening.cap || opening.released != 0 || !opening.drawn.is_empty() {
            return Err(Error::IdentityChanged);
        }
        return Ok(());
    }
    if inputs.len() != 1 || outputs.len() != 1 {
        return Err(Error::IdentityChanged);
    }
    let (input_index, output_index) = (inputs[0], outputs[0]);

    if load_cell_lock_hash(input_index, Source::Input)? != load_cell_lock_hash(output_index, Source::Output)? {
        return Err(Error::IdentityChanged);
    }

    let input_data = load_cell_data(input_index, Source::Input)?;
    let output_data = load_cell_data(output_index, Source::Output)?;
    let input = parse(&input_data, Error::InputRecord)?;
    let output = parse(&output_data, Error::OutputRecord)?;

    if input.digest != output.digest || input.cap != output.cap {
        return Err(Error::IdentityChanged);
    }

    let (draw, hash) = draw_from_deps(&input)?;
    if draw == 0 {
        return Err(Error::Arithmetic);
    }

    let spent = input.balance.checked_sub(draw).ok_or(Error::Arithmetic)?;
    if output.balance != spent {
        return Err(Error::Arithmetic);
    }
    let released = input.released.checked_add(draw).ok_or(Error::Arithmetic)?;
    if output.released != released {
        return Err(Error::Arithmetic);
    }

    if output.balance > output.cap {
        return Err(Error::CapExceeded);
    }
    let before = input.balance.checked_add(input.released).ok_or(Error::CapExceeded)?;
    if output.balance.checked_add(output.released).ok_or(Error::CapExceeded)? > before {
        return Err(Error::CapExceeded);
    }

    if output.drawn.len() != input.drawn.len() + HASH_LEN {
        return Err(Error::DrawnHash);
    }
    if &output.drawn[..input.drawn.len()] != input.drawn {
        return Err(Error::History);
    }
    if &output.drawn[input.drawn.len()..] != &hash[..] {
        return Err(Error::DrawnHash);
    }
    if has(&input, &output.drawn[input.drawn.len()..]) {
        return Err(Error::DrawnHash);
    }
    Ok(())
}

pub fn program_entry() -> i8 {
    match run() {
        Ok(()) => 0,
        Err(err) => err as i8,
    }
}
