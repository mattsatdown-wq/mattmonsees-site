/* Browser behaviour. No network calls anywhere in this file. */
(function () {
  "use strict";
  var W = window.WLC, D = JSON.parse(document.getElementById("D").textContent), M = D.meta;
  var $ = function (id) { return document.getElementById(id); };
  if (/[?&]embed=1/.test(location.search)) document.documentElement.classList.add("embed");
  function copyText(t, done) {
    function fb() { var ta = document.createElement("textarea"); ta.value = t; ta.setAttribute("readonly", ""); ta.className = "vh"; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) { } document.body.removeChild(ta); done(ok); }
    try { navigator.clipboard.writeText(t).then(function () { done(true); }, fb); } catch (e) { fb(); }
  }
  var ec = $("embed_copy"); if (ec) ec.addEventListener("click", function () { var c = $("embed_code"); copyText(c.value, function (ok) { $("embed_status").textContent = ok ? "Copied. Paste it into your page." : "Could not copy. Select the code and copy it by hand."; if (!ok) { c.focus(); c.select(); } }); });
  var form = $("form"); if (!form) return;

  var KEY = "wlc-v1", SKEY = "wlc-saved-v1", st = null, saved = [], res;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  var fromLink = false, hm = /[#&]r=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (hm) { st = W.decode(hm[1], D); fromLink = !!st; }
  if (!st) { var s0 = get(KEY); if (s0) st = W.decode(s0, D); }
  if (!st) st = W.defaultState(D);
  try { saved = JSON.parse(get(SKEY)) || []; if (!Array.isArray(saved)) saved = []; } catch (e) { saved = []; }

  function say(m) { $("status").textContent = m; clearTimeout(say.t); say.t = setTimeout(function () { $("status").textContent = ""; }, 8000); }
  function base() { return location.origin + location.pathname; }
  function link() { return base() + "#r=" + W.encode(st); }
  function nov(url) { return url + (url.indexOf("?") > -1 ? "&" : "?") + M.utm; }

  function fillGlobals() { $("company").value = st.company; $("cur").value = st.cur; $("rate").value = st.rate; $("hpm").value = st.hpm; $("gather").value = st.gather; $("capture").value = st.capture; }
  function readForm() {
    st.company = $("company").value.slice(0, 80); st.cur = $("cur").value; st.rate = $("rate").value; st.hpm = $("hpm").value; st.gather = $("gather").value; st.capture = $("capture").value;
    Array.prototype.forEach.call(document.querySelectorAll("#items .item"), function (fs) {
      var it = st.items[+fs.dataset.i]; if (!it) return;
      Array.prototype.forEach.call(fs.querySelectorAll("[data-f]"), function (el) { it[el.dataset.f] = el.type === "checkbox" ? el.checked : el.value; });
      Array.prototype.forEach.call(fs.querySelectorAll("[data-w]"), function (el) { it.w[+el.dataset.w] = el.value; });
    });
  }
  function renderItems() { $("items").innerHTML = W.itemsHtml(st, D); }

  function summary() {
    var out = [W.text(st, res, D, "Current result")];
    saved.forEach(function (s) { var x = W.decode(s.s, D); if (x) out.push(W.text(x, W.calc(x, D), D, "Saved result: " + s.n)); });
    return out.join("\n\n----------------------------------------\n\n") + "\n\nOpen the current result: " + link() + "\nMethod and sources: " + location.origin + "/work/novisto-apps/workload-calculator/methodology/\n\n" + W.legalText(D);
  }
  function shortSummary() { return W.text(st, res, D).split("\n").slice(0, 6).join("\n") + "\n\nFull result: " + link() + "\n\n" + W.legalText(D); }
  function subject() { return "Ratings and questionnaire workload" + (st.company ? ": " + st.company : "") + " (" + W.fmt(res.hours) + " hours a year)"; }
  function kitUrl() {
    var ppl = res.items.reduce(function (a, i) { return Math.max(a, i.people); }, 0) || 1;
    return M.championsKitUrl + "?from=workload-calculator&cur=" + encodeURIComponent(st.cur) + "&rate=" + (+res.rate) + "&con_n=" + ppl + "&con_h=" + Math.round(res.hours / ppl) + "&consult=" + Math.round(res.fees) + "&ratings_hours=" + Math.round(res.hours) + "&ratings_cost=" + Math.round(res.cost);
  }
  function onepager() {
    var m = function (v) { return W.esc(W.money(st.cur, v)); }, f = W.fmt, d = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    var uplift = res.avgMonth > 0 ? res.peakHours / res.avgMonth : 0;
    return '<h2 class="h1">What reporting really costs us</h2><p class="sub">Ratings, rankings and customer questionnaires' + (st.company ? " · " + W.esc(st.company) : "") + " · annual estimate · " + d + '</p>' +
      '<div class="kpis"><div class="kpi"><span class="k">Hours a year</span><strong>' + f(res.hours) + '</strong><span class="s">' + f(res.fte, 2) + ' FTE</span></div><div class="kpi"><span class="k">Cost a year</span><strong>' + m(res.cost) + '</strong><span class="s">' + m(res.fees) + ' of it fees</span></div><div class="kpi"><span class="k">Peak</span><strong class="sm">' + W.esc(W.peakLine(res)) + '</strong><span class="s">' + f(res.peakHours) + ' h a month</span></div><div class="kpi good"><span class="k">Avoidable by collecting once</span><strong>' + m(res.saveCost) + '</strong><span class="s">' + f(res.saveHours) + ' hours</span></div></div>' +
      '<h2>Where the time goes</h2><table><thead><tr><th scope="col">Request</th><th scope="col" class="r">People</th><th scope="col" class="r">Hours</th><th scope="col" class="r">Cost</th><th scope="col">When</th></tr></thead><tbody>' +
      res.items.map(function (i) { return '<tr><th scope="row">' + W.esc(i.name) + (i.count !== 1 ? " × " + f(i.count) : "") + '</th><td class="r">' + f(i.people) + '</td><td class="r">' + f(i.hours) + '</td><td class="r">' + m(i.cost) + '</td><td>' + W.esc(W.range(i.months)) + '</td></tr>'; }).join("") +
      '</tbody><tfoot><tr><th scope="row">Total</th><td></td><td class="r">' + f(res.hours) + '</td><td class="r">' + m(res.cost) + '</td><td></td></tr></tfoot></table>' +
      '<h2>When it lands (hours a month)</h2><div class="mrow">' + res.monthly.map(function (h, i) { var pk = res.peak.indexOf(i) > -1 && res.peak.length < 12, bz = !pk && res.busy.indexOf(i) > -1 && res.busy.length < 12; return '<div class="' + (pk ? "pk" : bz ? "bz" : "") + '">' + W.MONTHS[i] + "<br>" + f(h) + (pk ? "<br>Peak" : "") + '</div>'; }).join("") + '</div>' +
      '<h2>What this means</h2><ul><li>The work is equal to ' + f(res.fte, 2) + ' full-time people across the year, and ' + f(res.peakFte, 1) + ' in the peak month' + (uplift > 1.05 ? ", " + f(uplift, 1) + " times an average month" : "") + '.</li><li>' + f(res.overlapPct) + '% of the data-gathering time (' + f(res.dupHours) + ' hours) goes on topics that more than one request asks for.</li><li>Collecting that data once and reusing it could return about ' + f(res.saveHours) + ' hours, worth ' + m(res.saveCost) + ' a year.</li></ul>' +
      '<h2>Assumptions</h2><p>' + m(res.rate) + ' per hour, fully loaded. ' + f(res.hpm) + ' working hours per person per month. ' + f(res.gatherPct) + '% of each request is gathering data and evidence. ' + f(res.capturePct) + '% of duplicated gathering is removed by collecting once. Hours and people are our own estimates.</p>' +
      '<p class="small">' + W.esc(W.legalText(D)) + ' Made with the free ' + W.esc(M.toolName) + ' from Novisto. Rules last checked ' + W.esc(M.lastReviewed) + '.</p>';
  }
  function renderSaved() {
    $("saved_list").innerHTML = saved.length ? saved.map(function (s, i) { var x = W.decode(s.s, D), r = x ? W.calc(x, D) : null; return '<li><span><strong>' + W.esc(s.n) + '</strong>' + (r ? ": " + W.fmt(r.hours) + " hours, " + W.esc(W.money(x.cur, r.cost)) : "") + '</span><button type="button" class="linkbtn" data-load="' + i + '">Open</button><button type="button" class="linkbtn" data-del="' + i + '">Remove</button></li>'; }).join("") : "";
    $("saved_note").textContent = saved.length ? "Email and Copy include these " + saved.length + " saved result" + (saved.length > 1 ? "s" : "") + " with the current one, as one summary." : "Save a result to compare scenarios or business units. Saved results stay in this browser.";
  }
  function render(keep) {
    res = W.calc(st, D);
    $("results").innerHTML = W.resultsHtml(st, res, D);
    Array.prototype.forEach.call(document.querySelectorAll("#items .item"), function (fs) {
      var it = st.items[+fs.dataset.i], h = W.num(it.people) * W.num(it.hours) * W.num(it.count);
      fs.classList.toggle("off", !it.on);
      fs.querySelector("[data-tot]").innerHTML = "= " + W.fmt(h) + " hours a year, " + W.money(st.cur, h * W.num(st.rate) + W.num(it.fees)) + ' <span class="at">at ' + W.money(st.cur, W.num(st.rate)) + " an hour" + (W.num(it.fees) > 0 ? " plus fees" : "") + ' · <a href="#rate">change</a></span>';
    });
    $("bar_text").textContent = W.fmt(res.hours) + " hours · " + W.money(st.cur, res.cost) + " a year";
    $("onepager").innerHTML = onepager();
    $("kit").href = kitUrl();
    $("colleague").href = "mailto:?subject=" + encodeURIComponent("Our ratings and questionnaire workload") + "&body=" + encodeURIComponent("I put our ratings and questionnaire work into a free calculator: about " + W.fmt(res.hours) + " hours and " + W.money(st.cur, res.cost) + " a year.\n\nOpen it with my numbers filled in, and change anything that looks wrong:\n" + link() + "\n\n" + W.legalText(D));
    renderSaved();
    if (!keep) set(KEY, W.encode(st));
  }

  form.addEventListener("submit", function (e) { e.preventDefault(); });
  function onEdit() { readForm(); if (location.hash.indexOf("r=") > -1) history.replaceState(null, "", location.pathname + location.search); render(); }
  form.addEventListener("input", onEdit); form.addEventListener("change", onEdit);
  form.addEventListener("click", function (e) {
    var rm = e.target.closest("[data-rm]"); if (!rm) return;
    readForm(); st.items.splice(+rm.dataset.rm, 1); renderItems(); render(); say("Request removed.");
  });
  $("add").addEventListener("click", function () {
    readForm(); st.items.push({ id: "custom", name: "Other request", on: true, people: 2, hours: 8, count: 1, start: 1, end: 12, fees: 0, w: D.topics.map(function () { return 20; }) });
    renderItems(); render(); var all = document.querySelectorAll("#items .item .nm"), last = all[all.length - 1]; if (last) { last.focus(); last.select(); }
  });
  $("copy").addEventListener("click", function () { copyText(summary(), function (ok) { say(ok ? "Copied. Paste it into a document, chat or email." : "Could not copy automatically. Use Print or save as PDF instead."); }); });
  ($("email")||document.createElement("a")).addEventListener("click", function (e) {
    var full = summary(), short = encodeURIComponent(full).length < 1900, body = short ? full : shortSummary();
    this.href = "mailto:?subject=" + encodeURIComponent(subject()) + "&body=" + encodeURIComponent(body);
    if (short) say("Opening a draft in your own email app. Add your address and send.");
    else copyText(full, function (ok) { say(ok ? "Opening a draft with the headline figures and a link. The full result is copied: paste it into the draft if you want it all." : "Opening a draft with the headline figures and a link to the full result."); });
  });
  $("link").addEventListener("click", function () { var l = link(); copyText(l, function (ok) { say(ok ? "Link copied. Anyone who opens it sees this result and can change it." : "Could not copy. The link is now in your address bar."); if (!ok) location.hash = "r=" + W.encode(st); }); });
  $("print").addEventListener("click", function () { document.body.classList.remove("p1"); window.print(); });
  $("onepage").addEventListener("click", function () { document.body.classList.add("p1"); window.print(); });
  window.addEventListener("afterprint", function () { document.body.classList.remove("p1"); });
  $("reset").addEventListener("click", function () { del(KEY); st = W.defaultState(D); history.replaceState(null, "", location.pathname + location.search); fillGlobals(); renderItems(); render(true); say("Started over with the default figures. Saved results are still listed below."); });
  $("save").addEventListener("click", function () {
    var n = $("save_name").value.trim() || st.company || "Result " + (saved.length + 1);
    saved.push({ n: n.slice(0, 60), s: W.encode(st) }); if (saved.length > 12) saved.shift(); set(SKEY, JSON.stringify(saved)); $("save_name").value = ""; render(); say("Saved as “" + n + "”. Change the inputs to build the next one.");
  });
  $("saved_list").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.del != null) { saved.splice(+b.dataset.del, 1); set(SKEY, JSON.stringify(saved)); render(); say("Saved result removed."); }
    if (b.dataset.load != null) { var x = W.decode(saved[+b.dataset.load].s, D); if (x) { st = x; fillGlobals(); renderItems(); render(); say("Opened “" + saved[+b.dataset.load].n + "”."); } }
  });
  var framed = true; try { framed = window.self !== window.top; } catch (e) { }
  if (framed) { $("print").hidden = true; $("onepage").hidden = true; }
  fillGlobals(); renderItems(); render(fromLink);
  if (fromLink) say("Opened a shared result. Nothing is saved until you change something.");
})();
