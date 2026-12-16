# Ship a Truthful Cross-Border Payment Demo

## Executive insights

- **Ship The Demo, Not A Remittance Service**: The supplied system is already a user-facing CKB devnet workflow, but its Fiber hold invoice uses test funds and the buyer releases payment after checking the capsule. Ship that as a document-gated invoice demo, not as live cross-border settlement.
- **Latest Retail Benchmark**: The newest World Bank Remittance Prices Worldwide quarter identified is Q3 2025; the global average was 6.36%, or about USD 12.72 on a USD 200 transfer by arithmetic [28] [12]. Use this only as a consumer-remittance benchmark.
- **Retail And B2B Costs Diverge**: The World Bank's February 2026 Western Balkans B2B report shows 2025 fees of 0.27%-0.46% for EUR 5,000 transfers across its covered corridors, but its measure excludes FX margins and is not a global SME rate [1] [1] [1]. Do not compare it directly with retail all-in remittance cost.
- **Provider Price Dispersion Is Material**: In Q3 2025 the World Bank showed a 9.39 percentage-point low-to-high spread for Singapore-to-Thailand remittances, 17.11 points for US-to-Mexico, and 3.67 points for US-to-India [55] [55] [27] [27] [26] [26]. A corridor average is not a quote for a B2B buyer.
- **Document Defects Have A Real Cost**: An ICC Banking Commission briefing dated 27 June 2022 estimated 65%-80% of documentary-credit documents are refused at first presentation; bank schedules add discrepancy fees such as S$100 at UOB Singapore and S$120 at BEA Singapore [48]. Treat the ICC figure as a dated estimate, not a current measured rate.
- **A Partner Is A Regulatory Gate, Not A Logo**: Singapore's Payment Services Act includes cross-border money transfer, and MAS includes facilitation even when money is not received in Singapore. Thailand's designated-service rules also cover domestic or cross-border electronic money transfer [39] [39].
- **The Incumbent Pattern Is Mixed**: Contour, Marco Polo and we.trade stopped after funding problems, while Bolero, Komgo and Traydstream have acquisition or production evidence [33] [37]. Build for a named buyer and bank workflow, not a generic network effect.
- **Document AI Does Not Equal Payment Authority**: Traydstream documents automated checking in production but also says human confirmation remains necessary; its materials do not say its software releases payment. Describe the product as a consistency check plus buyer-controlled release.
- **The Honest Corridor Is Singapore-To-Thailand**: Singapore and Thailand have a live digital trade-document precedent: an ExxonMobil liquid-chemical shipment used a TradeTrust-enabled electronic bill of lading in 2023 [44]. Use that corridor as a follow-on pilot hypothesis, not proof that Fiber has a fiat route.

## 1. Cost And Failure Data: Keep Retail, B2B And LC Measures Separate

### Remittance benchmarks and corridor spreads

The World Bank RPW page describes relatively small consumer remittances. Its latest identified report is Q3 2025; the global average was 6.36%. At the standard USD 200 illustration, that is approximately USD 12.72 (6.36% multiplied by USD 200), not a separate quoted fee [28] [28] [12]. RPW total cost includes the sender fee and exchange-rate margin [55].

| Corridor, Q3 2025 | World Bank average | Low-to-high provider total cost | Difference between endpoints |
|---|---:|---:|---:|
| Singapore to Thailand | SGD 11.67, or 4.49%; the page does not identify this as a USD 200 principal | 1.01%-10.40% | 9.39 percentage points |
| United States to Mexico | USD 9.07, or 4.54%, on USD 200 | USD 0.77 (0.39%) to USD 35.00 (17.50%) | USD 34.23, or 17.11 percentage points |
| United States to India | USD 7.35, or 3.68%, on USD 200 | USD 1.51 (0.76%) to USD 8.86 (4.43%) | USD 7.35, or 3.67 percentage points |

Sources: Singapore-Thailand [55] [55] [55] [55]; US-Mexico [27] [27] [27] [27] [27] [27]; US-India [26] [26] [26] [26] [26] [26] [26]. Endpoint differences are arithmetic from the cited displayed values.

These are consumer-remittance price observations, not trade finance quotes. The Singapore-Thailand page reports an average amount and percentage but does not establish a USD 200 transfer, so do not convert that line into a USD 200 claim [55] [55].

### The latest located SME/B2B benchmark

