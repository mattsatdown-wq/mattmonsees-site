/* Nature exposure screen. Runs entirely in the browser: no network calls, no cookies, no analytics. */
(function () {
  'use strict';
  var NX = window.NX, NXJ = window.NXJ;
  if (!NX) return;
  var RK = ['', 'VL', 'L', 'M', 'H', 'VH'];
  var RN = { VH: 'Very high', H: 'High', M: 'Medium', L: 'Low', VL: 'Very low' };
  var KEY = 'nx-state-v1';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var lower = function (s) { return s.charAt(0).toLowerCase() + s.slice(1); };
  var divBySlug = {}, divById = {};
  NX.div.forEach(function (d) { divBySlug[d.g] = d; divById[d.id] = d; });

  var state = { own: null, ownActs: [], vc: null, vcActs: [] }; // own / vc hold division slugs

  // ---------- state in and out
  function fromParams(str) {
    var o = {}; (str || '').replace(/^[#?]/, '').split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) o[p[0]] = decodeURIComponent(p[1] || ''); });
    return o;
  }
  function applyParams(o) {
    var ok = false;
    function side(slugKey, actKey, sKey, aKey) {
      var d = divBySlug[o[slugKey]];
      if (!d) return;
      state[sKey] = d.g;
      var ids = (o[actKey] || '').split('.').map(Number).filter(function (n) { return d.a.indexOf(n) > -1; });
      state[aKey] = ids.length ? ids : d.a.slice();
      ok = true;
    }
    side('s', 'a', 'own', 'ownActs'); side('v', 'va', 'vc', 'vcActs');
    return ok;
  }
  function toHash() {
    var parts = [];
    function side(sKey, aKey, k1, k2) {
      if (!state[sKey]) return;
      var d = divBySlug[state[sKey]];
      parts.push(k1 + '=' + d.g);
      if (state[aKey].length !== d.a.length) parts.push(k2 + '=' + state[aKey].join('.'));
    }
    side('own', 'ownActs', 's', 'a'); side('vc', 'vcActs', 'v', 'va');
    return parts.join('&');
  }
  function save() { try { localStorage.setItem(KEY, toHash()); } catch (e) { /* storage unavailable: carry on */ } }
  function load() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }

  // ---------- data
  function needJust(divId, cb) {
    if (NXJ[divId]) return cb();
    var s = document.createElement('script');
    var base = document.querySelector('script[src*="assets/data.js"]').getAttribute('src').replace('data.js', '');
    s.src = base + 'd/' + divId + '.js'; s.onload = cb; s.onerror = cb;
    document.head.appendChild(s);
  }
  function rating(actId, kind, idx) { return +NX.act[actId][kind === 'es' ? 1 : 2].charAt(idx); }
  function compute(kind) {
    var list = kind === 'es' ? NX.es : NX.pr;
    return list.map(function (item, idx) {
      function side(acts) {
        var best = 0, per = [];
        acts.forEach(function (a) { var r = rating(a, kind, idx); if (r) per.push([a, r]); if (r > best) best = r; });
        return { best: best, per: per, nBest: per.filter(function (p) { return p[1] === best; }).length, of: acts.length };
      }
      var o = side(state.own ? state.ownActs : []), v = side(state.vc ? state.vcActs : []);
      return { item: item, idx: idx, kind: kind, own: o, vc: v, score: Math.max(o.best, v.best) };
    }).sort(function (x, y) { return y.score - x.score || y.own.best - x.own.best || x.item.id - y.item.id; });
  }
  function tierOf(score) { return score >= 4 ? 0 : score === 3 ? 1 : score > 0 ? 2 : 3; }
  var badge = function (r, sm) { return r ? '<span class="badge ' + (sm ? 'sm ' : '') + 'r-' + RK[r] + '">' + RN[RK[r]] + '</span>' : '<span class="badge ' + (sm ? 'sm ' : '') + 'r-0">No ENCORE rating</span>'; };
  function srcLabel(x) {
    if (!state.vc) return '';
    if (x.own.best && x.vc.best) return x.own.best === x.vc.best ? 'Own operations and value chain' : (x.own.best > x.vc.best ? 'Highest in own operations' : 'Highest in value chain');
    return x.own.best ? 'Own operations' : x.vc.best ? 'Value chain' : '';
  }

  // ---------- left panel
  function actsBox(hostId, sKey, aKey, legend) {
    var host = $(hostId), slug = state[sKey];
    if (!slug) { host.innerHTML = ''; return; }
    var d = divBySlug[slug];
    if (d.a.length === 1) { host.innerHTML = '<p class="help mt10">ENCORE covers one activity here: ' + esc(NX.act[d.a[0]][0]) + '.</p>'; return; }
    host.innerHTML = '<fieldset class="nx-acts"><legend>' + legend + ' <span class="fine">(optional)</span></legend><p class="help">All ' + d.a.length + ' are included. Untick any that do not apply.</p>' +
      d.a.map(function (a) { return '<label class="chk"><input type="checkbox" data-side="' + aKey + '" value="' + a + '"' + (state[aKey].indexOf(a) > -1 ? ' checked' : '') + '><span>' + esc(NX.act[a][0]) + '</span></label>'; }).join('') +
      '<div class="nx-actbar"><button type="button" class="lnk" data-all="' + aKey + '">Select all</button><button type="button" class="lnk" data-none="' + aKey + '">Clear all</button></div></fieldset>';
  }
  function renderLeft() {
    $('nx-sector').value = state.own || '';
    $('nx-vc').value = state.vc || '';
    actsBox('nx-acts', 'own', 'ownActs', 'Your main activities');
    actsBox('nx-vcacts', 'vc', 'vcActs', 'Value chain activities');
  }

  // ---------- results
  function selectionLine() {
    var bits = [];
    if (state.own) { var d = divBySlug[state.own]; bits.push('<strong>' + esc(d.n) + '</strong> (' + state.ownActs.length + ' of ' + d.a.length + ' activities)'); }
    if (state.vc) { var v = divBySlug[state.vc]; bits.push('value chain: <strong>' + esc(v.n) + '</strong> (' + state.vcActs.length + ' of ' + v.a.length + ')'); }
    return bits.join(' · ');
  }
  function topList(rows, max) {
    var first = rows.filter(function (x) { return x.score >= 4; });
    if (!first.length) return '';
    return '<ul class="nx-top">' + first.slice(0, max).map(function (x) {
      return '<li><span class="t">' + esc(x.item.n) + '<small>' + esc(x.item.plain) + (srcLabel(x) ? ' · ' + srcLabel(x) : '') + '</small></span>' + badge(x.score, true) + '</li>';
    }).join('') + '</ul>' + (first.length > max ? '<p class="fine">Plus ' + (first.length - max) + ' more below.</p>' : '');
  }
  function noneNote(rows, what) {
    var m = rows.filter(function (x) { return x.score === 3; });
    return '<p class="nx-note">ENCORE rates no ' + what + ' High or Very high for the activities you selected.' + (m.length ? ' The highest are Medium: ' + esc(m.slice(0, 3).map(function (x) { return lower(x.item.n); }).join(', ')) + '.' : '') + (state.vc ? '' : ' For many businesses the larger exposure is in the value chain. Try adding a value chain sector.') + '</p>';
  }
  function renderSummary(deps, imps) {
    var nd = deps.filter(function (x) { return x.score >= 4; }).length, ni = imps.filter(function (x) { return x.score >= 4; }).length;
    $('nx-summary').innerHTML = '<p class="nx-sel">' + selectionLine() + '</p>' +
      '<p><strong>' + nd + '</strong> ' + (nd === 1 ? 'dependency' : 'dependencies') + ' and <strong>' + ni + '</strong> ' + (ni === 1 ? 'impact' : 'impacts') + ' rated High or Very high by ENCORE for at least one selected activity.</p>' +
      '<h3>Depends most on</h3>' + (topList(deps, 6) || noneNote(deps, 'ecosystem service')) +
      '<h3>Affects nature most through</h3>' + (topList(imps, 6) || noneNote(imps, 'pressure')) +
      '<p class="fine">This is what’s typical for the sector worldwide. Your own company may differ. Full detail and the LEAP prompts are below.</p>';
  }
  function perActivity(x, sideKey, label) {
    var side = x[sideKey]; if (!side.per.length) return '';
    var d = divBySlug[state[sideKey]], J = NXJ[d.id] || {};
    var rows = side.per.slice().sort(function (a, b) { return b[1] - a[1]; });
    var top = rows.filter(function (p) { return p[1] === side.best; }), rest = rows.filter(function (p) { return p[1] !== side.best; });
    var why = function (p) { var j = J[p[0]]; j = j && j[x.kind === 'es' ? 'e' : 'p'][x.item.id]; return j ? '<div class="says">' + esc(j) + '<cite>ENCORE says, for “' + esc(NX.act[p[0]][0]) + '” (' + RN[RK[p[1]]] + ')</cite></div>' : ''; };
    var seen = {}, out = '<h4>' + label + ': ' + esc(d.n) + '</h4>';
    top.slice(0, 3).forEach(function (p) { var w = why(p); if (w && !seen[w.split('<cite>')[0]]) { seen[w.split('<cite>')[0]] = 1; out += w; } });
    out += '<p class="fine">' + rows.length + ' of ' + side.of + ' selected activities are rated: ' + rows.map(function (p) { return esc(NX.act[p[0]][0]) + ' (' + RN[RK[p[1]]] + ')'; }).join('; ') + '.</p>';
    void rest;
    return out;
  }
  function lookBlock(x) {
    var it = x.item, out = '<h4>Where to look in your own business</h4><div class="look">' + esc(it.locate) + '</div>';
    if (it.criteria && it.criteria.length) out += '<p class="fine"><strong>LEAP sensitive-location criteria to check first:</strong> ' + it.criteria.map(function (c) { return esc(NX.criteria[c]); }).join('; ') + '.</p>';
    if (it.tools && it.tools.length) out += '<p class="fine"><strong>Tools that can help:</strong> ' + it.tools.map(function (t) { var o = NX.tools[t]; return '<a href="' + esc(o.url) + '" target="_blank" rel="noopener">' + esc(o.name) + '</a>'; }).join(', ') + '.</p>';
    if (it.esrs && it.esrs.length) out += '<p class="fine"><strong>ESRS pointer:</strong> ' + it.esrs.map(function (e) { return esc(NX.esrs.standards[e].name); }).join(', ') + '.' + (it.esrs_note ? ' ' + esc(it.esrs_note) : (x.kind === 'es' ? ' Dependencies are a source of risks and opportunities under ESRS 1 paragraphs 48 and 49.' : '')) + '</p>';
    return out;
  }
  function line(x, open) {
    return '<details class="m"' + (open ? ' open' : '') + '><summary><span class="nm">' + esc(x.item.n) + '<small>' + esc(x.item.plain) + '</small></span>' + (srcLabel(x) ? '<span class="src">' + srcLabel(x) + '</span>' : '') + badge(x.score, true) + '</summary><div class="mb">' +
      '<p>' + esc(x.item.d) + ' <span class="fine">(ENCORE definition)</span></p>' +
      (x.score ? perActivity(x, 'own', 'Your sector') + perActivity(x, 'vc', 'Value chain') + lookBlock(x) : '<p class="fine">ENCORE gives no rating for this with the activities you selected: either it found no link or it did not have enough data.</p>') +
      '</div></details>';
  }
  function renderList(hostId, rows, groupFn, groups) {
    var html = '';
    NX.tiers.concat([{ label: 'No ENCORE rating', explain: 'ENCORE found no link or had too little data. Not the same as zero.' }]).forEach(function (t, ti) {
      var inTier = rows.filter(function (x) { return tierOf(x.score) === ti; });
      if (!inTier.length) return;
      var inner = '';
      groups.forEach(function (g) {
        var gr = inTier.filter(function (x) { return groupFn(x) === g.id; });
        if (!gr.length) return;
        inner += '<p class="nx-grp">' + esc(g.name) + '</p>' + gr.map(function (x) { return line(x, false); }).join('');
      });
      if (ti === 0) html += '<h3 class="nx-tier">' + esc(t.label) + ' (' + inTier.length + ')<small>' + esc(t.explain) + '</small></h3>' + inner;
      else html += '<details class="set"><summary>' + esc(t.label) + ' (' + inTier.length + ') <span class="fine">' + esc(t.explain) + '</span></summary>' + inner + '</details>';
    });
    if (!rows.some(function (x) { return x.score >= 4; })) html = noneNote(rows, hostId === 'nx-deps' ? 'ecosystem service' : 'pressure') + html;
    $(hostId).innerHTML = html;
  }
  function hypothesis(deps, imps) {
    var d = divBySlug[state.own || state.vc];
    var names = function (rows, sideKey, n) { return rows.filter(function (x) { return x[sideKey].best >= 4; }).sort(function (a, b) { return b[sideKey].best - a[sideKey].best; }).slice(0, n).map(function (x) { return lower(x.item.n); }); };
    var t = 'Working hypothesis (draft, to be tested)\n\n';
    if (state.own) {
      var od = names(deps, 'own', 5), oi = names(imps, 'own', 5);
      t += 'Our business sits mainly in ' + lower(divBySlug[state.own].n) + '. ';
      t += od.length ? 'For a business like ours, the direct operations are likely to depend most on: ' + od.join('; ') + '. ' : 'ENCORE does not rate any ecosystem service High or Very high for our direct operations. ';
      t += oi.length ? 'They are likely to affect nature most through: ' + oi.join('; ') + '.' : 'ENCORE does not rate any pressure High or Very high for our direct operations.';
      t += '\n\n';
    }
    if (state.vc) {
      var vd = names(deps, 'vc', 5), vi = names(imps, 'vc', 5);
      t += 'Through our value chain (' + lower(divBySlug[state.vc].n) + ') we are also likely to be exposed to dependencies on: ' + (vd.length ? vd.join('; ') : 'nothing rated High or Very high') + '; and to impacts through: ' + (vi.length ? vi.join('; ') : 'nothing rated High or Very high') + '.\n\n';
    } else {
      t += 'We have not yet looked at our value chain, which may hold more of our exposure than our own operations.\n\n';
    }
    t += 'This rests on ENCORE\'s typical global ratings for our sector, not on our own sites or suppliers. Next steps: list our sites, main suppliers and sourcing regions (LEAP L1); confirm or adjust this screen with what we know about our business (L2); then check where those locations sit against water stress, biodiversity importance and ecosystem condition (L3 and L4).';
    void d;
    return t;
  }
  function renderLeap(deps, imps) {
    var top = deps.concat(imps).filter(function (x) { return x.score >= 4; });
    var byCrit = {};
    top.forEach(function (x) { (x.item.criteria || []).slice(0, 1).forEach(function (c) { (byCrit[c] = byCrit[c] || []).push(x); }); });
    var critHtml = Object.keys(NX.criteria).filter(function (c) { return byCrit[c]; }).map(function (c) {
      var tools = {}; byCrit[c].forEach(function (x) { (x.item.tools || []).forEach(function (t) { tools[t] = 1; }); });
      return '<li><strong>' + esc(NX.criteria[c]) + '.</strong> Check first for: ' + esc(byCrit[c].map(function (x) { return lower(x.item.n); }).join('; ')) + '.' + (Object.keys(tools).length ? ' Tools: ' + Object.keys(tools).map(function (t) { return '<a href="' + esc(NX.tools[t].url) + '" target="_blank" rel="noopener">' + esc(NX.tools[t].name) + '</a>'; }).join(', ') + '.' : '') + '</li>';
    }).join('');
    var locHtml = top.slice(0, 8).map(function (x) { return '<li><strong>' + esc(x.item.n) + ':</strong> ' + esc(x.item.locate) + '</li>'; }).join('');
    var hyp = hypothesis(deps, imps);
    var html = '<ol class="leap">' + NX.leap.steps.map(function (s) {
      var dyn = '';
      if (s.code === 'Scope') dyn = '<div class="dyn"><div class="hyp" id="nx-hyp">' + esc(hyp) + '</div><button type="button" class="btn" data-act="hyp">Copy the draft hypothesis</button></div>';
      if (s.code === 'L1' && !state.vc) dyn = '<div class="dyn"><p class="fine">You have not added a value chain sector. <a href="#nx-vc">Add one above</a> to see that side.</p></div>';
      if (s.code === 'L2') dyn = '<div class="dyn"><p class="fine">Your first pass: ' + top.length + ' item' + (top.length === 1 ? '' : 's') + ' rated High or Very high. Cross-check with the <a href="' + esc(NX.tools['sbtn-mst'].url) + '" target="_blank" rel="noopener">' + esc(NX.tools['sbtn-mst'].name) + '</a>.</p></div>';
      if (s.code === 'L3' && locHtml) dyn = '<div class="dyn"><p class="fine"><strong>Questions to take to site and procurement leads:</strong></p><ul>' + locHtml + '</ul></div>';
      if (s.code === 'L4' && critHtml) dyn = '<div class="dyn"><p class="fine"><strong>Suggested first checks, by criterion</strong> (our suggestion, not a TNFD rule):</p><ul>' + critHtml + '</ul></div>';
      return '<li><span class="cd">' + esc(s.code) + '</span><div><strong>' + esc(s.title) + '</strong><span class="pg">' + esc(s.page) + '</span><p>' + esc(s.text) + '</p></div>' + dyn + '</li>';
    }).join('') + '</ol>';
    $('nx-leap').innerHTML = html;
  }
  function renderEsrs(deps, imps) {
    var rows = imps.filter(function (x) { return x.score >= 3; });
    var std = function (e) { var s = NX.esrs.standards[e]; return '<a href="' + NX.site + s.nav + '">' + esc(s.name) + '</a>'; };
    var html = '<ul>' + NX.esrs.e4_points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>';
    if (rows.length) html += '<div class="tw" tabindex="0" role="region" aria-label="Impacts and the ESRS standard that covers each"><table><caption>Your Medium-or-higher impacts and where the ESRS cover them</caption><thead><tr><th scope="col">Pressure (ENCORE)</th><th scope="col">Rating</th><th scope="col">Driver of nature change</th><th scope="col">ESRS</th></tr></thead><tbody>' +
      rows.map(function (x) { var dr = NX.drivers.filter(function (d) { return d.id === x.item.driver; })[0]; return '<tr><th scope="row">' + esc(x.item.n) + '</th><td>' + badge(x.score, true) + '</td><td>' + esc(dr.name) + '</td><td>' + x.item.esrs.map(std).join(', ') + '<br><span class="fine">' + esc(x.item.esrs_note) + '</span></td></tr>'; }).join('') + '</tbody></table></div>';
    var dh = deps.filter(function (x) { return x.score >= 4; }).length;
    html += '<p>' + (dh ? 'Your ' + dh + ' High or Very high ' + (dh === 1 ? 'dependency belongs' : 'dependencies belong') + ' in the financial side of the double materiality assessment: ' : 'Dependencies belong in the financial side of the double materiality assessment: ') + 'ask what it would cost if the service weakened. Where the answer is material, the “ecosystem services” sub-topic of ESRS E4 is the natural home, with water-related dependencies also touching ESRS E3.</p>';
    html += '<p class="cta-row">' + NX.next.map(function (n) { return '<a class="btn" href="' + NX.site + n.path + '">' + esc(n.label) + '</a>'; }).join(' ') + '</p>';
    html += '<p class="fine">The links above open other free Novisto tools. ESRS pointers are our reading of the revised standards and are for orientation only.</p>';
    $('nx-esrs').innerHTML = html;
  }

  var last = null;
  function render() {
    renderLeft();
    var has = !!(state.own && state.ownActs.length) || !!(state.vc && state.vcActs.length);
    ['deps-sec', 'imps-sec', 'leap-sec', 'esrs-sec'].forEach(function (id) { $(id).hidden = !has; });
    $('nx-actions').hidden = !has;
    $('nx-result').classList.toggle('done', has);
    if (!has) {
      last = null;
      $('nx-summary').innerHTML = '<p class="res-wait">' + ((state.own || state.vc) ? 'Tick at least one activity to see a result.' : 'Pick a sector to see how it typically depends on and affects nature.') + '</p>';
      return;
    }
    var deps = compute('es'), imps = compute('pr');
    last = { deps: deps, imps: imps };
    renderSummary(deps, imps);
    var paint = function () {
      var cats = []; NX.es.forEach(function (s) { if (cats.indexOf(s.c) < 0) cats.push(s.c); });
      renderList('nx-deps', deps, function (x) { return x.item.c; }, cats.map(function (c) { return { id: c, name: c }; }));
      renderList('nx-imps', imps, function (x) { return x.item.driver; }, NX.drivers);
      renderLeap(deps, imps);
      renderEsrs(deps, imps);
    };
    var need = [state.own, state.vc].filter(Boolean).map(function (s) { return divBySlug[s].id; }), left = need.length;
    need.forEach(function (id) { needJust(id, function () { if (--left === 0) paint(); }); });
  }

  // ---------- text outputs
  function resultUrl() { return NX.app + '#' + toHash(); }
  function textResult(short) {
    if (!last) return '';
    var n = short ? 4 : 99, L = [];
    var fmt = function (x) { return '- ' + x.item.n + ': ' + RN[RK[x.score]] + (!short && srcLabel(x) ? ' (' + lower(srcLabel(x)) + ')' : ''); };
    L.push('NATURE EXPOSURE SCREEN: SECTOR-LEVEL STARTING POINT');
    if (state.own) L.push('Sector: ' + divBySlug[state.own].n + ' (' + state.ownActs.length + ' of ' + divBySlug[state.own].a.length + ' activities)');
    if (state.vc) L.push('Value chain sector: ' + divBySlug[state.vc].n + ' (' + state.vcActs.length + ' of ' + divBySlug[state.vc].a.length + ' activities)');
    if (!short) { if (state.own) L.push('Activities: ' + state.ownActs.map(function (a) { return NX.act[a][0]; }).join('; ')); if (state.vc) L.push('Value chain activities: ' + state.vcActs.map(function (a) { return NX.act[a][0]; }).join('; ')); }
    var d = last.deps.filter(function (x) { return x.score >= 4; }), i = last.imps.filter(function (x) { return x.score >= 4; });
    L.push('', short ? 'DEPENDS MOST ON' : 'DEPENDS MOST ON (ENCORE: High or Very high)'); L = L.concat(d.length ? d.slice(0, n).map(fmt) : ['- Nothing rated High or Very high']); if (d.length > n) L.push('- plus ' + (d.length - n) + ' more (see link)');
    L.push('', short ? 'AFFECTS NATURE MOST THROUGH' : 'AFFECTS NATURE MOST THROUGH (ENCORE: High or Very high)'); L = L.concat(i.length ? i.slice(0, n).map(fmt) : ['- Nothing rated High or Very high']); if (i.length > n) L.push('- plus ' + (i.length - n) + ' more (see link)');
    if (!short) {
      var m = function (rows) { return rows.filter(function (x) { return x.score === 3; }).map(function (x) { return x.item.n; }).join('; ') || 'none'; };
      L.push('', 'THEN CHECK (Medium)', 'Dependencies: ' + m(last.deps), 'Impacts: ' + m(last.imps));
      L.push('', 'WHERE TO LOOK FIRST');
      d.concat(i).slice(0, 10).forEach(function (x) { L.push('- ' + x.item.n + ': ' + x.item.locate); });
      L.push('', hypothesis(last.deps, last.imps));
    } else {
      L.push('', 'Next (TNFD LEAP): list sites and main suppliers, confirm this screen, then check those locations.');
    }
    L.push('', (short ? 'Full result: ' : 'Open this result: ') + resultUrl());
    if (short) L.push('', 'Source: ENCORE (encorenature.org, CC BY-SA 4.0). Highest rating among selected activities. Typical for the sector, not your company. Checked ' + NX.checked + '.');
    else L.push('', 'Highest ENCORE rating among the selected activities. Typical for the sector worldwide, not specific to any company or location.', NX.cite, 'Sources last checked ' + NX.checked + '.');
    L.push('', NX.legal);
    return L.join('\n');
  }
  function csv() {
    var q = function (s) { return '"' + String(s).replace(/"/g, '""') + '"'; };
    var rows = [['Type', 'Item (ENCORE)', 'Group', 'Highest rating: own operations', 'Activities with that rating (own)', 'Highest rating: value chain', 'Where to look (Novisto prompt)', 'ESRS pointer (Novisto reading)']];
    var add = function (type, list, grp) { list.forEach(function (x) { rows.push([type, x.item.n, grp(x), x.own.best ? RN[RK[x.own.best]] : 'No ENCORE rating', x.own.best ? x.own.nBest + ' of ' + x.own.of : '', state.vc ? (x.vc.best ? RN[RK[x.vc.best]] : 'No ENCORE rating') : 'Not selected', x.item.locate, (x.item.esrs || []).join(' ')]); }); };
    add('Dependency', last.deps, function (x) { return x.item.c; });
    add('Impact', last.imps, function (x) { return NX.drivers.filter(function (d) { return d.id === x.item.driver; })[0].name; });
    rows.push([], ['Sector', state.own ? divBySlug[state.own].n : ''], ['Value chain sector', state.vc ? divBySlug[state.vc].n : ''], ['Result link', resultUrl()], ['Source', NX.cite], ['Licence', 'ENCORE-derived ratings in this file: CC BY-SA 4.0'], ['Sources last checked', NX.checked], ['Important', NX.legal]);
    return '﻿' + rows.map(function (r) { return r.map(q).join(','); }).join('\r\n');
  }
  function toast(msg) { var t = $('nx-toast'); t.textContent = ''; setTimeout(function () { t.textContent = msg; }, 30); }
  function copy(text, ok) {
    var done = function () { toast(ok); }, fail = function () {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('Could not copy. Select the text and copy it by hand.'); }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fail); else fail();
  }

  // ---------- events
  function setSide(sKey, aKey, slug) { var d = divBySlug[slug]; state[sKey] = d ? d.g : null; state[aKey] = d ? d.a.slice() : []; }
  function changed() { save(); try { history.replaceState(null, '', location.pathname + location.search + (toHash() ? '#' + toHash() : '')); } catch (e) { /* ignore */ } render(); }
  $('nx-sector').addEventListener('change', function (e) { setSide('own', 'ownActs', e.target.value); changed(); });
  $('nx-vc').addEventListener('change', function (e) { setSide('vc', 'vcActs', e.target.value); changed(); });
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t.matches || !t.matches('input[data-side]')) return;
    var k = t.getAttribute('data-side'), id = +t.value, i = state[k].indexOf(id);
    if (t.checked && i < 0) state[k].push(id); if (!t.checked && i > -1) state[k].splice(i, 1);
    var d = divBySlug[k === 'ownActs' ? state.own : state.vc]; state[k].sort(function (a, b) { return d.a.indexOf(a) - d.a.indexOf(b); });
    save(); try { history.replaceState(null, '', location.pathname + location.search + '#' + toHash()); } catch (err) { /* ignore */ }
    var keep = document.activeElement && document.activeElement.value; render();
    var again = document.querySelector('input[data-side="' + k + '"][value="' + keep + '"]'); if (again) again.focus();
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act],[data-all],[data-none]') : null; if (!t) return;
    var k;
    if ((k = t.getAttribute('data-all'))) { state[k] = divBySlug[k === 'ownActs' ? state.own : state.vc].a.slice(); return changed(); }
    if ((k = t.getAttribute('data-none'))) { state[k] = []; return changed(); }
    var act = t.getAttribute('data-act');
    if (act === 'email') { location.href = 'mailto:?subject=' + encodeURIComponent('Nature exposure screen: ' + divBySlug[state.own || state.vc].n) + '&body=' + encodeURIComponent(textResult(true)); toast('Opening your email app. Nothing is sent to Novisto.'); }
    if (act === 'copy') copy(textResult(false), 'Results copied.');
    if (act === 'link') copy(resultUrl(), 'Link copied. It rebuilds this result from the link itself.');
    if (act === 'hyp') copy(hypothesis(last.deps, last.imps) + '\n\n' + NX.cite + '\n' + NX.legal, 'Draft hypothesis copied.');
    if (act === 'print') window.print();
    if (act === 'csv') { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv()], { type: 'text/csv;charset=utf-8' })); a.download = 'nature-exposure-screen.csv'; document.body.appendChild(a); a.click(); document.body.removeChild(a); toast('CSV downloaded.'); }
    if (act === 'reset') { state = { own: null, ownActs: [], vc: null, vcActs: [] }; try { localStorage.removeItem(KEY); } catch (err) { /* ignore */ } try { history.replaceState(null, '', location.pathname + location.search); } catch (err) { /* ignore */ } render(); toast('Cleared.'); $('nx-sector').focus(); }
  });
  window.addEventListener('beforeprint', function () {
    var d = $('nx-op-date'); if (d) d.textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  });
  window.addEventListener('hashchange', function () { if (applyParams(fromParams(location.hash))) { save(); render(); } });

  // ---------- start
  var q = fromParams(location.search);
  if (q.embed === '1') document.body.classList.add('embed');
  var started = applyParams(fromParams(location.hash));
  if (!started && q.sector) started = applyParams({ s: q.sector });
  if (!started) applyParams(fromParams(load()));
  render();
})();

/* QA 15 Dec 2026: name each table cell after its column so the phone layout can show the name beside the value. */
(function(){function lab(){var ts=document.querySelectorAll('.tablewrap table,.tw table');for(var i=0;i<ts.length;i++){var t=ts[i];if(t.getAttribute('data-lab'))continue;var hs=t.querySelectorAll('thead th');if(!hs.length)continue;t.setAttribute('data-lab','1');var rs=t.querySelectorAll('tbody tr');for(var j=0;j<rs.length;j++){var cs=rs[j].children,o=Math.max(0,hs.length-cs.length);for(var k=0;k<cs.length;k++){if(cs[k].tagName==='TD'&&hs[k+o]&&!cs[k].getAttribute('data-l'))cs[k].setAttribute('data-l',hs[k+o].textContent.replace(/\s+/g,' ').trim())}}}}
if(typeof document==='undefined')return;lab();try{new MutationObserver(lab).observe(document.body||document.documentElement,{childList:true,subtree:true})}catch(e){}})();
