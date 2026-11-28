# SponsorOS · NEXUS Delhi NCR sponsorship growth

RISA Labs Growth APM assignment, **Challenge B: maximise sponsorship cash collected before the festival.**

| Deliverable | Where |
|---|---|
| 3-slide strategy PDF | [`slides/NEXUS_Delhi_Sponsorship_Strategy.pdf`](slides/NEXUS_Delhi_Sponsorship_Strategy.pdf) (source: `slides/slides.html`) |
| Working product (dashboard, campaign/task management, AI analyst) | **https://claude.ai/artifact/1R2onCqMvYy4QrGTEycAKR** (hosted). Self-host: see [Setup](#setup) |
| This README | research, assumptions, calculations, setup, tests, limitations |

---

## 1. Executive summary

* **Host city: Delhi**, with sponsors drawn from New Delhi, Gurugram and Noida. **North Star:** cleared sponsorship cash received before opening day, net of refunds, excluding GST. Barter, unpaid invoices, stall rent and post-event cash are tracked separately and never counted.
* **Base target: ₹28.42L. Stretch: ₹45.30L.** Base is 600 prospects → 230 conversations → 115 proposals → 36 signed → ₹36.0L contracted → ₹28.42L cash before opening (78.9% realisation).
* **Evidence:** in the supplied CampusFest 2025 dataset, **all 24 confirmed partnerships came from warm introductions or inbound forms**. Cold email and LinkedIn produced 322 attempts to 141 brands and 33 opportunities, but **zero** confirmations. That evidence ranks warm, outcome-priced selling first and cold outreach last.
* **Five ranked bets** add ₹16.88L: outcome packages + warm intros, cash-first closing, Delhi Campus Alliance, local marketplace, and creator/mobility activations. Each bet has a measurable scale / change / stop gate that the product evaluates live.
* **SponsorOS** is the command centre:
  - Live funnel, cash and forecast, computed from records.
  - CRM pipeline, payments ledger, bets with gates and a decision log.
  - Tasks, campus tracker, scenario simulator, and an explorer for the supplied CampusFest 2025 data.
  - An AI analyst that answers by calling deterministic tools over the current records, and writes tasks or decisions only after the user confirms.

## 2. City rationale

Delhi gives three complementary sponsor markets within one metro day:

| Cluster | Prospecting hypothesis | Tactic |
|---|---|---|
| New Delhi | PSUs, banks, institutions, local food/retail | Public-affairs & marketing contacts; academic societies |
| Gurugram | Fintech, auto/EV, consulting, GCC talent, FMCG | Alumni introductions |
| Noida / Greater Noida | Fintech, electronics, media, IT, edtech | Cluster visits; founder/brand teams |

Bengaluru would probably win for a developer- or AI-only festival. For a multidisciplinary festival (business, tech, culture), Delhi offers more sponsor *jobs to be done* (acquisition, talent, public education, footfall). This is a hypothesis to validate. We do not claim Delhi has larger budgets. The recommended check compares 30–50 matched prospects per city on budget fit, audience, decision-maker access, payment lead time and cost to serve.

## 3. Research and sources

| # | Source | Used for |
|---|---|---|
| [1] | RISA Labs Growth APM Assignment (supplied PDF) | Rubric, deliverables |
| [2] | Supplied **Sponsor Dataset.xlsx** (CampusFest 2025, fictional) | Funnel evidence, deal size, cycle time, data audit |
| [3] | IIT Delhi campus life page (academics.iitd.ac.in/campus-life/) | Festival precedent (Rendezvous, Tryst), not revenue |
| [4] | SEBI investor education, KYC (investor.sebi.gov.in/kyc.html) | Guardrail: KYC only via regulated intermediaries |
| [5] | MCA National CSR portal FAQ (csrxchange.gov.in) | Guardrail: marketing sponsorship is not CSR |

Prospect company names in the playbook (e.g. fintech, auto and PSU examples) are **examples, not partners**. **Every company in the product's live data is fictional**, so no partnership is implied.

## 4. Dataset audit (supplied Challenge B workbook)

