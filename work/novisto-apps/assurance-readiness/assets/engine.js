/* Assurance Readiness Check: scoring and link encoding.
   Pure functions, no DOM. Used by the page (window.ARCEngine) and by the tests (require). */
(function (root) {
  "use strict";

  function optionByCode(data, code) {
    for (var i = 0; i < data.scale.options.length; i++) if (data.scale.options[i].code === code) return data.scale.options[i];
    return null;
  }
  function regimeBy(data, key, val) {
    for (var i = 0; i < data.regimes.length; i++) if (data.regimes[i][key] === val) return data.regimes[i];
    return null;
  }
  function levelBy(data, key, val) {
    for (var i = 0; i < data.profile.levels.length; i++) if (data.profile.levels[i][key] === val) return data.profile.levels[i];
    return null;
  }

  /* state: { regime:'csrd', year:2027|0, month:1-12, level:'limited'|'reasonable'|'unsure', answers:{qid:code} } */
  function encode(state, data) {
    var r = regimeBy(data, "id", state.regime), l = levelBy(data, "id", state.level || "unsure");
    if (!r || !l) return "";
    var a = data.questions.map(function (q) { return (state.answers && state.answers[q.id]) || "-"; }).join("");
    return ["v" + data.meta.schemaVersion, r.code, state.year || 0, state.month || 12, l.code, a].join(".");
  }

  function decode(str, data) {
    if (typeof str !== "string") return { error: "empty" };
    var p = str.split(".");
    if (p.length !== 6) return { error: "format" };
    if (p[0] !== "v" + data.meta.schemaVersion) return { error: "version" };
    var r = regimeBy(data, "code", p[1]), l = levelBy(data, "code", p[4]);
    var year = parseInt(p[2], 10), month = parseInt(p[3], 10);
    if (!r || !l || isNaN(year) || isNaN(month) || month < 1 || month > 12) return { error: "format" };
    if (year !== 0 && (year < 2000 || year > 2100)) return { error: "format" };
    if (p[5].length !== data.questions.length) return { error: "format" };
    var answers = {};
    for (var i = 0; i < p[5].length; i++) {
      var c = p[5].charAt(i);
      if (c === "-") continue;
      if (!optionByCode(data, c)) return { error: "format" };
      answers[data.questions[i].id] = c;
    }
    return { state: { regime: r.id, year: year, month: month, level: l.id, answers: answers } };
  }

  /* Where the first assured period sits relative to today. Period = the 12 months ending on the
     last day of `month` in `year`. */
  function timing(state, now) {
    if (!state.year) return { id: "unknown" };
    now = now || new Date();
    var end = new Date(Date.UTC(state.year, state.month, 0));            // last day of month
    var start = new Date(Date.UTC(state.year - 1, state.month, 1));      // first day after previous year-end
    var mToStart = monthsBetween(now, start), mToEnd = monthsBetween(now, end);
    var id = now > end ? "ended" : now >= start ? "underway" : mToStart <= 12 ? "soon" : "runway";
    return { id: id, start: start, end: end, monthsToStart: mToStart, monthsToEnd: mToEnd };
  }
  function monthsBetween(a, b) {
    return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24 * 30.4375));
  }

  function band(data, score) {
    var b = data.scale.bands;
    for (var i = 0; i < b.length; i++) if (score >= b[i].min) return b[i];
    return b[b.length - 1];
  }

  function isComplete(state, data) {
    return data.questions.every(function (q) { return state.answers && state.answers[q.id]; });
  }

  function assess(state, data, now) {
    var reasonable = state.level === "reasonable";
    var t = timing(state, now);
    var inPeriod = t.id === "underway" || t.id === "ended";
    var rows = data.questions.map(function (q, i) {
      var opt = optionByCode(data, state.answers[q.id] || "9") || { value: 0, unknown: true };
      var w = (q.weight || 1) * (reasonable ? (q.reasonableWeight || 1) : 1);
      var deficit = (3 - opt.value) / 3;
      var rank = deficit * w * (inPeriod && q.hardToFixLater ? data.scale.inPeriodMultiplier : 1);
      return { q: q, index: i, value: opt.value, unknown: !!opt.unknown, weight: w, deficit: deficit, rank: rank };
    });

    var areas = data.areas.map(function (a) {
      var got = 0, max = 0;
      rows.forEach(function (r) { if (r.q.area === a.id) { got += r.value * r.weight; max += 3 * r.weight; } });
      var score = max ? Math.round((got / max) * 100) : 0;
      return { id: a.id, name: a.name, score: score, band: band(data, score), areaWeight: reasonable ? (a.reasonableAreaWeight || 1) : 1 };
    });
    var wsum = 0, ssum = 0;
    areas.forEach(function (a) { wsum += a.areaWeight; ssum += a.score * a.areaWeight; });
    var overall = Math.round(ssum / wsum);

    var ranked = rows.filter(function (r) { return r.deficit > 0; })
      .sort(function (x, y) { return y.rank - x.rank || x.index - y.index; });
    var gaps = ranked.slice(0, 3);

    // 90-day plan: anchors + fixes for every question scoring below "Documented", by phase.
    var cap = data.plan.maxFixesPerPhase;
    var phases = data.plan.phases.map(function (ph) {
      var fixes = ranked.filter(function (r) { return r.value < 2 && r.q.gap.phase === ph.id; }).slice(0, cap)
        .map(function (r) { return { action: r.q.gap.fix, owner: r.q.gap.owner, area: r.q.area, qid: r.q.id }; });
      return { id: ph.id, title: ph.title, items: [{ action: ph.anchor.action, owner: ph.anchor.owner, anchor: true }].concat(fixes) };
    });

    var regime = regimeBy(data, "id", state.regime);
    var areaScore = {};
    areas.forEach(function (a) { areaScore[a.id] = a; });
    var metrics = (regime ? regime.metrics : []).map(function (id) {
      var m = null;
      data.metrics.forEach(function (x) { if (x.id === id) m = x; });
      if (!m) return null;
      var weakest = m.areas.map(function (a) { return areaScore[a]; }).sort(function (x, y) { return x.score - y.score; })[0];
      return { id: m.id, name: m.name, evidence: m.evidence, finding: m.finding, weakest: weakest,
        note: regime.metricNotes && regime.metricNotes[id] };
    }).filter(Boolean);

    return {
      regime: regime, level: state.level, timing: t, areas: areas, overall: overall, overallBand: band(data, overall),
      gaps: gaps, unknowns: rows.filter(function (r) { return r.unknown; }), phases: phases, metrics: metrics
    };
  }

  var E = { encode: encode, decode: decode, assess: assess, timing: timing, isComplete: isComplete, band: band };
  if (typeof module !== "undefined" && module.exports) module.exports = E; else root.ARCEngine = E;
})(typeof window !== "undefined" ? window : this);
