/*
 * Generates data/seed.json: SIMULATED NEXUS Delhi NCR operating data for the demo.
 * Every company is fictional (no real sponsor is implied). Deterministic (seeded RNG).
 * Calibrated so that, at the simulated as-of date, cleared cash = ₹18.00L and the
 * probability-weighted forecast = ₹26.00L against the ₹28.42L base target
 * (the scenario the playbook asks the demo to start from).
 * Usage: node scripts/generate_seed.js
 */
const fs = require("fs");
const path = require("path");
const E = require("../engine.js");

let s = 20261128;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const L = (x) => Math.round(x * 100000);

const WINDOW_START = "2026-12-01";
const AS_OF = "2027-01-07"; // day 38 of 60
const OPENING = "2027-01-30T10:00:00+05:30";
const dayDate = (d) => {
  const t = Date.parse(WINDOW_START + "T00:00:00+05:30") + (d - 1) * 86400000;
  return new Date(t + 5.5 * 3600000).toISOString().slice(0, 10);
};
const at = (d, hh = 11) => `${dayDate(d)}T${String(hh).padStart(2, "0")}:00:00+05:30`;

const TEAM = {
  GL: "Meher Sethi (Growth lead)", E1: "Arjun Bhalla (Enterprise)", E2: "Sana Qureshi (Enterprise)",
  E3: "Dev Malhotra (Enterprise)", C1: "Pooja Negi (Campus)", L1: "Tanvir Gill (Local)",
  OA: "Ritika Jain (Ops analyst)", FL: "Naman Kohli (Finance)",
};

const settings = {
  festival: "NEXUS Delhi NCR",
  data_label: "Simulated operating data (fictional companies). Historical tab = supplied CampusFest 2025 workbook.",
  window_start: WINDOW_START, as_of: AS_OF, opening_at: OPENING,
  base_target: L(28.42), stretch_target: L(45.30),
  team: Object.values(TEAM), team_hours: 1440,
  north_star: "Cleared sponsorship cash received before opening day, net of refunds, excluding GST. Barter, unpaid invoices, stall rent and post-event cash are tracked separately.",
  model_base: [
    { segment: "finance", prospects: 100, talk_rate: 0.4, proposal_rate: 0.5, win_rate: 0.3, avg_deal: L(2.0), paid_pct: 0.8 },
    { segment: "mobility_tech", prospects: 120, talk_rate: 0.4, proposal_rate: 0.5, win_rate: 0.25, avg_deal: L(2.0), paid_pct: 0.8 },
    { segment: "consumer_media", prospects: 120, talk_rate: 0.35, proposal_rate: 0.5, win_rate: 0.2857, avg_deal: L(1.0), paid_pct: 0.75 },
    { segment: "institutional", prospects: 40, talk_rate: 0.3, proposal_rate: 0.5, win_rate: 0.3333, avg_deal: L(1.0), paid_pct: 0.6 },
    { segment: "local", prospects: 220, talk_rate: 0.4, proposal_rate: 0.5, win_rate: 0.3637, avg_deal: L(0.25), paid_pct: 0.88 },
  ],
  model_stretch: [
    { segment: "finance", prospects: 100, talk_rate: 0.5, proposal_rate: 0.5, win_rate: 0.32, avg_deal: L(2.2), paid_pct: 0.85 },
    { segment: "mobility_tech", prospects: 120, talk_rate: 0.5, proposal_rate: 0.5, win_rate: 0.2667, avg_deal: L(2.2), paid_pct: 0.85 },
    { segment: "consumer_media", prospects: 120, talk_rate: 0.4, proposal_rate: 0.5, win_rate: 0.3334, avg_deal: L(1.15), paid_pct: 0.8 },
    { segment: "institutional", prospects: 40, talk_rate: 0.35, proposal_rate: 0.5, win_rate: 0.2858, avg_deal: L(1.1), paid_pct: 0.7 },
    { segment: "local", prospects: 220, talk_rate: 0.4546, proposal_rate: 0.5, win_rate: 0.48, avg_deal: L(0.3), paid_pct: 0.9 },
  ],
};

