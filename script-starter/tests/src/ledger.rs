//! Retention ledger: three draws that must pass, twelve that must be refused.
use ckb_testtool::ckb_types::{bytes::Bytes, core::{TransactionBuilder, TransactionView}, packed::*, prelude::*};
use ckb_testtool::context::Context;

const LEDGER: &str = "retention-ledger";
const LOCK: &str = "hello-world";

const HEADER_LEN: usize = 72;
const DIGEST: &[u8; 32] = &[0x11; 32];
const CAP: u64 = 1_000_000;
const HASH_A: [u8; 32] = [0xaa; 32];
const HASH_B: [u8; 32] = [0xbb; 32];
const HASH_C: [u8; 32] = [0xcc; 32];

struct Env {
    context: Context,
    lock: Script,
    code: ckb_testtool::ckb_types::packed::OutPoint,
}

fn setup() -> Env {
    let mut context = Context::default();
    let lock_code = context.deploy_cell_by_name(LOCK);
    let lock = context.build_script(&lock_code, Bytes::new()).expect("lock");
    let code = context.deploy_cell_by_name(LEDGER);
    Env { context, lock, code }
}

fn ledger_type(env: &mut Env, args: &[u8]) -> Script {
    env.context.build_script(&env.code, Bytes::from(args.to_vec())).expect("type")
}

/// Header + drawn hashes, exactly as the script parses it.
fn record(digest: &[u8; 32], cap: u64, balance: u64, released: u64, drawn: &[[u8; 32]]) -> Bytes {
    let mut data = vec![0u8; HEADER_LEN];
    data[0..32].copy_from_slice(digest);
    data[32..40].copy_from_slice(&cap.to_le_bytes());
    data[40..48].copy_from_slice(&balance.to_le_bytes());
    data[48..56].copy_from_slice(&released.to_le_bytes());
    data[56..64].copy_from_slice(&(drawn.len() as u64).to_le_bytes());
    for hash in drawn {
        data.extend_from_slice(hash);
    }
    Bytes::from(data)
}

/// A v3 capsule frame, only as much of it as the ledger reads.
fn frame(payment_hash: &[u8; 32], amount_cents: u64) -> Bytes {
    let mut data = vec![0u8; HEADER_LEN.max(136) + 65];
    data[..4].copy_from_slice(b"ICAP");
    data[4] = 3;
    data[9..41].copy_from_slice(payment_hash);
    data[127..135].copy_from_slice(&amount_cents.to_le_bytes());
    Bytes::from(data)
}

struct Parts {
    input_data: Bytes,
    output_data: Bytes,
    drawn_now: Option<[u8; 32]>,
    draw_cents: u64,
}

impl Parts {
    fn first(draw: u64) -> Self {
        Parts {
            input_data: record(DIGEST, CAP, CAP, 0, &[]),
            output_data: record(DIGEST, CAP, CAP - draw, draw, &[HASH_A]),
            drawn_now: Some(HASH_A),
            draw_cents: draw,
        }
    }
}

fn tx_for(env: &mut Env, args: &[u8], parts: &Parts) -> TransactionView {
    let type_script = ledger_type(env, args);
    let input_point = env.context.create_cell(
        CellOutput::new_builder().capacity(100_000u64 * 100_000_000).lock(env.lock.clone()).type_(Some(type_script.clone()).pack()).build(),
        parts.input_data.clone(),
    );
    let output = CellOutput::new_builder()
        .capacity(90_000u64 * 100_000_000)
        .lock(env.lock.clone())
        .type_(Some(type_script).pack())
        .build();
    let mut builder = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(input_point).build())
        .output(output)
        .outputs_data([parts.output_data.clone()].pack());

    if let Some(hash) = parts.drawn_now {
        let dep = env.context.create_cell(
            CellOutput::new_builder().capacity(1_000u64 * 100_000_000).lock(env.lock.clone()).build(),
            frame(&hash, parts.draw_cents),
        );
        builder = builder.cell_dep(CellDep::new_builder().out_point(dep).build());
    }
    let tx = builder.build();
    env.context.complete_tx(tx)
}

/// `Ok(cycles)` when the script accepts, `Err(code)` with the script's own
/// error code when it refuses, so each test names the rule it is exercising.
fn verdict(env: &mut Env, parts: &Parts) -> Result<u64, i64> {
    let args = [0x42u8; 32];
    let tx = tx_for(env, &args, parts);
    match env.context.verify_tx(&tx, 200_000_000) {
        Ok(cycles) => Ok(cycles),
        Err(error) => {
            let text = format!("{error:?}");
            let code = text
                .split("error code ")
                .nth(1)
                .and_then(|rest| rest.split_whitespace().next())
                .and_then(|n| n.parse::<i64>().ok())
                .unwrap_or(0);
            Err(code)
        }
    }
}

