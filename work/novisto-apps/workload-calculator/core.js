/* Shared by the browser and by build.js/tests. Pure functions only: no DOM, no network. */
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.WLC = f(); })(this, function () {
  "use strict";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var CUR = ["USD", "EUR", "GBP", "CAD", "AUD", "CHF"];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function num(v) { v = parseFloat(v); return isFinite(v) && v > 0 ? v : 0; }
  function month(v, d) { v = parseInt(v, 10); return v >= 1 && v <= 12 ? v : d; }
  function monthsOf(s, e) { var out = [], m = s; for (var i = 0; i < 12; i++) { out.push(m); if (m === e) break; m = m % 12 + 1; } return out; }
  function fmt(n, d) { return Number(n).toLocaleString("en-US", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); }
  function money(cur, v) { try { return Number(v).toLocaleString("en-US", { style: "currency", currency: cur, maximumFractionDigits: 0 }); } catch (e) { return cur + " " + fmt(v); } }

  function defaultState(D) {
    var a = D.assumptions;
    return { company: "", cur: a.currency, rate: a.rate, hpm: a.hoursPerMonth, gather: a.gatherShare, capture: a.capture,
      items: D.items.map(function (it) { return { id: it.id, name: it.name, on: !!it.on, people: it.people, hours: it.hours, count: it.count, start: it.start, end: it.end, fees: it.fees, w: D.topics.map(function (t) { return it.topics[t.id] || 0; }) }; }) };
  }

  function calc(st, D) {
    var T = D.topics, r = { cur: st.cur, items: [], monthly: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hours: 0, fees: 0, requests: 0 };
    var g = Math.min(num(st.gather), 100) / 100, cap = Math.min(num(st.capture), 100) / 100, rate = num(st.rate), hpm = num(st.hpm) || 160;
    var sum = T.map(function () { return 0; }), max = T.map(function () { return 0; }), askers = T.map(function () { return 0; });
    st.items.forEach(function (it) {
      if (!it.on) return;
      var each = num(it.people) * num(it.hours), n = num(it.count), h = each * n, ms = monthsOf(month(it.start, 1), month(it.end, 12));
      var fees = num(it.fees), wsum = it.w.reduce(function (a, b) { return a + num(b); }, 0);
      ms.forEach(function (m) { r.monthly[m - 1] += h / ms.length; });
      T.forEach(function (t, i) {
        var u = wsum ? each * g * num(it.w[i]) / wsum : 0; // gathering hours on this topic for ONE instance of the request
        if (u > 0) { sum[i] += u * n; if (u > max[i]) max[i] = u; askers[i] += n; }
      });
      r.items.push({ id: it.id, name: it.name, people: num(it.people), each: num(it.hours), count: n, hours: h, fees: fees, cost: h * rate + fees, months: ms, start: ms[0], end: ms[ms.length - 1] });
      r.hours += h; r.fees += fees; r.requests += n;
    });
    r.labour = r.hours * rate; r.cost = r.labour + r.fees; r.rate = rate; r.hpm = hpm;
    r.fte = r.hours / (hpm * 12);
    r.peakHours = Math.max.apply(null, r.monthly); r.peakFte = r.peakHours / hpm;
    r.peak = []; r.busy = [];
    r.monthly.forEach(function (h, i) { if (r.peakHours > 0 && h >= r.peakHours - 1e-9) r.peak.push(i); if (r.peakHours > 0 && h >= r.peakHours * 0.8) r.busy.push(i); });
    r.avgMonth = r.hours / 12;
    r.gatherHours = r.hours * g; r.gatherPct = g * 100; r.capturePct = cap * 100;
    r.topics = T.map(function (t, i) { return { id: t.id, name: t.name, hours: sum[i], once: max[i], dup: Math.max(0, sum[i] - max[i]), askers: askers[i] }; });
    r.dupHours = r.topics.reduce(function (a, t) { return a + t.dup; }, 0);
    r.overlapPct = r.gatherHours > 0 ? r.dupHours / r.gatherHours * 100 : 0;
    r.saveHours = r.dupHours * cap; r.saveCost = r.saveHours * rate;
    r.savePct = r.hours > 0 ? r.saveHours / r.hours * 100 : 0;
    return r;
  }

  function range(ms) { return ms.length === 12 ? "All year" : ms.length === 1 ? MONTHS[ms[0] - 1] : MONTHS[ms[0] - 1] + " to " + MONTHS[ms[ms.length - 1] - 1]; }
  function list(ix) { return ix.map(function (i) { return MONTHS[i]; }).join(", "); }
  function peakLine(r) { if (!r.hours) return "No requests selected"; return r.peak.length === 12 ? "Even across the year" : list(r.peak); }

  /* Plain-text result, used for email, copy and the saved-results summary. */
  function text(st, r, D, title) {
    var L = [], m = function (v) { return money(st.cur, v); };
    L.push((title || "Ratings and questionnaire workload") + (st.company ? ": " + st.company : ""));
    L.push("Estimate from the " + D.meta.toolName + " (Novisto). Rules last checked " + D.meta.lastReviewed + ".");
    L.push("");
    L.push("Per year: " + fmt(r.hours) + " hours, " + m(r.cost) + " (" + fmt(r.fte, 2) + " full-time equivalents) across " + fmt(r.requests) + " requests.");
    L.push("Peak: " + peakLine(r) + " at " + fmt(r.peakHours) + " hours a month (" + fmt(r.peakFte, 1) + " FTE). Average month: " + fmt(r.avgMonth) + " hours.");
    L.push("Overlap: " + fmt(r.overlapPct) + "% of data-gathering hours (" + fmt(r.dupHours) + " hours) go on topics another request also asks for.");
    L.push("Collecting once could save about " + fmt(r.saveHours) + " hours and " + m(r.saveCost) + " a year (" + fmt(r.savePct) + "% of the total).");
    L.push("");
    L.push("By request:");
    r.items.forEach(function (it) { L.push("- " + it.name + ": " + (it.count !== 1 ? fmt(it.count) + " x " : "") + fmt(it.people) + " people x " + fmt(it.each) + " h = " + fmt(it.hours) + " h, " + m(it.cost) + (it.fees ? " incl. " + m(it.fees) + " fees" : "") + ", " + range(it.months)); });
    L.push("");
    L.push("By month (hours): " + r.monthly.map(function (h, i) { return MONTHS[i] + " " + fmt(h); }).join(", "));
    L.push("");
    L.push("Assumptions: " + m(r.rate) + " per hour; " + fmt(r.hpm) + " working hours per person per month; " + fmt(r.gatherPct) + "% of each request is gathering data and evidence; " + fmt(r.capturePct) + "% of duplicated gathering is removed by collecting once. All defaults are estimates.");
    return L.join("\n");
  }
  function legalText(D) { return "Important: " + D.meta.legal; }

  /* HTML for the results panel. Built at build time (pre-render) and again in the browser on every change. */
  function resultsHtml(st, r, D) {
    var m = function (v) { return esc(money(st.cur, v)); }, top = r.peakHours || 1, h = "";
    h += '<div class="kpis">' +
      '<div class="kpi"><span class="k">Hours a year</span><strong>' + fmt(r.hours) + '</strong><span class="s">' + fmt(r.fte, 2) + ' full-time equivalents</span></div>' +
      '<div class="kpi"><span class="k">Cost a year</span><strong>' + m(r.cost) + '</strong><span class="s">' + m(r.labour) + ' time, ' + m(r.fees) + ' fees</span></div>' +
      '<div class="kpi"><span class="k">Peak months</span><strong class="sm">' + esc(peakLine(r)) + '</strong><span class="s">' + fmt(r.peakHours) + ' hours a month, ' + fmt(r.peakFte, 1) + ' FTE</span></div>' +
      '<div class="kpi good"><span class="k">Collecting once could save</span><strong>' + fmt(r.saveHours) + ' h</strong><span class="s">' + m(r.saveCost) + ' a year, ' + fmt(r.savePct) + '% of the total</span></div></div>';
    h += '<h3>Calendar</h3><p class="note">Hours by month. Each request is spread evenly across its months. Busy months are within 20% of the peak.</p>' +
      '<table class="cal"><caption class="vh">Hours by month</caption><thead><tr><th scope="col">Month</th><th scope="col"><span class="vh">Share of peak</span></th><th scope="col" class="r">Hours</th><th scope="col" class="r">FTE</th></tr></thead><tbody>' +
      r.monthly.map(function (v, i) {
        var pk = r.peak.indexOf(i) > -1 && r.peak.length < 12, busy = !pk && r.busy.indexOf(i) > -1 && r.busy.length < 12;
        return '<tr' + (pk ? ' class="pk"' : busy ? ' class="bz"' : "") + '><th scope="row">' + MONTHS[i] + '</th><td class="bar"><svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="' + (v / top * 100).toFixed(1) + '" height="10" rx="1"/></svg></td><td class="r">' + fmt(v) + (pk ? ' <span class="tag">Peak</span>' : busy ? ' <span class="tag q">Busy</span>' : "") + '</td><td class="r">' + fmt(v / r.hpm, 1) + '</td></tr>';
      }).join("") + '</tbody></table>';
    h += '<h3>By request</h3><div class="scroll"><table class="req"><thead><tr><th scope="col">Request</th><th scope="col" class="r">Hours</th><th scope="col" class="r">Cost</th><th scope="col">When</th></tr></thead><tbody>' +
      (r.items.length ? r.items.map(function (it) { return '<tr><th scope="row">' + esc(it.name) + (it.count !== 1 ? ' <span class="x">× ' + fmt(it.count) + '</span>' : "") + '</th><td class="r">' + fmt(it.hours) + '</td><td class="r">' + m(it.cost) + '</td><td>' + esc(range(it.months)) + '</td></tr>'; }).join("") : '<tr><td colspan="4">Tick at least one request.</td></tr>') +
      '</tbody><tfoot><tr><th scope="row">Total</th><td class="r">' + fmt(r.hours) + '</td><td class="r">' + m(r.cost) + '</td><td></td></tr></tfoot></table></div>';
    h += '<h3>Overlap</h3><p class="lead2"><strong>' + fmt(r.overlapPct) + '%</strong> of your data-gathering hours, ' + fmt(r.dupHours) + ' of ' + fmt(r.gatherHours) + ', go on topics that another request also asks for.</p>' +
      '<div class="scroll"><table class="req"><thead><tr><th scope="col">Topic</th><th scope="col" class="r">Requests asking</th><th scope="col" class="r">Gathering hours</th><th scope="col" class="r">If collected once</th><th scope="col" class="r">Duplicated</th></tr></thead><tbody>' +
      r.topics.map(function (t) { return '<tr><th scope="row">' + esc(t.name) + '</th><td class="r">' + fmt(t.askers) + '</td><td class="r">' + fmt(t.hours) + '</td><td class="r">' + fmt(t.once) + '</td><td class="r">' + fmt(t.dup) + '</td></tr>'; }).join("") +
      '</tbody></table></div>' +
      '<p class="note">Collected once means the hours for the single most demanding request on that topic. Saving = duplicated hours × ' + fmt(r.capturePct) + '% capture rate = <strong>' + fmt(r.saveHours) + ' hours, ' + m(r.saveCost) + '</strong> a year. Treat it as an estimate.</p>';
    return h;
  }

  /* One fieldset per request. Pre-rendered at build time and re-rendered in the browser when rows are added or removed. */
  function itemsHtml(st, D) {
    var byId = {}, src = {}; D.items.forEach(function (i) { byId[i.id] = i; }); D.sources.forEach(function (s) { src[s.id] = s; });
    return st.items.map(function (it, ix) {
      var d = byId[it.id], n = esc(it.name), p = "i" + ix + "_";
      function f(key, label, val, extra) { return '<label>' + label + '<input type="number" inputmode="decimal" min="0" step="any" data-f="' + key + '" id="' + p + key + '" value="' + esc(val) + '"' + (extra || "") + '></label>'; }
      function sel(key, label, val) { return '<label>' + label + '<select data-f="' + key + '" id="' + p + key + '">' + MONTHS.map(function (mm, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === +val ? " selected" : "") + '>' + mm + '</option>'; }).join("") + '</select></label>'; }
      return '<fieldset class="item' + (it.on ? "" : " off") + '" data-i="' + ix + '"><legend><label class="chk"><input type="checkbox" data-f="on"' + (it.on ? " checked" : "") + '> ' +
        (d ? '<span>' + n + '</span>' : '<span class="vh">Include</span>') + '</label>' +
        (d ? '<span class="kind">' + esc(d.kind) + '</span>' : '<input type="text" class="nm" data-f="name" value="' + n + '" aria-label="Name of this request" maxlength="60"><button type="button" class="linkbtn" data-rm="' + ix + '">Remove</button>') + '</legend>' +
        '<div class="fgrid">' + f("people", "People", it.people) + f("hours", "Hours each", it.hours) + f("count", "Times a year", it.count) + sel("start", "From", it.start) + sel("end", "To", it.end) + f("fees", "Fees and outside help", it.fees) + '</div>' +
        '<p class="tot" data-tot></p>' +
        (d ? '<details><summary>Why these defaults <span class="tag q">' + esc(d.label) + '</span></summary><p>' + esc(d.effort) + '</p><p>' + esc(d.timing) + '</p><p class="srcs">Sources: ' + d.sources.map(function (s) { return '<a href="' + esc(src[s].url) + '" target="_blank" rel="noopener">' + esc(src[s].publisher) + '</a>'; }).join(", ") + '. <a href="/work/novisto-apps/workload-calculator/' + d.slug + '/">More on ' + n + '</a></p></details>' : "") +
        '<details><summary>Topic mix <span class="tag q">Estimate</span></summary><p>What share of this request asks about each topic. Used only for the overlap figure. Any numbers work: they are scaled to 100.</p><div class="fgrid t">' +
        D.topics.map(function (t, i) { return '<label>' + esc(t.name) + '<input type="number" inputmode="decimal" min="0" step="any" data-w="' + i + '" id="' + p + "w" + i + '" value="' + esc(it.w[i]) + '"></label>'; }).join("") + '</div></details></fieldset>';
    }).join("");
  }

  /* Result in the URL: compact JSON, base64url. Lives in the #fragment, which browsers do not send to the server. */
  function b64e(s) { return (typeof btoa === "function" ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, "utf8").toString("base64")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function b64d(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); return typeof atob === "function" ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, "base64").toString("utf8"); }
  function encode(st) { return b64e(JSON.stringify({ v: 1, n: st.company || "", c: st.cur, r: +st.rate, m: +st.hpm, g: +st.gather, k: +st.capture, i: st.items.map(function (i) { return [i.id, i.on ? 1 : 0, +i.people, +i.hours, +i.count, +i.start, +i.end, +i.fees, i.w.map(Number), i.name]; }) })); }
  function decode(str, D) {
    try {
      var o = JSON.parse(b64d(str)), base = defaultState(D), nT = D.topics.length;
      if (!o || o.v !== 1 || !Array.isArray(o.i) || o.i.length > 60) return null;
      return { company: String(o.n || "").slice(0, 80), cur: CUR.indexOf(o.c) > -1 ? o.c : base.cur, rate: num(o.r), hpm: num(o.m) || base.hpm, gather: Math.min(num(o.g), 100), capture: Math.min(num(o.k), 100),
        items: o.i.map(function (a) {
          var d = D.items.filter(function (x) { return x.id === a[0]; })[0], w = Array.isArray(a[8]) ? a[8] : [];
          return { id: d ? d.id : "custom", name: d ? d.name : String(a[9] || "Other request").slice(0, 60), on: !!a[1], people: num(a[2]), hours: num(a[3]), count: num(a[4]), start: month(a[5], 1), end: month(a[6], 12), fees: num(a[7]), w: D.topics.map(function (t, i) { return i < nT ? num(w[i]) : 0; }) };
        }) };
    } catch (e) { return null; }
  }
  return { MONTHS: MONTHS, CUR: CUR, esc: esc, num: num, fmt: fmt, money: money, monthsOf: monthsOf, defaultState: defaultState, calc: calc, text: text, legalText: legalText, resultsHtml: resultsHtml, itemsHtml: itemsHtml, encode: encode, decode: decode, range: range, peakLine: peakLine };
});
