use ckb_testtool::ckb_types::{bytes::Bytes, core::TransactionBuilder, packed::*, prelude::*};
use ckb_testtool::context::Context;
use k256::ecdsa::SigningKey;

const CAPSULE_CODE_NAME: &str = "capsule-verify";
const LOCK_CODE_NAME: &str = "hello-world";

const HEADER_LEN: usize = 136;

#[derive(Clone, Copy)]
struct Claim {
    invoice: u32,
    terms: u16,
    due: u32,
    as_of: u32,
    amount: u64,
    verdict: u8,
}

fn past_due_claim() -> Claim {
    // 2026-12-01 + 30 days = 2026-12-31, read 15 days after that.
    Claim { invoice: 20799, terms: 30, due: 20829, as_of: 20844, amount: 1_250_000, verdict: 0 }
}

fn blake160(data: &[u8]) -> [u8; 20] {
    let hash = ckb_hash::blake2b_256(data);
    let mut out = [0u8; 20];
    out.copy_from_slice(&hash[..20]);
    out
}

fn provider_args(key: &SigningKey) -> Vec<u8> {
    let pubkey = key.verifying_key().to_encoded_point(true);
    blake160(pubkey.as_bytes()).to_vec()
}

/// Body bytes the provider "signed": in production this is canonical JSON.
fn body(clause: &str) -> Vec<u8> {
    format!(
        "{{\"schema\":\"inference-capsule/0\",\"payment\":{{\"payment_hash\":\"0xaa\"}},\"output\":{{\"clause\":\"{clause}\"}}}}"
    )
    .into_bytes()
}

fn header(
    body: &[u8],
    payment: [u8; 32],
    source: [u8; 32],
    output: [u8; 32],
    anchor: u64,
    claim: Claim,
) -> Vec<u8> {
    let mut h = vec![0u8; HEADER_LEN];
    h[..4].copy_from_slice(b"ICAP");
    h[4] = 3;
    h[5..9].copy_from_slice(&(body.len() as u32).to_le_bytes());
    h[9..41].copy_from_slice(&payment);
    h[41..73].copy_from_slice(&source);
    h[73..105].copy_from_slice(&output);
    h[105..113].copy_from_slice(&anchor.to_le_bytes());
    h[113..117].copy_from_slice(&claim.invoice.to_le_bytes());
    h[117..119].copy_from_slice(&claim.terms.to_le_bytes());
    h[119..123].copy_from_slice(&claim.due.to_le_bytes());
    h[123..127].copy_from_slice(&claim.as_of.to_le_bytes());
    h[127..135].copy_from_slice(&claim.amount.to_le_bytes());
    h[135] = claim.verdict;
    h
}

fn digest(header: &[u8], body: &[u8]) -> [u8; 32] {
    let mut data = header.to_vec();
    data.extend_from_slice(body);
    ckb_hash::blake2b_256(&data)
}

fn sign(header: &[u8], body: &[u8], key: &SigningKey) -> Vec<u8> {
    let digest = digest(header, body);
    let (sig, recid) = key.sign_prehash_recoverable(&digest).expect("sign");
    let mut out = sig.to_bytes().to_vec();
    out.push(recid.to_byte());
    out
}

fn frame(header: &[u8], body: &[u8], signature: &[u8]) -> Bytes {
    let mut data = Vec::new();
    data.extend_from_slice(header);
    data.extend_from_slice(body);
    data.extend_from_slice(signature);
    Bytes::from(data)
}

fn default_parts(body: &[u8], key: &SigningKey) -> (Vec<u8>, Vec<u8>) {
    let h = header(body, [0x11; 32], [0x22; 32], [0x33; 32], 42, past_due_claim());
    let s = sign(&h, body, key);
    (h, s)
}

struct Env {
    context: Context,
    lock: Script,
    type_code: OutPoint,
}

fn setup() -> Env {
    let mut context = Context::default();
    let lock_code = context.deploy_cell_by_name(LOCK_CODE_NAME);
    let lock = context
        .build_script(&lock_code, Bytes::new())
        .expect("lock script");
    let type_code = context.deploy_cell_by_name(CAPSULE_CODE_NAME);
    Env {
        context,
        lock,
        type_code,
    }
}