`scripts/convert_xlsx.py` converts the workbook to `data/historical.json`. All original rows and field names are kept, duplicates included. `engine.js` applies the workbook's own rules at query time:
* identical source IDs are import retries, so they are deduplicated;
* histories are full-state versions, so each entity uses its **latest version on or before the cutoff** (end of day, IST);
* later outcomes never leak into earlier snapshots.

| Table | Rows | Unique | Retries removed |
|---|---:|---:|---:|
| interactions | 953 | 950 | 3 |
| qualification | 434 | 433 | 1 |
| opportunity_history | 230 | 228 | 2 |
| brands / contacts / opportunities | 180 / 270 / 58 | same | 0 |

Key findings (all records, verified by tests):

| Campaign | Channel | Brands touched | Opps | Confirmed | Value (reported) | Opp win rate |
|---|---|---:|---:|---:|---:|---:|
| SC01 Brand Discovery Email | email | 91 | 11 | 0 | ₹0 | 0% |
| SC02 Warm Partner Introductions | introduction | 8 | 9 | 8 | ₹7.85L | 89% |
| SC03 Brand Leader LinkedIn | linkedin | 37 | 12 | 0 | ₹0 | 0% |
| SC04 Partner Interest Form | web_inbound | 17 | 7 | 7 | ₹6.70L | 100% |
| SC05 Creator Network Referrals | introduction | 19 | 9 | 9 | ₹7.85L | 100% |
| SC06 Past Conversation Revival | email | 20 | 10 | 0 | ₹0 | 0% |

Other figures from the workbook:
* Confirmed: 24 against a revised goal of 28 (86%).
* Qualified brands: 60 against a goal of 55 (109%).
* Median confirmed value: ₹92.5K.
* Median time from opportunity to confirmation: ~10 days (n=25).
* At the 15 Mar 2025 cutoff, 17 were confirmed and the "Sponsor revised plan" target was in force, which shows the snapshot logic works.

**What the workbook cannot tell us:** cash receipts, invoice dates, GST, budgets and contact emails. "Confirmed value" is a reported amount, not bank receipt. Realisation and payment-timing rates therefore stay **assumptions**.

## 5. Assumption register

| Assumption | Value | Confidence | Source | How it gets validated |
|---|---|---|---|---|
| Prospect pool | 600 across 5 segments | Medium | Playbook sizing; cluster research | Built prospect list, days 1–7 |
| Prospect → conversation | 30–40% (base) | Medium | Warm-heavy mix; CampusFest positive-reply rates by channel | Matched outreach pilot, days 8–21 |
| Proposal win rate (matured) | 25–36% (base) | Medium-high, conservative | CampusFest warm/inbound 89–100% | Gate: ≥35% after ≥10 matured |
| Avg deal | ₹2.0L enterprise, ₹1.0L consumer/PSU, ₹25K local | Medium | CampusFest median ₹92.5K, product price bands | Signed deal values |
| Paid before opening | 60–88% value-weighted | **Low** | No cash in dataset | Receipts vs due dates (cash-first gate) |
| Team capacity | 1,440 h | High | 8 people × 4 h × 45 d | Weekly hours log |
| Effort per stage | 1/1/2/4/3 h | Medium | Playbook | Time tracking |

## 6. Formulas and model

**Cash (North Star)** = Σ cleared receipts with `cleared_at ≤ as-of` and `< opening`, minus refunds. Receipts are deduplicated by reference ID.

**Forecast** = cash + Σ over non-lost deals that can close before opening of `(contract − paid) × P(win) × P(pays before opening | win)`. A signed deal has P(win) = 1 and a lost deal 0. A deal whose expected close falls after opening contributes 0.

**Planning model per segment:** talks = prospects × talk rate; proposals = talks × proposal rate; wins = proposals × win rate; cash = wins × avg deal × paid %.

