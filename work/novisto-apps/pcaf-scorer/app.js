/* PCAF data quality scorer: the page. Everything runs in the browser; nothing is sent anywhere. */
(function () {
  'use strict';
  var C = window.PCAFCalc, D = null, rows = [], KEY = 'nv-pcaf-v1';
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  if (params.get('embed') === '1') document.documentElement.classList.add('embed');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function blank() { return { ac: '', u: '', o: '', o3: '', a: '', n: '' }; }
  function store(v) { try { if (v === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (e) { /* private mode: carry on without saving */ } }
  function load() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }

  var base = document.querySelector('link[rel=canonical]');
  var toolUrl = base ? base.href : location.origin + location.pathname;
  function resultLink() { return toolUrl + '?p=' + encodeURIComponent(C.encode(rows)) + '#result'; }

  function optLabel(o) { return o.short + ' (' + o.option + ', score ' + o.score + ')'; }

  function rowHtml(r, i) {
    var res = r.ac ? C.resolve(D, r.ac, r.u) : null, h = '';
    var id = 'pq' + i + '-';
    h += '<fieldset class="q line" data-i="' + i + '"><legend><span>Line ' + (i + 1) + '</span>' +
      (rows.length > 1 ? '<button type="button" class="btn ghost rm" data-rm="' + i + '" aria-label="Remove line ' + (i + 1) + '">Remove</button>' : '') + '</legend>';
    h += '<div class="row"><div class="f-ac"><label class="lbl" for="' + id + 'ac">PCAF asset class</label><select id="' + id + 'ac" data-k="ac"><option value="">Choose an asset class</option>';
    D.assetClasses.forEach(function (ac) { h += '<option value="' + ac.id + '"' + (r.ac === ac.id ? ' selected' : '') + '>' + esc(ac.name) + '</option>'; });
    h += '</select></div>';
    h += '<div class="f-a"><label class="lbl" for="' + id + 'a">Outstanding amount</label><input type="text" inputmode="decimal" autocomplete="off" id="' + id + 'a" data-k="a" value="' + esc(r.a) + '" aria-describedby="pq-amt-help"></div>';
    h += '<div class="f-n"><label class="lbl" for="' + id + 'n">Your name for it (optional)</label><input type="text" maxlength="60" autocomplete="off" id="' + id + 'n" data-k="n" value="' + esc(r.n) + '"></div></div>';
    if (res && res.ac.derived) {
      h += '<p class="help derived">' + esc(res.ac.derivedNote) + '</p>';
      h += '<div class="row"><div class="f-wide"><label class="lbl" for="' + id + 'u">What sits underneath</label><select id="' + id + 'u" data-k="u"><option value="">Choose the underlying assets</option>';
      res.ac.underlying.forEach(function (u) { h += '<option value="' + u.id + '"' + (r.u === u.id ? ' selected' : '') + '>' + esc(u.label) + '</option>'; });
      h += '</select></div></div>';
    }
    if (res && !res.needsUnderlying) {
      var cur = r.o && r.o !== 'none' ? C.byId(res.options, r.o) : null;
      h += '<div class="row"><div class="f-wide"><label class="lbl" for="' + id + 'o">' + (res.scope3 ? 'Scope 1 and 2 emissions data you hold' : 'Emissions data you hold') + '</label><select id="' + id + 'o" data-k="o" aria-describedby="' + id + 'od"><option value="">Choose the closest description</option>';
      res.options.forEach(function (o) { h += '<option value="' + o.id + '"' + (r.o === o.id ? ' selected' : '') + '>' + esc(optLabel(o)) + '</option>'; });
      h += '<option value="none"' + (r.o === 'none' ? ' selected' : '') + '>No financed emissions estimate yet</option></select>';
      h += '<p class="help" id="' + id + 'od">' + (cur ? '<span class="sc s' + cur.score + '">Score ' + cur.score + '</span> ' + esc(cur.needs) + (cur.note ? ' ' + esc(cur.note) : '') + ' <span class="ref">' + esc(res.tableOf.table) + '.</span>'
        : r.o === 'none' ? 'Left out of the weighted score and shown as a coverage gap.' : 'Pick the description that fits most of this line. Split the line if the data differs a lot.') + '</p></div></div>';
      if (res.scope3) {
        var cur3 = r.o3 && r.o3 !== 'none' ? C.byId(res.options, r.o3) : null;
        h += '<div class="row"><div class="f-wide"><label class="lbl" for="' + id + 'o3">Scope 3 emissions data for the same counterparties</label><select id="' + id + 'o3" data-k="o3" aria-describedby="' + id + 'o3d"><option value="">Choose the closest description</option>';
        res.options.forEach(function (o) { if (o.scope3) h += '<option value="' + o.id + '"' + (r.o3 === o.id ? ' selected' : '') + '>' + esc(optLabel(o)) + '</option>'; });
        h += '<option value="none"' + (r.o3 === 'none' ? ' selected' : '') + '>Scope 3 not estimated yet</option></select>';
        h += '<p class="help" id="' + id + 'o3d">' + (cur3 ? '<span class="sc s' + cur3.score + '">Score ' + cur3.score + '</span> ' + esc(cur3.needs) : 'PCAF asks for the scope 3 score to be reported separately, so it is scored on its own here.') + '</p></div></div>';
      }
    }
    return h + '</fieldset>';
  }

  function renderRows(focusSel) {
    $('pq-rows').innerHTML = rows.map(rowHtml).join('');
    if (focusSel) { var el = document.querySelector(focusSel); if (el) el.focus(); }
  }

  function bar(label, amt, total, cls) {
    var p = total > 0 ? amt / total : 0;
    return '<tr><th scope="row">' + label + '</th><td class="barcell"><span class="dbar"><i class="' + cls + '" data-w="' + (p * 100).toFixed(1) + '"></i></span></td><td class="num">' + C.pct(p) + '</td><td class="num">' + C.fmtAmt(amt) + '</td></tr>';
  }

  function moveHtml(m) {
    return '<li><strong>' + esc(C.lineName(m.line)) + '</strong><span class="mv">' + esc(m.from.option) + ' <span class="sc s' + m.from.score + '">Score ' + m.from.score + '</span> <span aria-hidden="true">→</span><span class="sr"> to </span> ' + esc(m.to.option) + ' <span class="sc s' + m.to.score + '">Score ' + m.to.score + '</span></span>' +
      '<p>' + esc(m.action) + '</p><p class="fine">Improves the weighted ' + (m.scope === 's3' ? 'scope 3 ' : '') + 'score by <b>' + C.f2(m.portfolioGain) + '</b> across the portfolio and <b>' + C.f2(m.classGain) + '</b> within ' + esc(m.cls.ac.name) + ', on ' + C.fmtAmt(m.line.amount) + ' outstanding. <span class="eff">' + esc(D.effortLabels[m.effort]) + '</span></p></li>';
  }

  function renderResult() {
    var r = C.score(D, rows), box = $('pq-result');
    if (!r.lines.length) {
      box.className = 'panel result';
      box.innerHTML = '<h2 id="result-h" tabindex="-1">Your likely scores</h2><p class="res-wait">Add at least one line with an asset class, an amount and a data description. Your scores appear here as you go.</p>';
      return;
    }
    var h = '<h2 id="result-h" tabindex="-1">Your likely scores</h2>';
    h += '<p class="fine">Indicative only. Based on ' + esc(D.meta.edition.short) + '. Score 1 is the highest data quality and score 5 the lowest.</p>';
    h += '<ul class="stats"><li><b>' + C.f2(r.s12) + '</b><span>Portfolio weighted score, scope 1 and 2</span></li>';
    if (r.s3applies) h += '<li><b>' + C.f2(r.s3) + '</b><span>Scope 3 weighted score' + (r.s3 != null ? ', on ' + C.pct(r.s3base > 0 ? r.s3amount / r.s3base : 0) + ' of the lines where it applies here' : ' (nothing scored yet)') + '</span></li>';
    h += '<li><b>' + C.pct(r.coverage) + '</b><span>Of ' + C.fmtAmt(r.total) + ' outstanding has a scope 1 and 2 score</span></li></ul>';
    h += '<p class="timing">' + esc(D.judgementNotes.portfolio) + '</p>';
    if (r.skipped) h += '<p class="timing warn">' + r.skipped + (r.skipped === 1 ? ' line is' : ' lines are') + ' incomplete and not counted yet.</p>';

    h += '<h3>Weighted score by asset class</h3><div class="tablewrap" tabindex="0" role="region" aria-label="Table. Scroll sideways if it is cut off."><table class="res"><caption class="sr">Weighted data quality score by PCAF asset class</caption><thead><tr><th scope="col">Asset class</th><th scope="col" class="num">Outstanding</th><th scope="col" class="num">Share</th><th scope="col" class="num">Scope 1 and 2</th><th scope="col" class="num">Scope 3</th></tr></thead><tbody>';
    r.classes.forEach(function (c) {
      h += '<tr><th scope="row">' + esc(c.ac.name) + (c.coverage < 1 ? '<span class="fine"> · ' + C.pct(c.coverage) + ' scored</span>' : '') + '</th><td class="num">' + C.fmtAmt(c.amount) + '</td><td class="num">' + C.pct(c.share) + '</td><td class="num"><b>' + C.f2(c.s12) + '</b></td><td class="num">' + (c.s3applies ? (c.s3 == null ? 'Not scored' : C.f2(c.s3)) : '<span class="fine">Not scored here</span>') + '</td></tr>';
    });
    h += '</tbody></table></div>';

    h += '<h3>Where your outstanding amount sits</h3><div class="tablewrap" tabindex="0" role="region" aria-label="Table. Scroll sideways if it is cut off."><table class="res dist"><caption class="sr">Share of outstanding amount at each scope 1 and 2 data quality score</caption><thead class="sr"><tr><th scope="col">Score</th><th scope="col">Bar</th><th scope="col">Share</th><th scope="col">Amount</th></tr></thead><tbody>';
    for (var s = 0; s < 5; s++) h += bar('Score ' + (s + 1), r.dist[s], r.total, 'b' + (s + 1));
    if (r.unscored > 0) h += bar('No estimate', r.unscored, r.total, 'b0');
    h += '</tbody></table></div>';

    if (r.gaps.length) {
      h += '<h3>Close the coverage gaps first</h3><p>These lines have no financed emissions estimate, so they are missing from the score, not counted as 5. Even a score 5 estimate brings them into your inventory.</p><ul>';
      r.gaps.forEach(function (l) { h += '<li>' + esc(C.lineName(l)) + ', ' + C.fmtAmt(l.amount) + ' outstanding (' + C.pct(l.amount / r.total) + ' of the portfolio)</li>'; });
      h += '</ul>';
    }
    h += '<h3>The moves that would improve your score most</h3>';
    if (r.moves12.length) {
      h += '<p>Ranked by how far each one moves the portfolio weighted score for scope 1 and 2. Each effect is worked out on its own, so they do not simply add up.</p><ol class="pri">' + r.moves12.map(moveHtml).join('') + '</ol>';
    } else h += '<p>No further upgrade is listed for the scored lines. They already sit at the top of their PCAF table, or the table gives no next step.</p>';
    if (r.moves3.length) h += '<h3>For the scope 3 score</h3><ol class="pri">' + r.moves3.map(moveHtml).join('') + '</ol>';
    if (r.gaps3.length) {
      h += '<p class="fine">Scope 3 not scored yet for: ' + r.gaps3.map(function (l) { return esc(C.lineName(l)); }).join('; ') + '.</p>';
    }
    h += '<p class="fine">The effort labels are Novisto\'s judgement, not PCAF\'s. They do not know your systems, counterparties or data vendors. Size and score points drive the ranking; effort only breaks ties.</p>';

    h += '<h3>Your lines as scored</h3><div class="tablewrap" tabindex="0" role="region" aria-label="Table. Scroll sideways if it is cut off."><table class="res"><caption class="sr">Each line with its PCAF option and score</caption><thead><tr><th scope="col">Line</th><th scope="col" class="num">Outstanding</th><th scope="col">Scope 1 and 2</th><th scope="col">Scope 3</th></tr></thead><tbody>';
    r.lines.forEach(function (l) {
      h += '<tr><th scope="row">' + esc(C.lineName(l)) + (l.ac.derived ? '<span class="fine"> · table for ' + esc(l.tableOf.name.toLowerCase()) + '</span>' : '') + '</th><td class="num">' + C.fmtAmt(l.amount) + '</td><td>' + (l.opt ? '<span class="sc s' + l.opt.score + '">Score ' + l.opt.score + '</span> ' + esc(l.opt.option) : 'No estimate') + '</td><td>' + (l.opt3 ? '<span class="sc s' + l.opt3.score + '">Score ' + l.opt3.score + '</span> ' + esc(l.opt3.option) : l.res.scope3 ? (l.s3state === 'none' ? 'Not estimated' : 'Not answered') : '<span class="fine">Not scored here</span>') + '</td></tr>';
    });
    h += '</tbody></table></div>';
    h += '<h3>Where this depends on judgement</h3><ul class="judge">';
    r.notes.forEach(function (k) { h += '<li>' + esc(D.judgementNotes[k]) + '</li>'; });
    h += '</ul>';

    h += '<div class="actions"><button type="button" class="btn primary" id="act-copy">Copy results</button><button type="button" class="btn" id="act-link">Copy link to this result</button><button type="button" class="btn" id="act-print">Print or save as PDF</button><button type="button" class="btn ghost" id="act-reset">Start over</button></div><p class="toast" id="pq-toast" role="status" aria-live="polite"></p>';
    h += '<p class="fine">The link holds your entries, so share it only with people who may see them.</p>';
    h += '<p class="fine legal"><strong>Important.</strong> ' + esc(D.legal.short) + ' Rules last checked ' + C.longDate(D.meta.lastReviewed) + '.</p>';
    box.className = 'panel result done';
    box.innerHTML = h;
  }

  function toast(msg) { var t = $('pq-toast'); if (t) { t.textContent = ''; setTimeout(function () { t.textContent = msg; }, 30); } }
  function copy(txt, ok) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.className = 'sr';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast(ok); } catch (e) { toast('Copy did not work in this browser. Select the text and copy it by hand.'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast(ok); }, fallback); else fallback();
  }

  function save() { store(C.encode(rows)); }
  function update() { save(); renderResult(); }

  function onChange(e) {
    var t = e.target, k = t.getAttribute('data-k'); if (!k) return;
    var fs = t.closest('fieldset'), i = Number(fs.getAttribute('data-i')), r = rows[i];
    r[k] = t.value;
    if (k === 'ac') { r.u = ''; r.o = ''; r.o3 = ''; }
    if (k === 'u') { r.o = ''; r.o3 = ''; }
    if (k === 'ac' || k === 'u' || k === 'o' || k === 'o3') renderRows('#' + t.id);
    update();
  }

  function init(data) {
    D = data;
    var fromLink = params.get('p'), saved = load();
    if (fromLink) rows = C.decode(fromLink);
    else if (saved) rows = C.decode(saved);
    rows = rows.filter(function (r) { return !r.ac || C.byId(D.assetClasses, r.ac); });
    if (!rows.length) {
      var r0 = blank(), pre = params.get('ac');
      if (pre) D.assetClasses.forEach(function (ac) { if (ac.slug === pre || ac.id === pre) r0.ac = ac.id; });
      rows = [r0];
    }
    $('pq-app').hidden = false;
    var ld = $('pq-loading'); if (ld) ld.hidden = true;
    renderRows(); renderResult();

    $('pq-rows').addEventListener('change', onChange);
    $('pq-rows').addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-k');
      if (k === 'a' || k === 'n') { rows[Number(e.target.closest('fieldset').getAttribute('data-i'))][k] = e.target.value; update(); }
    });
    $('pq-rows').addEventListener('click', function (e) {
      var b = e.target.closest('[data-rm]'); if (!b) return;
      rows.splice(Number(b.getAttribute('data-rm')), 1); renderRows(); update(); $('pq-add').focus();
    });
    $('pq-add').addEventListener('click', function () { rows.push(blank()); renderRows('#pq' + (rows.length - 1) + '-ac'); update(); });
    $('pq-example').addEventListener('click', function () { rows = JSON.parse(JSON.stringify(D.example)).map(function (r) { r.a = String(r.a); return r; }); renderRows(); update(); var h = $('result-h'); if (h) h.focus(); });
    $('pq-result').addEventListener('click', function (e) {
      var id = e.target.id; if (!id) return;
      var r = C.score(D, rows);
      if (id === 'act-email') {
        var body = C.text(D, r, resultLink());
        if (encodeURIComponent(body).length > 7000) body = C.text(D, r, null).split('\nLines\n')[0] + '\nFull result: ' + resultLink() + '\n\nIMPORTANT: ' + D.legal.short;
        location.href = 'mailto:?subject=' + encodeURIComponent('My PCAF data quality scores (indicative)') + '&body=' + encodeURIComponent(body);
        toast('Opening your email app. Nothing is sent to Novisto.');
      } else if (id === 'act-copy') copy(C.text(D, r, resultLink()), 'Results copied.');
      else if (id === 'act-link') copy(resultLink(), 'Link copied. It contains your entries.');
      else if (id === 'act-print') window.print();
      else if (id === 'act-reset') {
        rows = [blank()]; store(null);
        if (params.get('p')) history.replaceState(null, '', location.pathname + (params.get('embed') === '1' ? '?embed=1' : ''));
        renderRows('#pq0-ac'); renderResult();
      }
    });
    if (fromLink && location.hash === '#result') { var h = $('result-h'); if (h) h.scrollIntoView(); }
  }

  fetch(new URL('data.json', document.currentScript.src).href).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(init).catch(function () {
    var ld = $('pq-loading'); if (ld) ld.textContent = 'The scorer could not load its data file. Reload the page, or use the score tables below by hand.';
  });
})();

