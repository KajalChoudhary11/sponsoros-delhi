// Run: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("../engine.js");
const SEED = require("../data/seed.json");
const H = require("../data/historical.json");

const fresh = () => JSON.parse(JSON.stringify(SEED));
const L = (x) => Math.round(x * 100000);
const near = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test("seed scenario: ₹18L cleared cash and ₹26L forecast vs ₹28.42L base", () => {
  const m = E.computeMetrics(fresh());
  near(m.cash, L(18), 50);
  near(m.forecast, L(26), 50);
  assert.equal(m.base_target, L(28.42));
  assert.equal(m.days_remaining, 23);
  assert.equal(m.day, 38);
});

test("cleared receipt of ₹1L: cash +1L, outstanding -1L, forecast recomputed without double counting", () => {
  const s = fresh();
  const before = E.computeMetrics(s);
  const inv = E.enrichInvoices(s).find((i) => i.outstanding >= L(1));
  const deal = before.deals.find((d) => d.id === inv.deal_id);
  const r = { id: "TEST-1L", invoice_id: inv.id, deal_id: inv.deal_id, amount: L(1), cleared_at: "2027-01-07T12:00:00+05:30", type: "receipt" };
  assert.deepEqual(E.validateReceipt(r, s), []);
  s.receipts.push(r);
  const after = E.computeMetrics(s);
  near(after.cash, before.cash + L(1));
  near(after.outstanding_signed, before.outstanding_signed - L(1));
  // The ₹1L was previously expected at p_win × p_timely; now it is certain.
  near(after.forecast, before.forecast + L(1) * (1 - deal.p_win * deal.p_timely_used));
});

test("duplicate receipt ID is counted once and rejected by validation", () => {
  const s = fresh();
  const base = E.computeMetrics(s).cash;
  const dup = Object.assign({}, s.receipts[0]);
  assert.ok(E.validateReceipt(dup, s).some((e) => e.includes("already exists")));
  s.receipts.push(dup);
  assert.equal(E.computeMetrics(s).cash, base);
});

test("post-event receipt is excluded from the pre-event North Star", () => {
  const s = fresh();
  s.settings.as_of = "2027-02-05";
  const base = E.computeMetrics(s).cash;
  s.receipts.push({ id: "POST-1", deal_id: s.deals.find((d) => d.stage === "signed").id, amount: L(2), cleared_at: "2027-02-02T12:00:00+05:30", type: "receipt" });
  const m = E.computeMetrics(s);
  assert.equal(m.cash, base);
  assert.equal(m.post_event_cash, L(2));
});

test("refund reduces cleared cash", () => {
  const s = fresh();
  const base = E.computeMetrics(s).cash;
  s.receipts.push({ id: "RF-1", deal_id: s.deals[0].id, amount: 10000, cleared_at: "2027-01-05T12:00:00+05:30", type: "refund" });
  assert.equal(E.computeMetrics(s).cash, base - 10000);
});

test("editing deal amount/stage moves funnel and forecast but never actual cash", () => {
  const s = fresh();
  const before = E.computeMetrics(s);
  const d = s.deals.find((x) => x.stage === "proposal" && x.segment === "local");
  d.stage = "negotiation"; d.amount += L(1);
  d.stage_history.push({ stage: "negotiation", at: "2027-01-07T10:00:00+05:30" });
  const after = E.computeMetrics(s);
  assert.equal(after.cash, before.cash);
  assert.ok(after.forecast > before.forecast);
  assert.equal(after.funnel[0].n, before.funnel[0].n);
});

test("lost deal: forecast drops, historical receipts retained", () => {
  const s = fresh();
  const before = E.computeMetrics(s);
  const d = before.deals.filter((x) => x.stage === "negotiation" && x.expected_remaining > 0)[0];
  s.deals.find((x) => x.id === d.id).stage = "lost";
  const after = E.computeMetrics(s);
  near(after.forecast, before.forecast - d.expected_remaining);
  assert.equal(after.cash, before.cash);
  assert.equal(after.funnel[2].n, before.funnel[2].n, "a lost deal still counts as having reached proposal");
});

test("deal whose expected close is after opening contributes no pre-event cash", () => {
  const s = fresh();
  const d = s.deals.find((x) => x.stage === "negotiation");
  d.expected_close = "2027-02-10T18:00:00+05:30";
  const e = E.enrichDeals(s).find((x) => x.id === d.id);
  assert.equal(e.fits_deadline, false);
  assert.equal(e.expected_remaining, 0);
});

