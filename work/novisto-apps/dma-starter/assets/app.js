/* Double Materiality Starter: browser UI. No network calls. State lives in localStorage and in share links. */
(function () {
  'use strict';
  var C = window.DMACore, D = JSON.parse(document.getElementById('dma-data').textContent);
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var KEY = 'nv-dma-v1', SAVED = 'nv-dma-saved-v1';
  var today = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var store = { get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del: function (k) { try { localStorage.removeItem(k); } catch (e) {} } };
  var state = C.blankState(D), filter = 'all', pageSector = document.documentElement.getAttribute('data-sector') || '';
  var embed = /[?&]embed=1/.test(location.search);
  if (embed) document.body.classList.add('embed');

  var utm = function (url, slot) { var u = D.site.utm, q = Object.keys(u).map(function (k) { return k + '=' + encodeURIComponent(u[k]); }).join('&') + '&utm_content=' + slot; return url + (url.indexOf('?') > -1 ? '&' : '?') + q; };
  var baseUrl = function () { return location.origin + location.pathname; };
  var toast = function (msg) { var t = $('#nv-toast'); if (t) { t.textContent = msg; clearTimeout(toast.t); toast.t = setTimeout(function () { t.textContent = ''; }, 6000); } };
  var hasWork = function (st) { return Object.keys(st.m).length > 0 || st.custom.length > 0; };

  /* ---------- link encoding (result stays after the #, which browsers do not send to servers) ---------- */
  function pack(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj));
    if (!window.CompressionStream) return Promise.resolve('j' + C.b64e(bytes));
    var cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Response(cs).arrayBuffer().then(function (b) { return 'z' + C.b64e(new Uint8Array(b)); }).catch(function () { return 'j' + C.b64e(bytes); });
  }
  function unpack(str) {
    var kind = str.charAt(0), bytes = C.b64d(str.slice(1));
    if (kind === 'j') return Promise.resolve(JSON.parse(new TextDecoder().decode(bytes)));
    var ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(ds).text().then(JSON.parse);
  }
  var resultLink = function () { return pack(C.compact(state, D)).then(function (p) { return baseUrl() + '#r=' + p; }); };
  var colleagueLink = function () { return pack(C.compact(state, D, true)).then(function (p) { return baseUrl() + '#c=' + p; }); };

  /* ---------- saved assessments (the combined summary) ---------- */
  var saved = function () { var s = store.get(SAVED); return Array.isArray(s) ? s : []; };
  function addSaved(label, st) { var s = saved(); s.push({ label: label, date: today(), o: C.compact(st, D) }); store.set(SAVED, s.slice(-12)); }

  function save() { if (!store.set(KEY, C.compact(state, D))) toast('Could not save in this browser. Use "Copy link to this result" to keep your work.'); }
  var later; function changed(structural) { save(); if (structural) renderMatters(); clearTimeout(later); later = setTimeout(refresh, 120); }

  /* ---------- matters list ---------- */
  function opts(scale, val, none) { return '<option value="0">' + (none || 'Not scored') + '</option>' + D.scales[scale].map(function (x) { return '<option value="' + x.score + '"' + (val === x.score ? ' selected' : '') + '>' + x.score + ' · ' + esc(x.label) + '</option>'; }).join(''); }
  function sel(id, k, label, inner, help) { return '<label class="f"><span>' + label + '</span><select data-k="' + k + '"' + (help ? ' aria-describedby="' + id + k + 'h"' : '') + '>' + inner + '</select>' + (help ? '<small id="' + id + k + 'h">' + help + '</small>' : '') + '</label>'; }
  function txt(k, label, val, ph, area) { return '<label class="f wide"><span>' + label + '</span>' + (area ? '<textarea rows="2" data-k="' + k + '" placeholder="' + esc(ph) + '">' + esc(val) + '</textarea>' : '<input type="text" data-k="' + k + '" value="' + esc(val) + '" placeholder="' + esc(ph) + '">') + '</label>'; }
  var o = function (map, val) { return Object.keys(map).map(function (k) { return '<option value="' + k + '"' + (k === val ? ' selected' : '') + '>' + esc(map[k]) + '</option>'; }).join(''); };

  function bodyHtml(mt) {
    var m = C.get(state, mt), neg = C.isNeg(m), pot = C.isPot(m), id = mt.id.replace(/\W/g, '');
    var h = (mt.note ? '<p class="seednote"><strong>Why it is on the list for this sector:</strong> ' + esc(mt.note) + '</p>' : '') + '<p class="fine">' + esc(mt.full) + '</p>';
    if (mt.custom) h += txt('name', 'Name of this matter', (state.custom.filter(function (c) { return c.id === mt.id; })[0] || {}).name || '', 'For example: Tailings facility management');
    h += txt('de', 'Describe the impact, risk or opportunity in your own words', m.de, 'What happens, where, and to whom or what?');
    h += '<fieldset class="grp"><legend>Impact materiality</legend><div class="grid">' +
      sel(id, 'ty', 'Type of impact', o(C.TYPES, m.ty)) +
      sel(id, 'sc', neg ? 'Scale: how serious' : 'Scale: how beneficial', opts('scale', m.sc)) +
      sel(id, 'sp', 'Scope: how widespread', opts('scope', m.sp)) +
      (neg ? sel(id, 'ir', 'Irremediable character', opts('irremediability', m.ir)) : '') +
      (pot ? sel(id, 'li', 'Likelihood', opts('likelihood', m.li)) : '') + '</div>' +
      (neg && pot ? '<label class="chk"><input type="checkbox" data-k="hr"' + (m.hr ? ' checked' : '') + '> Human rights impact: severity takes precedence over likelihood (ESRS 1 paragraph 40)</label>' : '') + '</fieldset>';
    h += '<fieldset class="grp"><legend>Financial materiality</legend><div class="grid">' +
      sel(id, 'fk', 'Risk or opportunity', '<option value="r"' + (m.fk === 'r' ? ' selected' : '') + '>Risk</option><option value="o"' + (m.fk === 'o' ? ' selected' : '') + '>Opportunity</option>') +
      sel(id, 'fm', 'Magnitude of financial effects', opts('magnitude', m.fm)) + sel(id, 'fl', 'Likelihood', opts('likelihood', m.fl)) + '</div></fieldset>';
    h += '<fieldset class="grp"><legend>Context and judgment</legend><div class="grid">' + sel(id, 'vc', 'Where in the value chain', o(C.VC, m.vc)) + sel(id, 'hz', 'Time horizon', o(C.HZ, m.hz)) +
      sel(id, 'ov', 'Conclusion', '<option value="">Follow the scores</option><option value="m"' + (m.ov === 'm' ? ' selected' : '') + '>Material, by judgment</option><option value="n"' + (m.ov === 'n' ? ' selected' : '') + '>Not material, by judgment</option>', 'You may conclude without scoring where the answer is evident from your business model, sector and geographies (ESRS 1 paragraph 27). Record why.') + '</div>' +
      txt('ra', 'Rationale and judgments made', m.ra, 'Why these scores or this conclusion? What did you assume?', true) +
      txt('ev', 'Evidence and sources', m.ev, 'Data, reports, incident logs, risk register entries') +
      txt('st', 'Stakeholder input still to gather', m.st, 'Whose view is missing, and how will you get it?') + '</fieldset>';
    h += '<p class="rowact">' + (mt.custom ? '<button type="button" class="btn ghost" data-act="del">Remove this matter</button>' : '<button type="button" class="btn ghost" data-act="dup">Add another impact, risk or opportunity under this sub-topic</button>') + '</p>';
    return h;
  }
  var seedChip = function (mt) { return mt.seed === 'likely' ? '<span class="badge sm s-likely">Likely</span>' : mt.seed === 'consider' ? '<span class="badge sm s-consider">Consider</span>' : mt.seed === 'own' ? '<span class="badge sm">Added</span>' : ''; };
  var statusChip = function (v) { return '<span class="badge sm st v-' + v.status + '">' + C.STATUS[v.status] + (v.by === 'judgment' ? ' · judgment' : '') + '</span>'; };

  function renderMatters() {
    var host = $('#nv-matters'); if (!host) return;
    var open = {}; $$('details.m[open]', host).forEach(function (d) { open[d.getAttribute('data-id')] = 1; });
    var rows = C.evaluate(state, D), sec = C.sector(state, D), h = '', cur = '';
    var show = function (r) { return filter === 'all' || (filter === 'seeded' && (r.mt.seed === 'likely' || r.mt.seed === 'consider' || r.mt.seed === 'own')) || (filter === 'open' && (r.v.status === 'unscored' || r.v.status === 'partial')) || (filter === 'material' && r.v.status === 'material'); };
    var shown = 0;
    rows.forEach(function (r) {
      if (!show(r)) return; shown++;
      if (r.mt.topic !== cur) { if (cur) h += '</div>'; cur = r.mt.topic; h += '<div class="tg"><h3>' + (cur === 'ES' ? 'Entity-specific matters' : esc(cur + ' ' + r.mt.topicName)) + '</h3>'; }
      h += '<details class="m" data-id="' + r.mt.id + '"' + (open[r.mt.id] ? ' open' : '') + '><summary><span class="code">' + r.mt.code + '</span><span class="nm">' + esc(r.mt.name) + '</span>' + seedChip(r.mt) + statusChip(r.v) + '</summary><div class="mb">' + (open[r.mt.id] ? bodyHtml(r.mt) : '') + '</div></details>';
    });
    if (cur) h += '</div>';
    if (!shown) h += '<p class="res-wait">Nothing matches this filter yet.</p>';
    h += '<div class="tg"><h3>Add an entity-specific matter</h3><p class="fine">If a material impact, risk or opportunity is not covered by the list above, add it (ESRS 1 paragraph 11).</p><p>';
    if (sec) sec.entitySpecific.forEach(function (e, i) { if (!state.custom.some(function (c) { return c.name === e.name; })) h += '<button type="button" class="chipbtn" data-es="' + i + '" title="' + esc(e.note) + '">+ ' + esc(e.name) + '</button>'; });
    h += '<button type="button" class="chipbtn" data-es="new">+ Your own</button></p></div>';
    host.innerHTML = h;
  }
  function updateChips(rows) {
    var by = {}; rows.forEach(function (r) { by[r.mt.id] = r; });
    $$('#nv-matters details.m').forEach(function (d) { var r = by[d.getAttribute('data-id')], s = $('.st', d); if (r && s) s.outerHTML = statusChip(r.v); });
  }
  function matterOf(el) { var d = el.closest('details.m'); if (!d) return null; var id = d.getAttribute('data-id'); return C.matters(state, D).filter(function (x) { return x.id === id; })[0]; }
  function nextId() { var n = 1; state.custom.forEach(function (c) { n = Math.max(n, Number(c.id.slice(1)) + 1); }); return 'c' + n; }

  /* ---------- matrix ---------- */
  function matrixSvg(rows, forExport) {
    var W = 520, H = 490, L = 64, T = 18, R = 14, B = 76, pw = W - L - R, ph = H - T - B;
    var X = function (v) { return L + (v === null ? 0.035 : 0.09 + 0.91 * (v - 1) / 4) * pw; }, Y = function (v) { return T + ph - (v === null ? 0.035 : 0.09 + 0.91 * (v - 1) / 4) * ph; };
    var navy = '#000140', blue = '#004fac', f = 'font-family="Arial,Helvetica,sans-serif"';
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-labelledby="mxt mxd"><title id="mxt">Double materiality matrix</title><desc id="mxd">Financial score on the horizontal axis and impact score on the vertical axis, each from 1 to 5. Matters at or above either threshold are material. The same information is in the register table below.</desc>';
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#fff"/><rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" fill="#f2f7fb" stroke="#b7c3d7"/>';
    s += '<rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + (Y(state.th.i) - T) + '" fill="#ccdaed" opacity=".55"/><rect x="' + X(state.th.f) + '" y="' + T + '" width="' + (L + pw - X(state.th.f)) + '" height="' + ph + '" fill="#ccdaed" opacity=".55"/>';
    for (var i = 1; i <= 5; i++) { s += '<line x1="' + X(i) + '" y1="' + T + '" x2="' + X(i) + '" y2="' + (T + ph) + '" stroke="#dce3ee"/><line x1="' + L + '" y1="' + Y(i) + '" x2="' + (L + pw) + '" y2="' + Y(i) + '" stroke="#dce3ee"/><text x="' + X(i) + '" y="' + (T + ph + 16) + '" text-anchor="middle" font-size="12" fill="#353967" ' + f + '>' + i + '</text><text x="' + (L - 8) + '" y="' + (Y(i) + 4) + '" text-anchor="end" font-size="12" fill="#353967" ' + f + '>' + i + '</text>'; }
    s += '<text x="' + X(null) + '" y="' + (T + ph + 16) + '" text-anchor="middle" font-size="10" fill="#5b5f80" ' + f + '>n/a</text><text x="' + (L - 8) + '" y="' + (Y(null) + 4) + '" text-anchor="end" font-size="10" fill="#5b5f80" ' + f + '>n/a</text>';
    s += '<line x1="' + L + '" y1="' + Y(state.th.i) + '" x2="' + (L + pw) + '" y2="' + Y(state.th.i) + '" stroke="' + blue + '" stroke-width="2" stroke-dasharray="6 4"/><line x1="' + X(state.th.f) + '" y1="' + T + '" x2="' + X(state.th.f) + '" y2="' + (T + ph) + '" stroke="' + blue + '" stroke-width="2" stroke-dasharray="6 4"/>';
    s += '<text x="' + (L + pw / 2) + '" y="' + (H - 36) + '" text-anchor="middle" font-size="13" font-weight="bold" fill="' + navy + '" ' + f + '>Financial score (threshold ' + state.th.f + ')</text><text transform="translate(16 ' + (T + ph / 2) + ') rotate(-90)" text-anchor="middle" font-size="13" font-weight="bold" fill="' + navy + '" ' + f + '>Impact score (threshold ' + state.th.i + ')</text>';
    var seen = {};
    rows.forEach(function (r) {
      if (r.v.imp === null && r.v.fin === null) return;
      var key = r.v.fin + '|' + r.v.imp, n = seen[key] = (seen[key] || 0) + 1, a = (n - 1) * 2.4, d = n === 1 ? 0 : 9 + 2.2 * n;
      var x = X(r.v.fin) + Math.cos(a) * d, y = Y(r.v.imp) + Math.sin(a) * d, mat = r.v.status === 'material';
      s += '<g' + (forExport ? '' : ' tabindex="0"') + '><title>' + esc(r.mt.code + ' ' + r.mt.name + ': impact ' + (r.v.imp === null ? 'not assessed' : r.v.imp) + ', financial ' + (r.v.fin === null ? 'not assessed' : r.v.fin) + ', ' + C.STATUS[r.v.status].toLowerCase()) + '</title>' +
        '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="6.5" fill="' + (mat ? navy : '#fff') + '" stroke="' + navy + '" stroke-width="2"/><text x="' + (x + 9).toFixed(1) + '" y="' + (y + 4).toFixed(1) + '" font-size="11" fill="' + navy + '" ' + f + ' paint-order="stroke" stroke="#fff" stroke-width="3">' + r.mt.code + '</text></g>';
    });
    s += '<g><circle cx="' + (L + 8) + '" cy="' + (H - 14) + '" r="5" fill="' + navy + '" stroke="' + navy + '" stroke-width="2"/><text x="' + (L + 18) + '" y="' + (H - 10) + '" font-size="11" fill="#353967" ' + f + '>Material</text><circle cx="' + (L + 78) + '" cy="' + (H - 14) + '" r="5" fill="#fff" stroke="' + navy + '" stroke-width="2"/><text x="' + (L + 88) + '" y="' + (H - 10) + '" font-size="11" fill="#353967" ' + f + '>Not material or incomplete</text></g>';
    if (forExport) s += '<text x="' + (W - R) + '" y="' + (H - 10) + '" text-anchor="end" font-size="10" fill="#5b5f80" ' + f + '>Draft. Novisto Double Materiality Starter, ' + C.fmtDate(today()) + '</text>';
    return s + '</svg>';
  }
  function download(name, blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function downloadPng() {
    var svg = matrixSvg(C.evaluate(state, D), true), img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.onload = function () { var cv = document.createElement('canvas'); cv.width = 1040; cv.height = 980; cv.getContext('2d').drawImage(img, 0, 0, 1040, 980); URL.revokeObjectURL(url); cv.toBlob(function (b) { download('double-materiality-matrix-draft.png', b); toast('Matrix image downloaded.'); }, 'image/png'); };
    img.onerror = function () { download('double-materiality-matrix-draft.svg', new Blob([svg], { type: 'image/svg+xml' })); toast('Your browser could not make a PNG, so the matrix was saved as SVG.'); };
    img.src = url;
  }

  /* ---------- dynamic regions ---------- */
  function renderNote() {
    var S = C.note(state, D, today()), h = '';
    S.forEach(function (s) {
      h += '<h3>' + esc(s.h) + '</h3>'; var ul = false;
      s.lines.forEach(function (l) { var b = /^\s*- /.test(l); if (b && !ul) { h += '<ul>'; ul = true; } if (!b && ul) { h += '</ul>'; ul = false; } h += b ? '<li' + (/^\s+-/.test(l) ? ' class="sub"' : '') + '>' + esc(l.replace(/^\s*- /, '')) + '</li>' : '<p>' + esc(l) + '</p>'; });
      if (ul) h += '</ul>';
      (s.tables || []).forEach(function (t) { h += '<div class="tw"><table><caption>' + esc(t.cap) + '</caption><thead><tr>' + t.head.map(function (x) { return '<th scope="col">' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' + t.rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + esc(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; });
    });
    $('#nv-note').innerHTML = h;
  }
  function renderRegister(rows) {
    var reg = C.registerRows(rows), keep = [0, 1, 2, 4, 12, 13, 18, 21, 22], h = '<div class="tw" tabindex="0" role="region" aria-label="IRO register preview"><table><caption>Preview. The .xlsx has every column, live formulas and the methodology tab.</caption><thead><tr>' + keep.map(function (k) { return '<th scope="col">' + esc(C.REG_HEAD[k]) + '</th>'; }).join('') + '</tr></thead><tbody>';
    reg.forEach(function (r) { h += '<tr>' + keep.map(function (k) { return '<td>' + esc(r[k]) + '</td>'; }).join('') + '</tr>'; });
    $('#nv-register').innerHTML = h + '</tbody></table></div>';
  }
  function renderSummary() {
    var s = saved(), host = $('#nv-summary'); if (!host) return;
    var h = '<div class="addrow"><label class="f"><span>Label for the assessment on screen</span><input type="text" id="nv-label" placeholder="For example: Maria, finance view" value="' + esc(state.who || '') + '"></label><button type="button" class="btn" data-act="add-summary">Add it to the summary</button></div>';
    if (!s.length) h += '<p class="res-wait">Nothing in the summary yet. Add the assessment on screen, or open a colleague\'s result link and add theirs. The summary is kept in this browser only.</p>';
    else {
      var evals = s.map(function (x) { var st = C.expand(x.o, D), by = {}; C.evaluate(st, D).forEach(function (r) { by[r.mt.id] = r; }); return { x: x, st: st, by: by }; });
      var ids = {}, order = [];
      evals.forEach(function (e) { Object.keys(e.by).forEach(function (id) { var r = e.by[id]; if (r.v.status !== 'unscored' && !ids[id]) { ids[id] = r.mt; order.push(id); } }); });
      h += '<div class="tw" tabindex="0" role="region" aria-label="Combined summary"><table><caption>Conclusions side by side. M = material, N = not material, ? = incomplete, blank = not scored.</caption><thead><tr><th scope="col">Matter</th>' + evals.map(function (e, i) { return '<th scope="col">' + esc(e.x.label) + '<br><span class="fine">' + C.fmtDate(e.x.date) + '</span><br><button type="button" class="lnk" data-open="' + i + '">Open</button> <button type="button" class="lnk" data-rm="' + i + '">Remove</button></th>'; }).join('') + '<th scope="col">Agreement</th></tr></thead><tbody>';
      order.forEach(function (id) {
        var vals = evals.map(function (e) { var r = e.by[id]; return r ? r.v.status : 'unscored'; }), concl = vals.filter(function (v) { return v === 'material' || v === 'not'; });
        var agree = concl.length < 2 ? 'One view only' : concl.every(function (v) { return v === concl[0]; }) ? 'Agree' : 'Differ: discuss';
        h += '<tr><th scope="row">' + esc(ids[id].code + ' ' + ids[id].name) + '</th>' + vals.map(function (v) { return '<td>' + ({ material: 'M', not: 'N', partial: '?', unscored: '' })[v] + '</td>'; }).join('') + '<td>' + agree + '</td></tr>';
      });
      h += '</tbody></table></div><div class="actions"><button type="button" class="btn primary" data-act="copy-summary">Copy summary</button><button type="button" class="btn ghost" data-act="clear-summary">Clear summary</button></div>';
    }
    host.innerHTML = h;
  }
  function summaryAllText() {
    var s = saved(), L = ['Double materiality: combined summary of ' + s.length + ' assessment(s)', ''];
    s.forEach(function (x) { L.push('=== ' + x.label + ' (' + C.fmtDate(x.date) + ') ===', C.summaryText(C.expand(x.o, D), D, x.date), ''); });
    L.push(C.LEGAL); return L.join('\n');
  }
  function refresh() {
    var rows = C.evaluate(state, D), c = C.counts(rows);
    updateChips(rows);
    $('#nv-matrix').innerHTML = matrixSvg(rows);
    $('#nv-counts').innerHTML = '<strong>' + c.assessed + ' of ' + c.total + '</strong> matters concluded · <strong>' + c.material + '</strong> material · ' + c.not + ' not material · ' + (c.partial + c.unscored) + ' open';
    var mat = rows.filter(function (r) { return r.v.status === 'material'; }).sort(function (a, b) { return Math.max(b.v.imp || 0, b.v.fin || 0) - Math.max(a.v.imp || 0, a.v.fin || 0); });
    $('#nv-matlist').innerHTML = mat.length ? '<h3>Material in this draft</h3><ul>' + mat.map(function (r) { return '<li><span class="code">' + r.mt.code + '</span> ' + esc(r.mt.topicName + ': ' + r.mt.name) + ' <span class="fine">(' + (r.v.by === 'judgment' ? 'judgment' : esc(r.v.dims.toLowerCase())) + ')</span></li>'; }).join('') + '</ul>' : '<p class="res-wait">Score a matter, or record a conclusion by judgment, and it appears on the matrix. Nothing is sent or stored on a server.</p>';
    $('#nv-result').classList.toggle('done', c.assessed > 0);
    $('#nv-op-date').textContent = C.fmtDate(today());
    var nav = $('#nv-nav'); if (nav) {
      var tp = {}, sub = []; mat.forEach(function (r) { if (r.mt.topic !== 'ES') { tp[r.mt.topic] = 1; sub.push(r.mt.custom ? r.mt.sub : r.mt.id); } });
      sub = sub.filter(function (x, i) { return sub.indexOf(x) === i; });
      nav.href = D.site.navigator.url + '?topics=' + Object.keys(tp).join(',') + '&subtopics=' + sub.join(',') + '&from=dma-starter';
      nav.setAttribute('aria-disabled', mat.length ? 'false' : 'true'); nav.classList.toggle('off', !mat.length);
    }
    renderNote(); renderRegister(rows); renderSummary();
  }
  function syncControls() {
    $('#nv-sector').value = state.sector; $('#nv-org').value = state.org; $('#nv-period').value = state.period; $('#nv-who').value = state.who;
    $('#nv-thi').value = state.th.i; $('#nv-thf').value = state.th.f; $('#nv-thi-o').textContent = state.th.i; $('#nv-thf-o').textContent = state.th.f;
    $('#nv-agg').value = state.agg; $('#nv-hzs').value = state.hz.s; $('#nv-hzm').value = state.hz.m; $('#nv-hzl').value = state.hz.l; $('#nv-hzwhy').value = state.hzWhy; $('#nv-mag').value = state.mag;
    var sec = C.sector(state, D); $('#nv-secnote').textContent = sec ? sec.intro : 'Pick a sector to seed the list. You can change it at any time; your scores are kept.';
  }
  function load(st) { state = st; syncControls(); renderMatters(); refresh(); save(); }

  /* ---------- actions ---------- */
  function copy(text, ok) { var done = function () { toast(ok); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallback(); }); else fallback(); function fallback() { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Copy did not work in this browser.'); } t.remove(); } }
  function mail(subject, body, link) {
    var tail = '\n\n' + C.LEGAL_SHORT, room = 1850 - encodeURIComponent(subject).length - encodeURIComponent(tail).length - 30;
    var withLink = link ? body + '\n\nReopen this result: ' + link : body;
    if (encodeURIComponent(withLink).length > room) { withLink = body; while (encodeURIComponent(withLink + '\n[shortened: use Copy results for the full text and Copy link to reopen it]').length > room && withLink.length > 80) withLink = withLink.slice(0, withLink.lastIndexOf('\n')); withLink += '\n[shortened: use Copy results for the full text and Copy link to reopen it]'; }
    location.href = 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(withLink + tail);
  }
  function fullText(link) {
    var rows = C.evaluate(state, D), reg = C.registerRows(rows).filter(function (r) { return r[21] !== 'Not scored'; });
    return [C.summaryText(state, D, today(), link), '', 'IRO REGISTER (scored matters)', reg.map(function (r) { return r[0] + ' | ' + r[1] + ' | ' + r[2] + ' | ' + r[4] + ' | impact ' + (r[13] === '' ? 'n/a' : r[13]) + ' | financial ' + (r[18] === '' ? 'n/a' : r[18]) + ' | ' + r[21] + (r[22] ? ' | ' + r[22] : ''); }).join('\n') || '(none yet)', '', 'METHODOLOGY NOTE', C.noteText(C.note(state, D, today()))].join('\n');
  }
  var acts = {
    email: function () { resultLink().then(function (l) { mail('Double materiality assessment: first draft', C.summaryText(state, D, today()), l); }); },
    copy: function () { resultLink().then(function (l) { copy(fullText(l), 'Results copied, with the register, the methodology note and the legal notice.'); }); },
    link: function () { resultLink().then(function (l) { copy(l, 'Link copied. Anyone with the link can rebuild this result; it is not stored on a server.'); }); },
    colleague: function () { colleagueLink().then(function (l) { copy('I am drafting our double materiality assessment. Please score the same matters independently, then send me your result link ("Copy link to this result"): ' + l + '\n\n' + C.LEGAL_SHORT, 'Invitation copied. It carries the sector, matters, scales and thresholds, but not your scores.'); }); },
    print: function () { window.print(); },
    onepager: function () { document.body.classList.add('op'); window.print(); setTimeout(function () { document.body.classList.remove('op'); }, 400); },
    png: downloadPng,
    xlsx: function () { download('IRO-register-double-materiality-draft-' + today() + '.xlsx', new Blob([C.workbook(state, D, today())], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); toast('IRO register downloaded.'); },
    reset: function () { if (!window.confirm('Start over? This clears the assessment on screen. Assessments already added to the summary are kept.')) return; var s = state.sector; store.del(KEY); var st = C.blankState(D); st.sector = pageSector || s; history.replaceState(null, '', location.pathname + location.search); load(st); toast('Cleared.'); },
    'add-summary': function () { var l = ($('#nv-label').value || '').trim() || state.who || 'Assessment ' + (saved().length + 1); addSaved(l.slice(0, 60), state); renderSummary(); toast('Added to the summary.'); },
    'email-summary': function () { mail('Double materiality: combined summary', summaryAllText().replace('\n' + C.LEGAL, '')); },
    'copy-summary': function () { copy(summaryAllText(), 'Summary copied.'); },
    'clear-summary': function () { if (window.confirm('Remove every assessment from the summary?')) { store.del(SAVED); renderSummary(); } }
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (b) {
      var a = b.getAttribute('data-act'), mt;
      if (a === 'dup') { mt = matterOf(b); state.custom.push({ id: nextId(), sub: mt.id, name: '' }); changed(true); return; }
      if (a === 'del') { mt = matterOf(b); state.custom = state.custom.filter(function (c) { return c.id !== mt.id; }); delete state.m[mt.id]; changed(true); return; }
      if (acts[a]) acts[a](); return;
    }
    var es = e.target.closest('[data-es]'); if (es) { var k = es.getAttribute('data-es'), sec = C.sector(state, D); state.custom.push({ id: nextId(), sub: 'ES', name: k === 'new' ? '' : sec.entitySpecific[Number(k)].name }); changed(true); var last = $$('#nv-matters details.m').pop(); if (last) { last.open = true; fill(last); last.scrollIntoView({ block: 'center' }); } return; }
    var op = e.target.closest('[data-open]'); if (op) { var s = saved()[Number(op.getAttribute('data-open'))]; if (s) { if (hasWork(state)) addSaved('Auto-saved before opening "' + s.label + '"', state); load(C.expand(s.o, D)); toast('Opened "' + s.label + '". What was on screen was added to the summary.'); window.scrollTo(0, $('#tool').offsetTop - 80); } return; }
    var rm = e.target.closest('[data-rm]'); if (rm) { var all = saved(); all.splice(Number(rm.getAttribute('data-rm')), 1); store.set(SAVED, all); renderSummary(); return; }
    var fl = e.target.closest('[data-filter]'); if (fl) { filter = fl.getAttribute('data-filter'); $$('[data-filter]').forEach(function (x) { x.setAttribute('aria-pressed', x === fl ? 'true' : 'false'); }); renderMatters(); }
    var nav = e.target.closest('#nv-nav.off'); if (nav) { e.preventDefault(); toast('Nothing is material yet, so there is nothing to carry over.'); }
  });
  function fill(d) { var b = $('.mb', d); if (!b.innerHTML) { var id = d.getAttribute('data-id'), mt = C.matters(state, D).filter(function (x) { return x.id === id; })[0]; b.innerHTML = bodyHtml(mt); } }
  document.addEventListener('toggle', function (e) { if (e.target.matches && e.target.matches('details.m') && e.target.open) fill(e.target); }, true);

  function onInput(e) {
    var el = e.target, k = el.getAttribute('data-k');
    if (k) {
      var mt = matterOf(el); if (!mt) return;
      if (k === 'name') { state.custom.forEach(function (c) { if (c.id === mt.id) c.name = el.value.slice(0, 140); }); $('.nm', el.closest('details.m')).textContent = el.value || 'Entity-specific matter'; changed(); return; }
      var m = state.m[mt.id] || (state.m[mt.id] = C.blankMatter(mt.pillar === 'S'));
      if (el.type === 'checkbox') m[k] = el.checked ? 1 : 0;
      else if (['sc', 'sp', 'ir', 'li', 'fm', 'fl'].indexOf(k) > -1) m[k] = Number(el.value);
      else m[k] = el.value;
      if (k === 'ty' && e.type === 'change') { var d = el.closest('details.m'); $('.mb', d).innerHTML = bodyHtml(mt); var s2 = $('select[data-k="ty"]', d); if (s2) s2.focus(); }
      changed(); return;
    }
    var id = el.id;
    if (id === 'nv-sector') { state.sector = el.value; syncControls(); changed(true); }
    else if (id === 'nv-org') state.org = el.value.slice(0, 120); else if (id === 'nv-period') state.period = el.value.slice(0, 60); else if (id === 'nv-who') state.who = el.value.slice(0, 80);
    else if (id === 'nv-thi') { state.th.i = Number(el.value); $('#nv-thi-o').textContent = el.value; } else if (id === 'nv-thf') { state.th.f = Number(el.value); $('#nv-thf-o').textContent = el.value; }
    else if (id === 'nv-agg') state.agg = el.value;
    else if (id === 'nv-hzs') state.hz.s = el.value.slice(0, 80); else if (id === 'nv-hzm') state.hz.m = el.value.slice(0, 80); else if (id === 'nv-hzl') state.hz.l = el.value.slice(0, 80);
    else if (id === 'nv-hzwhy') state.hzWhy = el.value.slice(0, 400); else if (id === 'nv-mag') state.mag = el.value.slice(0, 400);
    else return;
    if (id !== 'nv-sector') changed();
  }
  document.addEventListener('input', onInput); document.addEventListener('change', function (e) { if (e.target.tagName === 'SELECT' || e.target.type === 'checkbox') onInput(e); });

  /* ---------- start ---------- */
  function banner(msg) { var b = $('#nv-banner'); b.textContent = msg; b.hidden = false; }
  function start() {
    $$('a[data-utm]').forEach(function (a) { a.href = utm(a.href, a.getAttribute('data-utm') + (embed ? '-embed' : '')); });
    var local = store.get(KEY), mine = local ? C.expand(local, D) : null, h = location.hash.match(/^#([rc])=(.+)$/);
    var fallback = function () { var st = mine || C.blankState(D); if (pageSector) st.sector = pageSector; load(st); if (mine && hasWork(mine)) banner('Welcome back. Your progress was restored from this browser.'); };
    if (!h) return fallback();
    unpack(h[2]).then(function (o) {
      var st = C.expand(o, D);
      if (mine && hasWork(mine) && JSON.stringify(C.compact(mine, D)) !== JSON.stringify(C.compact(st, D))) { addSaved('My draft before opening a shared link', mine); }
      load(st);
      banner(h[1] === 'c' ? 'A colleague asked you to score these matters. Add your name under "About this assessment", score what you know, then send back your link with "Copy link to this result".' + (mine && hasWork(mine) ? ' Your own earlier draft was added to the summary below.' : '')
        : 'This result was rebuilt from the link' + (st.who ? ' (prepared by ' + st.who + ')' : '') + '. Use "Add it to the summary" below to compare it with others.' + (mine && hasWork(mine) ? ' Your own earlier draft was added to the summary.' : ''));
    }).catch(function () { fallback(); banner('That link could not be read. It may have been cut short when it was copied.'); });
  }
  start();
})();