The World Bank's third edition of its Western Balkans B2B report is dated February 2026. It covers intra-Western Balkans, Western Balkans-to-EU and EU-to-Western Balkans payments, drawing on 69 banks [1] [1] [1]. Its reported bank-transfer fee metric excludes FX margins and other charges, so it is narrower than RPW's all-in remittance measure [1].

| Transfer value and corridor | 2024 average fee | 2025 average fee |
|---|---:|---:|
| EUR 5,000, Western Balkans to EU | 0.58% | 0.27% |
| EUR 5,000, EU to Western Balkans | 0.67% | 0.43% |
| EUR 5,000, intra-Western Balkans | 0.58% | 0.46% |
| EUR 20,000, Western Balkans to EU | 0.38% | 0.17% |
| EUR 20,000, EU to Western Balkans | 0.31% | 0.18% |
| EUR 20,000, intra-Western Balkans | 0.58% | 0.43% |

All table values are from the report's 2024-to-2025 comparison [1]. The report also says SEPA-operational corridors averaged 0.08% for EUR 5,000 and 0.02% for EUR 20,000 in 2025 [1]. This is useful evidence that B2B pricing depends on route and payment infrastructure; it is not a Singapore-Thailand price forecast.

### Documentary-credit failure and bank discrepancy fees

The ICC Banking Commission's Technical Advisory Briefing No. 3, dated 27 June 2022, estimates that 65%-80% of documentary-credit documents are refused on first presentation. The briefing calls this an estimate. It should not be presented as a 2026 survey result or as a payment-default rate.

| Bank tariff located | Documentary-credit discrepancy charge | Date qualification |
|---|---:|---|
| UOB Singapore | S$100 flat for import LCs | No effective date visible in the excerpt |
| DBS Singapore | Standard: US$80 or S$110; EFS: US$95 or S$130 | Schedule excerpt [47] |
| Bank of East Asia Singapore | S$120 | Information updated as at October 2025 [48] |
| UOB Malaysia | RM100 for RM-denominated LCs; USD 75 or equivalent for foreign-currency LCs | Schedule excerpt |

Takeaway: the operational case is plausible - document mismatches are expensive and prices vary - but consumer remittance spreads, B2B transfer fees and LC discrepancy charges are different products and should not be added together as one market-cost statistic.

## 2. Regulatory Floor: Singapore-To-Thailand Needs Licensed Payment Principals

In Singapore, section 5(1) of the Payment Services Act says a person must not carry on a business providing a payment service without the appropriate licence, and the First Schedule includes cross-border money transfer. MAS defines the service to include facilitating remittance between entities in different countries even when funds are not accepted or received in Singapore. A no-custody design therefore does not, by itself, establish that a startup is outside the licensing perimeter.

Thailand's Ministry of Finance designated-payment-services notice, Article 2.4, covers electronic transfer between a sender's and receiver's bank accounts or remittance without bank accounts, whether domestic or cross-border; Article 2 designates the service for licensing [39] [39]. For a real Singapore-to-Thailand route, the relevant authorization must be confirmed on both sides, and the startup's exact role needs jurisdiction-specific counsel. The existence of a licensed partner does not automatically answer whether a technology provider that facilitates the transaction also needs authorization.

**Practical role split for counsel and partner approval:** make a Singapore-licensed cross-border money-transfer provider and a Thai-authorized bank or transfer provider the principals for customer funds, FX, compliance screening, transfer execution and beneficiary payout. Keep the startup to document intake, off-chain extraction, a signed result capsule and the user interface. This is a proposed allocation, not a conclusion that a licence can be rented. MAS's outsourcing guidance for financial institutions other than banks took effect on 11 December 2024 and was last revised on 24 January 2025; the regulated partner should determine what controls and approvals apply to any outsourced software work [49] [49].

For the hackathon, the regulated flow should be explicitly mocked. Do not imply that a Fiber testnet channel is a bank remittance, FX service, or legally approved escrow arrangement.

## 3. What Six Trade Platforms Show: Funding Matters, But Not All Failed