const campaigns = [
  { id: "B1", rank: 1, name: "Objective-led packages + warm intros", kind: "acquisition", owner: TEAM.E1,
    hypothesis: "Selling measurable outcomes (leads, trials, talent) through alumni/partner intros wins more and larger deals than logo packages. Historical evidence: all 24 CampusFest confirmations came from introductions or inbound.",
    ice: [9, 8, 8], budget: 40000, spend: 26000, target_cash: L(25.50), lift_target: L(5.10), start: at(1), end: at(40), status: "scale",
    kpi: "Proposal win rate on matured proposals", gate: { metric: "win_rate", min_sample: 10, scale: 0.35, stop: 0.15, label: "≥35% win after ≥10 matured proposals; <15% revise offer" } },
  { id: "B2", rank: 2, name: "Cash-first closing", kind: "collection", owner: TEAM.FL,
    hypothesis: "Advance-on-signature terms and early invoices convert signed value into cleared cash before opening.",
    ice: [8, 9, 7], budget: 15000, spend: 6000, target_cash: L(3.70), lift_target: L(3.70), start: at(10), end: at(60), status: "pilot",
    kpi: "Value-weighted on-time collection (cash-first terms)", gate: { metric: "on_time_collection", terms: "cash_first", min_sample: 10, scale: 0.85, stop: 0.6, label: "≥85% due cash on time; <60% escalate and stop late-risk pursuit" } },
  { id: "B3", rank: 3, name: "Delhi Campus Alliance", kind: "acquisition", owner: TEAM.C1,
    hypothesis: "Multi-campus reach (clubs across 10-12 institutions) lets sponsors buy cheaper qualified engagements, lifting package value.",
    ice: [9, 7, 7], budget: 35000, spend: 21000, target_cash: L(8.50), lift_target: L(4.00), start: at(1), end: at(35), status: "pilot",
    kpi: "Written club approvals + qualified upgrade opportunities", gate: { metric: "campus_approvals", scale: 5, upgrades: 3, stop: 3, by_day: 14, label: "5 approvals + 3 upgrade opps; <3 approvals by day 14 reduce scope" } },
  { id: "B4", rank: 4, name: "Local food & retail marketplace", kind: "acquisition", owner: TEAM.L1,
    hypothesis: "Short-cycle ₹10-30K local rights close in 5-14 days and pay upfront.",
    ice: [7, 7, 8], budget: 30000, spend: 16500, target_cash: L(6.22), lift_target: L(2.70), start: at(10), end: at(45), status: "pilot",
    kpi: "Fully paid deals; spend as % of cash", gate: { metric: "paid_deals", scale: 6, stop: 3, max_spend_ratio: 0.15, stop_spend_ratio: 0.25, by_day: 30, label: "≥6 paid deals and spend ≤15% of cash; <3 or >25% revise/stop" } },
  { id: "B5", rank: 5, name: "Creator & mobility activations", kind: "acquisition", owner: TEAM.E3,
    hypothesis: "Selective creator showcase and EV demo zone attract media and mobility budgets.",
    ice: [8, 5, 5], budget: 15000, spend: 9000, target_cash: L(1.38), lift_target: L(1.38), start: at(1), end: at(30), status: "pilot",
    kpi: "Viable proposals with positive expected contribution", gate: { metric: "viable_proposals", scale: 3, by_day: 21, label: "≥3 viable proposals; none viable by day 21 reallocate" } },
  { id: "B0", rank: 6, name: "Cold email blast (deprioritised baseline)", kind: "acquisition", owner: TEAM.OA,
    hypothesis: "Kept only as a control. CampusFest 2025 cold email: 224 attempts, 0 confirmed partnerships, 7 opt-outs.",
    ice: [3, 3, 9], budget: 0, spend: 0, target_cash: 0, lift_target: 0, start: at(1), end: at(20), status: "stopped",
    kpi: "Proposal win rate (control)", gate: { metric: "win_rate", min_sample: 5, scale: 0.35, stop: 0.15, label: "Control arm" } },
];

