/* Assurance Readiness Check: page behaviour. No network calls, no cookies, no analytics.
   Everything shown here comes from data/rules.json (built into rules.js). */
(function () {
  "use strict";
  var D = window.ARC_DATA, E = window.ARCEngine, app = document.getElementById("arc-app");
  if (!D || !E || !app) return;

  var ROOT = (document.querySelector('meta[name="arc-root"]') || {}).content || "./";
  var PAGE_REGIME = app.getAttribute("data-regime") || "";
  var MODE = app.getAttribute("data-mode") || "check";
  var V = D.meta.schemaVersion, K_PROGRESS = "arc.progress.v" + V, K_RESULTS = "arc.results.v" + V;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var state, viewingShared = false, toastTimer;

  if (/[?&]embed=1/.test(location.search)) document.body.classList.add("embed");

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function load(key) { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; } }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage unavailable: carry on in memory */ } }
  function drop(key) { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } }
  function regime(id) { return D.regimes.filter(function (r) { return r.id === id; })[0]; }
  function level(id) { return D.profile.levels.filter(function (l) { return l.id === id; })[0]; }
  function urgency(id) { return D.profile.urgency.filter(function (u) { return u.id === id; })[0]; }
  function area(id) { return D.areas.filter(function (a) { return a.id === id; })[0]; }
  function fmt(d) { return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); }
  function plural(n, w) { n = Math.abs(n); return n + " " + w + (n === 1 ? "" : "s"); }
  function abs(path) { return new URL(ROOT + path, location.href).href.split("#")[0].split("?")[0]; }
  function resultLink(code, slug) { return abs(slug + "/") + "#r=" + code; }
  function hashParam(name) { var m = new RegExp("(?:^|[#&])" + name + "=([^&]*)").exec(location.hash); return m ? decodeURIComponent(m[1]) : ""; }
  function toast(msg) {
    var t = document.getElementById("arc-toast"); if (!t) return;
    t.textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.textContent = ""; }, 6000);
  }
  function copy(text, okMsg) {
    function fallback() {
      var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.className = "vh";
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(ta); toast(ok ? okMsg : "Copy didn't work in this browser. Select the text and copy it by hand.");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback); else fallback();
  }
  function mail(subject, body) { location.href = "mailto:?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body); }
  function focusHeading() { var h = app.querySelector("[data-focus]"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); h.scrollIntoView({ block: "start" }); } }
  function novistoUrl(base, content) { return base + (base.indexOf("?") < 0 ? "?" : "&") + D.meta.utm + "&utm_content=" + content; }

  /* ---------- text describing a result ---------- */
  function profileLine(res, st) {
    var lv = level(st.level), bits = [res.regime.name, lv.label];
    if (st.year) bits.push("first assured period ends " + fmt(res.timing.end));
    return bits.join(" · ");
  }
  function timingSentence(res) {
    var t = res.timing;
    if (t.id === "unknown") return "";
    if (t.id === "ended") return "That period ended on " + fmt(t.end) + ".";
    if (t.id === "underway") return "It started on " + fmt(t.start) + " and ends in " + plural(t.monthsToEnd, "month") + ", on " + fmt(t.end) + ".";
    return "It starts in " + plural(t.monthsToStart, "month") + ", on " + fmt(t.start) + ", and ends on " + fmt(t.end) + ".";
  }
  function textResult(res, st, link, brief) {
    var L = [], u = urgency(res.timing.id);
    L.push(D.meta.toolName.toUpperCase() + ": " + res.regime.name);
    L.push("Self-assessment, not an assurance opinion.");
    L.push(profileLine(res, st));
    L.push(u.headline + " " + timingSentence(res));
    L.push("");
    L.push("READINESS BY AREA (0-100)");
    res.areas.forEach(function (a) { L.push("- " + a.name + ": " + a.score + " (" + a.band.label + ")"); });
    L.push("Overall: " + res.overall + " (" + res.overallBand.label + ")");
    L.push("");
    L.push("THREE GAPS MOST LIKELY TO CAUSE FINDINGS");
    if (!res.gaps.length) L.push("None found from your answers. Run a dry run to confirm.");
    res.gaps.forEach(function (g, i) {
      L.push((i + 1) + ". " + g.q.gap.title + " [" + area(g.q.area).name + "]");
      if (!brief) L.push("   Why: " + g.q.gap.why);
      L.push("   First step: " + g.q.gap.fix);
    });
    if (!brief) {
      L.push(""); L.push("EVIDENCE YOUR ASSURANCE PROVIDER IS LIKELY TO REQUEST");
      res.metrics.forEach(function (m) {
        L.push("* " + m.name + (m.note ? " (" + m.note + ")" : ""));
        m.evidence.forEach(function (e) { L.push("   - " + e); });
      });
    }
    L.push(""); L.push("90-DAY PLAN");
    res.phases.forEach(function (p) {
      L.push(p.title);
      p.items.slice(0, brief ? 2 : 99).forEach(function (it) { L.push("   - " + it.action + " (" + it.owner + ")"); });
    });
    L.push(""); L.push("Open the full result: " + link);
    L.push(""); L.push(D.legal.short);
    L.push("Rules last checked " + D.meta.lastReviewedText + ". " + D.meta.toolName + ", powered by Novisto.");
    return L.join("\n");
  }

  /* ---------- rendering: profile ---------- */
  function stepsNav(current) {
    var labels = ["Your situation"].concat(D.areas.map(function (a) { return a.name; })).concat(["Result"]);
    return '<ol class="steps" aria-label="Progress">' + labels.map(function (l, i) {
      return "<li" + (i === current ? ' aria-current="step"' : "") + ">" + (i + 1) + ". " + esc(l) + "</li>";
    }).join("") + "</ol>";
  }
  function renderProfile(err) {
    var r = regime(state.regime), y0 = new Date().getFullYear(), years = [];
    for (var y = y0 - 1; y <= y0 + 5; y++) years.push(y);
    var h = stepsNav(0) + '<h2 data-focus>Your situation</h2><p class="sub">Three questions, so the result fits your regime, your deadline and the level of assurance.</p>';
    if (!PAGE_REGIME) {
      h += '<fieldset class="q"><legend>Which regime are you preparing for?</legend><div class="opts wide">' + D.regimes.map(function (x) {
        return '<label class="opt"><input type="radio" name="regime" value="' + x.id + '"' + (state.regime === x.id ? " checked" : "") + "><span>" + esc(x.name) + "<small>" + esc(x.region) + "</small></span></label>";
      }).join("") + "</div></fieldset>";
    } else {
      h += '<p class="notice"><strong>' + esc(r.name) + ".</strong> " + esc(r.status) + "</p>";
    }
    h += '<fieldset class="q"><legend>Which reporting period will be assured first?</legend>' +
      '<p class="help">' + esc(r ? r.yearHint : "Pick the financial year your first assured report will cover.") + "</p>" +
      '<div class="row"><label>Year the period ends<select name="year"><option value="0"' + (!state.year ? " selected" : "") + ">Not sure yet</option>" +
      years.map(function (y) { return '<option value="' + y + '"' + (state.year === y ? " selected" : "") + ">" + y + "</option>"; }).join("") + "</select></label>" +
      '<label>Month it ends<select name="month">' + MONTHS.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (state.month === i + 1 ? " selected" : "") + ">" + m + "</option>"; }).join("") + "</select></label></div></fieldset>";
    h += '<fieldset class="q"><legend>What level of assurance?</legend>' + (r ? '<p class="help">' + esc(r.levelHint) + "</p>" : "") +
      '<div class="opts wide">' + D.profile.levels.map(function (l) {
        return '<label class="opt"><input type="radio" name="level" value="' + l.id + '"' + (state.level === l.id ? " checked" : "") + "><span>" + esc(l.label) + "<small>" + esc(l.hint) + "</small></span></label>";
      }).join("") + "</div></fieldset>";
    if (err) h += '<p class="err" role="alert">' + esc(err) + "</p>";
    h += '<div class="nav start"><p class="fine">About five minutes. Your answers stay in this browser and are saved here so you can come back.</p><button class="btn primary" data-act="next">Start the questions</button></div>';
    app.innerHTML = h;
  }

  /* ---------- rendering: questions ---------- */
  function renderArea(i, missing) {
    var a = D.areas[i], qs = D.questions.filter(function (q) { return q.area === a.id; });
    var h = stepsNav(i + 1) + '<p class="eyebrow">Area ' + (i + 1) + " of " + D.areas.length + '</p><h2 data-focus>' + esc(a.name) + ": " + esc(a.question) + "</h2>" +
      '<p class="sub">' + esc(a.why) + "</p>";
    h += '<dl class="scale-key">' + D.scale.options.filter(function (o) { return o.hint; }).map(function (o) { return "<div><dt>" + esc(o.label) + ":</dt> <dd>" + esc(o.hint) + ".</dd></div>"; }).join("") + "</dl>";
    qs.forEach(function (q) {
      var miss = missing && missing.indexOf(q.id) >= 0;
      h += '<fieldset class="q" id="f-' + q.id + '"' + (miss ? ' aria-describedby="e-' + q.id + '"' : "") + "><legend>" + esc(q.text) + '</legend><p class="help">' + esc(q.good) + '</p><div class="opts">' +
        D.scale.options.map(function (o) {
          return '<label class="opt"><input type="radio" name="' + q.id + '" value="' + o.code + '"' + (state.answers[q.id] === o.code ? " checked" : "") + "><span>" + esc(o.label) + "</span></label>";
        }).join("") + "</div>" + (miss ? '<p class="err" id="e-' + q.id + '">Pick an answer, or choose “Don\'t know”.</p>' : "") + "</fieldset>";
    });
    if (missing && missing.length) h += '<p class="err" role="alert">' + plural(missing.length, "question") + " on this page still need" + (missing.length === 1 ? "s" : "") + " an answer.</p>";
    h += '<div class="nav"><button class="btn" data-act="back">Back</button><button class="btn primary" data-act="next">' + (i === D.areas.length - 1 ? "See my result" : "Next area") + "</button></div>";
    app.innerHTML = h;
    if (missing && missing.length) { var f = app.querySelector("#f-" + missing[0] + " input"); if (f) f.focus(); }
  }

  /* ---------- rendering: result ---------- */
  function scoreList(areas) {
    return '<ul class="scores">' + areas.map(function (a) {
      return '<li><span class="nm">' + esc(a.name) + '</span><svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="bg" width="100" height="6" rx="3"/><rect class="fill" width="' + a.score + '" height="6" rx="3"/></svg>' +
        '<span class="num">' + a.score + ' / 100</span><span class="lbl"><span class="badge sm t-' + a.band.tone + '">' + esc(a.band.label) + "</span></span></li>";
    }).join("") + "</ul>";
  }
  function gapList(res) {
    if (!res.gaps.length) return '<p class="notice">Your answers show no gaps. That is unusual for a first assured year, so test it: trace ten reported numbers back to source before your provider does.</p>';
    return '<ol class="gaps">' + res.gaps.map(function (g) {
      return "<li><h3>" + esc(g.q.gap.title) + '</h3><p><span class="badge sm">' + esc(area(g.q.area).name) + "</span>" + (g.unknown ? ' <span class="badge sm t-check">You answered “Don\'t know”</span>' : "") + "</p><p><strong>Why it draws findings.</strong> " + esc(g.q.gap.why) +
        "</p><p><strong>First step.</strong> " + esc(g.q.gap.fix) + ' <span class="fine">Owner: ' + esc(g.q.gap.owner) + ".</span></p></li>";
    }).join("") + "</ol>";
  }
  function planHtml(res) {
    return '<div class="plan">' + res.phases.map(function (p) {
      return "<section><h3>" + esc(p.title) + "</h3><ul>" + p.items.map(function (it) {
        return "<li>" + esc(it.action) + '<span class="own">Owner: ' + esc(it.owner) + "</span></li>";
      }).join("") + "</ul></section>";
    }).join("") + "</div>";
  }
  function onePager(res, st) {
    var u = urgency(res.timing.id);
    return '<div class="onepager"><h2>Leadership summary</h2><p><strong>' + esc(profileLine(res, st)) + "</strong></p><p>" + esc(u.headline + " " + timingSentence(res)) +
      "</p><p>Self-assessment completed by the reporting team. It is not an assurance opinion.</p><h2>Readiness by area</h2><table><thead><tr><th>Area</th><th>Score</th><th>Reading</th></tr></thead><tbody>" +
      res.areas.map(function (a) { return "<tr><td>" + esc(a.name) + "</td><td>" + a.score + " / 100</td><td>" + esc(a.band.label) + "</td></tr>"; }).join("") +
      "<tr><td><strong>Overall</strong></td><td><strong>" + res.overall + " / 100</strong></td><td><strong>" + esc(res.overallBand.label) + "</strong></td></tr></tbody></table>" +
      "<h2>Three gaps most likely to cause findings</h2><ol>" + (res.gaps.length ? res.gaps.map(function (g) { return "<li><strong>" + esc(g.q.gap.title) + ".</strong> " + esc(g.q.gap.fix) + " (" + esc(g.q.gap.owner) + ")</li>"; }).join("") : "<li>None found from the answers given.</li>") +
      "</ol><h2>Next 90 days</h2><ul>" + res.phases.map(function (p) { return "<li><strong>" + esc(p.title) + ".</strong> " + esc(p.items[0].action) + (p.items.length > 1 ? " Plus " + (p.items.length - 1) + " gap " + (p.items.length === 2 ? "fix" : "fixes") + "." : "") + "</li>"; }).join("") +
      "</ul><p>" + esc(u.advice) + '</p><p class="fine">' + esc(D.legal.short) + " Rules last checked " + esc(D.meta.lastReviewedText) + ". " + esc(D.meta.toolName) + ", powered by Novisto.</p></div>";
  }
  function carryHash(res, st) {
    return "#from=assurance-readiness&regime=" + res.regime.slug + "&level=" + st.level + "&fy=" + (st.year || "") + "&score=" + res.overall + "&gaps=" + res.gaps.map(function (g) { return g.q.id; }).join(",");
  }
  function renderResult() {
    var res = E.assess(state, D), u = urgency(res.timing.id), code = E.encode(state, D);
    if (!viewingShared) {
      var all = load(K_RESULTS) || {}; all[state.regime] = { code: code, at: new Date().toISOString() }; save(K_RESULTS, all);
      state.step = "result"; save(K_PROGRESS, state);
    }
    var saved = Object.keys(load(K_RESULTS) || {}).length;
    var h = stepsNav(D.areas.length + 1) + '<div id="arc-result">' + onePager(res, state);
    h += '<div>' + (viewingShared ? '<p class="notice">You are viewing a shared result. It was rebuilt from the link; nothing was sent to a server.</p>' : "") +
      '<p class="eyebrow">Your result</p><h2 class="res-title" data-focus>' + esc(res.regime.name) + ": " + esc(res.overallBand.label.toLowerCase()) + '</h2><div class="res-head"><span class="badge t-' + res.overallBand.tone + '">Overall ' + res.overall + ' / 100</span><span class="badge">' + esc(level(state.level).label) + '</span><span class="badge">' + esc(u.label) + "</span></div>" +
      '<p class="notice warn"><strong>This is a self-assessment and doesn’t replace an assurance opinion.</strong> It reflects your own answers. Only an independent assurance provider can conclude on your report.</p>' +
      "<p><strong>" + esc(u.headline) + "</strong> " + esc(timingSentence(res)) + " " + esc(u.advice) + "</p>" +
      (state.level === "unsure" ? "<p>Scored as limited assurance. At reasonable assurance your provider must understand and usually test your controls, so the Controls area would weigh more.</p>" : "") + "</div>";
    h += '<div class="res-block"><h2>Readiness by area</h2>' + scoreList(res.areas) + "</div>";
    h += '<div class="res-block"><h2>The three gaps most likely to cause findings</h2><p class="sub">Ranked from your lowest-scoring answers' + (state.level === "reasonable" ? ", with extra weight on controls because you chose reasonable assurance" : "") + (res.timing.id === "underway" || res.timing.id === "ended" ? ", and on things that cannot be repaired once the period has started" : "") + ".</p>" + gapList(res) + "</div>";
    if (res.unknowns.length) h += '<div class="res-block"><h2>What you couldn\'t answer</h2><p class="sub">“Don\'t know” is scored as not in place, because an assurance provider will ask the same question. Finding out is a quick win.</p><ul>' + res.unknowns.map(function (r) { return "<li>" + esc(r.q.text) + "</li>"; }).join("") + "</ul></div>";
    h += '<div class="res-block"><h2>Evidence your provider is likely to request, by metric</h2><p class="sub">Typical requests for ' + esc(res.regime.name) + " reporting. Your provider's own request list governs. Open a metric to see the list.</p>" +
      res.metrics.map(function (m) {
        return "<details><summary>" + esc(m.name) + (m.weakest && m.weakest.score < 70 ? ' <span class="badge sm t-' + m.weakest.band.tone + '">Your ' + esc(m.weakest.name.toLowerCase()) + " score: " + m.weakest.score + "</span>" : "") + "</summary>" +
          (m.note ? '<p class="fine">' + esc(m.note) + "</p>" : "") + "<ul>" + m.evidence.map(function (e) { return "<li>" + esc(e) + "</li>"; }).join("") + "</ul><p><strong>Often raised:</strong> " + esc(m.finding) + "</p></details>";
      }).join("") + "</div>";
    h += '<div class="res-block"><h2>A 90-day plan</h2><p class="sub">Each phase starts with one fixed step, then the fixes for your lowest-scoring answers. Owners are suggestions.</p>' + planHtml(res) + "</div>";
    h += '<div class="actions" role="group" aria-label="Result actions">' +
      '<button class="btn primary" data-act="copy">Copy results</button><button class="btn" data-act="link">Copy link to this result</button>' +
      '<button class="btn" data-act="colleague">Send to a colleague</button><button class="btn" data-act="print1">Print or save as PDF (one page)</button><button class="btn" data-act="printfull">Print full result</button>' +
      '<button class="btn ghost" data-act="restart">Start over</button></div><p class="toast" id="arc-toast" role="status" aria-live="polite"></p>';
    if (saved > 1 || (saved === 1 && viewingShared)) h += '<p class="saved">You have ' + plural(saved, "saved check") + ' in this browser. <a href="' + esc(ROOT + "summary/") + '">See them together and email or copy one summary</a>.</p>';
    else h += '<p class="saved fine">Run the check for another regime and the results are kept together in a <a href="' + esc(ROOT + "summary/") + '">combined summary</a>.</p>';
    var tools = D.relatedTools.nextSteps.filter(function (t) { return t.live; });
    h += '<div class="res-block next-block"><h2>Next steps</h2><div class="next">' + tools.map(function (t) {
      return '<a href="' + esc(t.url + (t.carry ? carryHash(res, state) : "")) + '"><strong>' + esc(t.name) + " →</strong>" + esc(t.why) + "</a>";
    }).join("") + (res.regime.relatedCheck ? '<a href="' + esc(res.regime.relatedCheck.url) + '"><strong>' + esc(res.regime.relatedCheck.label) + " →</strong>Confirm scope and dates with the reporting checker.</a>" : "") + '</div><p class="fine">Links to other App Center tools carry your regime, level, year and top gaps after the # in the address so you don\'t retype them. Nothing is sent to a server.</p></div>';
    h += '<aside class="nv" aria-labelledby="nv-h"><h2 id="nv-h">' + esc(D.novistoPanel.title) + "</h2><p>" + esc(D.novistoPanel.body) + '</p><p><a href="' + esc(novistoUrl(D.meta.novistoDemo, D.novistoPanel.utmContent)) + '">' + esc(D.novistoPanel.linkLabel) + " →</a></p></aside>";
    h += '<p class="fine">' + esc(D.legal.short) + "</p></div>";
    app.innerHTML = h;
  }

  /* ---------- summary page: several checks together ---------- */
  function summaryStates() {
    var codes = hashParam("r") ? hashParam("r").split(",") : [], shared = codes.length > 0;
    if (!shared) { var all = load(K_RESULTS) || {}; Object.keys(all).forEach(function (k) { codes.push(all[k].code); }); }
    var out = [];
    codes.forEach(function (c) { var d = E.decode(c, D); if (d.state && E.isComplete(d.state, D)) out.push({ code: c, state: d.state, res: E.assess(d.state, D) }); });
    return { shared: shared, items: out };
  }
  function summaryLink(items) { return abs("summary/") + "#r=" + items.map(function (i) { return i.code; }).join(","); }
  function summaryText(items) {
    var L = [D.meta.toolName.toUpperCase() + ": COMBINED SUMMARY", "Self-assessment, not an assurance opinion.", ""];
    items.forEach(function (it) {
      L.push(it.res.regime.name.toUpperCase() + " | overall " + it.res.overall + " (" + it.res.overallBand.label + ")");
      L.push(profileLine(it.res, it.state));
      it.res.areas.forEach(function (a) { L.push("- " + a.name + ": " + a.score + " (" + a.band.label + ")"); });
      L.push("Top gaps:");
      it.res.gaps.forEach(function (g, i) { L.push((i + 1) + ". " + g.q.gap.title + ". First step: " + g.q.gap.fix); });
      L.push("Full result: " + resultLink(it.code, it.res.regime.slug)); L.push("");
    });
    L.push("This summary: " + summaryLink(items)); L.push(""); L.push(D.legal.short);
    L.push("Rules last checked " + D.meta.lastReviewedText + ". " + D.meta.toolName + ", powered by Novisto.");
    return L.join("\n");
  }
  function renderSummary() {
    var s = summaryStates(), items = s.items;
    document.body.classList.add("print-full");
    if (!items.length) {
      app.innerHTML = '<h2 data-focus>No saved checks yet</h2><p>Complete a check and it will appear here. Results from several regimes are kept together in this browser so you can email or copy them as one summary.</p><p>' +
        D.regimes.map(function (r) { return '<a class="chip" href="' + esc(ROOT + r.slug + "/") + '">' + esc(r.name) + " check</a>"; }).join("") + "</p>";
      return;
    }
    var h = '<div id="arc-result">' + (s.shared ? '<p class="notice">You are viewing a shared summary, rebuilt from the link.</p>' : "") +
      '<h2 data-focus>' + plural(items.length, "check") + ' in one summary</h2><p class="notice warn"><strong>These are self-assessments, not assurance opinions.</strong></p>';
    items.forEach(function (it) {
      h += '<div class="res-block"><h2>' + esc(it.res.regime.name) + ' <span class="badge t-' + it.res.overallBand.tone + '">Overall ' + it.res.overall + " / 100 · " + esc(it.res.overallBand.label) + '</span></h2><p class="sub">' + esc(profileLine(it.res, it.state)) + "</p>" +
        scoreList(it.res.areas) + "<h3>Top gaps</h3>" + (it.res.gaps.length ? "<ol>" + it.res.gaps.map(function (g) { return "<li><strong>" + esc(g.q.gap.title) + ".</strong> " + esc(g.q.gap.fix) + "</li>"; }).join("") + "</ol>" : "<p>None found.</p>") +
        '<p><a href="' + esc(ROOT + it.res.regime.slug + "/#r=" + it.code) + '">Open the full ' + esc(it.res.regime.name) + " result →</a></p></div>";
    });
    h += '<div class="actions" role="group" aria-label="Summary actions"><button class="btn primary" data-act="s-copy">Copy results</button><button class="btn" data-act="s-link">Copy link to this summary</button><button class="btn" data-act="s-print">Print or save as PDF</button>' +
      (s.shared ? "" : '<button class="btn ghost" data-act="s-clear">Start over</button>') + '</div><p class="toast" id="arc-toast" role="status" aria-live="polite"></p><p class="fine">' + esc(D.legal.short) + "</p></div>";
    app.innerHTML = h;
  }

  /* ---------- flow ---------- */
  function fresh() { var r = regime(PAGE_REGIME); return { regime: PAGE_REGIME, year: 0, month: 12, level: r ? r.defaultLevel : "limited", answers: {}, step: "profile" }; }
  function render(missing) {
    if (state.step === "result") renderResult();
    else if (state.step === "profile") renderProfile(missing);
    else renderArea(state.step, missing);
  }
  function persist() { if (!viewingShared) save(K_PROGRESS, state); }
  function readProfile() {
    var f = function (n) { return app.querySelector('[name="' + n + '"]'); }, c = function (n) { return app.querySelector('[name="' + n + '"]:checked'); };
    if (c("regime")) state.regime = c("regime").value;
    if (f("year")) state.year = parseInt(f("year").value, 10) || 0;
    if (f("month")) state.month = parseInt(f("month").value, 10) || 12;
    if (c("level")) state.level = c("level").value;
  }

  app.addEventListener("change", function (ev) {
    var t = ev.target;
    if (state.step === "profile") {
      readProfile();
      if (t.name === "regime") { state.level = regime(state.regime).defaultLevel; renderProfile(); var k = app.querySelector('[name="regime"]:checked'); if (k) k.focus(); }
    } else if (typeof state.step === "number" && t.type === "radio") state.answers[t.name] = t.value;
    persist();
  });

  app.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-act]"); if (!b) return;
    var act = b.getAttribute("data-act"), res, code, link;
    if (act === "next") {
      if (state.step === "profile") {
        readProfile();
        if (!state.regime) { renderProfile("Choose a regime to continue."); return; }
        state.step = 0;
      } else {
        var a = D.areas[state.step], missing = D.questions.filter(function (q) { return q.area === a.id && !state.answers[q.id]; }).map(function (q) { return q.id; });
        if (missing.length) { render(missing); return; }
        state.step = state.step === D.areas.length - 1 ? "result" : state.step + 1;
      }
      persist(); render(); focusHeading(); return;
    }
    if (act === "back") { state.step = state.step === 0 ? "profile" : state.step - 1; persist(); render(); focusHeading(); return; }
    if (act === "restart") {
      if (!viewingShared) { drop(K_PROGRESS); var all = load(K_RESULTS) || {}; delete all[state.regime]; save(K_RESULTS, all); }
      viewingShared = false; history.replaceState(null, "", location.pathname + location.search);
      state = fresh(); render(); focusHeading(); return;
    }
    if (MODE === "summary") {
      var items = summaryStates().items;
      if (act === "s-email") mail("Assurance readiness: combined summary", summaryText(items));
      if (act === "s-copy") copy(summaryText(items), "Summary copied.");
      if (act === "s-link") copy(summaryLink(items), "Link copied. Anyone with it can see these results.");
      if (act === "s-print") window.print();
      if (act === "s-clear") { drop(K_RESULTS); drop(K_PROGRESS); renderSummary(); focusHeading(); }
      return;
    }
    res = E.assess(state, D); code = E.encode(state, D); link = resultLink(code, res.regime.slug);
    if (act === "email") mail("My assurance readiness result: " + res.regime.name, textResult(res, state, link, true));
    if (act === "copy") copy(textResult(res, state, link, false), "Results copied.");
    if (act === "link") copy(link, "Link copied. Anyone with it can see this result.");
    if (act === "colleague") mail("Assurance readiness self-assessment: can you sanity-check this?",
      "I ran our " + res.regime.name + " reporting through a short assurance readiness self-assessment. Overall " + res.overall + "/100 (" + res.overallBand.label.toLowerCase() + ").\n\nTop gaps:\n" +
      res.gaps.map(function (g, i) { return (i + 1) + ". " + g.q.gap.title; }).join("\n") + "\n\nThe link opens the same result, with the evidence list and a 90-day plan:\n" + link + "\n\nDoes this match what you see?\n\n" + D.legal.short);
    if (act === "print1" || act === "printfull") {
      document.body.classList.toggle("print-full", act === "printfull");
      if (act === "printfull") [].forEach.call(app.querySelectorAll("details"), function (d) { d.open = true; });
      window.print();
    }
  });

  /* ---------- start ---------- */
  function start() {
    if (MODE === "summary") { state = fresh(); renderSummary(); window.addEventListener("hashchange", renderSummary); return; }
    var shared = hashParam("r");
    if (shared) {
      var d = E.decode(shared, D);
      if (d.state && E.isComplete(d.state, D)) {
        if (PAGE_REGIME && d.state.regime !== PAGE_REGIME) { location.replace(ROOT + regime(d.state.regime).slug + "/#r=" + shared); return; }
        state = d.state; state.step = "result";
        var mine = (load(K_RESULTS) || {})[state.regime];
        viewingShared = !(mine && mine.code === shared);
        render(); return;
      }
      state = fresh(); render();
      var n = document.createElement("p"); n.className = "notice warn"; n.setAttribute("role", "alert");
      n.textContent = d.error === "version" ? "This link was made with an older version of the check, so the result can't be rebuilt. Please run the check again." : "This link is incomplete or damaged, so the result can't be rebuilt. Please run the check again.";
      app.insertBefore(n, app.firstChild); return;
    }
    var p = load(K_PROGRESS);
    if (p && p.answers && (!PAGE_REGIME || p.regime === PAGE_REGIME) && (p.step === "profile" || p.step === "result" || (p.step >= 0 && p.step < D.areas.length))) {
      state = p; if (state.step === "result" && !E.isComplete(state, D)) state.step = "profile";
    } else state = fresh();
    render();
  }
  window.addEventListener("hashchange", function () { if (MODE !== "summary" && hashParam("r")) start(); });
  start();
})();