| Platform | Outcome and date | What it got right, and what the record suggests |
|---|---|---|
| Contour | Announced permanent discontinuation effective 30 November 2023 after its bank shareholders could not provide enough funding. | It digitized LC workflows: Citi India reported an LC presentation completed in three hours rather than the usual 5-10 days in April 2023 [51]. Strong transaction-level utility did not guarantee durable funding. |
| Marco Polo / TradeIX | Irish High Court provisional liquidators were appointed in February 2023; reporting cited EUR 5.2 million in debts and failure to obtain a last-minute cash injection [35] [35]. | Launched in September 2017 on Corda for open-account trade finance and involved more than 30 banks, but reporting described slow progress. The challenge was converting a broad consortium into a self-funding operating business. |
| we.trade | Closed in June 2022 after failing to secure further investment; a shareholder memo said it was forced to discontinue activity [33]. | Its SME open-account workflow connected order, shipment visibility and payment through banks; UniCredit and KBC used it for a tinplate transaction. It showed a concrete use case, but the planned scale-up was not evidence of sustained adoption. |
| Bolero | Sold to WiseTech Global on 11 July 2022 [37]. | Its eBL and digital-document capability continued through WiseTech's Galileo platform; a WiseTech release describes Evergreen Line eBLs being made available there [52]. This is an acquisition/continuity story, not a shutdown. |
| Komgo | Announced acquisition of GlobalTrade Corporation on 1 December 2022. | A December 2026 Everllence go-live says its GTK system manages guarantees, export LCs and documentary collections from request and approval through closure. This is evidence for integrated workflows, not an automated payment-release claim. |
| Traydstream | The sources reviewed do not document an insolvency or acquisition; they document a multi-year full-production mandate at FBNBank UK. | The bank said LC processing and scrutiny time fell by almost half. Its own product information still requires human confirmation and oversight. |

Two contrasts matter. Contour and we.trade had recognizable transaction-level workflows, and Marco Polo had a large bank network, yet funding discontinuities closed or impaired them [33]. These facts do not prove that their products failed technically; they show that useful document and payment workflows are not enough without durable funding, customer ownership and a revenue model.

Bolero, Komgo and Traydstream show another path: embed document exchange or scrutiny into logistics, bank and corporate processes already in use. For this team, the lesson is to start with one payer, one beneficiary, one document rule and one licensed payment partner, rather than launching a generic trade network.

## 4. Live Automation: Document Checking Exists; Automatic Release Is Unproven

Traydstream documents automated LC-condition checks and a live full-production implementation at FBNBank UK, where the provider says end-to-end LC processing and document scrutiny were reduced by almost half. Its product material also says human confirmation and oversight remain necessary, and its explanation of exception handling says repeatable checks are surfaced for human review. Those sources substantiate automated assistance in a production bank workflow, not autonomous settlement.

The public product documentation located here does not establish a product that releases trade funds solely because an automated document check passed. A 2021 ICC brief contains a generic reference to straight-through processing without human intervention, but it does not identify a product, conditions or a payment-release function. The honest answer is therefore: document checking is live; unattended document-triggered trade payment release is not substantiated by the cited product documentation.

That distinction maps directly to the supplied build. The provider signs a result binding a payment hash, document hash and answer, and the CKB script checks the signature and internal date arithmetic. The model still runs off-chain, and the script cannot prove that the model interpreted the source documents correctly. The buyer, not the model, releases the held Fiber payment. Call this a signed, internally checked claim with buyer-authorized settlement, not a trustless AI truth oracle.

## 5. Fiber's Actual Fit: Multi-Asset Channels, Not Fiat Corridors

Fiber describes itself as a peer-to-peer payment and swap network on Nervos CKB. Its documentation lists stablecoins, RGB++ assets issued on Bitcoin and UDT assets issued on CKB; it also describes cross-network payment and swaps across compatible channel networks, including Fiber and Lightning [14]. Fiber's stablecoin guidance recommends experiments on Testnet only. Public-node documentation lists a Mainnet section, while the supplied project context says mainnet is live.

These are asset and channel capabilities, not proof of a live bank-linked corridor. The Fiber material cited here does not document SGD or THB bank payout partners or fiat conversion. Do not call a CKB, UDT, RGB++ or stablecoin route a Singapore-to-Thailand fiat corridor. The Q3 2025 Singapore-to-Thailand RPW data is a consumer remittance benchmark, not evidence of Fiber liquidity or a trade-payment route [55] [55].

For the demo, say exactly what is verified: the provider signed this answer over this document hash for this payment, and the on-chain claim passes the stated consistency rules. Per the supplied build facts, CKB-VM has no network access, there is no TEE or zero-knowledge proof, the model is off-chain, and devnet test funds are used. A valid signature establishes attribution and integrity, not that the model read or understood the documents correctly. The Fiber invoice API also distinguishes a hold invoice, where the payment hash is set and preimage absent, from settling by saving the preimage [56] [56].

## 6. Verdict And The Narrow Follow-On Pilot