| Segment | Prospects | Talks | Proposals | Wins | Avg | Paid | Cash |
|---|---:|---:|---:|---:|---:|---:|---:|
| Finance/corporate | 100 | 40 | 20 | 6 | ₹2.0L | 80% | ₹9.60L |
| Mobility/tech/talent | 120 | 48 | 24 | 6 | ₹2.0L | 80% | ₹9.60L |
| Consumer/media | 120 | 42 | 21 | 6 | ₹1.0L | 75% | ₹4.50L |
| Institutional | 40 | 12 | 6 | 2 | ₹1.0L | 60% | ₹1.20L |
| Local | 220 | 88 | 44 | 16 | ₹0.25L | 88% | ₹3.52L |
| **Base** | **600** | **230** | **115** | **36** | | **78.9%** | **₹28.42L** |
| **Stretch** | 600 | 272 | 136 | 50 | | 84.2% | **₹45.30L** |

**Hours.** Base: 600 + 230 + 115×2 + 36×4 + 36×3 = **1,312 h** of 1,440. Stretch: 600 + 272 + 272 + 200 + 150 = **1,494 h**, which is over capacity. Cutting proposals to 1.5 h with templates brings it to **1,426 h**. So the stretch is conditional on that efficiency. The product's scenario simulator recomputes these figures live.

**Pricing from sponsor value:**
* *Fintech:* 5,000 eligible × 15% opt-in × 20% voluntary onboarding = 150 acquisitions. 150 × ₹800 CAC = ₹1.2L ceiling before activation cost.
* *Local food:* 200 orders × ₹120 × 3 days = ₹72K sales. At 45% margin that is ₹32.4K, so a ₹12K fee leaves ₹20.4K.
* *Campus:* ₹2L ÷ 1,500 engagements = ₹133 each, against ₹200 for a single campus.

## 7. Prioritisation (ICE) and overlap

| # | Bet | I×C×E/10 | Budget | Lift | Owner · days |
|---|---|---:|---:|---:|---|
| 1 | Objective-led packages + warm intros | 57.6 | ₹40K | ₹5.10L | Enterprise · 1–40 |
| 2 | Cash-first closing | 50.4 | ₹15K | ₹3.70L | Finance · 10–60 |
| 3 | Delhi Campus Alliance | 44.1 | ₹35K | ₹4.00L | Campus · 1–35 |
| 4 | Local marketplace | 39.2 | ₹30K | ₹2.70L | Local · 10–45 |
| 5 | Creator & mobility activations | 20.0 | ₹15K | ₹1.38L | Enterprise · 1–30 |
| | Reserve | | ₹15K | | |

₹28.42L + ₹16.88L = ₹45.30L.

**Overlap.** Lifts are allocated sequentially (package prices → payment rates → campus premium → local volume → niche activations), so they are never summed across overlapping campaigns. In the product, each bet's stretch cash target is its segment's base cash plus its lift: B1 ₹25.50L, B2 ₹3.70L, B3 ₹8.50L, B4 ₹6.22L, B5 ₹1.38L. These sum to exactly ₹45.30L.

**Deprioritised:** mass cold email, paid celebrity bookings, roadshows before written campus permission, late PSU procurement and film-studio dependence.

## 8. Experiments and gates (computed live in the product)

| Bet | Metric (engine) | Scale | Change / stop |
|---|---|---|---|
| B1 | Win rate on matured proposals | ≥35% with n ≥ 10 | <15% |
| B2 | Value-weighted on-time collection, cash-first invoices | ≥85% with n ≥ 10 | <60% |
| B3 | Written club approvals + upgrade opportunities | 5 + 3 | <3 approvals by day 14 |
| B4 | Fully paid deals; spend ÷ cash | ≥6 and ≤15% | <3 or >25% (by day 30) |
| B5 | Viable proposals | ≥3 | none by day 21 |

Small pilots are directional, so sample sizes are shown next to every rate.

## 9. Metric dictionary

