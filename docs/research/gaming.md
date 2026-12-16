# Gaming Is a Dead End for This Capsule

## Executive summary

- **No portable-proof buyer emerged**: Skill-game platforms, tournament admins, and publishers rely on their own servers, evidence rules, or investigators; the reviewed materials do not show them accepting a generic third-party signed capsule as an official result. [43] [64]
- **There is a direct CKB/Fiber precedent**: OpenStrike already describes a 1v1 game where a server judges hits and Fiber hold invoices condition prize payments, but it is a testnet prototype, not evidence of a paying market. [120]
- **Cryptographic evidence is format-specific**: Stake's provably-fair system uses its own seed-commit/reveal process and verifier; that does not establish demand for a provider-signed natural-language claim. [209] [178] [218]
- **Sub-dollar economics are unfavorable**: Apple's US price-point floor is $0.29, while a standard US Stripe card charge has a $0.50 minimum and costs $0.30 plus 2.9%; at $0.99, that Stripe fee alone is about 33.2% of gross. [100]
- **Compliance is a different job**: China requires specified loot-box disclosures and retention of random-draw results for at least 90 days; Korea's cited rules focus on publishing odds and related information, not on adopting a hash capsule. [70] [122] [122]
- **The shipped-project evidence is prototype-heavy**: Of five named CKB/Fiber game projects reviewed, three are explicitly evidenced on testnet; FiberQuest is testnet-dependent but its production-testnet milestone is still listed as planned. [66] [120] [88] [77]
- **Recommendation**: Do not pitch this as a gaming-integrity or loot-box-compliance product. The single fact that would change the commercial verdict is a paying match organizer's written commitment to use this payment-bound capsule as its official payout record.

## 1. Store economics punish low-value transactions

Store commissions vary by platform, territory, enrollment, and transaction path. They are not one universal percentage. The table summarizes the relevant current economics as of 16 December 2026; fee schedules and signed developer terms should be checked for the target territory and product. [104] [53] [144]

| Channel | Commission and fee structure | Price floor or bundling behavior |
|---|---|---|
| Apple App Store | Outside the EU, the standard commission is generally 30%; eligible Small Business Program developers pay 15% on proceeds up to the program's $1 million threshold. EU terms in force since 1 October 2026 list 26% for Apple in-app purchases, 15% for qualifying small businesses, and lower rates for specified alternative-payment routes. [140] [140] [53] [53] | US price points go down to $0.29. |
| Google Play | No single global rate. In remaining markets, the published tiers include 15% on the first $1 million of annual revenue and 30% above it, with 15% for subscriptions. In markets under the newer service-fee schedule, standard rates depend on install cohort and payment path; examples include 20% plus a 5% billing fee for new installs, 25% plus 5% for existing installs, and 20% for specified external web-link transactions. [104] | Country-specific price ranges apply; there is no single global minimum suitable for every market. |
| Steam | Public reporting commonly describes a 30% standard revenue share, with marginal tiers of 25% above $10 million and 20% above $50 million in eligible product revenue. Steamworks points developers to their agreement and account reporting for the applicable contractual share. [170] [144] | Base prices have a $0.99 USD equivalent minimum; a transaction generally must be at least $0.49. Complete-the-Set bundles charge for only the items the customer does not own; Must-Purchase-Together packages have a $0.58 minimum. [59] [105] [105] |
| Direct US online card payment via Stripe | Standard domestic online card pricing is 2.9% plus $0.30, with a $0.50 USD minimum charge. [100] | At $0.99, the listed fee is $0.32871, or about 33.2% of gross. At $0.50, it is $0.3145, or about 62.9%. These are arithmetic examples based on the cited rate, before any other costs. Apple's $0.29 price point is below Stripe's stated $0.50 minimum. |

These are alternative commerce paths, not fees to add together indiscriminately: an Apple IAP sale is not also a Stripe card charge. The practical point is that a tiny paid game action leaves little room for an additional verification charge. Steam's set bundles and platform purchase flows also make a buyer pay for an item, entitlement, or bundle, not a separate generic evidence capsule. The fee schedule is a constraint, not proof that users want the product.

## 2. Game buyers trust domain-specific records, not portable claims

| Domain | Who requires or uses the record | Record format and what it decides | Cryptographic proof status in the reviewed material |
|---|---|---|---|
| Real-money skill contests | Skillz runs the contest platform, pairs players, validates results, and pays prizes based on its own contest system. [43] | Platform-side score/result validation. Skillz's public descriptions do not specify a generic third-party proof format that an outside capsule could substitute for. | No acceptance of generic blockchain or provider-signed result proofs documented in the reviewed rules. Its contest service is the authority for its own outcomes. |
| Tournament integrity | Call of Duty Challengers rules direct teams to report results promptly and provide screenshots or video for a dispute; tournament Administration makes the final decision. [64] [64] | Match evidence such as score screenshots, console recording/video, player identifiers, and administrator review. [64] | The cited rules do not identify blockchain proof as an accepted substitute for the required evidence or administrator ruling. |
| Provably-fair games | Stake's system serves users of Stake Original games; its verifier checks the operator's own game protocol. [209] [178] | A committed server seed, client seed, nonce, and specified cryptographic derivation; after the game, seed disclosure allows the user to reproduce the result. [178] [218] | Cryptography is native to this specific protocol. That is not evidence the operator accepts an unrelated AI/provider attestation. |
| Publisher anti-cheat and investigations | Riot and its integrity partners investigate suspected cheating or match manipulation; the publisher's systems and investigators decide the case. | Game/server data, account behavior, video, and tournament investigation evidence; Riot describes its server simulation as authoritative rather than trusting the client. [255] [29] | No generic third-party on-chain proof format is identified in the reviewed materials. The evidence is interpreted within Riot's game and investigation process. |

The record only has settlement value when the platform or organizer recognizes it. In these examples, the trusted object is a platform score, prescribed screenshot/video, reproducible game-specific RNG transcript, or a publisher ruling. A signed capsule can prove that a named provider signed a particular statement bound to a payment and document; it cannot, by itself, make that provider's game result the organizer's accepted result.

## 3. Loot-box rules require operational disclosures and records

| Jurisdiction | Who is bound and exact duty in the cited text | What this means for the capsule |
|---|---|---|
| China | The cited 2016 notice applies to online-game operators using random draws to provide virtual items or value-added services. It requires disclosure of the possible items and their properties, contents, quantities, and probabilities, and requires random-draw results to be made visible and retained for at least 90 days for inquiry. The notice took effect on 1 May 2017. [70] [70] | A signature or hash alone does not publish the odds or the draw result in a usable way. It could support tamper-evident archiving, but the operator still needs the required disclosures and accessible records. |
| South Korea | The cited Game Industry Promotion Act provisions, effective from 22 March 2024, bind covered game providers offering probability-based items. They require information about item types and probabilities, and, for limited-quantity or limited-period items, related quantity or availability-period information, through specified game or web disclosures. [122] [122] [122] | The provisions cited are disclosure obligations. I found no requirement in them for a blockchain record, signed capsule, or a fixed cryptographic proof format. |