**By 18 December 2026: yes to a user-facing testnet product; no to a real regulated cross-border payment service.** The product should be named and described as a Singapore-to-Thailand B2B invoice-gate demo, not a live remittance or automatic escrow product. Keep the current single vertical: upload the contract clause and invoice, ask the due-date/amount question, show the structured answer, display the capsule and seven checks, and let the buyer settle only after the checks pass. Show both live refusal paths - tampered capsule and contradicted verdict - because they demonstrate the product's boundary as well as its happy path. The Fiber API supports the hold-invoice/settlement distinction [56] [56].

The one-page experience and video should state, before payment, that the run uses CKB devnet and test funds; the model runs off-chain; no fiat, FX, bank payout or live corridor is connected; the seller/buyer route is a scenario; and the signature does not certify semantic correctness. State any simulated parties, documents or settlement events explicitly. That is a user-facing product rather than infrastructure-only, while avoiding a false claim that regional funds move.

**Narrowest follow-on pilot:** one Singapore exporter and one Thailand importer, one low-value B2B invoice, one contract clause specifying terms, and one buyer-approved due-date/amount predicate. Route actual money through an appropriately licensed Singapore provider and Thai-authorized bank or transfer provider; let the partner own funds, FX, compliance and payout. Keep the initial software rule to the field already built: invoice date plus stated terms equals due date, with amount and verdict committed in the capsule. If commercial payment is conditional on shipment, add a TradeTrust-compatible eBL only after the partner can authenticate it and both parties agree that it is a valid trigger. The corridor is a plausible follow-on because IMDA documented a live Singapore-to-Thailand liquid-chemical shipment using an electronic bill of lading through a TradeTrust-enabled platform in 2023 [44]. That precedent proves document digitization in the lane, not payment release or an available partner for this team.

**Three facts that would change the live-product answer:**

1. A signed operating agreement with an appropriately licensed Singapore payment provider and Thai-authorized payment provider, plus written counsel/partner classification of the startup's exact role under both regimes.
2. One exporter and importer, and their payment partner, agree in writing on the exact invoice/contract predicate, whether an eBL is required, who authenticates it, the exception path and who has authority to release funds.
3. A production-ready asset and liquidity/off-ramp route, compliance and security sign-off, and an end-to-end test demonstrating how the partner executes and reconciles settlement. Fiber's current stablecoin guidance is Testnet-only, so this cannot be assumed from the demo.

## Synthesis

The cost evidence supports a document-control problem, but not a single undifferentiated payment market. Consumer remittances are measured all-in and average 6.36% globally in the latest identified Q3 2025 RPW data; the Western Balkans B2B report measures bank transfer fees for euro-denominated transactions and excludes FX margins [12] [1]. The first is useful for retail transparency, the second for B2B operational benchmarks, and neither gives a Singapore-to-Thailand SME price.

The historical cases also split by business model. Contour, Marco Polo and we.trade had useful workflows but documented funding shortfalls; Bolero, Komgo and Traydstream have evidence of integration, acquisition or production use [33] [52]. That contrast suggests the scarce resource is not another ledger primitive alone; it is a trusted buyer, a licensed money-movement principal and an accepted operating rule.

Finally, Fiber's cryptographic boundary is narrower than a bank's documentary-credit examination. It can bind a signed answer, documents and a payment condition, while an on-chain script checks the rules encoded in the capsule. It cannot prove document meaning, licensing status, goods delivery or the bank's willingness to pay. The viable trajectory is therefore: ship a transparent devnet invoice-gate product now; validate one partner-backed document workflow next; claim automated cross-border payment release only after the legal, document-authentication and settlement conditions are actually met.

## References