* **Cleared cash:** pre-opening receipts, net of refunds.
* **Forecast:** see §6.
* **Signed value:** contract value of signed deals.
* **Outstanding:** signed value minus paid.
* **Overdue:** invoice balances past their due date.
* **Funnel:** deals that ever reached each stage, from stage history. A lost deal still counts at the stage it reached.
* **Win rate:** signed ÷ (signed + lost after reaching proposal).
* **On-time collection:** amount paid by each due date ÷ amount due (invoices already due).
* **Expected per hour:** expected remaining cash ÷ remaining effort hours, used to rank work.
* **Excluded pipeline:** open deals whose expected close is after opening.
* **Risk score (0–100):** days overdue (×4, max 40) + (1 − P(on time)) × 30 + segment cycle risk + 15 if due after opening + 5 if <10 days remain. The components are shown on hover and returned to the AI.

## 10. Product architecture

```
app.html     UI: Command · Pipeline · Payments · Bets & campaigns · Tasks · Campus alliance · Model & settings · CampusFest 2025 data · AI analyst
engine.js    every calculation (pure functions; same file in browser and tests)
data/seed.json        SIMULATED Delhi operating data (fictional companies), day 38 of 60
data/historical.json  supplied workbook, unmodified rows
api/llm.js   optional server-side Gemini proxy for self-hosting (key never in the browser)
```

**Data model:**
* `meta/settings`: as-of date, opening time, targets, team, planning models.
* `campaigns`: the bets.
* `deals`: sponsor, segment, cluster, bet, owner, stage, `stage_history[]`, amount, P(win), P(on time), expected close, effort, next action.
* `invoices`: deal, amount, due date, terms.
* `receipts`: unique reference ID, invoice, amount, cleared date, receipt or refund.
* `tasks`, `campuses`, `decisions`.

**Persistence:**
* On claude.ai, the page uses the artifact's shared database. Every edit is saved and seen live by all collaborators.
* A viewer with view-only access is switched automatically to a **private sandbox copy** saved in their browser, so evaluators can still change data and watch the analytics update.
* A self-hosted copy saves to the browser's localStorage.

**AI analyst.** The flow is: question → tool calls over current records → deterministic engine calculations → answer that cites record IDs → proposed task or decision → **user confirms** → write → dashboard recomputes.
* **Tools:**
  - `get_overview`, `get_bets`, `query_live` (filter / group / sum / avg / median over any live collection) and `rank_unpaid_invoices`.
  - `historical_overview`, `historical_campaign_funnel` and `query_historical`, which apply dedupe and as-of snapshots.
  - `calculate`, a safe arithmetic parser.
  - `propose_task` and `propose_decision`. These only render a confirmation card and never write.
* **Instructions** require the analyst to:
  - use tool results only;
  - separate actual, forecast and assumption;
  - state n (sample size) and the as-of date;
  - say plainly when the data cannot answer (for example GST numbers or causal uplift) and name the missing field.
* **Runtimes:** on claude.ai the analyst runs on the viewer's Claude account (artifact `sample` capability with page tools). Self-hosted, the same tools run through Gemini function calling via `api/llm.js`.

## 11. Demo script (3 minutes)

1. **Command tab.** Cash is ₹18.00L, forecast ₹26.00L, ₹2.42L short of base. *Needs attention* lists:
   - ₹1.44L overdue;
   - cash-first terms collecting 85% on time versus 31% for standard terms;
   - B5's stop rule hit;
   - ₹75.65L of pipeline closing after opening.
2. **AI analyst:** "Why are we behind the ₹28.42L base target?" It calls `get_overview` and `get_bets` and cites the figures above.
3. Follow-up: "Rank unpaid invoices by risk and propose a finance task for the riskiest one." A card appears; nothing is saved until you click **Confirm and save**. The task then shows in the Tasks tab (tagged *from AI analyst*) and persists after refresh.
4. **Payments tab.** Record a ₹1,00,000 cleared receipt against an open invoice. Cash rises by exactly ₹1L and outstanding falls by ₹1L. The forecast rises only by ₹1L × (1 − P(win) × P(on time)) for that deal, because the money was already partly expected; it is not counted twice. Re-entering the same reference ID is rejected.
5. Ask: "What is the GST number of our biggest sponsor?" The analyst says the records have no GST field.
6. **CampusFest 2025 tab.** Move the cutoff to 15 Mar 2025: confirmed partnerships drop to 17 and the revised target is in force.

## 12. Setup