China also has a separate cited duty to retain game charging and purchase records for 180 days; that is distinct from the 90-day random-draw-result rule. These laws may create a need for compliance tooling, but the duty is about publishing accurate operational information and retaining usable records, not merely attesting that an AI read a document. This is not a credible two-day compliance wedge without a buyer, jurisdiction-specific implementation, and the actual odds/draw data source.

## 4. Five CKB/Fiber game projects show activity, not a proven market

| Project | What it did and latest sourced status | Network evidence and outcome |
|---|---|---|
| FiberSurvivors | Browser-based single-player survivor game with CKB rewards and invoice-based purchases for upgrades. The project post describes it as a tech demo and says its transactions use testnet. [66] [66] [66] [66] | Explicit testnet prototype. The cited material documents a demo, not a commercial launch or continuing user base. [66] |
| OpenStrike | 1v1 shooter concept: players authorize Fiber hold invoices before play, while a server runs the game and judges hits to release the relevant payment. [120] | Explicit testnet prototype. It is the closest architectural precedent for the proposed gaming payment flow; the cited description does not establish paid adoption or a production launch. |
| UTXOPlay | Browser game store listing 16 games and more than 200 plays; the December 2026 post says it was offline while moving infrastructure and that its founder was seeking community/co-founders. [124] [124] [124] [124] | The cited status says offline; it does not specify testnet or establish a current commercial release. |
| WarSpore Saga | CKB GameFi/card-collecting roguelike with a testnet PVE build and plans for PVP/UGC. Its later 2026 Community Fund proposal still lists mainnet deployment and launch work as future milestones. [112] [88] | Explicitly described on testnet in the cited 2025 post. It also received a $2,000 Spark microgrant, fully disbursed in the grant record; the later proposal is not proof that mainnet shipped. [211] [211] |
| FiberQuest | Tournament app concept using RetroArch memory polling, entry escrow, and agent-mediated winner payments. Its roadmap labels a production-testnet milestone as planned; its instructions require a CKB testnet agent key. [91] [77] | Testnet-dependent early prototype, but the cited roadmap does not establish that its production-testnet milestone was completed. |

**Count:** Three of the five are explicitly evidenced as testnet prototypes: FiberSurvivors, OpenStrike, and WarSpore. FiberQuest is a fourth testnet-dependent prototype, but the cited material still marks production testnet as a planned milestone. UTXOPlay's network is unspecified in the cited status. This is a count of the cited evidence, not a claim that any project is abandoned or that no later release exists. [66] [120] [88] [77] [124]

## 5. Escrow and refereeing already exist, but their fees buy platform adjudication

| Product | How it handles a match | Disclosed player/platform fee | What that says about a new capsule |
|---|---|---|---|
| GamerSaloon | Funds are held for the match; both players report or verify the result. A player can dispute it, and the other has a limited response window; the FAQ requires evidence but does not specify a universal cryptographic record. [22] [46] [46] | A 50-cent service fee for head-to-head matches with entry fees of $5 or less; 14% above $5. [22] | This is a real market for match settlement, but the disclosed fee is bundled platform service, not a published price for an independent cryptographic referee. |
| DuelX | Both players report results; if they disagree, a moderator reviews screenshots or clips and awards the pot. [51] | 10% of each player's entry, with a $0.25 minimum. [51] | Buyers already pay for escrow plus a human dispute path. The reviewed terms do not show that a signed third-party capsule replaces that path. |
| Skillz | The platform's own contest system validates the score and determines the winner. [43] | Public material describes Skillz retaining roughly 16-20% of total entry fees as commission; the exact economics can depend on the product and terms. [73] | It is a direct example of the platform itself being trusted to determine the result, rather than an external portable receipt. |

OpenStrike is the closest CKB/Fiber match to the user's two-player scenario: a server-only judge and conditional Fiber payments are already part of the described prototype. But it has no disclosed commercial fee or evidence of a paying organizer. In the commercial examples above, visible fees buy an established platform, its escrow or payment process, and its dispute-resolution authority; the public material does not isolate an extra fee for a generic signed receipt.

## Synthesis

**Verdict: dead end as a two-day commercial wedge for this product, not as a game-themed demo.** The evidence shows existing game operators already have a result authority and a recognized evidence format. The one direct Fiber precedent is itself a server-judged testnet prototype. Store fees make tiny purchases unattractive, while loot-box rules require specific public disclosures and retained operational data. None of those facts demonstrates a buyer who needs this capsule as an independent product. [120] [64] [104] [70] [122]

There is also a product-fit gap. By your description, the current on-chain check verifies the provider signature, the payment/document/answer bindings, and invoice-date arithmetic; it does not run the model, access a game server, or prove a score or winner. Therefore, presenting the output as verified gameplay, fair-match adjudication, or verified loot-box compliance would overstate what is verified. The honest claim is narrower: the capsule authenticates a provider's exact claim, binds it to a payment and input, and checks specified internal consistency rules.

If you still show a game-themed demo, label the boundaries on-screen and in the video: devnet funds; any game-server score feed, referee decision, or external integrity process that is mocked; and the fact that the on-chain checker does not prove gameplay or model correctness. Keep the demo framed as conditional payment plus a signed result receipt, not as anti-cheat or a trustless game oracle.

**The single fact that would revive the wedge:** a named, paying match organizer commits in writing to use a Fiber-payment-bound signed result capsule as the official record that triggers payout, instead of its existing server ruling, screenshot/video process, or human dispute path. Until that buyer signal exists, gaming is not the recommended entry market.

## Selected sources

- Apple price points and Small Business Program; Google Play service-fee schedules; Steam pricing, bundles, and Steamworks reporting; Stripe US card pricing. [140] [104] [59] [105] [144] [100]
- Skillz contest descriptions and reported economics; Call of Duty Challengers 2026 rules; Stake provably-fair guidance; Riot integrity and anti-cheat materials. [43] [64] [209] [218] [255]
- China online-game random-draw notice; South Korean Game Industry Promotion Act provisions. [70] [122]
- CKB/Fiber project posts and status material for FiberSurvivors, OpenStrike, UTXOPlay, WarSpore Saga, and FiberQuest; GamerSaloon FAQ and DuelX rules. [66] [120] [124] [112] [88] [91] [77] [22] [46] [51]

## References

