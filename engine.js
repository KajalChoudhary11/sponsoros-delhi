/*
 * SponsorOS engine: every number the dashboard and the AI copilot show is computed here,
 * deterministically, from the current records. No UI, no I/O. Works in the browser
 * (window.SponsorEngine) and in Node (module.exports) so it can be unit tested.
 *
 * Money is stored in whole INR (ex-GST). Dates are ISO strings with +05:30.
 */
(function (root) {
  "use strict";

  const STAGES = ["prospect", "talk", "proposal", "negotiation", "signed"];
  const STAGE_LABEL = {
    prospect: "Prospect", talk: "Conversation", proposal: "Proposal",
    negotiation: "Negotiation", signed: "Signed", lost: "Lost",
  };
  const DAY = 86400000;

  // ---------- small helpers ----------
  const t = (s) => (s ? Date.parse(s) : NaN);
  const num = (v) => (typeof v === "number" && isFinite(v) ? v : Number(v) || 0);
  const round = (v, d = 2) => (v == null || !isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d);
  const ratio = (a, b) => (b > 0 ? a / b : null); // null = N/A, never a fabricated value
  const endOfDayIST = (ymd) => Date.parse(ymd.slice(0, 10) + "T23:59:59.999+05:30");
  const stageIdx = (s) => STAGES.indexOf(s);
  const lakh = (inr) => (inr == null ? null : round(inr / 100000, 2));
  const fmtL = (inr) => (inr == null ? "N/A" : "₹" + (inr / 100000).toFixed(2) + "L");

  function asOfMs(settings) {
    return endOfDayIST(settings.as_of);
  }
  function openingMs(settings) {
    return t(settings.opening_at);
  }

  // ---------- deals ----------
  /** Highest funnel stage a deal ever reached (from its stage history). */
  function maxStageReached(deal) {
    let m = stageIdx(deal.stage);
    for (const h of deal.stage_history || []) m = Math.max(m, stageIdx(h.stage));
    if (deal.stage === "lost" && deal.lost_from) m = Math.max(m, stageIdx(deal.lost_from));
    return m;
  }

  /** Receipts deduplicated by id; later duplicates of the same id are ignored. */
  function dedupeReceipts(receipts) {
    const seen = new Map();
    for (const r of receipts || []) if (r && r.id && !seen.has(r.id)) seen.set(r.id, r);
    return [...seen.values()];
  }

  /** Signed amount of a receipt: refunds count negative. */
  const signedAmt = (r) => (r.type === "refund" ? -1 : 1) * Math.abs(num(r.amount));

  /**
   * Classify every receipt against the North Star: cleared cash received before opening,
   * on or before the as-of date, net of refunds. Post-event cash is tracked separately.
   */
  function classifyReceipts(state) {
    const asOf = asOfMs(state.settings), open = openingMs(state.settings);
    const out = { pre: [], post: [], future: [], undated: [] };
    for (const r of dedupeReceipts(state.receipts)) {
      const c = t(r.cleared_at);
      if (!isFinite(c)) out.undated.push(r);
      else if (c > asOf) out.future.push(r);
      else if (c >= open) out.post.push(r);
      else out.pre.push(r);
    }
    return out;
  }

  function enrichDeals(state) {
    const s = state.settings, asOf = asOfMs(s), open = openingMs(s);
    const rc = classifyReceipts(state);
    const paidByDeal = {}, paidByInvoice = {};
    for (const r of rc.pre) {
      paidByDeal[r.deal_id] = (paidByDeal[r.deal_id] || 0) + signedAmt(r);
      if (r.invoice_id) paidByInvoice[r.invoice_id] = (paidByInvoice[r.invoice_id] || 0) + signedAmt(r);
    }
    const invByDeal = {};
    for (const inv of state.invoices || []) (invByDeal[inv.deal_id] = invByDeal[inv.deal_id] || []).push(inv);

    return (state.deals || []).map((d) => {
      const amount = Math.max(0, num(d.amount));
      const paid = paidByDeal[d.id] || 0;
      const invoices = invByDeal[d.id] || [];
      const invoiced = invoices.reduce((a, i) => a + num(i.amount), 0);
      const pWin = d.stage === "signed" ? 1 : d.stage === "lost" ? 0 : clamp01(num(d.probability));
      const pTimely = clamp01(d.p_timely == null ? 0.8 : num(d.p_timely));
      const closeMs = t(d.expected_close);
      // A deal can only contribute pre-event cash if it can close before opening.
      const fitsDeadline = d.stage === "signed" || !isFinite(closeMs) || closeMs < open;
      const remaining = Math.max(0, amount - paid);
      const expected = d.stage === "lost" || !fitsDeadline ? 0 : remaining * pWin * pTimely;
      const effort = Math.max(0.5, num(d.effort_hours) || 1);
      let overdue = 0, maxDaysOverdue = 0;
      for (const inv of invoices) {
        const due = t(inv.due_date);
        const left = num(inv.amount) - (paidByInvoice[inv.id] || 0);
        if (left > 0 && isFinite(due) && due < asOf) {
          overdue += left;
          maxDaysOverdue = Math.max(maxDaysOverdue, Math.floor((asOf - due) / DAY));
        }
      }
      return Object.assign({}, d, {
        amount, paid, invoiced, uninvoiced: d.stage === "signed" ? Math.max(0, amount - invoiced) : 0,
        remaining, p_win: pWin, p_timely_used: pTimely, fits_deadline: fitsDeadline,
        expected_remaining: expected, expected_per_hour: expected / effort,
        overdue, max_days_overdue: maxDaysOverdue, max_stage: maxStageReached(d),
      });
    });
  }
  const clamp01 = (x) => Math.max(0, Math.min(1, x));

  // ---------- invoices ----------
  function enrichInvoices(state) {
    const s = state.settings, asOf = asOfMs(s);
    const rc = classifyReceipts(state);
    const dealById = Object.fromEntries((state.deals || []).map((d) => [d.id, d]));
    const recByInv = {};
    for (const r of rc.pre) if (r.invoice_id) (recByInv[r.invoice_id] = recByInv[r.invoice_id] || []).push(r);
    return (state.invoices || []).map((inv) => {
      const rs = (recByInv[inv.id] || []).slice().sort((a, b) => t(a.cleared_at) - t(b.cleared_at));
      const paid = rs.reduce((a, r) => a + signedAmt(r), 0);
      const amount = num(inv.amount);
      const outstanding = Math.max(0, amount - paid);
      const due = t(inv.due_date);
      const paidByDue = rs.filter((r) => t(r.cleared_at) <= endOfDayIST(inv.due_date || "1970-01-01"))
        .reduce((a, r) => a + signedAmt(r), 0);
      const isDue = isFinite(due) && due <= asOf;
      const daysOverdue = outstanding > 0 && isFinite(due) && due < asOf ? Math.floor((asOf - due) / DAY) : 0;
      const deal = dealById[inv.deal_id] || {};
      return Object.assign({}, inv, {
        amount, paid, outstanding, is_due: isDue, days_overdue: daysOverdue,
        on_time_amount: Math.min(amount, Math.max(0, paidByDue)),
        status: outstanding <= 0 ? "paid" : daysOverdue > 0 ? "overdue" : paid > 0 ? "partial" : "open",
        company: deal.company, owner: deal.owner, segment: deal.segment, campaign_id: deal.campaign_id,
        deal_p_timely: deal.p_timely,
      });
    });
  }

  /**
   * Risk-rank unpaid invoices. Score 0-100 combines days overdue, the deal's assumed
   * probability of timely payment, segment payment-cycle risk and time left before opening.
   * The components are returned so the score can be explained, not just trusted.
   */
  function rankUnpaidInvoices(state, limit = 20) {
    const s = state.settings, asOf = asOfMs(s), open = openingMs(s);
    const daysLeft = Math.max(0, (open - asOf) / DAY);
    const segRisk = { institutional: 30, consumer_media: 18, mobility_tech: 12, finance: 10, local: 6 };
    return enrichInvoices(state)
      .filter((i) => i.outstanding > 0)
      .map((i) => {
        const dueMs = t(i.due_date);
        const overduePts = Math.min(40, i.days_overdue * 4);
        const pTimelyPts = Math.round((1 - clamp01(i.deal_p_timely == null ? 0.8 : i.deal_p_timely)) * 30);
        const seg = segRisk[i.segment] || 10;
        const duePastOpen = isFinite(dueMs) && dueMs >= open ? 15 : 0;
        const squeeze = daysLeft < 10 ? 5 : 0;
        const risk = Math.min(100, overduePts + pTimelyPts + seg + duePastOpen + squeeze);
        return {
          invoice_id: i.id, deal_id: i.deal_id, company: i.company, owner: i.owner, segment: i.segment,
          outstanding: i.outstanding, due_date: i.due_date, days_overdue: i.days_overdue, status: i.status,
          terms: i.terms, risk,
          risk_parts: { days_overdue: overduePts, low_p_timely: pTimelyPts, segment: seg, due_after_opening: duePastOpen, deadline_squeeze: squeeze },
        };
      })
      .sort((a, b) => b.risk - a.risk || b.outstanding - a.outstanding)
      .slice(0, limit);
  }

  // ---------- funnel ----------
  function funnel(deals) {
    const reached = (i) => deals.filter((d) => d.max_stage >= i).length;
    const steps = [
      { key: "prospect", label: "Prospects", n: reached(0) },
      { key: "talk", label: "Conversations", n: reached(1) },
      { key: "proposal", label: "Proposals", n: reached(2) },
      { key: "signed", label: "Signed", n: deals.filter((d) => d.stage === "signed").length },
      { key: "cash", label: "Cash collected", n: deals.filter((d) => d.paid > 0).length },
    ];
    steps.forEach((s, i) => { s.conv = i === 0 ? null : ratio(s.n, steps[i - 1].n); });
    return steps;
  }

  /** Win rate on matured proposals: signed / (signed + lost after reaching proposal). */
  function winRate(deals) {
    const won = deals.filter((d) => d.stage === "signed").length;
    const lostMature = deals.filter((d) => d.stage === "lost" && d.max_stage >= 2).length;
    return { won, matured: won + lostMature, rate: ratio(won, won + lostMature) };
  }

  /** Value-weighted on-time collection among invoices already due. */
  function onTimeCollection(invoices) {
    const due = invoices.filter((i) => i.is_due);
    const amt = due.reduce((a, i) => a + i.amount, 0);
    const onTime = due.reduce((a, i) => a + i.on_time_amount, 0);
    return { invoices_due: due.length, due_amount: amt, on_time_amount: onTime, rate: ratio(onTime, amt) };
  }

  // ---------- campaign gates (scale / hold / pivot-stop) ----------
  function evaluateGate(c, ctx) {
    const g = c.gate || {};
    const day = ctx.day;
    let value = null, sample = null, verdict = "insufficient_data", note = "";
    if (g.metric === "win_rate") {
      const w = winRate(ctx.deals.filter((d) => d.campaign_id === c.id));
      value = w.rate; sample = w.matured;
      if (sample < (g.min_sample || 0)) note = `Only ${sample} matured proposals; gate needs ${g.min_sample}.`;
      else verdict = value >= g.scale ? "scale" : value < g.stop ? "pivot_stop" : "hold";
    } else if (g.metric === "on_time_collection") {
      const inv = ctx.invoices.filter((i) => !g.terms || i.terms === g.terms);
      const o = onTimeCollection(inv); value = o.rate; sample = o.invoices_due;
      if (sample < (g.min_sample || 0)) note = `Only ${sample} invoices due; gate needs ${g.min_sample}.`;
      else verdict = value >= g.scale ? "scale" : value < g.stop ? "pivot_stop" : "hold";
    } else if (g.metric === "campus_approvals") {
      const camps = ctx.campuses || [];
      value = camps.filter((x) => x.approval === "approved").length;
      const upg = camps.reduce((a, x) => a + num(x.upgrade_opportunities), 0);
      sample = camps.length;
      note = `${upg} qualified upgrade opportunities (gate needs ${g.upgrades || 0}).`;
      if (value >= g.scale && upg >= (g.upgrades || 0)) verdict = "scale";
      else if (day >= (g.by_day || 0) && value < g.stop) verdict = "pivot_stop";
      else verdict = "hold";
    } else if (g.metric === "paid_deals") {
      const ds = ctx.deals.filter((d) => d.campaign_id === c.id);
      value = ds.filter((d) => d.stage === "signed" && d.paid > 0 && d.paid >= d.amount).length;
      const cash = ds.reduce((a, d) => a + d.paid, 0);
      const spendRatio = ratio(num(c.spend), cash);
      sample = ds.length;
      note = `Acquisition spend is ${spendRatio == null ? "N/A" : Math.round(spendRatio * 100) + "%"} of cash collected.`;
      if (value >= g.scale && spendRatio != null && spendRatio <= (g.max_spend_ratio || 1)) verdict = "scale";
      else if (value < g.stop || (spendRatio != null && spendRatio > (g.stop_spend_ratio || 9))) verdict = day >= (g.by_day || 0) ? "pivot_stop" : "hold";
      else verdict = "hold";
    } else if (g.metric === "viable_proposals") {
      const ds = ctx.deals.filter((d) => d.campaign_id === c.id);
      value = ds.filter((d) => d.max_stage >= 2 && d.stage !== "lost").length;
      sample = ds.length;
      if (value >= g.scale) verdict = "scale";
      else if (day >= (g.by_day || 0) && value < g.scale) verdict = "pivot_stop";
      else verdict = "hold";
    } else {
      note = "No gate defined.";
    }
    return { metric: g.metric || null, value, sample, verdict, note, scale_at: g.scale ?? null, stop_at: g.stop ?? null, label: g.label || "" };
  }

  // ---------- main metrics ----------
  function computeMetrics(state) {
    const s = state.settings;
    const asOf = asOfMs(s), open = openingMs(s), start = t(s.window_start);
    const deals = enrichDeals(state);
    const invoices = enrichInvoices(state);
    const rc = classifyReceipts(state);
    const cash = rc.pre.reduce((a, r) => a + signedAmt(r), 0);
    const refunds = rc.pre.filter((r) => r.type === "refund").reduce((a, r) => a + Math.abs(num(r.amount)), 0);
    const postEventCash = rc.post.reduce((a, r) => a + signedAmt(r), 0);
    const expectedRemaining = deals.reduce((a, d) => a + d.expected_remaining, 0);
    const forecast = cash + expectedRemaining;
    const signed = deals.filter((d) => d.stage === "signed");
    const signedValue = signed.reduce((a, d) => a + d.amount, 0);
    const outstandingSigned = signed.reduce((a, d) => a + d.remaining, 0);
    const overdue = invoices.reduce((a, i) => a + (i.status === "overdue" ? i.outstanding : 0), 0);
    const openPipeline = deals.filter((d) => !["signed", "lost"].includes(d.stage));
    const daysRemaining = Math.max(0, Math.ceil((open - asOf) / DAY));
    const day = Math.max(1, Math.floor((asOf - start) / DAY) + 1);
    const base = num(s.base_target), stretch = num(s.stretch_target);
    const campaigns = (state.campaigns || []).map((c) => {
      const ds = deals.filter((d) => d.campaign_id === c.id);
      const w = winRate(ds);
      let cashC = ds.reduce((a, d) => a + d.paid, 0);
      let exp = ds.reduce((a, d) => a + d.expected_remaining, 0);
      if (c.kind === "collection") {
        // A collection bet owns no deals; it is measured on the invoices under its terms.
        const inv = invoices.filter((i) => !c.gate || !c.gate.terms || i.terms === c.gate.terms);
        cashC = inv.reduce((a, i) => a + Math.max(0, i.paid), 0);
        exp = inv.reduce((a, i) => a + i.outstanding * clamp01(i.deal_p_timely == null ? 0.8 : i.deal_p_timely), 0);
      }
      return Object.assign({}, c, {
        deals: ds.length, funnel: funnel(ds), win: w,
        signed_value: ds.filter((d) => d.stage === "signed").reduce((a, d) => a + d.amount, 0),
        cash: cashC, expected_remaining: exp, forecast: cashC + exp,
        forecast_vs_target: ratio(cashC + exp, num(c.target_cash)),
        budget_used: ratio(num(c.spend), num(c.budget)),
        spend_per_lakh_cash: cashC > 0 ? num(c.spend) / (cashC / 100000) : null,
        gate: evaluateGate(c, { deals, invoices, campuses: state.campuses, day }),
      });
    });
    const segments = {};
    for (const d of deals) {
      const g = (segments[d.segment] = segments[d.segment] || { segment: d.segment, deals: 0, signed: 0, signed_value: 0, cash: 0, expected_remaining: 0 });
      g.deals++; if (d.stage === "signed") { g.signed++; g.signed_value += d.amount; }
      g.cash += d.paid; g.expected_remaining += d.expected_remaining;
    }
    const excludedLate = deals.filter((d) => !d.fits_deadline && !["signed", "lost"].includes(d.stage));
    const tasks = state.tasks || [];
    return {
      as_of: s.as_of, opening_at: s.opening_at, day, days_remaining: daysRemaining,
      cash, refunds, post_event_cash: postEventCash, future_dated_receipts: rc.future.length, undated_receipts: rc.undated.length,
      expected_remaining: expectedRemaining, forecast,
      base_target: base, stretch_target: stretch,
      gap_to_base: Math.max(0, base - cash), gap_to_stretch: Math.max(0, stretch - cash),
      forecast_gap_to_base: base - forecast, forecast_gap_to_stretch: stretch - forecast,
      required_per_day_base: daysRemaining > 0 ? Math.max(0, base - cash) / daysRemaining : null,
      signed_value: signedValue, signed_count: signed.length,
      outstanding_signed: outstandingSigned, overdue,
      open_pipeline_value: openPipeline.reduce((a, d) => a + d.amount, 0),
      open_pipeline_count: openPipeline.length,
      excluded_late_value: excludedLate.reduce((a, d) => a + d.amount, 0), excluded_late_count: excludedLate.length,
      funnel: funnel(deals), win: winRate(deals),
      on_time_collection: onTimeCollection(invoices),
      on_time_by_terms: {
        cash_first: onTimeCollection(invoices.filter((i) => i.terms === "cash_first")),
        standard: onTimeCollection(invoices.filter((i) => i.terms !== "cash_first")),
      },
      spend: (state.campaigns || []).reduce((a, c) => a + num(c.spend), 0),
      budget: (state.campaigns || []).reduce((a, c) => a + num(c.budget), 0),
      campaigns, segments: Object.values(segments),
      tasks_open: tasks.filter((x) => x.status !== "done").length,
      tasks_overdue: tasks.filter((x) => x.status !== "done" && t(x.due) < t(s.as_of + "T00:00:00+05:30")).length,
      deals, invoices,
    };
  }

  /** Cumulative pre-event cleared cash by day, for the cash curve. */
  function cashSeries(state) {
    const s = state.settings;
    const start = t(s.window_start), asOf = asOfMs(s);
    const pre = classifyReceipts(state).pre.slice().sort((a, b) => t(a.cleared_at) - t(b.cleared_at));
    const out = []; let cum = 0, i = 0;
    for (let d = start; d <= asOf; d += DAY) {
      const end = d + DAY - 1;
      while (i < pre.length && t(pre[i].cleared_at) <= end) cum += signedAmt(pre[i++]);
      out.push({ day: out.length + 1, cash: cum });
    }
    return out;
  }

  // ---------- planning model (scenario simulator) ----------
  /** rows: [{segment, prospects, talk_rate, proposal_rate, win_rate, avg_deal, paid_pct}] */
  function planModel(rows, effort) {
    const e = Object.assign({ research: 1, meeting: 1, proposal: 2, closure: 4, collection: 3 }, effort || {});
    const out = rows.map((r) => {
      const talks = Math.round(num(r.prospects) * num(r.talk_rate));
      const proposals = Math.round(talks * num(r.proposal_rate));
      const wins = Math.round(proposals * num(r.win_rate));
      const contracted = wins * num(r.avg_deal);
      const cash = contracted * num(r.paid_pct);
      return Object.assign({}, r, { talks, proposals, wins, contracted, cash });
    });
    const sum = (k) => out.reduce((a, r) => a + r[k], 0);
    const tot = { prospects: sum("prospects"), talks: sum("talks"), proposals: sum("proposals"), wins: sum("wins"), contracted: sum("contracted"), cash: sum("cash") };
    tot.realization = ratio(tot.cash, tot.contracted);
    tot.hours = tot.prospects * e.research + tot.talks * e.meeting + tot.proposals * e.proposal + tot.wins * e.closure + tot.wins * e.collection;
    return { rows: out, total: tot };
  }

  // ---------- validation ----------
  function validateReceipt(r, state) {
    const errs = [];
    if (!r.id || !/^[A-Za-z0-9_\-:.]+$/.test(r.id)) errs.push("Receipt reference is required (letters, digits, - _ : .).");
    if (!(num(r.amount) > 0)) errs.push("Amount must be a positive number of rupees.");
    if (!r.cleared_at || !isFinite(t(r.cleared_at))) errs.push("Cleared date is required.");
    if (!r.deal_id) errs.push("Pick the deal this receipt pays.");
    const dup = (state.receipts || []).find((x) => x.id === r.id);
    if (dup) errs.push(`Receipt ${r.id} already exists; a duplicate reference is not counted twice.`);
    if (r.type !== "refund" && r.invoice_id) {
      const inv = enrichInvoices(state).find((i) => i.id === r.invoice_id);
      if (inv && num(r.amount) > inv.outstanding + 0.5) errs.push(`Amount exceeds the invoice's outstanding ${fmtL(inv.outstanding)}.`);
    }
    if (r.cleared_at && t(r.cleared_at) > asOfMs(state.settings)) errs.push("Cleared date is after the as-of date; record it when it clears.");
    return errs;
  }

  // ---------- safe arithmetic for the copilot ----------
  function safeCalc(expr) {
    const s = String(expr).replace(/,/g, "");
    if (!/^[\d\s+\-*/().%]+$/.test(s)) throw new Error("Only numbers and + - * / ( ) % are allowed.");
    let i = 0;
    const peek = () => s[i], skip = () => { while (s[i] === " ") i++; };
    function factor() {
      skip();
      if (peek() === "(") { i++; const v = expr0(); skip(); if (s[i++] !== ")") throw new Error("Missing )"); return v; }
      if (peek() === "-") { i++; return -factor(); }
      const m = /^\d+(\.\d+)?/.exec(s.slice(i));
      if (!m) throw new Error("Bad number at position " + i);
      i += m[0].length; skip();
      let v = parseFloat(m[0]);
      if (peek() === "%") { i++; v = v / 100; }
      return v;
    }
    function term() { let v = factor(); for (;;) { skip(); const c = peek(); if (c === "*" || c === "/") { i++; const r = factor(); if (c === "/" && r === 0) throw new Error("Division by zero"); v = c === "*" ? v * r : v / r; } else return v; } }
    function expr0() { let v = term(); for (;;) { skip(); const c = peek(); if (c === "+" || c === "-") { i++; const r = term(); v = c === "+" ? v + r : v - r; } else return v; } }
    const v = expr0(); skip();
    if (i < s.length) throw new Error("Unexpected input at position " + i);
    return v;
  }

  // ---------- generic record query (used by the copilot) ----------
  function matchFilter(row, f) {
    const v = row[f.field], x = f.value;
    switch (f.op || "==") {
      case "==": return String(v) === String(x);
      case "!=": return String(v) !== String(x);
      case ">": return num(v) > num(x);
      case ">=": return num(v) >= num(x);
      case "<": return num(v) < num(x);
      case "<=": return num(v) <= num(x);
      case "contains": return String(v ?? "").toLowerCase().includes(String(x).toLowerCase());
      case "in": return (Array.isArray(x) ? x : String(x).split(",")).map((y) => String(y).trim()).includes(String(v));
      case "before": return t(v) < t(x);
      case "after": return t(v) > t(x);
      default: throw new Error("Unknown op " + f.op);
    }
  }
  function queryRows(rows, q) {
    q = q || {};
    let r = rows.filter((row) => (q.filters || []).every((f) => matchFilter(row, f)));
    const metric = q.metric || (q.group_by ? "count" : "rows");
    const agg = (set) => {
      if (metric === "count") return set.length;
      if (metric === "sum") return set.reduce((a, x) => a + num(x[q.field]), 0);
      if (metric === "avg") return set.length ? set.reduce((a, x) => a + num(x[q.field]), 0) / set.length : null;
      if (metric === "median") { const v = set.map((x) => num(x[q.field])).sort((a, b) => a - b); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null; }
      if (metric === "min") return set.length ? Math.min(...set.map((x) => num(x[q.field]))) : null;
      if (metric === "max") return set.length ? Math.max(...set.map((x) => num(x[q.field]))) : null;
      if (metric === "distinct") return new Set(set.map((x) => x[q.field])).size;
      throw new Error("Unknown metric " + metric);
    };
    if (metric === "rows") {
      if (q.sort_by) r = r.slice().sort((a, b) => (q.sort_dir === "asc" ? 1 : -1) * (typeof a[q.sort_by] === "number" ? a[q.sort_by] - b[q.sort_by] : String(a[q.sort_by]).localeCompare(String(b[q.sort_by]))));
      const lim = Math.min(q.limit || 25, 60);
      const pick = q.fields && q.fields.length ? (x) => Object.fromEntries(q.fields.map((k) => [k, x[k]])) : (x) => x;
      return { matched: r.length, returned: Math.min(lim, r.length), rows: r.slice(0, lim).map(pick) };
    }
    if (!q.group_by) return { matched: r.length, value: agg(r) };
    const groups = {};
    for (const x of r) (groups[x[q.group_by]] = groups[x[q.group_by]] || []).push(x);
    return { matched: r.length, groups: Object.entries(groups).map(([k, set]) => ({ [q.group_by]: k, n: set.length, value: agg(set) })).sort((a, b) => (b.value ?? 0) - (a.value ?? 0)) };
  }

  // ======================================================================
  // Historical dataset (CampusFest 2025, supplied Challenge B workbook)
  // Rules from the workbook's "Read me": dedupe identical source IDs; histories are
  // full-state versions, so take the latest version <= the cutoff (end of day IST);
  // never let a later record leak into an earlier snapshot.
  // ======================================================================
  const HIST_ID = {
    interactions: "interaction_id", qualification: "history_id", opportunity_history: "history_id",
    brands: "brand_id", contacts: "contact_id", campaigns: "sponsor_campaign_id",
    opportunities: "opportunity_id", activations: "activation_id",
  };
  const HIST_TIME = {
    interactions: "occurred_at", qualification: "effective_at", opportunity_history: "effective_at",
    brands: "created_at", contacts: "created_at", campaigns: "created_at", opportunities: "created_at",
    activations: "linked_at", targets: "effective_at",
  };

  function histDedupe(rows, idField) {
    const m = new Map();
    for (const r of rows) if (!m.has(r[idField])) m.set(r[idField], r);
    return [...m.values()];
  }
  function histAudit(H) {
    const out = {};
    for (const [k, rows] of Object.entries(H.tables)) {
      const id = HIST_ID[k];
      out[k] = { rows: rows.length, unique: id ? new Set(rows.map((r) => r[id])).size : rows.length };
      out[k].duplicates_removed = out[k].rows - out[k].unique;
    }
    return out;
  }
  /** Rows of a table visible at cutoff; histories collapse to the latest version per entity. */
  function histTable(H, table, cutoff) {
    const rows = H.tables[table];
    if (!rows) throw new Error("Unknown historical table " + table + ". Tables: " + Object.keys(H.tables).join(", "));
    const c = cutoff ? endOfDayIST(cutoff) : Infinity;
    let r = HIST_ID[table] ? histDedupe(rows, HIST_ID[table]) : rows.slice();
    const tf = HIST_TIME[table];
    if (tf) r = r.filter((x) => t(x[tf]) <= c);
    const latestKey = table === "qualification" ? "brand_id" : table === "opportunity_history" ? "opportunity_id" : null;
    if (latestKey) {
      const latest = new Map();
      for (const x of r.slice().sort((a, b) => t(a.effective_at) - t(b.effective_at) || String(a.history_id).localeCompare(String(b.history_id)))) latest.set(x[latestKey], x);
      r = [...latest.values()];
    }
    return r;
  }
  function histTargetAt(H, cutoff) {
    const c = cutoff ? endOfDayIST(cutoff) : Infinity;
    const v = H.tables.targets.filter((x) => t(x.effective_at) <= c).sort((a, b) => t(a.effective_at) - t(b.effective_at));
    return v[v.length - 1] || null;
  }
  function histCampaignFunnel(H, cutoff) {
    const camps = histTable(H, "campaigns", null);
    const ix = histTable(H, "interactions", cutoff);
    const q = histTable(H, "qualification", cutoff);
    const opps = histTable(H, "opportunities", cutoff);
    const oh = histTable(H, "opportunity_history", cutoff);
    const ohById = Object.fromEntries(oh.map((x) => [x.opportunity_id, x]));
    const rows = camps.map((c) => {
      const id = c.sponsor_campaign_id;
      const I = ix.filter((x) => x.sponsor_campaign_id === id);
      const brands = (pred) => new Set(I.filter(pred).map((x) => x.brand_id)).size;
      const O = opps.filter((o) => o.sponsor_campaign_id === id);
      const latest = O.map((o) => ohById[o.opportunity_id]).filter(Boolean);
      const confirmed = latest.filter((x) => x.stage === "partner_confirmed");
      const lost = latest.filter((x) => x.stage === "lost" || x.stage === "withdrawn");
      const touched = brands((x) => ["outreach_sent", "introduction_received", "web_inbound"].includes(x.event_type));
      const positive = brands((x) => x.event_type === "replied" && x.outcome === "positive");
      const meetings = brands((x) => x.event_type === "meeting_held");
      const qualified = q.filter((x) => x.sponsor_campaign_id === id && x.qualification_status === "qualified").length;
      return {
        campaign_id: id, campaign: c.campaign_name, channel: c.channel,
        attempts: new Set(I.map((x) => x.attempt_id)).size,
        brands_touched: touched, positive_reply_brands: positive, meeting_brands: meetings,
        qualified_brands: qualified, opportunities: O.length,
        confirmed: confirmed.length, lost_or_withdrawn: lost.length,
        confirmed_value_inr: confirmed.reduce((a, x) => a + num(x.confirmed_value_inr), 0),
        open_proposed_value_inr: latest.filter((x) => !["partner_confirmed", "lost", "withdrawn"].includes(x.stage)).reduce((a, x) => a + num(x.proposed_value_inr), 0),
        touched_to_confirmed: ratio(confirmed.length, touched),
        opp_win_rate: ratio(confirmed.length, confirmed.length + lost.length),
        opt_outs: I.filter((x) => x.event_type === "opt_out").length,
      };
    });
    return rows;
  }
  function histOverview(H, cutoff) {
    const f = histCampaignFunnel(H, cutoff);
    const sum = (k) => f.reduce((a, r) => a + r[k], 0);
    const q = histTable(H, "qualification", cutoff);
    const oh = histTable(H, "opportunity_history", cutoff);
    const tgt = histTargetAt(H, cutoff);
    const confirmed = oh.filter((x) => x.stage === "partner_confirmed");
    const vals = confirmed.map((x) => num(x.confirmed_value_inr)).sort((a, b) => a - b);
    const stageCounts = {};
    for (const x of oh) stageCounts[x.stage] = (stageCounts[x.stage] || 0) + 1;
    const qualCounts = {};
    for (const x of q) qualCounts[x.qualification_status] = (qualCounts[x.qualification_status] || 0) + 1;
    return {
      cutoff: cutoff || "all records", event: H.tables.event[0],
      target_in_force: tgt,
      brands_touched: new Set(histTable(H, "interactions", cutoff).filter((x) => ["outreach_sent", "introduction_received", "web_inbound"].includes(x.event_type)).map((x) => x.brand_id)).size,
      qualified_brands: qualCounts.qualified || 0,
      confirmed_partnerships: confirmed.length,
      confirmed_value_inr: vals.reduce((a, b) => a + b, 0),
      median_confirmed_value_inr: vals.length ? (vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : null,
      qualified_vs_goal: tgt ? ratio(qualCounts.qualified || 0, num(tgt.qualified_brands_goal)) : null,
      confirmed_vs_goal: tgt ? ratio(confirmed.length, num(tgt.confirmed_partnerships_goal)) : null,
      opportunity_stage_counts: stageCounts, qualification_counts: qualCounts,
      warm_or_inbound_share_of_confirmed: ratio(f.filter((r) => ["introduction", "web_inbound"].includes(r.channel)).reduce((a, r) => a + r.confirmed, 0), sum("confirmed")),
      note: "Confirmed value is a reported partnership amount, not bank receipt (per the dataset's own guidance).",
    };
  }
  /** Days from opportunity creation to first partner_confirmed version (deduped). */
  function histDaysToConfirm(H) {
    const opps = Object.fromEntries(histTable(H, "opportunities", null).map((o) => [o.opportunity_id, o]));
    const first = {};
    for (const x of histDedupe(H.tables.opportunity_history, "history_id")) {
      if (x.stage !== "partner_confirmed") continue;
      if (!first[x.opportunity_id] || t(x.effective_at) < t(first[x.opportunity_id])) first[x.opportunity_id] = x.effective_at;
    }
    const days = Object.entries(first).filter(([id]) => opps[id]).map(([id, at]) => (t(at) - t(opps[id].created_at)) / DAY).sort((a, b) => a - b);
    return { n: days.length, median_days: days.length ? days[Math.floor(days.length / 2)] : null, min: days[0] ?? null, max: days[days.length - 1] ?? null };
  }

  const api = {
    STAGES, STAGE_LABEL, round, lakh, fmtL, ratio, endOfDayIST,
    maxStageReached, dedupeReceipts, classifyReceipts, enrichDeals, enrichInvoices, rankUnpaidInvoices,
    funnel, winRate, onTimeCollection, evaluateGate, computeMetrics, cashSeries, planModel,
    validateReceipt, safeCalc, queryRows,
    histAudit, histTable, histTargetAt, histCampaignFunnel, histOverview, histDaysToConfirm,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SponsorEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