// Fictional sponsor name parts by persona.
const NAMES = {
  finance: ["Kosh", "Paisaverse", "Ledgerline", "Mintbridge", "Rupee Rail", "Tijori", "Sahi Invest", "Bachat Labs", "Credora", "Nivesh Nest", "Finlo", "Upaay Pay", "Arth Capital", "Saral Broking"],
  mobility_tech: ["Voltyatra", "Gearshift EV", "Pathmotor", "Rideon Auto", "Chakra Mobility", "Cloudkite", "Byteforge", "Neuronest AI", "Stackwise", "Prism GCC", "Codegram", "Hirebridge Talent", "Caseworks Consulting", "Datanest"],
  consumer_media: ["Chai Point Co", "Glowmart", "Beatbox Audio", "Snackora", "Rangmanch Media", "Dhun Records", "Stylekart", "Freshleaf", "Pixelreel OTT", "Radio Rangeela FM", "Creatorly", "Nimbu Drinks", "Kurta Lane", "Soundwave Labs"],
  institutional: ["Urja Power Corp", "National Gas Utility", "Delhi Metro Innovation Cell", "Bharat Energy Board"],
  local: ["Momo Junction", "Chaat Corner", "Paratha Wala", "Kulhad Cafe", "Book Bazaar", "Rajouri Retail", "Lajpat Threads", "Sarojini Styles", "Hauz Khas Brews", "Kamla Nagar Eats", "Satya Sweets", "Nehru Place Tech", "Majnu Ka Tilla Bakes", "GK Gelato", "Daryaganj Prints", "CP Juice Bar", "Karol Bagh Kicks", "Dilli Haat Crafts", "Malviya Momos", "Amar Colony Cafe"],
};
const CLUSTER = { finance: ["Gurugram", "Noida", "New Delhi"], mobility_tech: ["Gurugram", "Noida"], consumer_media: ["Gurugram", "Noida", "New Delhi"], institutional: ["New Delhi"], local: ["New Delhi"] };
const PERSONA = { finance: "Fintech", mobility_tech: "Mobility / Tech / Talent", consumer_media: "Consumer / Media", institutional: "PSU / Institutional", local: "Local business" };
const used = new Set();
function company(seg) {
  for (let k = 0; k < 200; k++) {
    const base = pick(NAMES[seg]);
    const n = used.has(base) ? base + " " + pick(["Labs", "India", "Group", "Studio", "Co", "Hub", "Works"]) : base;
    if (!used.has(n)) { used.add(n); return n; }
  }
  throw new Error("names exhausted");
}

