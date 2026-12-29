/* Carbon price exposure: the page. Everything runs in the browser. Nothing is sent anywhere. */
(function () {
  'use strict';
  var C = window.CPX, data = null, state = null, last = null, shown = false;
  var KEY = 'nv-carbon-price-exposure-v1';
  var $ = function (id) { return document.getElementById(id); };
  var COLORS = { cur: '#565a7c', 'iea-steps': '#257de0', 'iea-nze': '#f47230', 'ngfs-nz': '#00b894', 'iea-cps': '#f2a600', 'ngfs-fw': '#ee7fac', custom: '#008a17' };
  var DASH = { cur: '3 5', 'iea-cps': '8 4', 'ngfs-fw': '10 3 2 3', custom: '1 5' };
  var YEARS = [2030, 2035, 2040, 2050];

  if (/[?&]embed=1/.test(location.search)) document.documentElement.classList.add('embed');

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sym() { return !state.cur || state.cur === 'USD' ? '$' : state.cur + ' '; }
  var nf = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 });
  var nfT = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
  function money(v) { return sym() + (v < 1000 ? nfT.format(Math.round(v)) : nf.format(v)); }
  function range(lo, hi) { return hi - lo > Math.max(0.5, hi * 0.005) ? money(lo) + ' to ' + money(hi) : money(hi); }
  function price(p) {
    var f = function (v) { return '$' + (v < 10 ? Math.round(v * 10) / 10 : Math.round(v)); };
    return p.high - p.low > 0.05 ? f(p.low) + ' to ' + f(p.high) : f(p.high);
  }
  function niceDate(iso) {
    var m = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var p = iso.split('-'); return Number(p[2]) + ' ' + m[Number(p[1]) - 1] + ' ' + p[0];
  }

  /* ---------- form ---------- */
  function rowHtml(row, i) {
    var split = state.mode === 'split';
    var opts = data.regions.map(function (r) { return '<option value="' + r.id + '"' + (r.id === row.r ? ' selected' : '') + '>' + esc(r.name) + '</option>'; }).join('');
    var reg = C.regionById(data, row.r);
    var today = reg.price > 0 ? esc(reg.instrument) + ': $' + reg.price + ' a tonne today' : esc(reg.instrument) + ': $0 today';
    var cell = function (k, label) {
      return '<td data-l="' + label + '"><input type="number" inputmode="decimal" min="0" step="any" data-i="' + i + '" data-k="' + k + '" value="' + (row.a[k] || '') + '" aria-label="' + label + ', row ' + (i + 1) + '" placeholder="0"></td>';
    };
    return '<tr><td data-l="Region"><select data-i="' + i + '" data-k="r" aria-label="Region, row ' + (i + 1) + '">' + opts + '</select><span class="today">' + today + '</span></td>' +
      (split ? cell(0, 'Scope 1 (tCO2e a year)') + cell(1, 'Scope 2 (tCO2e a year)') + cell(2, 'Scope 3 (tCO2e a year)') : cell(0, 'Emissions (tCO2e a year)')) +
      '<td><button type="button" class="x" data-del="' + i + '" aria-label="Remove row ' + (i + 1) + '"' + (state.rows.length < 2 ? ' disabled' : '') + '>×</button></td></tr>';
  }
  function drawRows() {
    var split = state.mode === 'split';
    $('cx-head').innerHTML = '<tr><th scope="col">Region</th>' + (split ? '<th scope="col">Scope 1 (tCO2e a year)</th><th scope="col">Scope 2 (tCO2e a year)</th><th scope="col">Scope 3 (tCO2e a year)</th>' : '<th scope="col">Emissions (tCO2e a year)</th>') + '<th scope="col"><span class="sr">Remove</span></th></tr>';
    $('cx-body').innerHTML = state.rows.map(rowHtml).join('');
    $('cx-add').hidden = state.rows.length >= data.meta.max_rows;
    $('sh-split').hidden = !split;
    $('sh1-l').textContent = split ? 'Scope 1 that carries the price (%)' : 'Emissions that carry the price (%)';
  }
  function fillForm() {
    document.querySelectorAll('input[name=mode]').forEach(function (r) { r.checked = r.value === state.mode; });
    document.querySelectorAll('input[name=sc]').forEach(function (c) { c.checked = state.sc.indexOf(c.value) !== -1; });
    $('c30').value = state.c30; $('c50').value = state.c50;
    $('sh1').value = state.sh[0]; $('sh2').value = state.sh[1]; $('sh3').value = state.sh[2];
    $('floor').checked = state.floor; $('g').value = state.g; $('d').value = state.d;
    $('cur').value = state.cur === 'USD' ? '' : state.cur; $('fx').value = state.fx === 1 ? '' : state.fx;
    drawRows();
  }
  function readForm() {
    state.sc = [].map.call(document.querySelectorAll('input[name=sc]:checked'), function (c) { return c.value; });
    state.c30 = $('c30').value; state.c50 = $('c50').value;
    if ((state.c30 !== '' || state.c50 !== '') && state.sc.indexOf('custom') === -1) state.sc.push('custom');
    var pct = function (id) { var v = Number($(id).value); return isFinite(v) ? Math.max(0, Math.min(100, v)) : 100; };
    state.sh = [pct('sh1'), pct('sh2'), pct('sh3')];
    state.floor = $('floor').checked;
    state.g = Math.max(-30, Math.min(30, Number($('g').value) || 0));
    state.d = Math.max(0, Math.min(30, Number($('d').value) || 0));
    state.cur = ($('cur').value || 'USD').replace(/[^A-Za-z$€£¥ ]/g, '').slice(0, 5) || 'USD';
    state.fx = C.num($('fx').value) || 1;
  }
  function save() { try { localStorage.setItem(KEY, C.encode(state)); } catch (e) { /* private mode: carry on without saving */ } }

  /* ---------- result ---------- */
  function assumptions(res) {
    var a = [];
    a.push('Prices are ' + data.meta.price_basis + ', per tonne. Costs are annual and before tax.');
    a.push(Number(state.g) === 0 ? 'Your emissions stay at today\'s level every year to ' + res.end + '. Any cuts you make lower the cost.' : 'Your emissions change by ' + state.g + '% a year from ' + res.start + '.');
    if (state.mode === 'split') a.push('Share of emissions that carries the price: Scope 1 ' + state.sh[0] + '%, Scope 2 ' + state.sh[1] + '%, Scope 3 ' + state.sh[2] + '%. In practice a price reaches Scope 2 and 3 only if suppliers pass it on.');
    else a.push(state.sh[0] + '% of the emissions you entered carry the price. Real schemes cover only some sectors, and many give free allowances.');
    a.push('Between published years the price moves in a straight line. Before the first published year it runs in a straight line from today\'s price in that region. Both are our simplifications.');
    a.push(state.floor ? 'A path never falls below today\'s price in that region (the floor is on).' : 'The floor is off, so a path can sit below today\'s price in a region.');
    if (res.scenarios.some(function (s) { return /^ngfs/.test(s.id); })) a.push('NGFS prices are converted from 2010 to 2025 US dollars (multiplied by ' + data.conversions.usd2010_to_usd2025 + '). They are shadow prices from models, not expected tax or allowance prices.');
    if (res.scenarios.some(function (s) { return /^iea-(cps|steps)/.test(s.id); })) a.push('IEA Current and Stated Policies prices are weighted averages for a whole group of countries, so they are far below headline prices such as the EU ETS.');
    if (state.fx !== 1 || state.cur !== 'USD') a.push('Shown in ' + esc(state.cur) + ' at your rate of ' + state.fx + ' per US dollar, held constant.');
    a.push(Number(state.d) > 0 ? 'Present values use your discount rate of ' + state.d + '% a year, back to ' + res.start + '.' : 'No discounting. Totals are simple sums of annual costs.');
    a.push('Not included: free allowances, border adjustments such as CBAM, offsets, hedging, how much cost you pass on to customers, and how you or your suppliers respond to the price.');
    return a;
  }
  function legalLine() {
    return 'Illustrative exposure, not a forecast. General information only, not legal, accounting, tax, investment or assurance advice. Verify every figure and assumption before you rely on it. Novisto gives no warranty and accepts no liability. Prices last checked ' + niceDate(data.meta.last_checked) + '.';
  }
  function headline(res) {
    var los = [], his = [];
    res.scenarios.forEach(function (s) { var p = C.at(s, 2030); los.push(p.ownLow); his.push(p.ownHigh); });
    var lo = Math.min.apply(null, los), hi = Math.max.apply(null, his);
    var tonnes = nfT.format(Math.round(res.totalOwn)) + ' tCO2e a year';
    if (res.totalOwn <= 0) return 'You entered Scope 3 only. See the value chain table below.';
    return 'On ' + tonnes + (state.mode === 'split' ? ' of Scope 1 and 2' : '') + ', the ' + (res.scenarios.length > 1 ? res.scenarios.length + ' paths you picked put' : 'path you picked puts') + ' the cost in 2030 at ' + (hi - lo > 1 ? 'between ' + money(lo) + ' and ' + money(hi) : money(hi)) + ' a year.';
  }
  function tableFor(res, kind, caption) {
    var L = kind + 'Low', H = kind + 'High';
    var h = '<div class="tablewrap" tabindex="0" role="region" aria-label="' + caption + '"><table><caption>' + caption + '</caption><thead><tr><th scope="col">Price path</th>' + YEARS.map(function (y) { return '<th scope="col" class="r">' + y + '</th>'; }).join('') +
      '<th scope="col" class="r">Total ' + res.start + ' to ' + res.end + '</th>' + (Number(state.d) > 0 ? '<th scope="col" class="r">Present value</th>' : '') + '</tr></thead><tbody>';
    res.scenarios.forEach(function (s) {
      h += '<tr><th scope="row">' + esc(s.name) + '</th>' + YEARS.map(function (y) { var p = C.at(s, y); return '<td class="r">' + range(p[L], p[H]) + '</td>'; }).join('') +
        '<td class="r">' + range(s.cum[L], s.cum[H]) + '</td>' + (Number(state.d) > 0 ? '<td class="r">' + range(s.pv[L], s.pv[H]) + '</td>' : '') + '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  function priceTable(res) {
    var ys = [res.start, 2030, 2040, 2050];
    var h = '<div class="tablewrap" tabindex="0" role="region" aria-label="Price used for each region"><table><caption>Price used, US dollars a tonne</caption><thead><tr><th scope="col">Region</th><th scope="col">Price path</th>' + ys.map(function (y) { return '<th scope="col" class="r">' + y + '</th>'; }).join('') + '</tr></thead><tbody>';
    res.rows.forEach(function (r, i) {
      res.scenarios.forEach(function (s, j) {
        h += '<tr>' + (j === 0 ? '<th scope="row" rowspan="' + res.scenarios.length + '">' + esc(r.region.name) + '</th>' : '') + '<td>' + esc(s.short) + '</td>' + ys.map(function (y) { return '<td class="r">' + price(s.byRegion[i][y]) + '</td>'; }).join('') + '</tr>';
      });
    });
    return h + '</tbody></table></div>';
  }
  function swatch(id, isRange) {
    return '<svg viewBox="0 0 34 12" aria-hidden="true">' + (isRange ? '<rect x="0" y="1" width="34" height="10" fill="' + COLORS[id] + '" opacity=".22"/>' : '') +
      '<line x1="0" y1="6" x2="34" y2="6" stroke="' + COLORS[id] + '" stroke-width="2.5"' + (DASH[id] ? ' stroke-dasharray="' + DASH[id] + '"' : '') + '/></svg>';
  }
  function chart(res) {
    var narrow = window.innerWidth < 720, W = narrow ? 400 : 760, H = narrow ? 300 : 340, l = narrow ? 52 : 62, r = 14, t = 10, b = 28, max = 0;
    res.scenarios.forEach(function (s) { s.series.forEach(function (p) { if (p.ownHigh > max) max = p.ownHigh; }); });
    if (max <= 0) return '';
    var pow = Math.pow(10, Math.floor(Math.log10(max))), step = [1, 2, 2.5, 5, 10].filter(function (m) { return max / (m * pow) <= 5; })[0] * pow;
    var top = Math.ceil(max / step) * step;
    var x = function (y) { return l + (y - res.start) / (res.end - res.start) * (W - l - r); };
    var yy = function (v) { return H - b - v / top * (H - t - b); };
    var g = '<g class="grid">', ax = '<g class="ax">';
    for (var v = 0; v <= top + 1e-9; v += step) { g += '<line x1="' + l + '" x2="' + (W - r) + '" y1="' + yy(v) + '" y2="' + yy(v) + '"/>'; ax += '<text x="' + (l - 8) + '" y="' + (yy(v) + 4) + '" text-anchor="end">' + money(v) + '</text>'; }
    (narrow ? [res.start, 2030, 2040, 2050] : [res.start, 2030, 2035, 2040, 2045, 2050]).forEach(function (y) { ax += '<text x="' + x(y) + '" y="' + (H - 8) + '" text-anchor="middle">' + y + '</text>'; });
    var marks = '';
    res.scenarios.forEach(function (s) {
      var c = COLORS[s.id], dash = DASH[s.id] ? ' stroke-dasharray="' + DASH[s.id] + '"' : '';
      var path = function (k) { return s.series.map(function (p, i) { return (i ? 'L' : 'M') + x(p.year).toFixed(1) + ' ' + yy(p[k]).toFixed(1); }).join(''); };
      if (s.isRange) {
        marks += '<path class="band" fill="' + c + '" d="' + path('ownHigh') + s.series.slice().reverse().map(function (p) { return 'L' + x(p.year).toFixed(1) + ' ' + yy(p.ownLow).toFixed(1); }).join('') + 'Z"/>';
        marks += '<path class="ln" stroke="' + c + '"' + dash + ' d="' + path('ownLow') + '"/>';
      }
      marks += '<path class="ln" stroke="' + c + '"' + dash + ' d="' + path('ownHigh') + '"/>';
    });
    var legend = '<ul class="legend">' + res.scenarios.map(function (s) { return '<li>' + swatch(s.id, s.isRange) + esc(s.short) + (s.isRange ? ' (range)' : '') + '</li>'; }).join('') + '</ul>';
    return '<h3 id="viz-h">Annual cost over time' + (state.mode === 'split' ? ', Scope 1 and 2' : '') + '</h3><div class="viz" id="viz"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" tabindex="0" aria-labelledby="viz-h" aria-describedby="viz-d" data-l="' + l + '" data-r="' + r + '" data-w="' + W + '">' +
      g + '</g><line class="base" x1="' + l + '" x2="' + (W - r) + '" y1="' + yy(0) + '" y2="' + yy(0) + '"/>' + ax + '</g>' + marks +
      '<line class="cross" id="viz-x" y1="' + t + '" y2="' + (H - b) + '" x1="0" x2="0" hidden/></svg><div class="tip" id="viz-tip" hidden></div></div>' + legend +
      '<p class="fine" id="viz-d">One line per price path. A shaded band shows a published range. Hover, or focus the chart and use the arrow keys, to read a year. The table below has the same figures.</p>';
  }
  function wireChart(res) {
    var box = $('viz'); if (!box) return;
    var svg = box.querySelector('svg'), tip = $('viz-tip'), cross = $('viz-x'), cur = 2030;
    var l = +svg.dataset.l, r = +svg.dataset.r, W = +svg.dataset.w;
    function show(year) {
      cur = Math.max(res.start, Math.min(res.end, year));
      var px = l + (cur - res.start) / (res.end - res.start) * (W - l - r);
      cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.removeAttribute('hidden');
      tip.innerHTML = '<b>' + cur + '</b>' + res.scenarios.map(function (s) { var p = C.at(s, cur); return '<div><svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="2" fill="' + COLORS[s.id] + '"/></svg> ' + esc(s.short) + ': ' + range(p.ownLow, p.ownHigh) + '</div>'; }).join('');
      tip.hidden = false;
      var w = box.clientWidth, sx = px / W * w, tw = tip.offsetWidth;
      tip.style.transform = 'translate(' + Math.round(sx + 14 + tw > w ? Math.max(0, sx - tw - 14) : sx + 14) + 'px,8px)';
    }
    function hide() { tip.hidden = true; cross.setAttribute('hidden', ''); }
    svg.addEventListener('pointermove', function (e) {
      var b = svg.getBoundingClientRect(), vx = (e.clientX - b.left) / b.width * W;
      show(Math.round(res.start + (vx - l) / (W - l - r) * (res.end - res.start)));
    });
    svg.addEventListener('pointerleave', hide); svg.addEventListener('blur', hide);
    svg.addEventListener('focus', function () { show(cur); });
    svg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { show(cur + 1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { show(cur - 1); e.preventDefault(); } else if (e.key === 'Escape') hide();
    });
  }
  function render() {
    var res = last = C.compute(data, state), out = $('res');
    var h = '<p class="eyebrow">Your illustrative exposure</p><h2 id="res-h" tabindex="-1">' + esc(headline(res)) + '</h2>';
    h += '<p class="caveat"><strong>This is not a forecast.</strong> It multiplies the emissions you entered by published price paths. Nobody knows which path, if any, will happen, and which one to plan on is a judgement for you, finance and your auditor.</p>';
    if (res.totalOwn > 0) {
      h += '<ul class="stats">' + res.scenarios.map(function (s) { var p = C.at(s, 2030), q = C.at(s, 2050); return '<li><span class="k">' + esc(s.short) + '</span><b>' + range(p.ownLow, p.ownHigh) + '</b><span>a year in 2030</span><small>' + range(q.ownLow, q.ownHigh) + ' a year in 2050</small></li>'; }).join('') + '</ul>';
      h += chart(res);
      h += '<h3>The figures</h3>' + tableFor(res, 'own', state.mode === 'split' ? 'Scope 1 and 2: annual cost' : 'Annual cost on the emissions you entered');
    }
    if (res.hasVc) {
      h += '<h3>Value chain (Scope 3)</h3><p class="sub">A carbon price on your suppliers or customers is not your bill. It reaches you only as far as they pass it on, and how far is a judgement. Read this table as an upper bound and keep it separate from the figures above.</p>' + tableFor(res, 'vc', 'Scope 3: annual cost if the full price were passed through');
    }
    h += '<details class="adv"><summary>Prices used for each region</summary>' + priceTable(res) + '<p class="fine">Today\'s prices are from the World Bank Carbon Pricing Dashboard for 1 April 2026. <a href="methodology/">How each path is built</a>.</p></details>';
    h += '<div class="assume"><h3>Assumptions behind these numbers</h3><ul>' + assumptions(res).map(function (a) { return '<li>' + a + '</li>'; }).join('') + '</ul></div>';
    h += '<h3>Using this in a disclosure</h3><p>A carbon cost is an input, not a ready-made datapoint. ESRS E1-11 and IFRS S2 ask how transition risks are expected to affect your financial position, performance and cash flows, and both let you give a range. If you quote a figure like these, say which price path you used and why. <a href="disclosures/">What ESRS E1 and IFRS S2 ask for</a>.</p>';
    h += '<h3>Keep or share this result</h3><div class="actions"><button type="button" class="btn primary" data-act="copy">Copy results</button><button type="button" class="btn" data-act="link">Copy link to this result</button><button type="button" class="btn" data-act="print">Print or save as PDF</button><button type="button" class="btn" data-act="csv">Download year by year (.csv)</button><button type="button" class="btn ghost" data-act="reset">Start over</button></div>';
    h += '<p class="toast" id="cx-toast" role="status" aria-live="polite"></p><p class="fine">Email opens a draft in your own mail app. We never see your address or your figures. The link holds your figures after the # sign, which browsers do not send to any server.</p>';
    h += '<p class="fine legal">' + esc(legalLine()) + '</p>';
    out.innerHTML = h; $('result').hidden = false; wireChart(res); shown = true; save();
    try { history.replaceState(null, '', '#' + C.encode(state)); } catch (e) { /* embedded or sandboxed */ }
  }

  /* ---------- sharing ---------- */
  function linkUrl() { return data.meta.site_url + data.meta.path + '#' + C.encode(state); }
  function summary() {
    var res = last, t = [];
    t.push('Carbon price exposure: illustrative, not a forecast');
    t.push('');
    t.push(headline(res));
    t.push('');
    var block = function (kind, title) {
      t.push(title);
      res.scenarios.forEach(function (s) {
        t.push('- ' + s.name + ': ' + YEARS.map(function (y) { var p = C.at(s, y); return y + ' ' + range(p[kind + 'Low'], p[kind + 'High']); }).join('; ') + '; total ' + res.start + ' to ' + res.end + ' ' + range(s.cum[kind + 'Low'], s.cum[kind + 'High']) + (Number(state.d) > 0 ? '; present value ' + range(s.pv[kind + 'Low'], s.pv[kind + 'High']) : ''));
      });
      t.push('');
    };
    if (res.totalOwn > 0) block('own', state.mode === 'split' ? 'Scope 1 and 2, annual cost' : 'Annual cost on the emissions entered');
    if (res.hasVc) block('vc', 'Scope 3, annual cost if the full price were passed through (upper bound, not your bill)');
    t.push('Emissions entered (tCO2e a year)');
    res.rows.forEach(function (r) { t.push('- ' + r.region.name + ': ' + (state.mode === 'split' ? 'Scope 1 ' + nfT.format(C.num(r.raw.a[0])) + ', Scope 2 ' + nfT.format(C.num(r.raw.a[1])) + ', Scope 3 ' + nfT.format(C.num(r.raw.a[2])) : nfT.format(C.num(r.raw.a[0])))); });
    t.push('');
    t.push('Assumptions');
    assumptions(res).forEach(function (a) { t.push('- ' + a.replace(/&amp;/g, '&')); });
    t.push('');
    t.push('Sources: World Bank Carbon Pricing Dashboard (prices on 1 April 2026); IEA World Energy Outlook 2026, Table B.6; NGFS Phase V scenarios (notes of November 2025).');
    t.push('Open this result: ' + linkUrl());
    t.push('');
    t.push(legalLine());
    return t.join('\n');
  }
  function toast(msg) { var el = $('cx-toast'); if (el) { el.textContent = ''; setTimeout(function () { el.textContent = msg; }, 30); } }
  function copy(text, ok) {
    var done = function () { toast(ok); }, fail = function () {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.className = 'sr'; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('Could not copy. Select the text and copy it by hand.'); } document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fail); else fail();
  }
  function csv() {
    var res = last, rows = [[legalLine()], ['Year'].concat([].concat.apply([], res.scenarios.map(function (s) {
      var n = s.name.replace(/,/g, ''); var c = [n + ' own low', n + ' own high']; if (res.hasVc) c.push(n + ' Scope 3 low', n + ' Scope 3 high'); return c;
    })))];
    for (var y = res.start; y <= res.end; y++) {
      rows.push([y].concat([].concat.apply([], res.scenarios.map(function (s) { var p = C.at(s, y); var c = [Math.round(p.ownLow), Math.round(p.ownHigh)]; if (res.hasVc) c.push(Math.round(p.vcLow), Math.round(p.vcHigh)); return c; }))));
    }
    var text = rows.map(function (r) { return r.map(function (c) { return /[",\n]/.test(String(c)) ? '"' + String(c).replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'carbon-price-exposure-' + state.cur.replace(/[^A-Za-z]/g, '') + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast('Downloaded. Amounts are in ' + state.cur + ', one row per year.');
  }
  function act(name) {
    if (name === 'email') {
      var body = summary(); if (body.length > 1800) body = body.slice(0, body.indexOf('Assumptions')) + 'Open this result for the assumptions and sources: ' + linkUrl() + '\n\n' + legalLine();
      location.href = 'mailto:?subject=' + encodeURIComponent('Carbon price exposure (illustrative)') + '&body=' + encodeURIComponent(body);
      toast('Opening a draft in your mail app.');
    } else if (name === 'copy') copy(summary(), 'Results copied.');
    else if (name === 'link') copy(linkUrl(), 'Link copied. It contains the figures you entered.');
    else if (name === 'print') window.print();
    else if (name === 'csv') csv();
    else if (name === 'reset') {
      try { localStorage.removeItem(KEY); } catch (e) { /* nothing saved */ }
      state = C.defaults(data); shown = false; last = null; fillForm(); $('result').hidden = true; $('res').innerHTML = ''; $('cx-err').textContent = '';
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
      $('cx-h').scrollIntoView(); document.querySelector('#cx-body select').focus();
    }
  }

  /* ---------- wiring ---------- */
  function validate() {
    var any = state.rows.some(function (r) { return C.num(r.a[0]) > 0 || (state.mode === 'split' && (C.num(r.a[1]) > 0 || C.num(r.a[2]) > 0)); });
    if (!any) return 'Enter emissions for at least one region.';
    if (!C.scenarioList(data, state).length) return 'Pick at least one price path.';
    return '';
  }
  function submit(focus) {
    readForm(); var err = validate(); $('cx-err').textContent = err;
    if (err) { if (focus) $('cx-err').focus(); return; }
    render();
    if (focus) { $('result').scrollIntoView(); $('res-h').focus({ preventScroll: true }); }
  }
  function start(json) {
    data = json;
    var fromLink = C.decode(location.hash, data), saved = null;
    try { saved = C.decode(localStorage.getItem(KEY) || '', data); } catch (e) { /* no storage */ }
    state = fromLink || saved || C.defaults(data);
    fillForm();
    document.querySelectorAll('[data-checked]').forEach(function (el) { el.textContent = niceDate(data.meta.last_checked); });
    var form = $('cx-form');
    form.addEventListener('submit', function (e) { e.preventDefault(); submit(true); });
    form.addEventListener('change', function (e) {
      var t = e.target;
      if (t.name === 'mode') { state.mode = t.value; drawRows(); }
      else if (t.dataset.k === 'r') { state.rows[+t.dataset.i].r = t.value; drawRows(); }
      else if (t.dataset.k) state.rows[+t.dataset.i].a[+t.dataset.k] = C.num(t.value);
      if (shown) submit(false); else { readForm(); save(); }
    });
    form.addEventListener('click', function (e) {
      var del = e.target.closest('[data-del]');
      if (del) { state.rows.splice(+del.dataset.del, 1); drawRows(); if (shown) submit(false); var s = document.querySelector('#cx-body tr:last-child select'); if (s) s.focus(); }
      if (e.target.id === 'cx-add') {
        var used = state.rows.map(function (r) { return r.r; }), next = data.regions.filter(function (r) { return used.indexOf(r.id) === -1; })[0] || data.regions[0];
        state.rows.push({ r: next.id, a: [0, 0, 0] }); drawRows(); document.querySelector('#cx-body tr:last-child select').focus();
      }
    });
    $('result').addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (b) act(b.dataset.act); });
    $('cx-go').disabled = false;
    if (fromLink) submit(false);
  }
  document.addEventListener('DOMContentLoaded', function () {
    if (!$('cx-form')) return;
    fetch('prices.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(start).catch(function () {
      $('cx-err').textContent = 'The price data did not load. Reload the page to try again.';
    });
  });
})();

/* QA 15 Dec 2026: name each table cell after its column so the phone layout can show the name beside the value. */
(function(){function lab(){var ts=document.querySelectorAll('.tablewrap table,.tw table');for(var i=0;i<ts.length;i++){var t=ts[i];if(t.getAttribute('data-lab'))continue;var hs=t.querySelectorAll('thead th');if(!hs.length)continue;t.setAttribute('data-lab','1');var rs=t.querySelectorAll('tbody tr');for(var j=0;j<rs.length;j++){var cs=rs[j].children,o=Math.max(0,hs.length-cs.length);for(var k=0;k<cs.length;k++){if(cs[k].tagName==='TD'&&hs[k+o]&&!cs[k].getAttribute('data-l'))cs[k].setAttribute('data-l',hs[k+o].textContent.replace(/\s+/g,' ').trim())}}}}
if(typeof document==='undefined')return;lab();try{new MutationObserver(lab).observe(document.body||document.documentElement,{childList:true,subtree:true})}catch(e){}})();
