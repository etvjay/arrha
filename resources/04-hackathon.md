# "Show Me the Use Case" — Fiber Network Product Hackathon

Source: <https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371> (announcement, updated during the event)

## Status as of 2026-12-14

Hackathon is **live and ends Friday 18 December 2026, 23:59 UTC — 4 days from now.** Registration and submission both happen on CKBoost. Late entries need prior permission.

| Item | Detail |
|---|---|
| Dates | 4–18 December 2026 (2 weeks), all deadlines UTC |
| Prize pool | $20,000 |
| Platform | <https://ckboost.netlify.app/campaign/0x279c0e333974713deec12ddb210bb787ae07ae54b884cbc141d26fe9f03ca450> |
| Organiser | Nervos Community Catalyst, supported by Common Knowledge Base Association (CKB Devrel, CKB, Fiber teams) |
| Advisors | BlockDev, with MDI Venture and BRI Venture |
| AI allowance | up to $20 for successful submissions |
| Testnet tokens | <https://faucet.nervos.org/> (required for CKBoost quests) |

## Mission

Build a **user-facing product on Fiber Network** that solves a real problem for a clearly defined audience. Infrastructure-only projects are not eligible. Suggested directions (not formal categories): regional/cross-border payments, merchant checkout and commerce, gaming and digital goods, social/community payments, metered or pay-as-you-go services.

## Prizes

1st $6,500 · 2nd $4,000 · 3rd $3,000 · 4th $2,000 · 5th $1,000 · five commendation prizes at $500 · Best Team $1,000.

## Deliverables (all required)

- Project summary; team name and members
- Target audience, market research, product-market fit, user acquisition
- Hosted product interface
- Video demonstration showing Fiber functionality (hosted UI alone is not enough)
- Technical breakdown explaining how Fiber is used
- Roadmap and go-to-market
- AI allowance claim if applicable
- Code need not be open source but must be privately available to judges
- Functional demo mandatory; written proposals alone do not qualify. State clearly what is mocked or simulated.

## Judging

Functional completeness · user flow and experience · relevance to Fiber and CKB · technical soundness · user friendliness · market viability · documentation quality · practical usefulness · potential for further development.

## Rules

- Individuals or teams; teams strongly encouraged; Best Team prize.
- New projects only; pre-existing or repurposed projects ineligible.
- Plagiarism disqualifies. No deadline extensions.
- Fiber LSP infrastructure is available, but there is **no shared public LSP** for the event: run the Fiber service locally or on your own server.

## Technical expectations

- Fiber classifier: the project must genuinely depend on Fiber payments/channels, not just mention it.
- Typical viable stack: `fnn` on testnet behind your backend + `@ckb-ccc/fiber`, or `fiber-js` WASM node in the browser; Hosted LSP path only on v0.11.0-rc1+ and explicitly not mainnet.
- Publicly hosted UI + video is sufficient; Fiber-connected internals may run where judges cannot click them, so demonstrate them in the video.

## Stated starting resources

- CKB: how it works, quick start, dApp tutorials, AI resources
- Fiber: docs, toolchain overview, interactive tutorials (recommended), showcase, hackathon docs repo
- Local workflow talk: OffCKB, test wallets, Type ID, CCC, then Spore / RGB++ / Fiber directions

## Suggested 4-day plan from here

1. **Day 1:** pick audience + problem; confirm a Fiber flow solves it; register on CKBoost; claim testnet CKB; get `fnn` synced to testnet.
2. **Day 2:** build the payment path end to end (channel open, invoice, pay, settle) plus the minimal UI.
3. **Day 3:** harden: error states, funding edge cases (100 CKB reserve, 500 CKB minimum), record demo video.
4. **Day 4:** documentation, market/GTM sections, mock disclosure, submit before 23:59 UTC Dec 18.