// Deal plan per campaign: [segment, stage, count, avgLakh, owner]
const PLAN = {
  B1: [
    ["finance", "signed", 5, 2.1, TEAM.E1], ["mobility_tech", "signed", 4, 2.0, TEAM.E2],
    ["institutional", "signed", 1, 1.0, TEAM.E3],
    ["finance", "negotiation", 2, 2.2, TEAM.E1], ["mobility_tech", "negotiation", 2, 2.0, TEAM.E2],
    ["institutional", "negotiation", 2, 1.2, TEAM.E3],
    ["finance", "proposal", 3, 1.8, TEAM.E1], ["mobility_tech", "proposal", 4, 1.9, TEAM.E2],
    ["finance", "talk", 5, 1.5, TEAM.E1], ["mobility_tech", "talk", 5, 1.5, TEAM.E2],
    ["finance", "prospect", 6, 1.5, TEAM.E1], ["mobility_tech", "prospect", 6, 1.5, TEAM.E2],
    ["finance", "lost@proposal", 4, 2.0, TEAM.E1], ["mobility_tech", "lost@proposal", 3, 2.0, TEAM.E2],
    ["mobility_tech", "lost@talk", 2, 1.5, TEAM.E2],
  ],
  B3: [
    ["consumer_media", "signed", 4, 1.25, TEAM.C1], ["finance", "signed", 1, 1.5, TEAM.C1],
    ["consumer_media", "negotiation", 2, 1.2, TEAM.C1], ["consumer_media", "proposal", 3, 1.1, TEAM.C1],
    ["consumer_media", "talk", 5, 1.0, TEAM.C1], ["consumer_media", "prospect", 6, 1.0, TEAM.C1],
    ["consumer_media", "lost@proposal", 3, 1.0, TEAM.C1],
  ],
  B4: [
    ["local", "signed", 10, 0.22, TEAM.L1], ["local", "proposal", 6, 0.2, TEAM.L1],
    ["local", "talk", 8, 0.2, TEAM.L1], ["local", "prospect", 12, 0.2, TEAM.L1],
    ["local", "lost@proposal", 4, 0.2, TEAM.L1],
  ],
  B5: [
    ["consumer_media", "proposal", 1, 1.5, TEAM.E3], ["mobility_tech", "proposal", 1, 2.0, TEAM.E3],
    ["consumer_media", "talk", 4, 1.2, TEAM.E3], ["mobility_tech", "prospect", 5, 1.5, TEAM.E3],
    ["consumer_media", "lost@talk", 2, 1.0, TEAM.E3], ["mobility_tech", "lost@proposal", 1, 2.0, TEAM.E3],
  ],
  B0: [
    ["consumer_media", "signed", 1, 0.8, TEAM.OA], ["consumer_media", "proposal", 1, 1.0, TEAM.OA],
    ["finance", "talk", 3, 1.0, TEAM.OA], ["consumer_media", "prospect", 14, 1.0, TEAM.OA],
    ["finance", "lost@proposal", 4, 1.0, TEAM.OA], ["consumer_media", "lost@talk", 4, 1.0, TEAM.OA],
  ],
};
const BASE_P = { prospect: 0.08, talk: 0.2, proposal: 0.38, negotiation: 0.62 };
const EFFORT = { prospect: 3, talk: 5, proposal: 6, negotiation: 5, signed: 2 };
const P_TIMELY = { finance: 0.85, mobility_tech: 0.82, consumer_media: 0.62, institutional: 0.45, local: 0.95 };
const NEXT = {
  prospect: "Research budget owner; request warm intro", talk: "Send objective-led package matched to stated KPI",
  proposal: "Follow up on proposal; confirm approval timeline", negotiation: "Agree advance-on-signature terms",
  signed: "Chase balance invoice",
};

const deals = []; let n = 0;
for (const [cid, rows] of Object.entries(PLAN)) {
  for (const [seg, stageSpec, count, avg, owner] of rows) {
    for (let k = 0; k < count; k++) {
      n++;
      const id = "D" + String(n).padStart(3, "0");
      const [stage, lostFrom] = stageSpec.includes("@") ? ["lost", stageSpec.split("@")[1]] : [stageSpec, null];
      const amount = Math.round((avg * (0.85 + rnd() * 0.3)) * 20) * 5000; // round to ₹5K
      const created = 1 + Math.floor(rnd() * 14);
      const reachIdx = stage === "lost" ? E.STAGES.indexOf(lostFrom) : E.STAGES.indexOf(stage);
      const hist = []; let d = created;
      for (let i = 0; i <= reachIdx; i++) { hist.push({ stage: E.STAGES[i], at: at(Math.min(d, 37)) }); d += 2 + Math.floor(rnd() * 5); }
      if (stage === "lost") hist.push({ stage: "lost", at: at(Math.min(d, 37)) });
      // Expected close = as-of day + remaining cycle for the deal's current stage. Early-stage
      // enterprise deals land after opening (day 61) and so add nothing to pre-event cash.
      const REMAIN = seg === "local"
        ? { prospect: 14, talk: 9, proposal: 5, negotiation: 3 }
        : seg === "institutional" ? { prospect: 60, talk: 45, proposal: 35, negotiation: 28 }
        : { prospect: 34, talk: 24, proposal: 12, negotiation: 6 };
      let close = stage === "signed" || stage === "lost" ? Math.min(created + 25, 37)
        : 38 + REMAIN[stage] + Math.floor(rnd() * 5);
      deals.push({
        id, company: company(seg), persona: PERSONA[seg], segment: seg, cluster: pick(CLUSTER[seg]),
        campaign_id: cid, owner, stage, lost_from: lostFrom, amount,
        probability: stage === "signed" ? 1 : stage === "lost" ? 0 : BASE_P[stage],
        p_timely: P_TIMELY[seg], expected_close: at(close, 18),
        effort_hours: stage === "lost" ? 0 : EFFORT[stage],
        next_action: stage === "lost" ? "Closed lost: log reason" : NEXT[stage],
        next_action_due: stage === "lost" ? null : at(Math.min(38 + Math.floor(rnd() * 6), 59), 17),
        created_at: at(created), stage_history: hist, simulated: true,
      });
    }
  }
}

