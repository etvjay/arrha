# Fiber devnet channel demo — 2026-12-14

Two Fiber nodes managed by OffCKB on the local CKB devnet (CKB 0.208.0), each funded from a prefunded devnet account.

| Node | RPC | P2P | Devnet account | Pubkey |
|---|---|---|---|---|
| node1 | `http://127.0.0.1:21714` | 8344 | #3 | `03ea1b2cfd7b1bda6c7510564c5fc3d7f6893a197f50555694d0523743b1d0e3bd` |
| node2 | `http://127.0.0.1:21715` | 8345 | #4 | `02704d98c1db8f20cc9b9fbacc11a2462a4880610916158d8f7ac38efddf127643` |

Channel 1: node1 opens a 1,000 CKB channel to node2.
- id `0x2aeef16a1dd9e404089b249e12cddad5e0cd59db7940e025f877ed55767bd12f`
- opener local 900 CKB (100 CKB V2 reserve), acceptor local 0.

Channel 2: node2 opens a 1,000 CKB channel to node1 (crossed liquidity).
- id `0xbc69f9b3584d8f3734520880914a708120ea3c28c15c7b0fb807132f07fc71bb`
- opener local 900 CKB, acceptor local 0.

Both reached `ChannelReady`. Two 10 CKB invoice payments were settled off-chain:

| Direction | Payment hash | Result |
|---|---|---|
| node1 → node2 | `0x361720790cd3f1bbdcd158595d3c160bc4fd3c5694e865c02f087ffa350f7c4e` | Success |
| node2 → node1 | `0x74ebe18b4e12ce7d453d196314c31e6174c13c1acf6153ac4c4f5798b093f3bc` | Success |

Final balances after both payments:

| Channel | node1 local / remote | node2 local / remote |
|---|---|---|
| `0x2aee…` (node1 opener) | 890 / 10 CKB | 10 / 890 CKB |
| `0xbc69…` (node2 opener) | 10 / 890 CKB | 890 / 10 CKB |

Each node now holds outbound capacity in its own channel and inbound capacity in the other, so either side can pay.

## Useful commands

```bash
offckb fiber status                          # node list, RPC/P2P ports
offckb fiber logs 1                          # per-node log
offckb fiber stop                            # stop the daemon
F=/root/.fiber/fnn-cli
$F -u http://127.0.0.1:21714 channel list_channels
$F -u http://127.0.0.1:21714 invoice new_invoice --amount 1000000000 --currency Fibd --description demo
$F -u http://127.0.0.1:21714 payment send_payment --invoice "<encoded invoice>"
$F -u http://127.0.0.1:21714 payment list_payments
```

Amounts are shannons in decimal (1 CKB = 100,000,000). Currency codes are `Fibb`, `Fibt`, `Fibd` (devnet). `--funding-amount` must be decimal shannons; hex is rejected.

There are no public testnet channels here: the testnet relays require real testnet CKB (500 CKB minimum per channel) from the faucet, while devnet accounts are prefunded.