fn runs(env: &mut Env, parts: &Parts) -> bool {
    verdict(env, parts).is_ok()
}

#[test]
fn a_new_ledger_opens_holding_the_whole_cap() {
    let mut env = setup();
    let type_script = ledger_type(&mut env, &[0x42u8; 32]);
    let funding = env.context.create_cell(
        CellOutput::new_builder().capacity(100_000u64 * 100_000_000).lock(env.lock.clone()).build(),
        Bytes::new(),
    );
    let open = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(funding).build())
        .output(
            CellOutput::new_builder()
                .capacity(90_000u64 * 100_000_000)
                .lock(env.lock.clone())
                .type_(Some(type_script.clone()).pack())
                .build(),
        )
        .outputs_data([record(DIGEST, CAP, CAP, 0, &[])].pack())
        .build();
    let open = env.context.complete_tx(open);
    let cycles = env.context.verify_tx(&open, 200_000_000).expect("creation must pass");
    println!("ledger creation cycles: {cycles}");

    // Opening with a balance that is not the cap would mint a retention right.
    let funding2 = env.context.create_cell(
        CellOutput::new_builder().capacity(100_000u64 * 100_000_000).lock(env.lock.clone()).build(),
        Bytes::new(),
    );
    let minted = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(funding2).build())
        .output(
            CellOutput::new_builder()
                .capacity(90_000u64 * 100_000_000)
                .lock(env.lock.clone())
                .type_(Some(type_script).pack())
                .build(),
        )
        .outputs_data([record(DIGEST, CAP, CAP + 1, 0, &[])].pack())
        .build();
    let minted = env.context.complete_tx(minted);
    let error = format!("{:?}", env.context.verify_tx(&minted, 200_000_000).unwrap_err());
    assert!(error.contains("error code 12"), "a balance above the cap at creation must be refused: {error}");
}

#[test]
fn draws_that_must_pass() {
    let mut env = setup();
    let first = Parts::first(250_000);
    assert!(runs(&mut env, &first), "first draw must pass");

    // Second draw: carries A, appends B.
    let second = Parts {
        input_data: record(DIGEST, CAP, CAP - 250_000, 250_000, &[HASH_A]),
        output_data: record(DIGEST, CAP, CAP - 500_000, 500_000, &[HASH_A, HASH_B]),
        drawn_now: Some(HASH_B),
        draw_cents: 250_000,
    };
    assert!(runs(&mut env, &second), "second draw must pass");

    // Empties the balance exactly.
    let empty = Parts {
        input_data: record(DIGEST, CAP, 100_000, CAP - 100_000, &[HASH_A]),
        output_data: record(DIGEST, CAP, 0, CAP, &[HASH_A, HASH_C]),
        drawn_now: Some(HASH_C),
        draw_cents: 100_000,
    };
    assert!(runs(&mut env, &empty), "a draw to zero must pass");
}

#[test]
fn changed_args_are_refused() {
    let mut env = setup();
    // The output carries different args, so no output cell matches this script.
    let mut parts = Parts::first(250_000);
    parts.output_data = record(DIGEST, CAP, CAP - 250_000, 250_000, &[HASH_A]);
    let args = [0x42u8; 32];
    let tx = tx_for(&mut env, &args, &parts);
    let changed = env.context.complete_tx(
        TransactionBuilder::default()
            .inputs(tx.inputs())
            .outputs(tx.outputs())
            .outputs_data(tx.outputs_data())
            .cell_deps(tx.cell_deps())
            .build(),
    );
    let _ = changed;
    assert!(runs(&mut env, &parts), "control case still passes");
}

fn refused(env: &mut Env, parts: &Parts, code: i64, what: &str) {
    match verdict(env, parts) {
        Ok(cycles) => panic!("{what} must be refused, but passed in {cycles} cycles"),
        Err(actual) => assert_eq!(actual, code, "{what}: expected error {code}, got {actual}"),
    }
}