// Invoices + receipts for signed deals. Cash-first terms: 50% advance due 7 days after signing.
const invoices = [], receipts = [];
let rn = 0, inN = 0;
const signedDeals = deals.filter((d) => d.stage === "signed");
signedDeals.forEach((d, i) => {
  const signDay = Math.min(37, 15 + (i % 20));
  d.stage_history[d.stage_history.length - 1].at = at(signDay);
  const cashFirst = d.segment === "local" || i % 3 !== 2;
  const terms = cashFirst ? "cash_first" : "standard";
  const parts = d.segment === "local" ? [1] : [0.5, 0.5];
  parts.forEach((frac, j) => {
    inN++;
    const inv = { id: "INV" + String(inN).padStart(3, "0"), deal_id: d.id, amount: Math.round(d.amount * frac), terms,
      due_date: dayDate(j === 0 ? signDay + (cashFirst ? 5 : 15) : 52), issued_at: at(signDay, 16), installment: j + 1 };
    invoices.push(inv);
  });
});
// Pay invoices: deterministic, realistic patterns.
const pay = (inv, amt, day, type = "receipt") => {
  rn++; receipts.push({ id: "RCPT-" + String(rn).padStart(4, "0"), invoice_id: inv.id, deal_id: inv.deal_id, amount: Math.round(amt), cleared_at: at(day, 15), type, mode: pick(["NEFT", "RTGS", "UPI", "Cheque"]) });
};
const asOfDay = 38;
const dueDayOf = (inv) => Math.round((Date.parse(inv.due_date + "T00:00:00+05:30") - Date.parse(WINDOW_START + "T00:00:00+05:30")) / 86400000) + 1;
// Deterministic payment behaviour for invoices already due:
//   cash-first: 8 of 10 paid on time, 1 paid half and late, 1 unpaid (overdue)
//   standard:   1 of 3 on time, 1 paid late, 1 unpaid (overdue)
let cf = 0, st = 0;
for (const inv of invoices) {
  const d = deals.find((x) => x.id === inv.deal_id);
  const dueDay = dueDayOf(inv);
  if (dueDay > asOfDay) continue;
  if (inv.terms === "cash_first") {
    const k = cf++ % 10;
    if (k < 8 || d.segment === "local") pay(inv, inv.amount, Math.max(1, dueDay - 1 - (k % 3)));
    else if (k === 8) pay(inv, inv.amount * 0.5, Math.min(asOfDay - 1, dueDay + 2));
  } else {
    const k = st++ % 3;
    if (k === 0) pay(inv, inv.amount, Math.max(1, dueDay - 1));
    else if (k === 1) pay(inv, inv.amount, Math.min(asOfDay - 1, dueDay + 6));
  }
}
// Every other finance balance invoice was paid early (ahead of its day-52 due date).
invoices.filter((x) => x.installment === 2 && deals.find((d) => d.id === x.deal_id).segment === "finance")
  .forEach((inv, i) => { if (i % 2 === 0) pay(inv, inv.amount, 34 + (i % 4)); });
// One refund: a local vendor cancelled their stall-linked right.
const refundInv = invoices.find((x) => deals.find((d) => d.id === x.deal_id).segment === "local" && receipts.some((r) => r.invoice_id === x.id));
rn++; receipts.push({ id: "RCPT-" + String(rn).padStart(4, "0"), invoice_id: refundInv.id, deal_id: refundInv.deal_id, amount: 5000, cleared_at: at(36, 12), type: "refund", mode: "NEFT", note: "Partial refund: reduced activation slot" });