/* QA 15 Dec 2026: set bar widths from script (inline styles are blocked by the page's security policy). */
(function(){function w(){var b=document.querySelectorAll('i[data-w]');for(var i=0;i<b.length;i++){b[i].style.width=b[i].getAttribute('data-w')+'%'}}
w();try{new MutationObserver(w).observe(document.body||document.documentElement,{childList:true,subtree:true})}catch(e){}})();

/* QA 15 Dec 2026: name each table cell after its column so the phone layout can show the name beside the value. */
(function(){function lab(){var ts=document.querySelectorAll('.tablewrap table,.tw table');for(var i=0;i<ts.length;i++){var t=ts[i];if(t.getAttribute('data-lab'))continue;var hs=t.querySelectorAll('thead th');if(!hs.length)continue;t.setAttribute('data-lab','1');var rs=t.querySelectorAll('tbody tr');for(var j=0;j<rs.length;j++){var cs=rs[j].children,o=Math.max(0,hs.length-cs.length);for(var k=0;k<cs.length;k++){if(cs[k].tagName==='TD'&&hs[k+o]&&!cs[k].getAttribute('data-l'))cs[k].setAttribute('data-l',hs[k+o].textContent.replace(/\s+/g,' ').trim())}}}}
if(typeof document==='undefined')return;lab();try{new MutationObserver(lab).observe(document.body||document.documentElement,{childList:true,subtree:true})}catch(e){}})();