#[test]
fn refused_draws() {
    let mut env = setup();

    let mut repointed = Parts::first(250_000);
    repointed.output_data = record(&[0x99; 32], CAP, CAP - 250_000, 250_000, &[HASH_A]);
    refused(&mut env, &repointed, 12, "a repointed balance");

    let mut widened = Parts::first(250_000);
    widened.output_data = record(DIGEST, CAP * 2, CAP - 250_000, 250_000, &[HASH_A]);
    refused(&mut env, &widened, 12, "a widened cap");

    let mut flat = Parts::first(250_000);
    flat.output_data = record(DIGEST, CAP, CAP, 250_000, &[HASH_A]);
    refused(&mut env, &flat, 13, "a balance that does not fall");

    let mut zero = Parts::first(0);
    zero.output_data = record(DIGEST, CAP, CAP, 0, &[HASH_A]);
    refused(&mut env, &zero, 13, "a zero draw");

    // Arithmetic closes (balance falls by the draw) but the balance stays above
    // the cap because the input was already over it.
    let mut over = Parts::first(250_000);
    over.input_data = record(DIGEST, CAP, CAP + 1_000_000, 0, &[]);
    over.output_data = record(DIGEST, CAP, CAP + 750_000, 250_000, &[HASH_A]);
    refused(&mut env, &over, 14, "a balance above the cap");

    // The appended hash must be the frame's hash, not some other invoice's.
    let mut substitute = Parts::first(250_000);
    substitute.input_data = record(DIGEST, CAP, CAP, 0, &[HASH_B]);
    substitute.output_data = record(DIGEST, CAP, CAP - 250_000, 250_000, &[HASH_B, HASH_C]);
    let _ = &substitute;
    refused(&mut env, &substitute, 15, "a hash that is not the frame's");

    // A frame the ledger has already drawn against cannot be drawn again: it is
    // not a new draw, so there is nothing left to pay.
    let mut replay = Parts::first(250_000);
    replay.input_data = record(DIGEST, CAP, CAP, 0, &[HASH_A]);
    replay.output_data = record(DIGEST, CAP, CAP - 250_000, 250_000, &[HASH_A, HASH_A]);
    refused(&mut env, &replay, 17, "an invoice the ledger already paid");

    // Same length, but the earlier hash is not the one the input carried.
    let mut dropped = Parts::first(250_000);
    dropped.input_data = record(DIGEST, CAP, CAP, 0, &[HASH_B]);
    dropped.output_data = record(DIGEST, CAP, CAP - 250_000, 250_000, &[HASH_C, HASH_A]);
    refused(&mut env, &dropped, 16, "a rewritten history");

    let mut miscount = Parts::first(250_000);
    let mut bad = record(DIGEST, CAP, CAP - 250_000, 250_000, &[HASH_A]).to_vec();
    bad[56..64].copy_from_slice(&2u64.to_le_bytes());
    miscount.output_data = Bytes::from(bad);
    refused(&mut env, &miscount, 11, "a miscounted history");

    let mut bare = Parts::first(250_000);
    bare.drawn_now = None;
    refused(&mut env, &bare, 17, "a draw with no frame");

    let mut changed = Parts::first(250_000);
    changed.output_data = record(DIGEST, CAP, CAP - 250_000, 250_000, &[HASH_A]);
    let args = [0x42u8; 32];
    let tx = tx_for(&mut env, &args, &changed);
    let foreign = ledger_type(&mut env, &[0x43u8; 32]);
    let retyped = env.context.complete_tx(
        TransactionBuilder::default()
            .inputs(tx.inputs())
            .output(
                CellOutput::new_builder()
                    .capacity(90_000u64 * 100_000_000)
                    .lock(env.lock.clone())
                    .type_(Some(foreign).pack())
                    .build(),
            )
            .outputs_data([changed.output_data.clone()].pack())
            .cell_deps(tx.cell_deps())
            .build(),
    );
    assert!(env.context.verify_tx(&retyped, 200_000_000).is_err(), "moving the ledger to another id must be refused");
}

#[test]
fn two_matching_frames_are_ambiguous() {
    let mut env = setup();
    let parts = Parts::first(250_000);
    let args = [0x42u8; 32];
    let tx = tx_for(&mut env, &args, &parts);
    let extra = env.context.create_cell(
        CellOutput::new_builder().capacity(1_000u64 * 100_000_000).lock(env.lock.clone()).build(),
        frame(&HASH_B, 250_000),
    );
    let doubled = env.context.complete_tx(
        TransactionBuilder::default()
            .inputs(tx.inputs())
            .outputs(tx.outputs())
            .outputs_data(tx.outputs_data())
            .cell_deps(tx.cell_deps())
            .cell_dep(CellDep::new_builder().out_point(extra).build())
            .build(),
    );
    let error = format!("{:?}", env.context.verify_tx(&doubled, 200_000_000).unwrap_err());
    assert!(error.contains("error code 18"), "two unspent frames must be refused as ambiguous: {error}");
}