1. *WB6 REPORT ON B2B - 2nd Edition - 2026*. https://fastpayments.worldbank.org/sites/default/files/2026-02/WB6%20Report%20on%20B2B%20Costs_February%202026.pdf
2. *Types of Payment Services*. https://www.mas.gov.sg/regulation/payments/licensing-for-payment-service-providers/types-of-payment-services
3. *FAQ*. https://docs.fiber.so/faq
4. *Payments Service Licensing FAQs*. https://www.mas.gov.sg/contact-us/faqs/payments-faqs/payments-service-licensing-faqs
5. *Trade Finance Solutions for Exporters | Traydstream*. https://traydstream.com/for-exporters
6. *Payment Systems*. https://www.mas.gov.sg/contact-us/faqs/payments-faqs/payment-systems-faqs
7. *Bolero International partners with Traydstream to automate scrutiny and compliance checking of trade documents | Bolero*. https://www.bolero.net/resources/news/bolero-international-partners-with-traydstream-to-automate-scrutiny-and-compliance-checking-of-trade-documents
8. *What is Fiber Network?*. https://docs.fiber.world/docs
9. *International Chamber of Commerce Banking Commission Technical Advisors Briefing n°3*. https://library.iccwbo.org/content/tfb/BRIEFINGS/20220627_TA_Briefing_No3_reducing_discrepancy_rates.pdf
10. *Payment Services Act 2019 - Singapore Statutes Online*. https://sso.agc.gov.sg/Act/PSA2019?PrintType=html&ProvIds=Sc1-&ViewType=Print
11. *Supported Assets & Networks · Fiber Docs*. https://docs.fiber.so/chains
12. *Print*. https://remittanceprices.worldbank.org/sites/default/files/2026-04/RPW_main_report_and_annex_Q325.pdf
13. *International Chamber of Commerce Banking Commission Technical Advisors Briefing n°3*. https://library.iccwbo.org/content/tfb/briefings/20220627_ta_briefing_no3_reducing_discrepancy_rates.pdf
14. *What is Fiber Network? | Fiber Network*. https://www.fiber.world/docs
15. *Payment Services Act 2019 - Singapore Statutes Online*. https://sso.agc.gov.sg/Act/PSA2019?PrintType=html&ProvIds=pr5-,pr6-&ViewType=Print
16. *UCP 600 and ISBP trade rules | Traydstream*. https://traydstream.com/news/traydstreams-ai-driven-trade-solution
17. *1 Unofficial Translation This translation is for convenience of those unfamiliar with Thai language. Please refer to the Thai official*. https://www.bot.or.th/content/dam/bot/fipcs/documents/FPG/2561/EngPDF/25610082.pdf
18. *FBNUK Enhances Efficiency with Traydstream*. https://traydstream.com/fbnuk-document-checking
19. *2021 Icc Automation Issuebrief*. https://traydstream.com/wp-content/uploads/2021/06/2021_icc_automation_issuebrief.pdf
20. *From Document Checking to Business Growth: The Real Impact of TraydCheck for Banks*. https://traydstream.com/news/from-document-checking-to-business-growth-the-real-impact-of-traydcheck-for-banks
21. *Trade Finance Services Fees | UOB Business*. https://uob.com.sg/business/help-support/rates-fees/trade-finance-services.page
22. *Commercial Bank Tariffs 202 6*. https://www.business.hsbc.com.sg/-/media/media/singapore/pdfs/campaigns/hsbc-corporate-tariff-19-oct-2026.pdf
23. *แบบบันทึก*. https://www.bot.or.th/content/dam/bot/documents/th/our-services/public-handbook/fx/exchange-control-reg/outsourceandsubcontractforsfi.pdf
24. *Standard Trade Finance Tariffs*. https://www.cimb.com.sg/content/dam/cimbsg/business/documents/help-support/others/standard-trade-finance-tariffs-guide.pdf
25. *Remittance Prices Worldwide | Remittance*. https://remittanceprices.worldbank.org/corridor/US/PH
26. *Remittance Prices Worldwide | Remittance*. https://remittanceprices.worldbank.org/corridor/US/IN
27. *Remittance Prices Worldwide | Remittance*. https://remittanceprices.worldbank.org/corridor/US/MX
28. *Homepage | Remittance*. https://remittanceprices.worldbank.org/
29. *About Komgo | Trade Finance Platform & Solutions*. http://www.komgo.io/about
30. *Unofficial Translation PAYMENT SYSTEM ACT B.E 2560 (2017) HIS MAJESTY KING MAHA VAJIRALONGKORN BODINDRADEBAYAVARANGKUN Given on the 16th Day of*. https://www.bot.or.th/content/dam/bot/documents/en/laws-and-rules/laws-and-regulations/legal-department/4-payment-act/4.1%20LAW04_PaymentSystemAct.pdf
31. *KomGo acquires GTC to create the world's largest platform for digitalisation of trade finance.*. https://www.komgo.io/newsroom/gtc-acquisition
32. *05 10204 License Provision Of A Service Of Transferring Money By Electronic Means*. https://www.bot.or.th/content/dam/bot/documents/th/our-services/public-handbook/payments/english-version/05-10204-license-provision-of-a-service-of-transferring-money-by-electronic-means.pdf
33. *we.trade calls it quits after running out of cash | Global Trade Review (GTR)*. https://www.gtreview.com/news/top-stories/we-trade-calls-it-quits-after-running-out-of-cash
34. *Transfer Stablecoins | Fiber Network*. https://www.fiber.world/docs/quick-start/transfer-stablecoin
35. *Provisional liquidators appointed to software firm with €5.2m debts – The Irish Times*. https://www.irishtimes.com/business/2023/02/22/provisional-liquidators-appointed-to-software-company-with-52m-debts
36. *Marco Polo brings in liquidators as funds run dry | Global Trade Review (GTR)*. https://www.gtreview.com/news/top-stories/marco-polo-brings-in-liquidators-as-funds-run-dry/
37. *Advising Bolero on its sale to WiseTech Global*. https://www.taylorwessing.com/en/insights-and-events/news/media-centre/press-releases/2022/07/advising-bolero-on-its-sale-to-wisetech-global
38. *Releases · nervosnetwork/fiber · GitHub*. https://github.com/nervosnetwork/fiber/releases
39. *Unofficial Translation This translation is for convenience of those unfamiliar with Thai language Please refer to the Thai official version*. https://www.bot.or.th/content/dam/bot/fipcs/documents/FPG/2561/EngPDF/25610195.pdf
40. *library.iccwbo.org*. https://library.iccwbo.org/content/tfb/news/dcwn_31October2023113133.htm
41. *Application for a License to Operate as an International Money Transfer Agent - THAILAND.GO.TH*. https://thailand.go.th/issue-focus-detail/001_03_399
42. *Exclusive: Contour to shut down as bank shareholders pull funding | Global Trade Review (GTR)*. https://d2b8hn823db72v.cloudfront.net/news/top-stories/exclusive-contour-to-shut-down-as-bank-shareholders-pull-funding
43. *Network Resources | Fiber Network*. https://www.fiber.world/docs/quick-start/network-resources
44. *IMDA Partners Industry for World’s First ETR Trade | IMDA*. https://www.imda.gov.sg/resources/press-releases-factsheets-and-speeches/press-releases/2023/imda-partners-industry-to-conduct-worlds-first-live-electronic-transferable-record-cross-border-trade
45. *Trade Finance Service Fees & Pricing Guide | DBS Corporate*. https://www.dbs.com.sg/corporate/forms-and-guides/trade-finance-service-fees
46. *PRODUCT DISCLOSURE SHEET*. https://uob.com.my/assets/web-resources/business/pdf/tnc/disclosure-biz/pds-letter-of-credit-0126.pdf
47. *DBS Trade Finance Service Fees*. http://www.dbs.com.sg/sme/trade/trade-finance-service-fees
48. *Tariffs and Service Charges*. https://www.hkbea.com.sg/pdf/en/trade_finance_charges.pdf
49. *Guidelines on Outsourcing (Financial Institutions other than Banks)*. https://www.mas.gov.sg/regulation/guidelines/guidelines-on-outsourcing-financial-institutions-other-than-banks
50. *แบบบันทึก*. https://www.bot.or.th/content/dam/bot/documents/th/our-services/public-handbook/fx/exchange-control-reg/outsourceandsubcontractforbank.pdf
51. *Citi India completes first Blockchain Enabled Letter of Credit Transaction on Contour*. https://www.citigroup.com/global/news/press-release/2023/citi-india-completes-first-blockchain-enabled-letter-of-credit-transaction-on-contour
52. *Evergreen Line eBLs reach more trade participants through WiseTech Global’s Bolero Galileo platform | WiseTech Global*. https://www.wisetechglobal.com/news/evergreen-line-ebls-reach-more-trade-participants-through-wisetech-global-s-bolero-galileo-platform
53. *Everllence goes live on Komgo's GTK as its global multi-bank trade finance platform*. https://komgo.io/newsroom/everllence-goes-live-on-komgos-gtk-as-its-global-multi-bank-trade-finance-platform
54. *Banks start using we.trade blockchain platform for open account trade finance | Global Trade Review (GTR)*. https://www.gtreview.com/news/digital-trade/banks-start-using-we-trade-blockchain-platform-for-open-account-trade-finance
55. *Remittance Prices Worldwide | Remittance*. https://remittanceprices.worldbank.org/corridor/SG/TH
56. *Module `Invoice` | Fiber Network*. https://www.fiber.world/docs/api-reference/payments/invoice
