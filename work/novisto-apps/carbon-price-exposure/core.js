/* Carbon price exposure: the arithmetic. No DOM here, so the same file runs in the page and in the tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CPX = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function num(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : 0; }

  function factorFor(data, sc) {
    return sc.currency === 'usd2010' ? data.conversions.usd2010_to_usd2025 : 1;
  }

  /* Published points for one scenario and one region, in the tool's price basis. */
  function pointsFor(data, sc, region, custom) {
    if (sc.kind === 'current') return [];
    if (sc.kind === 'custom') {
      var pts = [];
      if (custom && custom.c30 != null && custom.c30 !== '') pts.push({ year: 2030, low: num(custom.c30), high: num(custom.c30) });
      if (custom && custom.c50 != null && custom.c50 !== '') pts.push({ year: 2050, low: num(custom.c50), high: num(custom.c50) });
      return pts;
    }
    var key = sc.group_by === 'iea' ? region.iea : sc.group_by === 'ngfs' ? region.ngfs : 'ALL';
    var f = factorFor(data, sc);
    return (sc.points[key] || []).map(function (p) { return { year: p.year, low: p.low * f, high: p.high * f }; });
  }

  /* Price in one year. Straight lines between published points; before the first point, a straight
     line from today's price in the region; after the last point, flat. Optional floor at today's price. */
  function priceAt(data, sc, region, year, opts) {
    opts = opts || {};
    var start = data.meta.start_year, today = num(region.price);
    var pts = [{ year: start, low: today, high: today }].concat(pointsFor(data, sc, region, opts.custom));
    var lo, hi;
    if (pts.length === 1 || year <= start) { lo = hi = today; }
    else {
      var a = pts[0], b = pts[pts.length - 1];
      if (year >= b.year) { lo = b.low; hi = b.high; }
      else {
        for (var i = 1; i < pts.length; i++) { if (year <= pts[i].year) { a = pts[i - 1]; b = pts[i]; break; } }
        var t = (year - a.year) / (b.year - a.year);
        lo = a.low + (b.low - a.low) * t; hi = a.high + (b.high - a.high) * t;
      }
    }
    if (opts.floor && sc.kind !== 'current') { lo = Math.max(lo, today); hi = Math.max(hi, today); }
    return { low: lo, high: hi };
  }

  function scenarioList(data, state) {
    var list = data.scenarios.slice();
    list.push({ id: 'custom', kind: 'custom', name: 'Your own price path', short: 'Your own path', publisher: 'You', currency: 'usd2025' });
    return list.filter(function (s) { return state.sc.indexOf(s.id) !== -1; }).filter(function (s) {
      return s.kind !== 'custom' || pointsFor(data, s, {}, state).length > 0;
    });
  }

  function regionById(data, id) {
    for (var i = 0; i < data.regions.length; i++) if (data.regions[i].id === id) return data.regions[i];
    return null;
  }

  /* Tonnes that carry the price in the first year, per row: own operations and value chain. */
  function rowTonnes(state, row) {
    var sh = state.sh || [100, 100, 100];
    if (state.mode === 'split') {
      return { own: num(row.a[0]) * sh[0] / 100 + num(row.a[1]) * sh[1] / 100, vc: num(row.a[2]) * sh[2] / 100 };
    }
    return { own: num(row.a[0]) * sh[0] / 100, vc: 0 };
  }

  function compute(data, state) {
    var start = data.meta.start_year, end = data.meta.end_year;
    var g = Number(state.g) || 0, d = Number(state.d) || 0, fx = num(state.fx) || 1;
    var rows = state.rows.map(function (r) { return { region: regionById(data, r.r), t: rowTonnes(state, r), raw: r }; })
      .filter(function (r) { return r.region && (r.t.own > 0 || r.t.vc > 0); });
    var opts = { floor: !!state.floor, custom: state };
    var out = { start: start, end: end, rows: rows, scenarios: [], totalOwn: 0, totalVc: 0, hasVc: false };
    rows.forEach(function (r) { out.totalOwn += r.t.own; out.totalVc += r.t.vc; });
    out.hasVc = out.totalVc > 0;
    scenarioList(data, state).forEach(function (sc) {
      var res = { id: sc.id, name: sc.name, short: sc.short, kind: sc.kind, series: [], isRange: false,
        cum: { ownLow: 0, ownHigh: 0, vcLow: 0, vcHigh: 0 }, pv: { ownLow: 0, ownHigh: 0, vcLow: 0, vcHigh: 0 }, byRegion: {} };
      for (var y = start; y <= end; y++) {
        var m = Math.pow(1 + g / 100, y - start), df = Math.pow(1 + d / 100, y - start);
        var pt = { year: y, ownLow: 0, ownHigh: 0, vcLow: 0, vcHigh: 0 };
        rows.forEach(function (r, i) {
          var p = priceAt(data, sc, r.region, y, opts);
          if (p.high - p.low > 1e-9) res.isRange = true;
          pt.ownLow += r.t.own * m * p.low * fx; pt.ownHigh += r.t.own * m * p.high * fx;
          pt.vcLow += r.t.vc * m * p.low * fx; pt.vcHigh += r.t.vc * m * p.high * fx;
          (res.byRegion[i] = res.byRegion[i] || {})[y] = p;
        });
        ['ownLow', 'ownHigh', 'vcLow', 'vcHigh'].forEach(function (k) { res.cum[k] += pt[k]; res.pv[k] += pt[k] / df; });
        res.series.push(pt);
      }
      out.scenarios.push(res);
    });
    return out;
  }

  function at(res, year) {
    for (var i = 0; i < res.series.length; i++) if (res.series[i].year === year) return res.series[i];
    return null;
  }

  /* State <-> link. Kept after the # so it is never sent to a server. */
  function encode(state) {
    var p = [];
    p.push('m=' + (state.mode === 'split' ? 's' : 't'));
    p.push('r=' + state.rows.map(function (r) {
      return r.r + ':' + (state.mode === 'split' ? r.a : [r.a[0]]).map(function (v) { return num(v); }).join(':');
    }).join(','));
    p.push('s=' + state.sc.join(','));
    p.push('f=' + (state.floor ? 1 : 0));
    p.push('sh=' + state.sh.join(':'));
    if (Number(state.g)) p.push('g=' + Number(state.g));
    if (Number(state.d)) p.push('d=' + Number(state.d));
    if (state.c30 !== '' && state.c30 != null) p.push('c30=' + num(state.c30));
    if (state.c50 !== '' && state.c50 != null) p.push('c50=' + num(state.c50));
    if (state.cur && state.cur !== 'USD') p.push('cur=' + encodeURIComponent(state.cur));
    if (num(state.fx) && num(state.fx) !== 1) p.push('fx=' + num(state.fx));
    return p.join('&');
  }

  function decode(str, data) {
    var q = {}; String(str || '').replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('='); if (i > 0) q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1));
    });
    if (!q.r) return null;
    var ids = data.regions.map(function (r) { return r.id; });
    var scIds = data.scenarios.map(function (s) { return s.id; }).concat(['custom']);
    var st = defaults(data);
    st.mode = q.m === 's' ? 'split' : 'total';
    st.rows = q.r.split(',').slice(0, data.meta.max_rows).map(function (part) {
      var b = part.split(':'); return { r: b[0], a: [num(b[1]), num(b[2]), num(b[3])] };
    }).filter(function (r) { return ids.indexOf(r.r) !== -1; });
    if (!st.rows.length) return null;
    if (q.s) st.sc = q.s.split(',').filter(function (s) { return scIds.indexOf(s) !== -1; });
    st.floor = q.f !== '0';
    if (q.sh) { var s = q.sh.split(':').map(function (v) { return Math.min(100, num(v)); }); if (s.length === 3) st.sh = s; }
    st.g = clamp(Number(q.g) || 0, -30, 30); st.d = clamp(Number(q.d) || 0, 0, 30);
    st.c30 = q.c30 != null ? num(q.c30) : ''; st.c50 = q.c50 != null ? num(q.c50) : '';
    st.cur = (q.cur || 'USD').replace(/[^A-Za-z$€£¥ ]/g, '').slice(0, 5) || 'USD'; st.fx = num(q.fx) || 1;
    return st;
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function defaults(data) {
    return {
      mode: 'total', rows: [{ r: data.regions[0].id, a: [0, 0, 0] }],
      sc: data.scenarios.filter(function (s) { return s.default_on; }).map(function (s) { return s.id; }),
      floor: !!data.defaults.floor, sh: [data.defaults.share.s1, data.defaults.share.s2, data.defaults.share.s3],
      g: data.defaults.growth_pct, d: data.defaults.discount_pct, c30: '', c50: '', cur: 'USD', fx: 1
    };
  }

  return { compute: compute, priceAt: priceAt, pointsFor: pointsFor, at: at, encode: encode, decode: decode,
    defaults: defaults, regionById: regionById, scenarioList: scenarioList, num: num };
});