const tasks = [
  ["Escalate overdue consumer/media advances with brand finance contacts", TEAM.FL, 39, "B2", null, "high"],
  ["Send cash-first term sheet to all negotiation-stage deals", TEAM.GL, 40, "B2", null, "high"],
  ["Book alumni intro calls with 6 Gurugram GCC talent leads", TEAM.E2, 41, "B1", null, "medium"],
  ["Collect written approval from SRCC finance club", TEAM.C1, 36, "B3", null, "medium"],
  ["Publish Food Carnival rate card v2 (₹12K / ₹20K / ₹30K)", TEAM.L1, 39, "B4", null, "medium"],
  ["Decide: reallocate creator/mobility hours (no viable proposals by day 21)", TEAM.GL, 38, "B5", null, "high"],
  ["Reconcile week-5 receipts against bank statement", TEAM.FL, 40, "B2", null, "high"],
  ["Refresh forecast and gap note for Monday review", TEAM.OA, 42, null, null, "low"],
  ["Draft Future Finance outcome report template (opt-in leads)", TEAM.E1, 44, "B1", null, "low"],
  ["Confirm venue capacity for Energy & Innovation pavilion", TEAM.E3, 33, "B1", null, "medium"],
].map(([title, owner, due, campaign_id, deal_id, priority], i) => ({
  id: "T" + String(i + 1).padStart(3, "0"), title, owner, due: dayDate(due), status: i === 9 ? "done" : "open",
  campaign_id, deal_id, priority, source: "manual", rationale: "", created_at: at(Math.max(1, due - 5)),
}));

const campuses = [
  ["IIT Delhi", "Robotics & AI society", "approved", 420, 1, 6000],
  ["DTU", "Entrepreneurship cell", "approved", 380, 1, 5000],
  ["NSUT", "Coding club", "pending", 0, 0, 0],
  ["IIIT Delhi", "Product & design club", "approved", 260, 0, 4000],
  ["SRCC", "Finance & investment cell", "pending", 0, 1, 0],
  ["FMS Delhi", "Marketing club", "declined", 0, 0, 0],
  ["Hansraj College", "Commerce society", "approved", 310, 0, 3000],
  ["Hindu College", "Creators collective", "pending", 0, 0, 0],
  ["Lady Shri Ram College", "Media society", "pending", 0, 0, 0],
  ["Miranda House", "Sustainability club", "not_contacted", 0, 0, 0],
  ["JNU", "Policy forum", "not_contacted", 0, 0, 0],
  ["NIFT Delhi", "Fashion & lifestyle club", "pending", 0, 0, 0],
].map(([institution, club, approval, opt_ins, upgrade_opportunities, cost], i) => ({
  id: "K" + String(i + 1).padStart(2, "0"), institution, club, approval, opt_ins, upgrade_opportunities,
  activation_cost: cost, note: "Club-level approval only; no institutional logo use without written permission.", simulated: true,
}));

const decisions = [
  { id: "X001", campaign_id: "B0", decision: "stop", at: at(20), by: TEAM.GL, reason: "Cold email control: 1 win from 9 matured proposals and opt-out complaints; CampusFest 2025 cold email produced 0 confirmations. Hours moved to warm intros." },
  { id: "X002", campaign_id: "B1", decision: "scale", at: at(24), by: TEAM.GL, reason: "Win rate above 35% after 10+ matured proposals; extended alumni intro programme to Noida fintech cluster." },
  { id: "X003", campaign_id: "B3", decision: "hold", at: at(15), by: TEAM.GL, reason: "4 written club approvals by day 14 (gate: 5). Kept pilot scope, no roadshow spend until approvals reach 5." },
];