fn capsule_type(env: &mut Env, args: &[u8]) -> Script {
    env.context
        .build_script(&env.type_code, Bytes::from(args.to_vec()))
        .expect("type script")
}

fn tx_with(
    env: &mut Env,
    output_type: Script,
    output_data: Bytes,
) -> ckb_testtool::ckb_types::core::TransactionView {
    let input_out_point = env.context.create_cell(
        CellOutput::new_builder()
            .capacity(100_000u64 * 100_000_000)
            .lock(env.lock.clone())
            .build(),
        Bytes::new(),
    );
    let input = CellInput::new_builder()
        .previous_output(input_out_point)
        .build();
    let output = CellOutput::new_builder()
        .capacity(50_000u64 * 100_000_000)
        .lock(env.lock.clone())
        .type_(Some(output_type).pack())
        .build();
    let tx = TransactionBuilder::default()
        .input(input)
        .output(output)
        .outputs_data([output_data].pack())
        .build();
    env.context.complete_tx(tx)
}

#[test]
fn valid_capsule_passes() {
    let mut env = setup();
    let key = SigningKey::from_slice(&[7u8; 32]).unwrap();
    let args = provider_args(&key);
    let body = body("net_30");
    let (h, s) = default_parts(&body, &key);
    let data = frame(&h, &body, &s);
    let type_script = capsule_type(&mut env, &args);
    let tx = tx_with(&mut env, type_script, data);

    let cycles = env
        .context
        .verify_tx(&tx, 200_000_000)
        .expect("valid capsule must pass");
    println!("capsule verify cycles: {cycles}");
}

#[test]
fn tampered_body_rejected() {
    let mut env = setup();
    let key = SigningKey::from_slice(&[7u8; 32]).unwrap();
    let args = provider_args(&key);
    let signed_body = body("net_30");
    let tampered_body = body("net_60");
    let (h, s) = default_parts(&signed_body, &key);
    let data = frame(&h, &tampered_body, &s);
    let type_script = capsule_type(&mut env, &args);
    let tx = tx_with(&mut env, type_script, data);

    assert!(
        env.context.verify_tx(&tx, 200_000_000).is_err(),
        "signature over a different body must be rejected"
    );
}

#[test]
fn tampered_header_rejected() {
    let mut env = setup();
    let key = SigningKey::from_slice(&[7u8; 32]).unwrap();
    let args = provider_args(&key);
    let body = body("net_30");
    let (_signed_header, s) = default_parts(&body, &key);
    // Same body, different committed payment hash: the header is signed too.
    let other_header = header(&body, [0x99; 32], [0x22; 32], [0x33; 32], 42, past_due_claim());
    let data = frame(&other_header, &body, &s);
    let type_script = capsule_type(&mut env, &args);
    let tx = tx_with(&mut env, type_script, data);

    assert!(
        env.context.verify_tx(&tx, 200_000_000).is_err(),
        "a swapped payment hash in the header must be rejected"
    );
}

#[test]
fn wrong_provider_rejected() {
    let mut env = setup();
    let signer = SigningKey::from_slice(&[7u8; 32]).unwrap();
    let other = SigningKey::from_slice(&[9u8; 32]).unwrap();
    let args = provider_args(&other);
    let body = body("net_30");
    let (h, s) = default_parts(&body, &signer);
    let data = frame(&h, &body, &s);
    let type_script = capsule_type(&mut env, &args);
    let tx = tx_with(&mut env, type_script, data);

    assert!(
        env.context.verify_tx(&tx, 200_000_000).is_err(),
        "a capsule signed by a different key must not satisfy these args"
    );
}

#[test]
fn truncated_frame_rejected() {
    let mut env = setup();
    let key = SigningKey::from_slice(&[7u8; 32]).unwrap();
    let args = provider_args(&key);
    let body = body("net_30");
    let (h, s) = default_parts(&body, &key);
    let mut data = frame(&h, &body, &s).to_vec();
    data.truncate(data.len() - 10);
    let type_script = capsule_type(&mut env, &args);
    let tx = tx_with(&mut env, type_script, Bytes::from(data));

    assert!(
        env.context.verify_tx(&tx, 200_000_000).is_err(),
        "a truncated capsule must be rejected"
    );
}