**Hosted:** open the link above. To give evaluators access, share it from the artifact's Share menu. Each viewer's AI usage runs on their own Claude account.

**Local / self-host:**
```bash
node --version           # 18+
npm test                 # 18 engine tests
npm run build            # writes public/ (static site)
npx serve public         # http://localhost:3000  (AI analyst needs the API below)
```
Deploy to Vercel (static site + `api/llm.js` function):
```bash
npm i -g vercel && vercel login
vercel                    # first deploy, accept defaults (vercel.json sets build + output)
vercel env add GEMINI_API_KEY   # from Google AI Studio; optional GEMINI_MODEL
vercel --prod
```
Regenerate data:
* `python scripts/convert_xlsx.py "Sponsor Dataset.xlsx"` (needs openpyxl).
* `node scripts/generate_seed.js` (deterministic; recalibrates to ₹18L / ₹26L).

Slides: `powershell -File scripts/render_slides.ps1 -Name "Your Name"` (headless Edge).

## 13. Test results

`npm test` gives **18 / 18 passing**. Covered:

| Test | Expected |
|---|---|
| Seed scenario | Cash ₹18.00L, forecast ₹26.00L, day 38, 23 days left |
| ₹1L receipt | Cash +₹1L, outstanding −₹1L, forecast + ₹1L × (1 − P(win) × P(on time)) |
| Duplicate receipt ID | Rejected by validation; counted once even if stored twice |
| Post-event receipt | Excluded from North Star, reported separately |
| Refund | Reduces cash |
| Edit deal amount / stage | Funnel and forecast move; cash unchanged |
| Lost deal | Forecast drops by that deal's expected cash; receipts retained; funnel keeps the stage it reached |
| Close after opening | Contributes ₹0 |
| Zero denominators / empty data | `null`, shown as N/A |
| Missing cleared date | Not counted as cash; flagged |
| Planning model | ₹28.42L / ₹45.30L, 600/230/115/36, 1,312 h / 1,494 h / 1,426 h |
| Bet targets | Sum to ₹45.30L |
| Risk ranking | Covers every unpaid invoice; components sum to score |
| Historical | Retries removed (3/1/2); no leakage (17 at 15 Mar vs 24 final); 0 cold confirmations |
| Safe calculator | Arithmetic only; rejects code and division by zero |

The AI analyst's confirm-before-write flow and the persistence of database writes were checked manually on the hosted artifact (shared database seeded with 260 documents and read back).

## 14. Tools used

* Claude Code (Claude Opus 5.5) wrote the code, data pipeline, slides and README. All numbers were verified by the test suite and by recomputation against the workbook.
* Vanilla HTML/CSS/JS with no framework. Google Fonts: Inter, Space Grotesk, JetBrains Mono.
* Node 22 (`node:test`), Python 3.13 with `openpyxl`, and Microsoft Edge headless for screenshots and the PDF.
* claude.ai Artifacts for hosting, the shared database and the AI runtime. Optional Gemini via Google AI Studio for self-hosting.

## 15. Limitations and future work

* **Data:** Delhi operating data is **simulated** (fictional companies). It is calibrated to the playbook's demo scenario and labelled as simulated everywhere in the UI. CampusFest 2025 is fictional too and has no cash fields, so realisation and payment-timing assumptions are unvalidated.
* **Lifts:** bet lifts are planning allocations, not causal estimates. Attribution needs matched cohorts and sponsor-level counterfactuals.
* **AI analyst availability:** on claude.ai it needs the viewer to allow Claude for the page. Self-hosted, it needs `GEMINI_API_KEY`; without it the analyst shows a clear message and the dashboard still works.
* **Access:** there are no role-based permissions beyond the artifact's sharing levels.
* **Sandbox edits:** a view-only viewer's edits stay in their own browser.
* **Future work:**
  - Bank-statement import for receipt reconciliation.
  - GST-inclusive invoicing.
  - Rights-inventory capacity checks.
  - Prospect enrichment from a researched list of 30–50 real Delhi sponsors with verified contacts.
  - Bayesian win-rate updating as pilots mature.
