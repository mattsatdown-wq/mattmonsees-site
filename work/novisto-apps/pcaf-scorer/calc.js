/* PCAF data quality scorer: the arithmetic. No DOM here, so the same file runs in the browser and in the tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PCAFCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var EFFORT_ORDER = { lower: 0, medium: 1, higher: 2, external: 3 };

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* Which score table applies to this line. Derived classes (use of proceeds, securitizations) borrow the table of what sits underneath. */
  function resolve(data, acId, underlyingId) {
    var ac = byId(data.assetClasses, acId);
    if (!ac) return null;
    var base = ac, extra = [];
    if (ac.derived) {
      if (!underlyingId || !byId(ac.underlying, underlyingId)) return { ac: ac, needsUnderlying: true, options: [], moves: [], scope3: false, tableOf: null };
      base = byId(data.assetClasses, underlyingId);
      extra = ac.extraOptions || [];
    }
    var ladder = data.ladders[base.ladder];
    return {
      ac: ac,
      tableOf: base,
      needsUnderlying: false,
      options: ladder.options.concat(extra),
      moves: ladder.moves,
      scope3: !!base.scope3,
      mappingNote: ladder.mappingNote
    };
  }

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    if (v == null) return NaN;
    var s = String(v).replace(/[\s,_']/g, '');
    if (s === '') return NaN;
    return Number(s);
  }

  function weighted(lines, key) {
    var amt = 0, sum = 0;
    for (var i = 0; i < lines.length; i++) {
      var s = lines[i][key];
      if (s == null) continue;
      amt += lines[i].amount;
      sum += lines[i].amount * s;
    }
    return { amount: amt, score: amt > 0 ? sum / amt : null };
  }

  function candidateMoves(line, optId, res, scope) {
    var out = [];
    var from = byId(res.options, optId);
    if (!from) return out;
    for (var i = 0; i < res.moves.length; i++) {
      var m = res.moves[i];
      if (m.from.indexOf(optId) === -1) continue;
      var to = byId(res.options, m.to);
      if (!to) continue;
      if (scope === 's3' && !to.scope3) continue;
      var delta = from.score - to.score;
      if (delta <= 0) continue;
      out.push({ line: line, scope: scope, from: from, to: to, delta: delta, effort: m.effort, action: m.action });
    }
    return out;
  }

  function score(data, rows) {
    var lines = [], skipped = 0, i;
    for (i = 0; i < rows.length; i++) {
      var r = rows[i] || {};
      var res = resolve(data, r.ac, r.u);
      var amount = num(r.a);
      if (!res || res.needsUnderlying || !(amount > 0) || !r.o) { if (r.ac || r.o || r.a) skipped++; continue; }
      var opt = r.o === 'none' ? null : byId(res.options, r.o);
      if (r.o !== 'none' && !opt) { skipped++; continue; }
      var opt3 = null, s3state = 'na';
      if (res.scope3) {
        if (r.o3 === 'none') s3state = 'none';
        else if (r.o3) {
          opt3 = byId(res.options, r.o3);
          if (opt3 && opt3.scope3) s3state = 'scored'; else { opt3 = null; s3state = 'unanswered'; }
        } else s3state = 'unanswered';
      }
      lines.push({
        index: i, row: r, res: res, ac: res.ac, tableOf: res.tableOf,
        label: (r.n || '').trim(), amount: amount,
        opt: opt, s12: opt ? opt.score : null,
        opt3: opt3, s3: opt3 ? opt3.score : null, s3state: s3state
      });
    }

    var total = 0;
    for (i = 0; i < lines.length; i++) total += lines[i].amount;

    var p12 = weighted(lines, 's12');
    var s3lines = lines.filter(function (l) { return l.res.scope3; });
    var s3total = 0; s3lines.forEach(function (l) { s3total += l.amount; });
    var p3 = weighted(s3lines, 's3');

    /* By asset class, in the Standard's order */
    var classes = [];
    data.assetClasses.forEach(function (ac) {
      var ls = lines.filter(function (l) { return l.ac.id === ac.id; });
      if (!ls.length) return;
      var amt = 0; ls.forEach(function (l) { amt += l.amount; });
      var w12 = weighted(ls, 's12');
      var ls3 = ls.filter(function (l) { return l.res.scope3; });
      var amt3 = 0; ls3.forEach(function (l) { amt3 += l.amount; });
      var w3 = weighted(ls3, 's3');
      classes.push({
        ac: ac, lines: ls, amount: amt, share: total > 0 ? amt / total : 0,
        s12: w12.score, s12amount: w12.amount, coverage: amt > 0 ? w12.amount / amt : 0,
        s3applies: ls3.length > 0, s3: w3.score, s3amount: w3.amount, s3base: amt3
      });
    });

    /* Outstanding amount at each score, scope 1 and 2 */
    var dist = [0, 0, 0, 0, 0], unscored = 0;
    lines.forEach(function (l) { if (l.s12 == null) unscored += l.amount; else dist[l.s12 - 1] += l.amount; });

    /* Moves. Each effect is stand-alone: what the weighted score would do if only that move were made. */
    var moves = [];
    lines.forEach(function (l) {
      var cls = byId(classes.map(function (c) { return { id: c.ac.id, c: c }; }), l.ac.id).c;
      if (l.opt) candidateMoves(l, l.opt.id, l.res, 's12').forEach(function (m) {
        m.portfolioGain = p12.amount > 0 ? l.amount * m.delta / p12.amount : 0;
        m.classGain = cls.s12amount > 0 ? l.amount * m.delta / cls.s12amount : 0;
        m.cls = cls; moves.push(m);
      });
      if (l.opt3) candidateMoves(l, l.opt3.id, l.res, 's3').forEach(function (m) {
        m.portfolioGain = p3.amount > 0 ? l.amount * m.delta / p3.amount : 0;
        m.classGain = cls.s3amount > 0 ? l.amount * m.delta / cls.s3amount : 0;
        m.cls = cls; moves.push(m);
      });
    });
    function rank(a, b) {
      if (b.portfolioGain !== a.portfolioGain) return b.portfolioGain - a.portfolioGain;
      if (EFFORT_ORDER[a.effort] !== EFFORT_ORDER[b.effort]) return EFFORT_ORDER[a.effort] - EFFORT_ORDER[b.effort];
      return a.line.index - b.line.index;
    }
    function top(scope, n, perLine) {
      var seen = {}, out = [];
      moves.filter(function (m) { return m.scope === scope; }).sort(rank).forEach(function (m) {
        var k = m.line.index; seen[k] = seen[k] || 0;
        if (out.length >= n || seen[k] >= perLine) return;
        seen[k]++; out.push(m);
      });
      return out;
    }

    var gaps = lines.filter(function (l) { return l.s12 == null; }).sort(function (a, b) { return b.amount - a.amount; });
    var gaps3 = s3lines.filter(function (l) { return l.s3 == null; }).sort(function (a, b) { return b.amount - a.amount; });

    /* Which judgement notes apply to this result */
    var notes = ['portfolio'];
    function has(fn) { return lines.some(fn); }
    if (has(function (l) { return (l.opt && l.opt.id === '1a') || (l.opt3 && l.opt3.id === '1a'); })) notes.push('verified');
    if (has(function (l) { return l.opt && l.opt.id === '2a' && l.res.scope3; })) notes.push('energyOnly');
    if (has(function (l) { return l.ac.derived; })) notes.push('derived');
    if (gaps.length) notes.push('unscored');
    if (s3lines.length) notes.push('scope3');
    if (has(function (l) { return l.ac.id === 'sovereign'; })) notes.push('sovereignScopes');
    notes.push('mixed', 'notEmissions');

    return {
      lines: lines, skipped: skipped, total: total,
      s12: p12.score, s12amount: p12.amount, coverage: total > 0 ? p12.amount / total : 0,
      s3applies: s3lines.length > 0, s3: p3.score, s3amount: p3.amount, s3base: s3total,
      classes: classes, dist: dist, unscored: unscored,
      moves12: top('s12', 6, 2), moves3: top('s3', 4, 1),
      gaps: gaps, gaps3: gaps3, notes: notes
    };
  }

  function f2(n) { return n == null ? 'n/a' : n.toFixed(2); }
  function pct(n) { return Math.round(n * 100) + '%'; }
  function fmtAmt(n) { return (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function lineName(l) { return l.label ? l.label + ' (' + l.ac.name + ')' : l.ac.name; }

  function moveSentence(data, m) {
    return lineName(m.line) + ': ' + m.from.option + ' (score ' + m.from.score + ') to ' + m.to.option + ' (score ' + m.to.score + '). ' +
      'Weighted ' + (m.scope === 's3' ? 'scope 3 ' : '') + 'score improves by ' + f2(m.portfolioGain) + ' across the portfolio and ' + f2(m.classGain) + ' within ' + m.cls.ac.name + '. ' +
      data.effortLabels[m.effort] + '. ' + m.action;
  }

  /* Plain-text result for email and copy. The legal line always travels with it. */
  function text(data, r, link) {
    var L = [];
    L.push('PCAF DATA QUALITY SCORES (indicative)');
    L.push('Based on ' + data.meta.edition.short + '. Rules last checked ' + longDate(data.meta.lastReviewed) + '.');
    L.push('Score 1 is the highest data quality and score 5 the lowest.');
    L.push('');
    L.push('Weighted score by asset class (scope 1 and 2)');
    r.classes.forEach(function (c) {
      var s = '- ' + c.ac.name + ': ' + f2(c.s12) + ' on ' + fmtAmt(c.amount) + ' outstanding (' + pct(c.share) + ' of the portfolio)';
      if (c.coverage < 1) s += ', ' + pct(c.coverage) + ' of it scored';
      if (c.s3applies) s += '. Scope 3: ' + (c.s3 == null ? 'not scored' : f2(c.s3) + ' on ' + pct(c.s3base > 0 ? c.s3amount / c.s3base : 0) + ' of it');
      L.push(s);
    });
    L.push('');
    L.push('Portfolio summary (a management view, not a PCAF metric)');
    L.push('- Scope 1 and 2 weighted score: ' + f2(r.s12) + ' on ' + pct(r.coverage) + ' of ' + fmtAmt(r.total) + ' outstanding');
    if (r.s3applies) L.push('- Scope 3 weighted score: ' + (r.s3 == null ? 'not scored' : f2(r.s3) + ' on ' + pct(r.s3base > 0 ? r.s3amount / r.s3base : 0) + ' of the ' + fmtAmt(r.s3base) + ' where scope 3 applies here'));
    if (r.gaps.length) L.push('- No estimate yet: ' + fmtAmt(r.unscored) + ' (' + pct(r.total > 0 ? r.unscored / r.total : 0) + '). Left out of the score, not counted as 5.');
    L.push('');
    L.push('Lines');
    r.lines.forEach(function (l) {
      var s = '- ' + lineName(l) + ', ' + fmtAmt(l.amount) + ': ' + (l.opt ? l.opt.option + ', score ' + l.opt.score + ' (' + l.opt.short + ')' : 'no estimate yet');
      if (l.ac.derived) s += ' [table for ' + l.tableOf.name + ']';
      if (l.res.scope3) s += '. Scope 3: ' + (l.opt3 ? l.opt3.option + ', score ' + l.opt3.score : l.s3state === 'none' ? 'not estimated' : 'not answered');
      L.push(s);
    });
    if (r.moves12.length) {
      L.push('');
      L.push('Moves that would improve the scope 1 and 2 score most (each on its own)');
      r.moves12.forEach(function (m, i) { L.push((i + 1) + '. ' + moveSentence(data, m)); });
    }
    if (r.moves3.length) {
      L.push('');
      L.push('Moves that would improve the scope 3 score most (each on its own)');
      r.moves3.forEach(function (m, i) { L.push((i + 1) + '. ' + moveSentence(data, m)); });
    }
    if (r.gaps.length) {
      L.push('');
      L.push('Coverage gaps to close first');
      r.gaps.forEach(function (l) { L.push('- ' + lineName(l) + ', ' + fmtAmt(l.amount) + ': no financed emissions estimate yet.'); });
    }
    L.push('');
    L.push('Where this depends on judgement');
    r.notes.forEach(function (k) { L.push('- ' + data.judgementNotes[k]); });
    L.push('- Effort labels are Novisto\'s judgement, not PCAF\'s.');
    L.push('');
    L.push('Source: ' + data.meta.edition.citation + ' ' + data.meta.edition.url);
    if (link) { L.push(''); L.push('Open this result: ' + link); }
    L.push('');
    L.push('IMPORTANT: ' + data.legal.short);
    return L.join('\n');
  }

  function longDate(iso) {
    var m = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var p = iso.split('-');
    return Number(p[2]) + ' ' + m[Number(p[1]) - 1] + ' ' + p[0];
  }

  /* Entries travel in the link itself, so a result can be reopened without a server. */
  var SEP = '~', ROW = '|';
  function clean(s) { return String(s == null ? '' : s).replace(/[~|]/g, ' ').slice(0, 60); }
  function encode(rows) {
    return rows.map(function (r) { return [r.ac || '', r.u || '', r.o || '', r.o3 || '', clean(r.a), clean(r.n)].join(SEP); }).join(ROW);
  }
  function decode(s) {
    if (!s) return [];
    return String(s).split(ROW).slice(0, 60).map(function (part) {
      var p = part.split(SEP);
      return { ac: p[0] || '', u: p[1] || '', o: p[2] || '', o3: p[3] || '', a: p[4] || '', n: p[5] || '' };
    });
  }

  return { resolve: resolve, score: score, text: text, encode: encode, decode: decode, num: num, f2: f2, pct: pct, fmtAmt: fmtAmt, lineName: lineName, longDate: longDate, byId: byId };
});