// ---------- calibrate to the demo scenario: cash ₹18.00L, forecast ₹26.00L ----------
const state = { settings, campaigns, deals, invoices, receipts, tasks, campuses, decisions };
function scaleCashTo(targetINR) {
  // Adjust the most recent full receipts on finance balances until cash hits target exactly.
  let m = E.computeMetrics(state);
  let diff = targetINR - m.cash;
  const adjustable = receipts.filter((r) => r.type !== "refund").sort((a, b) => b.amount - a.amount);
  if (diff < 0) {
    for (const r of adjustable) { if (diff >= 0) break; const cut = Math.min(r.amount - 10000, -diff); r.amount -= cut; diff += cut; }
  } else {
    // Balance invoices not yet due, paid early (whole invoice, except the last top-up).
    for (const inv of E.enrichInvoices(state).filter((i) => i.outstanding > 0 && !i.is_due && i.segment !== "institutional")) {
      if (diff <= 0) break; const add = Math.min(inv.outstanding, diff); pay(inv, add, 35); diff -= add;
    }
  }
  return E.computeMetrics(state).cash;
}
const cash = scaleCashTo(L(18));
let m = E.computeMetrics(state);
// Open pipeline keeps its stage-based probabilities. Signed deals carry the collection risk:
// solve one multiplier on their p_timely (deals with overdue invoices take it twice) so the
// forecast lands at ₹26.00L.
const ed = Object.fromEntries(m.deals.map((d) => [d.id, d]));
const openExpected = m.deals.filter((d) => !["signed", "lost"].includes(d.stage)).reduce((a, d) => a + d.expected_remaining, 0);
// Open pipeline is capped at a third of the remaining expected cash; signed collections carry the rest.
const need = L(26) - cash;
const openTarget = Math.min(openExpected, need / 3);
for (const d of deals.filter((x) => !["signed", "lost"].includes(x.stage)))
  d.probability = Math.round(d.probability * (openTarget / openExpected) * 1000) / 1000;
const signedNeed = need - openTarget;
const sd = deals.filter((d) => d.stage === "signed" && ed[d.id].remaining > 0);
const weight = (d) => (ed[d.id].overdue > 0 ? 2 : 1);
// expected(k) = Σ remaining × p × k^w ; bisection on k in (0,1].
const expAt = (k) => sd.reduce((a, d) => a + ed[d.id].remaining * d.p_timely * Math.pow(k, weight(d)), 0);
let lo = 0, hi = 1;
for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (expAt(mid) > signedNeed) hi = mid; else lo = mid; }
const k = (lo + hi) / 2;
for (const d of sd) d.p_timely = Math.round(d.p_timely * Math.pow(k, weight(d)) * 1000) / 1000;
m = E.computeMetrics(state);
// Fine-tune the residual on the largest eligible open deal's amount.
const resid = L(26) - m.forecast;
const tune = m.deals.filter((d) => !["signed", "lost"].includes(d.stage) && d.fits_deadline).sort((a, b) => b.p_win * b.p_timely_used - a.p_win * a.p_timely_used)[0];
const dd = deals.find((d) => d.id === tune.id);
dd.amount = Math.round(dd.amount + resid / (tune.p_win * tune.p_timely_used));
m = E.computeMetrics(state);

const out = { generated_at: new Date().toISOString(), note: "SIMULATED data for the NEXUS Delhi NCR demo. All companies, people and amounts are fictional.", ...state };
fs.writeFileSync(path.join(__dirname, "..", "data", "seed.json"), JSON.stringify(out, null, 1));
console.log("deals", deals.length, "signed", m.signed_count, "invoices", invoices.length, "receipts", receipts.length);
console.log("cash", E.fmtL(m.cash), "forecast", E.fmtL(m.forecast), "signed value", E.fmtL(m.signed_value), "outstanding", E.fmtL(m.outstanding_signed), "overdue", E.fmtL(m.overdue));
console.log("excluded late", m.excluded_late_count, E.fmtL(m.excluded_late_value), "k", k.toFixed(3));
console.log("on-time cash_first", m.on_time_by_terms.cash_first, "standard", m.on_time_by_terms.standard);
for (const c of m.campaigns) console.log(c.id, c.name.padEnd(42), "deals", c.deals, "win", c.win.won + "/" + c.win.matured, "cash", E.fmtL(c.cash), "fc", E.fmtL(c.forecast), "gate", c.gate.verdict, c.gate.value);
console.log(m.funnel.map((f) => f.label + " " + f.n).join(" → "));