test("zero denominators return null (shown as N/A), never a fabricated number", () => {
  assert.equal(E.ratio(5, 0), null);
  assert.equal(E.winRate([]).rate, null);
  assert.equal(E.onTimeCollection([]).rate, null);
  const s = fresh(); s.deals = []; s.invoices = []; s.receipts = [];
  const m = E.computeMetrics(s);
  assert.equal(m.funnel[1].conv, null);
  assert.equal(m.cash, 0);
});

test("missing cleared date is not counted as cash", () => {
  const s = fresh();
  const base = E.computeMetrics(s).cash;
  s.receipts.push({ id: "ND-1", deal_id: s.deals[0].id, amount: L(1), cleared_at: null, type: "receipt" });
  const m = E.computeMetrics(s);
  assert.equal(m.cash, base);
  assert.equal(m.undated_receipts, 1);
});

test("planning model reproduces the playbook: base ₹28.42L, stretch ₹45.30L, hours", () => {
  const s = fresh();
  const b = E.planModel(s.settings.model_base);
  near(b.total.cash, L(28.42), 1);
  assert.equal(b.total.contracted, L(36));
  assert.deepEqual([b.total.prospects, b.total.talks, b.total.proposals, b.total.wins], [600, 230, 115, 36]);
  assert.equal(b.total.hours, 1312);
  const st = E.planModel(s.settings.model_stretch);
  near(st.total.cash, L(45.30), 1);
  assert.equal(st.total.contracted, L(53.8));
  assert.equal(st.total.hours, 1494);
  assert.equal(E.planModel(s.settings.model_stretch, { proposal: 1.5 }).total.hours, 1426);
});

test("campaign targets sum to the stretch target", () => {
  const s = fresh();
  near(s.campaigns.reduce((a, c) => a + c.target_cash, 0), L(45.30), 1);
});

test("risk ranking explains its score and covers every unpaid invoice", () => {
  const s = fresh();
  const r = E.rankUnpaidInvoices(s, 100);
  const unpaid = E.enrichInvoices(s).filter((i) => i.outstanding > 0).length;
  assert.equal(r.length, unpaid);
  for (let i = 1; i < r.length; i++) assert.ok(r[i - 1].risk >= r[i].risk);
  const top = r[0];
  assert.equal(Object.values(top.risk_parts).reduce((a, b) => a + b, 0), top.risk);
});

test("safe calculator", () => {
  assert.equal(E.safeCalc("2842000 - 1800000"), 1042000);
  assert.ok(Math.abs(E.safeCalc("(5 * 60%) * 20%") - 0.6) < 1e-9);
  assert.throws(() => E.safeCalc("process.exit()"));
  assert.throws(() => E.safeCalc("1/0"));
});

test("historical: duplicate source IDs removed (3 interactions, 1 qualification, 2 opportunity versions)", () => {
  const a = E.histAudit(H);
  assert.equal(a.interactions.duplicates_removed, 3);
  assert.equal(a.qualification.duplicates_removed, 1);
  assert.equal(a.opportunity_history.duplicates_removed, 2);
});

test("historical: latest-version snapshots do not leak later outcomes", () => {
  const all = E.histOverview(H, null);
  const mid = E.histOverview(H, "2025-03-15");
  assert.equal(all.confirmed_partnerships, 24);
  assert.equal(all.confirmed_value_inr, 2240000);
  assert.equal(mid.confirmed_partnerships, 17);
  assert.equal(mid.target_in_force.target_version, "Sponsor revised plan");
  assert.equal(E.histOverview(H, "2025-02-01").target_in_force.target_version, "Sponsor launch plan");
});

test("historical: every confirmed partnership came from introductions or inbound", () => {
  const f = E.histCampaignFunnel(H, null);
  const cold = f.filter((r) => ["email", "linkedin"].includes(r.channel));
  assert.equal(cold.reduce((a, r) => a + r.confirmed, 0), 0);
  assert.equal(f.reduce((a, r) => a + r.confirmed, 0), 24);
});

test("generic query: group, sum and filters", () => {
  const s = fresh();
  const deals = E.enrichDeals(s);
  const g = E.queryRows(deals, { filters: [{ field: "stage", op: "==", value: "signed" }], group_by: "segment", metric: "sum", field: "amount" });
  assert.equal(g.groups.reduce((a, x) => a + x.value, 0), E.computeMetrics(s).signed_value);
  assert.throws(() => E.queryRows(deals, { filters: [{ field: "x", op: "~" }] }));
});