1. *How does South Korea regulate loot boxes? | Min-Seok Gim*. https://koreangamelaw.org/en/questions/loot-box-disclosure
2. *Chambers and Partners | Researching Outstanding Lawyers Globally | chambers.com*. https://chambers.com/practice-guides/guides/gaming-law-2026/south-korea/trends-and-developments
3. *국가법령정보센터 | 조문정보*. https://www.law.go.kr/LSW//lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1022783117
4. *App Store pricing: price points and tiers by country*. https://pricingmanager.app/app-store-pricing
5. *How does Bonus Cash work, and how can I get more of it? – Skillz*. https://support.skillz.com/hc/en-us/articles/203685769-How-does-Bonus-Cash-work-and-how-can-I-get-more-of-it
6. *Gone in 60ms: Fiber Infrastructure Hackathon roundup! - General - Nervos Talk*. https://talk.nervos.org/t/gone-in-60ms-fiber-infrastructure-hackathon-roundup/10561
7. *Skillz Developer Console*. https://developers.skillz.com/
8. *900 App Price Points: Ship Safe Pricing for Developers — apppricer*. https://www.apppricer.com/blog/app-price-points
9. *Skillz – The home of competition*. https://www.skillz.com/
10. *Code of Conduct – ESIC*. https://esic.gg/codes/code-of-conduct
11. *Riot Esports Official Ruleset*. https://raw.githubusercontent.com/DigiLogicLabs/OpenSourceSports/main/Official/Esports/Valorant/Riot_Esports_Official_Ruleset.html
12. *Gaming Law 2025*. https://chambers.com/downloads/gpg/953/026_south_korea.pdf
13. *Government Legislation | OMBUDSMAN*. https://ombudsman.kotra.or.kr/ob-en/ob/i-2647/lgsltn/front/gv-detail.do?tmatt_no=0000061659
14. *Skillz Inc. 10-K exhibit 10.26, filed November 6, 2025*. https://www.sec.gov/Archives/edgar/data/1801661/000180166125000050/developertos20250501.htm
15. *App Store Price Tiers in 2026: Every Price Point Explained*. https://pricepush.app/blog/app-store-price-tiers
16. *Stripe Fees Explained for Small Online Stores (2026) - Payly*. https://payly.org/blog/stripe-fees-explained
17. *Stripe Payments | Pricing and Fees*. https://stripe.com/payments/pricing
18. *확률형 아이템 확률 정보 표시 위반*. https://www.easylaw.go.kr/CSP/FlDownload.do?flSeq=1779428432093
19. *Can I win real money? – GamerSaloon*. https://gamersaloon.zendesk.com/hc/en-us/articles/13053736928411-Can-I-win-real-money
20. *How Esports Rulebook Changes Are Announced (and How to Track Them)*. https://blog.tourivers.com/how-esports-rulebook-changes-are-announced
21. *Where Does Cash Tournament Prize Money Come From?*. https://ataygames.com/blogs/where-does-cash-tournament-prize-money-come-from
22. *GamerSaloon | Make Money Playing Video Game Tournaments Online*. https://www.gamersaloon.com/docs/faqs
23. *How to Investigate Cheating in Esports*. https://cheating.live/tournament-admin-cheating-allegation-review-workflow
24. *Anti-Match-Fixing: Protecting Riot Games’ Esports Ecosystem through Fair Play and Integrity | Riot Games Competitive Operations*. https://competitiveops.riotgames.com/en-US/anti-match-fixing
25. *Riot Games Esports Global Code of Conduct 2027 Edition*. https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/dfba979e8563bb15016c099fca93917ebda48803.pdf?accountingTag=esports
26. *KEY PROVISIONS OF THE NEW REGULATIONS FOR THE GAME INDUSTRY | BKL Legal Update*. https://www.bkl.co.kr/en/law/insight/newsletter/5904
27. *sklz-20201231*. https://www.sec.gov/Archives/edgar/data/1801661/000162828021010194/sklz-20201231.htm
28. *Beyond Gaming company profile: firmographics, business model, customers, competitors | akta.pro*. https://akta.pro/company-profiles/0008tlb/beyond-gaming
29. *Protecting Competitive Integrity in VCT 2027*. https://playvalorant.com/en-us/news/game-updates/protecting-competitive-integrity-in-vct-2027/
30. *How much does Skillz cost? – Skillz*. https://support.skillz.com/hc/en-us/articles/203685889-How-much-does-Skillz-cost
31. *Apple iTunes: Price Tiers for In-App Purchases – Help Center*. https://support.pressmatrix.com/hc/en-us/articles/202091782-Apple-iTunes-Price-Tiers-for-In-App-Purchases
32. [■ 게임산업진흥에 관한 법률 시행령 [별표 3의2] <신설 2024. 1. 9.> 확률형 아이템 공급 확률정보 등의 표시내용 및 표시방법(제19조의2제3항 관련)](https://www.law.go.kr//LSW/flDownload.do?flSeq=157632415)
33. *Wootae “Summit” Park | Riot Games Competitive Operations*. https://competitiveops.riotgames.com/en-US/rulings/wootae-summit-park
34. *How much does Skillz Arena cost? – Skillz*. https://support.skillz.com/hc/en-us/articles/50571223406868-How-much-does-Skillz-Arena-cost
35. *How Esports Disputes and Appeals Work in Tournaments — TourIVers*. https://blog.tourivers.com/esports-dispute-and-appeal-process-explained
36. *How Money Matches Actually Work (Escrow, Disputes, Payouts)*. https://playduelx.com/blog/money-matches-how-they-work
37. *대한민국영문법령모바일사이트*. https://elaw.klri.re.kr/eng_mobile/subjectViewer.do?hseq=71737&key=korean&pCode=26&pName=Teenage%20Access%20to%20Internet&type=subject
38. *게임물관리위원회-해외게임사 국내대리인 지정제도 안내서-영문3.cdr*. https://www.mcst.go.kr/servlets/eduport/front/upload/UplDownloadFile?pFileName=%ED%95%B4%EC%99%B8%20%EA%B2%8C%EC%9E%84%EC%82%AC%20%EA%B5%AD%EB%82%B4%EB%8C%80%EB%A6%AC%EC%9D%B8%20%EC%A7%80%EC%A0%95%EC%A0%9C%EB%8F%84%20%EC%95%88%EB%82%B4%EC%84%9C(%EC%98%81%EB%AC%B8%EB%B3%B8).pdf&pRealName=20251014142004956832331526_PRESS20251017025828938394.pdf&pPath=0302000000
39. *LCO: Jia “River” Hao Xue, Zheng-Hang “Chenxuan” Wu, Craig Nimmo And Jason Spiller | Riot Games Competitive Operations*. https://competitiveops.riotgames.com/en-US/rulings/ruling-jia-river-hao-xue-zheng-hang-chenxuan-wu-craig-nimmo-and-jason-spiller
40. *Skillz Rake Math: What Win Rate Do You Need to Break Even?*. https://ataygames.com/blogs/break-even-win-rate-head-to-head-cash-games
41. *TeamCKB Dev Log (Updated: August 19, 2026) - #6 by CKBdev - Infrastructure - Nervos Talk*. https://talk.nervos.org/t/teamckb-dev-log-updated-august-19-2026/8572/6
42. *TeamCKB Dev Log (Updated: July 22, 2026) - Infrastructure - Nervos Talk*. https://talk.nervos.org/t/teamckb-dev-log-updated-july-22-2026/8572
43. *How does Skillz work? Can I actually win real money? – Skillz*. https://support.skillz.com/hc/en-us/articles/50571215655700-How-does-Skillz-work-Can-I-actually-win-real-money
44. *Refund & Return Policy | DuelX*. https://playduelx.com/refund-policy
45. *Stripe Fee Calculator: Card, In Person and ACH Fees | Sum & Done*. https://sumanddone.com/tools/stripe-fee-calculator
46. *GamerSaloon | Make Money Playing Video Game Tournaments Online*. https://www.gamersaloon.com/docs/rules
47. *Stripe Fees 2026: Card, ACH & International | Swipesum*. https://www.swipesum.com/insights/guide-to-stripe-fees-rates-for-2025
48. *Stripe Fees 2026: Card, ACH, International & Payouts | PaymentNinja*. https://www.paymentninja.com/resources/stripe-fees
49. *국가법령정보센터 | 연계정보*. https://law.go.kr/LSW//lsLinkCommonInfo.do?lspttninfSeq=56614
50. *Stripe Fees: Pricing and Calculator - NerdWallet*. https://www.nerdwallet.com/business/software/learn/stripe-fees
51. *Help Center — How DuelX Works, Fees & Payouts | DuelX*. https://playduelx.com/faq
52. *Better than industry self-regulation: Compliance of mobile games with newly adopted and actively enforced loot box probability disclosure law in South Korea*. https://www.acris.aalto.fi/ws/portalfiles/portal/196799760/Better_than_industry_self-regulation.pdf
53. *Payment options on the App Store in the EU - Support - Apple Developer*. https://developer.apple.com/support/payment-options-on-the-app-store-in-the-eu
54. *A Universal Turn-Based Competition Framework Based on Fiber - Infrastructure - Nervos Talk*. https://talk-staging.nervos.org/t/a-universal-turn-based-competition-framework-based-on-fiber/9925
55. *Apple App Store Price Tiers 2026: How the Pricing Rules Work*. https://www.mirava.io/blog/apple-app-store-price-tiers-how-they-work-2026
56. *App Store Price Points & Proceeds Calculator*. https://billdog.io/tools/app-store-price-points
57. *Stripe Fees 2026: Every US Fee, Refund and Dispute Cost*. https://fee-math.com/blog/stripe-fees-2026
58. *Network Resources | Fiber Network*. https://www.fiber.world/docs/quick-start/network-resources
59. *Pricing (Steamworks Documentation)*. https://partner.steamgames.com/doc/store/pricing
60. *Integrating Fiber with CKB Light Client: An Exploration in Reducing Reliance on Full-Node RPC ServicesFiber+LightClient - Infrastructure - Nervos Talk*. https://talk.nervos.org/t/integrating-fiber-with-ckb-light-client-an-exploration-in-reducing-reliance-on-full-node-rpc-servicesfiber-lightclient/10656
61. *Developer Funded Live Events | Skillz*. https://docs.skillz.com/docs/2025.0.50/developer-funded-live-events/
62. *GameBattles Alternative: Where to Play Money Matches*. https://playduelx.com/blog/gamebattles-alternative
63. *What does In-App Purchases mean? App Store and Google Play*. https://asogauge.com/blog/in-app-purchases
64. *TOURNAMENT RULES 2026 SEASON v1.0 10/28/2025*. https://www.callofduty.com/content/dam/atvi/callofduty/esports-new/2026-cdl-programs/CDL_Challengers_2026_Season_Official_Rules.pdf
65. *Stripe Fees: Card, ACH and International Rates Listed*. https://www.consultantsinabox.com/stripe-consulting/stripe-fees
66. *FiberSurvivors: a browser survivors-like for Fiber - Applications & Ecosystem - Nervos Talk*. https://talk.nervos.org/t/fibersurvivors-a-browser-survivors-like-for-fiber/10898
67. *In-App Purchase - Apple Developer*. http://developer.apple.com/in-app-purchase
68. *App Store price tiers: price points and pricing by country*. https://appranker.net/blog/app-store-price-tiers
69. *Unlock Real Prizes | Skillz*. https://docs.skillz.com/docs/2025.0.50/unlock-real-prizes
70. *文化部关于规范网络游戏运营加强事中事后监管工作的通知*. https://www.mct.gov.cn/whzx/ggtz/201612/t20161205_695627.htm
71. *Apple ID Balance and the Minimum Price Tier*. https://balancecleaner.com/en/blog/apple-id-balance-minimum-price-tier
72. *GitHub - chrisfrank0922-creator/ckb-fiber-campaign · GitHub*. https://github.com/chrisfrank0922-creator/ckb-fiber-campaign
73. *Skillz (SKLZ) : Analysis and Insights - by Septum Capital*. https://septum.substack.com/p/skillz-sklz-analysis-and-insights
74. *Better than industry self-regulation: Compliance of mobile games with newly adopted and actively enforced loot box probability disclosure law in South Korea - ScienceDirect*. https://www.sciencedirect.com/science/article/pii/S0001691825008030
75. *Stripe Fees (December 2026): US Pricing, Examples, Waivers*. https://startupcredits.fyi/blog/stripe-fees
76. *Stripe Fees Calculator: Processing, ACH, Billing and Tax (2026)*. https://featherapi.com/features/stripe-fees
77. *FiberQuest — Wyltek Industries*. https://wyltekindustries.com/fiberquest.html
78. *App Store Price Tiers 2026: All 175 Countries · MetaRun*. https://metarun.dev/guides/app-store-price-tiers
79. *Is GamerSaloon free? – GamerSaloon*. https://gamersaloon.zendesk.com/hc/en-us/articles/13053728064539-Is-GamerSaloon-free
80. *Guideline on the Disclosure Guideline on the Disclosure Guideline on the Disclosure Guideline on the Disclosure Guideline on the Disclosure*. https://www.mcst.go.kr/servlets/eduport/front/upload/UplDownloadFile?pFileName=%E2%98%85%EC%B5%9C%EC%A2%85_(%EC%98%81%EB%AC%B8)_240322_%ED%99%95%EB%A5%A0%ED%98%95_%EC%95%84%EC%9D%B4%ED%85%9C_%EC%A0%95%EB%B3%B4%EA%B3%B5%EA%B0%9C%EA%B4%80%EB%A0%A8_%ED%95%B4%EC%84%A4%EC%84%9C_%EC%B5%9C%EC%A2%85%EB%B3%B8(%EB%88%84%EB%A6%AC%EC%A7%91).pdf&pPath=0301000000&pRealName=1711068183521.pdf
81. *Match Disputes and Appeals Workflow | Tournament Suite*. https://tournamentsuite.com/features/disputes
82. *FaceOff — 1v1 wager matches & tournaments*. https://faceoffduel.com/
83. *NA Challengers Matchfixing Allegations | Riot Games Competitive Operations*. https://competitiveops.riotgames.com/en-US/news/na-challengers-matchfixing-allegations
84. *Skillz Investor Presentation Q122 5.27.22_vF*. https://s204.q4cdn.com/298427453/files/doc_presentations/2022/05/Skillz-Investor-Presentation-Q122-5.27.22_vF.pdf
85. *myelin-openstrike/README.md at main · Myelin-Labs ... - GitHub*. https://github.com/Myelin-Labs/myelin-openstrike/blob/main/README.md
86. *Dispute Resolution for Riot Games’ Esports (EMEA) | Riot Games Competitive Operations*. https://competitiveops.riotgames.com/en-US/dispute-resolution-emea
87. *TeamCKB Dev Log (Updated: Sep 16, 2026) - Infrastructure - Nervos Talk*. https://talk.nervos.org/t/teamckb-dev-log-updated-sep-16-2026/8572
88. *WarSpore · Saga | A Fully On-chain GameFi on CKB - Applications & Ecosystem - Nervos Talk*. https://talk.nervos.org/t/warspore-saga-a-fully-on-chain-gamefi-on-ckb/9754
89. *CKB Ecosystem Biweekly Update - Page 2 - Applications & Ecosystem - Nervos Talk*. https://talk.nervos.org/t/ckb-ecosystem-biweekly-update/9821?page=2
90. *GitHub - Myelin-Labs/myelin-openstrike: OpenStrike browser ...*. https://github.com/Myelin-Labs/myelin-openstrike
91. *GitHub - toastmanAu/fiberquest: Retro gaming powered by Fiber Network micropayments — first Node.js Fiber client · GitHub*. https://github.com/toastmanAu/fiberquest
92. *Run a Fiber Node | Fiber Network*. https://www.fiber.world/docs/quick-start/run-a-node
93. *GamerSaloon | Make Money Playing Video Game Tournaments Online*. https://www.gamersaloon.com/
94. *TeamCKB Dev Log (Updated: June 24, 2026) - CKB Development & Technical Discussion - Nervos Talk*. https://talk.nervos.org/t/teamckb-dev-log-updated-june-24-2026/8572
95. *Legal – Skillz*. https://www.skillz.com/legal
96. *App 内购买项目 - Apple 开发者*. https://developer.apple.com/cn/in-app-purchase
97. *Stripe fees: 2.9% + 30¢ cards, ACH 0.8% capped at $5*. https://worthd.com/tools/stripe-payments
98. *myelin-openstrike/docs/development.md at main - GitHub*. https://github.com/Myelin-Labs/myelin-openstrike/blob/main/docs/development.md
99. *Tutorial: Build a Game | Fiber Network*. https://www.fiber.world/docs/build/gaming/simple-game
100. *Pricing & Fees*. https://stripe.com/us/pricing
101. *GamerSaloon | Make Money Playing Video Game Tournaments Online*. https://www.gamersaloon.com/user/premium_membership
102. *Stripe Local Payment Methods | Pricing and Fees*. https://stripe.com/pricing/local-payment-methods
103. *Stripe Fees & Pricing 2026: How Much Stripe Charges (2.9% + 30¢ US) | Plain Sheet Co*. https://plainsheetco.com/guides/how-much-are-stripe-fees
104. *Service fees - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/112622
105. *Bundles (Steamworks Documentation)*. https://partner.steamgames.com/doc/store/application/bundles
106. *Gone in 60ms: Fiber Network Infrastructure Hackathon Results - Infrastructure - Nervos Talk*. https://talk.nervos.org/t/gone-in-60ms-fiber-network-infrastructure-hackathon-results/10671
107. *Terms of Service | DuelX*. https://playduelx.com/terms
108. *Statutes of the Republic of Korea*. https://elaw.klri.re.kr/eng_service/lawViewContent.do?hseq=69946
109. *GamerSaloon Review: Legit Cash Games or Too Risky?*. https://paidfromsurveys.com/gamersaloon-review
110. *A Universal Turn-Based Competition Framework Based on Fiber - Infrastructure - Nervos Talk*. https://talk.nervos.org/t/a-universal-turn-based-competition-framework-based-on-fiber/9925
111. *Apple announces biggest upgrade to App Store pricing, adding 700 new price points - Apple*. https://www.apple.com/newsroom/2022/12/apple-announces-biggest-upgrade-to-app-store-pricing-adding-700-new-price-points
112. *WarSpore · Saga | 一款运行在 CKB 上的全链游戏 - Applications & Ecosystem - Nervos Talk*. https://talk.nervos.org/t/warspore-saga-ckb/9753
113. *GitHub - nervosnetwork/fiber: A scalable, privacy-by-default payment & swap network · GitHub*. https://github.com/nervosnetwork/fiber
114. *UTXOPlay - A Community-led Future: Looking for Co-founders - Applications & Ecosystem - Nervos Talk*. https://talk.nervos.org/t/utxoplay-a-community-led-future-looking-for-co-founders/11423
115. *Apple announces biggest upgrade to App Store pricing, adding 700 new price points - Latest News - Apple Developer*. https://developer.apple.com/news?id=qzex35ch
116. *What are the fees? – GamerSaloon*. https://gamersaloon.zendesk.com/hc/en-us/articles/7218745318171-What-are-the-fees
117. *How to price an app: a step-by-step guide (2026)*. https://trystorewatch.com/blog/how-to-price-an-app
118. *What Does Stripe Charge US Businesses? Every Fee in 2026 | ChosePayments*. https://chosepayments.com/insights/what-does-stripe-charge-us-businesses
119. *2025 - Riot Games Esports - Global Code of Conduct _ English*. https://cmsassets.rgpub.io/sanity/files/dsfx7636/news/83a85618d1520a2f7b22ddf265b51bfbf843b7c2.pdf
120. *Pulse 13 | Fiber Network*. https://www.fiber.world/blog/pulse/issue_13
121. *Pay Lightning with Fiber: a self-hosted Cross-Chain Hub anyone can run - Applications & Ecosystem - Nervos Talk*. https://talk.nervos.org/t/pay-lightning-with-fiber-a-self-hosted-cross-chain-hub-anyone-can-run/10599
122. *3월 22일부터 ‘확률형 아이템 정보’ 투명하게 공개된다*. https://www.mcst.go.kr/servlets/eduport/front/upload/UplDownloadFile?pFileName=(0102)%EB%AC%B8%EC%B2%B4%EB%B6%80%EB%B3%B4%EB%8F%84%EC%9E%90%EB%A3%8C-%EA%B2%8C%EC%9E%84%EC%82%B0%EC%97%85%EB%B2%95_%EC%8B%9C%ED%96%89%EB%A0%B9_%EA%B0%9C%EC%A0%95%EC%95%88_%EA%B5%AD%EB%AC%B4%ED%9A%8C%EC%9D%98_%ED%86%B5%EA%B3%BC.pdf&pPath=0302000000&pRealName=20240105093223674915490783_PRESS20240105093223311675.pdf
123. *Is Gamer Saloon Legit? Terms Checked, Plus Sites Like Gamer Saloon*. https://www.gamercraft.com/blog-posts/gamer-saloon-alternative
124. *UTXOPlay · CKBdapps*. https://ckbdapps.com/en/projects/utxoplay
125. *Set up your app's prices - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/6334373?hl=en
126. *Steam net revenue and Valve's revenue share · SteamStats*. https://steamstats.io/learn/steam-net-revenue
127. *Apply for Apple and Google's 15% commission programs | Kajabi Help Center*. https://help.kajabi.com/en/articles/17175453-apply-for-apple-and-google-s-15-commission-programs
128. *Steam Revenue Share: 70/30, 75/25 and 80/20 Tiers Explained*. https://www.itechguides.com/when-does-steam-take-less-a-developers-guide-to-the-revenue-tiers
129. *Steam Revenue Share Tiers: 70/30, 75/25 and 80/20 Explained*. https://sekin.in/how-steams-70-75-and-80-developer-shares-apply
130. *Google Play Pricing by Country: Set IAP Prices (2026)*. https://pricepush.app/blog/google-play-iap-pricing-by-country
131. *App Store Small Business Program: 15% commission*. https://pricingmanager.app/app-store-small-business-program
132. *App Store and Google Play commission rates in 2026 · Uptika*. https://uptika.app/en/guides/app-store-google-play-commission
133. *App Store and Google Play Pricing: Tiers, Tax and Payouts · AppWinners*. https://appwinners.eu/guides/app-store-commission-and-pricing
134. *Steam Revenue Calculator: gross to net (2026) | Jumbo Jelly*. https://jumbojelly.com/tools/steam-revenue-calculator
135. *Steam Fees for Developers: Revenue Share and Payouts*. https://www.trapster.gg/blog/steam-fees-for-developers
136. *Increased price limit - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/16247119
137. *What Apple charges developers in the US, EU, Japan and elsewhere*. https://applescoop.org/story/what-apple-charges-developers-app-store-fees-us-eu-japan-by-region
138. *Set up your app's prices - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/6334373?hl=en&ref_topic=6075663
139. *How much does Steam take? 30%, 25% or 20% | Game Stats AI*. https://gamestats.ai/blog/how-much-does-steam-take
140. *App Store Small Business Program - Apple Developer*. https://developer.apple.com/app-store/small-business-program
141. *App Store and Google Play Fees Explained | Creahive*. https://www.creahive.com/guides/app-store-fees-and-small-business-programs
142. *Android Developers Blog: Sub-dollar pricing expansion in 20 markets*. https://android-developers.googleblog.com/2021/03/sub-dollar-pricing-expansion-in-20.html
143. *Supported locations for distribution to Google Play users - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/10532353?hl=en
144. *Reporting and Payments FAQ (Steamworks Documentation)*. https://partner.steamgames.com/doc/finance/payments_salesreporting/faq?l=english&language=english
145. *How Much Does Steam Take? The 30% Cut, Explained | GamaCharts*. https://gamacharts.com/blog/how-much-does-steam-take
146. *Apple Small Business Program: How to Pay 15% Instead of 30%*. https://www.appypie.com/blog/apple-small-business-program
147. *The Fiber Network AMA Recap - Infrastructure - Nervos Talk*. https://talk.nervos.org/t/the-fiber-network-ama-recap/10294
148. *Set up your app's prices - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/6334373?hl=en-IN
149. *Set up your app's prices - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/6334373?hl=en&_=07112026
150. *Reporting and Payments FAQ (Steamworks Documentation)*. https://partner.steamgames.com/doc/finance/payments_salesreporting/faq
151. *App Store fees 2026: commission, EU terms, US links*. https://pockethow.org/dev/app-store-fees-small-business-external-links
152. *文化部关于规范网络游戏运营加强事中事后监管工作的通知（2017年5月1日起施行） - - 中国知识产权网*. http://www.cnipr.com/sj/zc/zcfb/201707/t20170718_209949.html
153. *Korea Loot Box Rules: Probability Precision and Pity Systems*. https://koreagameagent.com/blog/korea-loot-box-compliance-probability-precision-change-notices-and-pity-systems
154. *In-app purchase prices on Google Play: visible range, current limits, and what you should know before paying*. https://en.androidayuda.com/the-price-of-app-purchases-is-already-shown-in-google-play
155. *Korea Loot-Box Disclosure requirements for apps in South Korea, 2026 | Magist*. https://clearlaunch.dev/regulations/korea-gipa-probability-disclosure
156. *Fiber node · CKB KeyWay docs*. https://docs.ckbkeyway.dev/fiber-node
157. *Steam’s Revenue Share: How Much Valve Keeps and Developers Get*. https://blog.rottenwifi.com/how-steam-makes-money-and-shares-revenue-with-game-developers
158. *How Steam pays game developers (2026): payouts, timing and tax*. https://getpaidatlas.com/guides/steam-developer-payouts
159. *Ministry of Culture Notice Regarding Strengthening Regulation Online Gaming Operations*. https://www.chinalawtranslate.com/en/ministry-of-culture-notice-regarding-strengthening-regulation-online-gaming-operations
160. *Create in-app products and promotions | Other Play guides | Android Developers*. https://developer.android.com/guide/playpoints/create-products
161. *Chinese law will force game makers to reveal loot box drop rates | PC Gamer*. https://www.pcgamer.com/chinese-law-will-force-game-makers-to-reveal-loot-box-drop-rates/
162. *국가법령정보센터 | 조문정보*. https://law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1032690373
163. *Fiber Network: An Open Payment Network for the Digital Economy*. https://www.nervos.org/knowledge-base/fiber_network
164. *News - Adjustments to the Taiwan storefront of the App Store on iOS and iPadOS - Apple Developer*. https://developer.apple.com/news?id=w9mxlhek
165. *Set up your app's prices - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/6334373?hl=en-GB&ref_topic=7071529
166. *How the App Store Small Business Program Works: 15% Up to 1 Million USD in Proceeds | OneManOnly*. https://onemanonly.com/posts/how-app-store-small-business-program-works
167. *Schedule 2 and 3*. https://developer.apple.com/support/downloads/terms/schedules/Schedule-2-and-3-English.pdf
168. *China forces devs to reveal loot box drop rates in game | GamesIndustry.biz*. https://www.gamesindustry.biz/china-forces-devs-to-reveal-loot-box-drop-rates-in-game
169. *App Store Small Business Program - Apple Developer*. https://developers.apple.com/app-store/small-business-program
170. *Steam Revenue Share Explained: 70/30, 75/25 and 80/20 Tiers*. https://freedom251.com/steam-revenue-sharing-what-developers-actually-earn-at-each-tier/
171. [[DIS] Fiber Desktop v1 ground-up rebuild and launch — fnn desktop app - #19 by ebubedev - CKB Community Fund DAO - Nervos Talk](https://talk.nervos.org/t/dis-fiber-desktop-v1-ground-up-rebuild-and-launch-fnn-desktop-app/10317/19)
172. *What is Fiber Network? | Fiber Network*. https://www.fiber.world/docs
173. *Steam Revenue Share: 70/30, 75/25, and 80/20 Explained*. https://vgkami.com/steam-revenue-share-explained-thresholds-payouts-and-dlc-rules
174. *Game industry promotion act was amended to expand regulation of random items - Lexology*. https://www.lexology.com/library/detail.aspx?g=614e2a6c-5904-4c7e-b2b7-6385926c29df
175. *Business Models and Monetization - App Store - Apple Developer*. https://developer.apple.com/app-store/business-models
176. *Game Payment Patterns | Fiber Network*. https://www.fiber.world/docs/build/gaming/payment-patterns
177. *文化部关于规范网络游戏运营加强事中事后监管工作的通知_中央网络安全和信息化委员会办公室*. http://www.cac.gov.cn/2016-12/06/c_1120060575.htm
178. *Verifying game results | Stake Help Center*. https://help.stake.us/en/articles/7918826-verifying-game-results
179. [[DIS] Fiber Link: A CKB Fiber-based Pay Layer (Tipping & Micropayments) for Communities - #30 by Akane - CKB Community Fund DAO - Nervos Talk](https://talk.nervos.org/t/dis-fiber-link-a-ckb-fiber-based-pay-layer-tipping-micropayments-for-communities/9845/30)
180. *Ministry of Culture Notice Regarding Strengthening Regulation Online Gaming Operations*. https://www.chinalawtranslate.com/en/ministry-of-culture-notice-regarding-strengthening-regulation-online-gaming-operations?action=genpdf&id=6736
181. *文化部关于规范网络游戏运营加强事中事后监管工作的通知*. https://zwgk.mct.gov.cn/zfxxgkml/scgl/202012/t20201206_918193.html
182. *What is Fiber Network?*. https://docs.fiber.world/docs
183. *文化部关于规范网络游戏运营加强事中事后监管工作的通知_政策文件_首都之窗_北京市人民政府门户网站*. https://www.beijing.gov.cn/zhengce/zhengcefagui/201905/t20190522_59827.html
184. *Membership Details - Apple Developer Program - Apple Developer*. https://developer.apple.com/programs/whats-included
185. *文化部关于规范网络游戏运营加强事中事后监管工作的通知*. https://www.mct.gov.cn/whzx/bnsj/whscs/201612/t20161205_751970.html
186. *국가법령정보센터 | 조문정보*. https://www.law.go.kr/LSW//lsLinkCommonInfo.do?ancYnChk&chrClsCd=010202&lsJoLnkSeq=1025570671
187. *文化部新规：随机抽取道具需公布中奖率-新浪电竞_电竞赛事_直播报道_新浪电子竞技*. https://dj.sina.com.cn/article/fxyiayq2507487.shtml
188. *How Much Does Steam Take? Valve's Cut Explained (30%, 25%, 20%) | StoreCheck*. https://www.steampagechecker.com/blog/how-much-does-steam-take
189. *Gaming Law 2024*. https://chambers.com/downloads/gpg/952/034_south_korea.pdf
190. *FiberFlow — self-hosted merchant payments for Fiber (try the live demo) - Applications & Ecosystem - Nervos Talk*. https://talk.nervos.org/t/fiberflow-self-hosted-merchant-payments-for-fiber-try-the-live-demo/10574
191. *국가법령정보센터 | 조문정보*. https://www.law.go.kr/LSW/lsLinkCommonInfo.do?ancYnChk&chrClsCd=010202&lsJoLnkSeq=1025570633
192. *Apple Small Business Program: 15% vs 30%, How to Join*. https://trystorewatch.com/blog/app-store-small-business-program
193. *解读公布抽取概率新政:投诉量或直线上升 | 游戏大观 | GameLook.com.cn*. http://www.gamelook.com.cn/2016/12/274655
194. *Valve: Steam 30% Revenue Split & Payouts - 16IDC*. http://www.16idc.com/en-us/provider-detail/valve
195. *关于规范网络游戏运营加强事中事后监管工作的通知*. https://www.ahdhf.com/law/wl/3134.html
196. *Google Play vs App Store Pricing: 10 Real Differences*. https://pricepush.app/blog/google-play-vs-app-store-pricing
197. *文化部關於規范網絡游戲運營加強事中事後監管工作的通知*. https://www.mct.gov.cn/gtb/index.jsp?url=https%3A%2F%2Fwww.mct.gov.cn%2Fwhzx%2Fbnsj%2Fwhscs%2F201612%2Ft20161205_751970.html
198. *Tutorial: Open a Fiber Channel and Send a Payment | Fiber Network*. https://www.fiber.world/docs/build/open-channel-payment
199. *文化部发布《文化部关于规范网络游戏运营加强事中事后监管工作的通知》 _ 游民星空 GamerSky.com*. https://ol.gamersky.com/news/201612/843530.shtml
200. *Gacha odds disclosure: what app stores, the FTC, Korea and China require — Kale Pasch*. https://www.kalepasch.com/writing/apparently-law/gacha-odds-disclosure-what-app-stores-and-foreign-law-require
201. *docs.stripe.com*. https://docs.stripe.com/currencies?presentment-currency=IE
202. *Create a charge*. https://docs.stripe.com/api/charges/create?__prclt=GJ5tCTvw&lang=java
203. *Error - Stripe Minimum Payment Amount - PayForm*. https://payform.net/docs/error-stripe-minimum-payment-amount
204. [[DIS] WarSpore · Saga — A Fully On-Chain Card Game for CKB & BTC - CKB Community Fund DAO - Nervos Talk](https://talk.nervos.org/t/dis-warspore-saga-a-fully-on-chain-card-game-for-ckb-btc/10100)
205. *Set up your app's prices - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/138412
206. *docs.stripe.com*. https://docs.stripe.com/api/charges/create?api-version=2026-02-25.preview
207. *stripe-ruby/lib/stripe/resources/charge.rb at master · stripe/stripe-ruby · GitHub*. https://github.com/stripe/stripe-ruby/blob/master/lib/stripe/resources/charge.rb
208. *What is the smallest amount Stripe can charge? | Collect for Stripe*. https://collectforstripe.com/faq/stripe/what-is-the-smallest-amount-stripe-can-charge/
209. *Provable Fairness | Stake Help Center*. https://help.stake.us/en/articles/7891166-provable-fairness
210. *Transaction amount limit in Stripe*. https://www.chargebee.com/docs/payments/2.0/kb/billing/transaction-amount-limit-in-stripe
211. *Spark Program | WarSpore · Saga - Spark Program - Nervos Talk*. https://talk.nervos.org/t/spark-program-warspore-saga/9700
212. *docs.stripe.com*. https://docs.stripe.com/api/charges/create?__%20hsfp=2232676623&lang=dotnet
213. *sklz-20251231*. https://www.sec.gov/Archives/edgar/data/1801661/000180166126000020/sklz-20251231.htm
214. *Supported currencies | Stripe Documentation*. https://docs.stripe.com/currencies
215. *payment gateway - How to charge less than 0.5 USD using Stripe - Stack Overflow*. https://stackoverflow.com/questions/71948933/how-to-charge-less-than-0-5-usd-using-stripe
216. [[DIS] WarSpore · Saga — A Fully On-Chain Card Game for CKB & BTC - CKB Community Fund DAO - Nervos Talk](https://talk-staging.nervos.org/t/dis-warspore-saga-a-fully-on-chain-card-game-for-ckb-btc/10100)
217. *Run price experiments to optimize in-app product prices - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/13343030?hl=en&ref_topic=3452890
218. *Provably Fair Implementation - Stake.us*. https://stake.us/provably-fair/implementation
219. *Set Up Stripe - EverShop*. https://evershop.io/docs/user-guide/payments/stripe
220. *applications - Is there a minimum app price at app stores? - Android Enthusiasts Stack Exchange*. https://android.stackexchange.com/questions/7997/is-there-a-minimum-app-price-at-app-stores
221. *Create a charge*. https://docs.stripe.com/api/charges/create
222. *Run price experiments to optimize one-time product prices - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/13343030?hl=en
223. *Set up your app's prices - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/6334373?visit_id=639247560142207698-2580059001&hl=en&rd=1
224. *Reddit - The heart of the internet*. https://www.reddit.com/r/NervosNetwork/comments/1qwgdkp/the_ckb_ecosystem_biweekly
225. *google play - Android In App Billing Minimum Price - Stack Overflow*. https://stackoverflow.com/questions/6878604/android-in-app-billing-minimum-price
226. *android - Setting up sale on Google Play with price below 0.99 USD - Stack Overflow*. https://stackoverflow.com/questions/23055729/setting-up-sale-on-google-play-with-price-below-0-99-usd
227. *What credit card types does Stripe support, and what are the minimum charge amounts? | Mariana Tek Knowledge Base*. https://support.marianatek.com/en/articles/4596988-what-credit-card-types-does-stripe-support-and-what-are-the-minimum-charge-amounts
228. *Google Play Store's new higher limit means you can now pay up to $1,000 for an app | ZDNET*. https://www.zdnet.com/article/google-play-stores-new-higher-limit-means-you-can-now-pay-up-to-1000-for-an-app
229. *Create in-app products and promotions | Other Play guides | Android Developers*. https://android-dot-devsite-v2-prod.appspot.com/guide/playpoints/create-products
230. *Android Developers Blog: Minimum purchase price for apps and in-app products reduced on Google Play*. https://android-developers.googleblog.com/2015/11/minimum-purchase-price-for-apps-and-in.html
231. *Stripe Minimum Payout: Amounts and Release Rules*. https://payouts.com/resources/minimum-payout-stripe
232. *Set up your app's prices - Play Console Help*. https://support.google.com/googleplay/android-developer/answer/6334373?hl=en&ref_topic=7071529
233. *Show Me the Use Case: Fiber Network Product Hackathon announcement! - #10 by neon.bit - Announcements & Meta - Nervos Talk*. https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371/10
234. *Pegasus Overview*. http://docs.saga.xyz/
235. *New DAO Proposal | WarSpore · Saga Fully on-chain Roguelike ...*. https://x.com/CkbDaoUpdates/status/2033815906586181711
236. *The Charge object | Stripe API Reference*. https://docs.stripe.com/api/charges/object
237. *Show Me the Use Case: Fiber Network Product Hackathon | HackList*. https://hacklist.io/hackathon/201b6216-59c8-4a59-9c02-9540774285a6
238. *Blockchain treasury funding: how on-chain votes pay builders*. https://web3grant.com/guides/blockchain-treasury-funding
239. *CKB Community Fund DAO*. https://dao.ckb.community/
240. *One Fiber LSP, 11,496 channels - Infrastructure - Nervos Talk*. https://talk.nervos.org/t/one-fiber-lsp-11-496-channels/11068
241. *VALORANT: Riot Concludes Investigation into NA VALORANT Match-Fixing Allegations | Sheep Esports*. https://www.sheepesports.com/en/articles/valorant-riot-concludes-investigation-into-na-valorant-match-fixing-allegations/en
242. *DAO Proposal Progress Update (Discussion Phase) Project ...*. https://x.com/CkbDaoUpdates/status/2035304078537093147
243. *Hybrid cryptographic and AI frameworks for cheat detection in online games | Discover Artificial Intelligence | Springer Nature Link*. https://link.springer.com/article/10.1007/s44163-025-00715-w
244. *WarSpore · Saga 的 Spark 复盘报告 | Notion*. https://www.notion.so/WarSpore-Saga-Spark-309c0b9c98708043bbfac5df3616f434
245. *Riot Games concludes VALORANT match-fixing investigation*. https://sigma.world/news/riot-games-concludes-valorant-match-fixing-investigation/
246. *Projects Built on Fiber | Fiber Network*. https://www.fiber.world/showcase
247. *Riot Games shares investigation results after Tier 2 NA VALORANT match-fixing accusations*. https://esportsinsider.com/2025/07/riot-games-responds-match-fixing-tier-2-valorant
248. *CKB Explorer*. https://testnet.explorer.nervos.org/
249. *Pulse 11 | Fiber Network*. https://www.fiber.world/blog/pulse/issue_11
250. *CKB Eco Fund | 星火计划 WarSpore · Saga 项目公示 - Spark Program - Nervos Talk*. https://talk.nervos.org/t/ckb-eco-fund-warspore-saga/9699
251. *How Anti-Cheat Software Detects Cheats*. https://cheatsmatch.com/guides/how-anti-cheat-works
252. *Riot's Approach to Anti-Cheat | Riot Games*. https://technology.riotgames.com/news/riots-approach-anti-cheat
253. *Pulse 03 | Fiber Network*. https://www.fiber.world/blog/pulse/issue-03
254. *Team BONK | Riot Games Competitive Operations*. https://competitiveops.riotgames.com/en-US/rulings/team-bonk
255. *Riot's Approach to Anti-Cheat | Riot Games*. https://www.riotgames.com/en/news/riots-approach-anti-cheat
256. *Server-Authoritative Anti-Cheat: What Your Server Must Validate*. https://crux.supercraft.host/blog/server-authoritative-anti-cheat-backend
257. *US20260393720A1 - SYSTEMS, PROCESSES, AND METHODS FOR VALIDATION OF CLIENT-AUTHORITATIVE GAMES*. https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/20260393720
258. *Synopticon: Consensus-Based Cheating Detection System for Competitive Games*. https://arxiv.org/html/2511.10992v2
259. *Fiber Network · CKBdapps*. https://ckbdapps.com/en/projects/fiber
260. *Riot Closes Investigation Into NA VALORANT Match Fixing Scandal Having Found 'no Evidence' Of Misconduct - Hotspawn*. https://www.hotspawn.com/valorant/news/valorant-match-fixing-investigation-closed