#[test]
fn rewriting_a_capsule_rejected() {
    let mut env = setup();
    let key = SigningKey::from_slice(&[7u8; 32]).unwrap();
    let args = provider_args(&key);
    let type_script = capsule_type(&mut env, &args);

    let original_body = body("net_30");
    let (h, s) = default_parts(&original_body, &key);
    let original = frame(&h, &original_body, &s);
    let input_out_point = env.context.create_cell(
        CellOutput::new_builder()
            .capacity(100_000u64 * 100_000_000)
            .lock(env.lock.clone())
            .type_(Some(type_script.clone()).pack())
            .build(),
        original,
    );

    let new_body = body("net_60");
    let (h2, s2) = default_parts(&new_body, &key);
    let rewritten = frame(&h2, &new_body, &s2);
    let input = CellInput::new_builder()
        .previous_output(input_out_point)
        .build();
    let output = CellOutput::new_builder()
        .capacity(90_000u64 * 100_000_000)
        .lock(env.lock.clone())
        .type_(Some(type_script).pack())
        .build();
    let tx = TransactionBuilder::default()
        .input(input)
        .output(output)
        .outputs_data([rewritten].pack())
        .build();
    let tx = env.context.complete_tx(tx);

    assert!(
        env.context.verify_tx(&tx, 200_000_000).is_err(),
        "a capsule cell must not be replaced with different data"
    );
}

#[test]
fn contradicted_verdict_rejected() {
    let mut env = setup();
    let key = SigningKey::from_slice(&[7u8; 32]).unwrap();
    let args = provider_args(&key);
    let body = body("net_30");
    // Same dates, but the answer claims past due while as_of equals the due date.
    let claim = Claim { as_of: 20829, ..past_due_claim() };
    let h = header(&body, [0x11; 32], [0x22; 32], [0x33; 32], 42, claim);
    let s = sign(&h, &body, &key);
    let data = frame(&h, &body, &s);
    let type_script = capsule_type(&mut env, &args);
    let tx = tx_with(&mut env, type_script, data);

    assert!(
        env.context.verify_tx(&tx, 200_000_000).is_err(),
        "a verdict that contradicts its own dates must be rejected"
    );
}

#[test]
fn wrong_due_date_rejected() {
    let mut env = setup();
    let key = SigningKey::from_slice(&[7u8; 32]).unwrap();
    let args = provider_args(&key);
    let body = body("net_30");
    // Due date off by one day: invoice + terms is 20829, the claim says 20830.
    let claim = Claim { due: 20830, as_of: 20844, ..past_due_claim() };
    let h = header(&body, [0x11; 32], [0x22; 32], [0x33; 32], 42, claim);
    let s = sign(&h, &body, &key);
    let data = frame(&h, &body, &s);
    let type_script = capsule_type(&mut env, &args);
    let tx = tx_with(&mut env, type_script, data);

    assert!(
        env.context.verify_tx(&tx, 200_000_000).is_err(),
        "a due date that is not invoice date plus terms must be rejected"
    );
}

#[test]
fn rewrites_with_identical_data_pass() {
    let mut env = setup();
    let key = SigningKey::from_slice(&[7u8; 32]).unwrap();
    let args = provider_args(&key);
    let type_script = capsule_type(&mut env, &args);

    let body = body("net_30");
    let (h, s) = default_parts(&body, &key);
    let data = frame(&h, &body, &s);
    let input_out_point = env.context.create_cell(
        CellOutput::new_builder()
            .capacity(100_000u64 * 100_000_000)
            .lock(env.lock.clone())
            .type_(Some(type_script.clone()).pack())
            .build(),
        data.clone(),
    );

    let input = CellInput::new_builder()
        .previous_output(input_out_point)
        .build();
    let output = CellOutput::new_builder()
        .capacity(90_000u64 * 100_000_000)
        .lock(env.lock.clone())
        .type_(Some(type_script).pack())
        .build();
    let tx = TransactionBuilder::default()
        .input(input)
        .output(output)
        .outputs_data([data].pack())
        .build();
    let tx = env.context.complete_tx(tx);

    assert!(
        env.context.verify_tx(&tx, 200_000_000).is_ok(),
        "moving a capsule without changing data must be allowed"
    );
}
