/* Double Materiality Starter: scoring, note, register and xlsx logic.
   Pure functions, no DOM. Loaded in the browser and by the Node tests. */
(function (g) {
  'use strict';
  var C = {};

  C.TYPES = { an: 'Actual negative', pn: 'Potential negative', ap: 'Actual positive', pp: 'Potential positive' };
  C.AGG = {
    'avg-override': 'Average of scale, scope and irremediable character; any characteristic scored 5 makes severity 5',
    max: 'Highest of scale, scope and irremediable character',
    avg: 'Plain average of scale, scope and irremediable character'
  };
  C.VC = { '': 'Not recorded', own: 'Own operations', up: 'Upstream value chain', down: 'Downstream value chain', multi: 'Own operations and value chain' };
  C.HZ = { '': 'Not recorded', s: 'Short term', m: 'Medium term', l: 'Long term', x: 'More than one horizon' };
  C.LEGAL = 'General information only. This is not legal, regulatory, accounting, assurance or other professional advice, and using it does not create an advisor-client relationship. The output is a first draft, not a completed double materiality assessment. You are responsible for verifying it against the standards and with your auditor or other qualified advisers before relying on it. Novisto makes no warranty that the content is accurate, complete or current and, to the fullest extent permitted by law, accepts no liability for any loss arising from use of, or reliance on, this tool or its results.';
  C.LEGAL_SHORT = 'General information only, not professional advice. A first draft, not a completed assessment. You are responsible for verifying it. Novisto gives no warranty and accepts no liability.';

  C.blankMatter = function (isSocial) {
    return { ty: 'pn', hr: isSocial ? 1 : 0, sc: 0, sp: 0, ir: 0, li: 0, fk: 'r', fm: 0, fl: 0, ov: '', ra: '', ev: '', st: '', vc: '', hz: '', de: '' };
  };
  C.blankState = function (data) {
    var d = data.defaults;
    return { v: 1, sector: '', org: '', period: '', who: '', th: { i: d.impactThreshold, f: d.financialThreshold }, agg: d.aggregation,
      hz: { s: d.horizons.short, m: d.horizons.medium, l: d.horizons.long }, hzWhy: '', mag: '', m: {}, custom: [] };
  };

  var r2 = function (x) { return Math.round(x * 100) / 100; };
  C.r2 = r2;
  var isNeg = function (m) { return m.ty === 'an' || m.ty === 'pn'; };
  var isPot = function (m) { return m.ty === 'pn' || m.ty === 'pp'; };
  C.isNeg = isNeg; C.isPot = isPot;

  C.severity = function (m, agg) {
    if (isNeg(m)) {
      if (!(m.sc && m.sp && m.ir)) return null;
      var mx = Math.max(m.sc, m.sp, m.ir), av = (m.sc + m.sp + m.ir) / 3;
      if (agg === 'max') return mx;
      if (agg === 'avg') return r2(av);
      return mx === 5 ? 5 : r2(av);
    }
    if (!(m.sc && m.sp)) return null;
    return agg === 'max' ? Math.max(m.sc, m.sp) : r2((m.sc + m.sp) / 2);
  };
  C.impactScore = function (m, agg) {
    var s = C.severity(m, agg);
    if (s === null) return null;
    if (!isPot(m)) return s;
    if (isNeg(m) && m.hr) return s; // ESRS 1 para 40: severity takes precedence over likelihood
    if (!m.li) return null;
    return r2(Math.sqrt(s * m.li));
  };
  C.finScore = function (m) { return m.fm && m.fl ? r2(Math.sqrt(m.fm * m.fl)) : null; };

  C.verdict = function (m, st) {
    var imp = C.impactScore(m, st.agg), fin = C.finScore(m);
    var v = { sev: C.severity(m, st.agg), imp: imp, fin: fin, impMat: imp !== null && imp >= st.th.i, finMat: fin !== null && fin >= st.th.f, by: 'scores' };
    if (m.ov === 'm' || m.ov === 'n') { v.by = 'judgment'; v.status = m.ov === 'm' ? 'material' : 'not'; }
    else if (v.impMat || v.finMat) v.status = 'material';
    else if (imp !== null && fin !== null) v.status = 'not';
    else if (imp === null && fin === null) v.status = 'unscored';
    else v.status = 'partial';
    v.dims = v.impMat && v.finMat ? 'Impact and financial' : v.impMat ? 'Impact' : v.finMat ? 'Financial' : '';
    return v;
  };
  C.STATUS = { material: 'Material', not: 'Not material', partial: 'Incomplete', unscored: 'Not scored' };

  /* The ordered list of matters for a state: every Appendix A sub-topic, plus the team's own additions. */
  C.matters = function (state, data) {
    var sec = C.sector(state, data), out = [], x = 0;
    data.topics.forEach(function (t) {
      t.subtopics.forEach(function (s, i) {
        var code = t.id + String.fromCharCode(97 + i);
        var seed = sec ? (sec.likely[s.id] !== undefined ? 'likely' : sec.consider.indexOf(s.id) > -1 ? 'consider' : 'none') : '';
        out.push({ id: s.id, code: code, topic: t.id, topicName: t.name, pillar: t.code, name: s.short, full: s.name, seed: seed, note: sec && sec.likely[s.id] || '' });
        var n = 1;
        (state.custom || []).forEach(function (c) {
          if (c.sub === s.id) { n++; out.push({ id: c.id, code: code + '.' + n, topic: t.id, topicName: t.name, pillar: t.code, name: c.name || s.short + ' (additional)', full: s.name, seed: 'own', note: '', custom: true, sub: s.id }); }
        });
      });
    });
    (state.custom || []).forEach(function (c) {
      if (c.sub === 'ES') { x++; out.push({ id: c.id, code: 'X' + x, topic: 'ES', topicName: 'Entity-specific', pillar: 'X', name: c.name || 'Entity-specific matter', full: 'Entity-specific matter (ESRS 1 paragraph 11)', seed: 'own', note: '', custom: true, sub: 'ES' }); }
    });
    return out;
  };
  C.sector = function (state, data) { return data.sectors.filter(function (s) { return s.slug === state.sector; })[0] || null; };
  C.get = function (state, mt) { return state.m[mt.id] || C.blankMatter(mt.pillar === 'S'); };

  C.evaluate = function (state, data) {
    return C.matters(state, data).map(function (mt) { var m = C.get(state, mt); return { mt: mt, m: m, v: C.verdict(m, state) }; });
  };
  C.counts = function (rows) {
    var c = { total: rows.length, material: 0, not: 0, partial: 0, unscored: 0, judgment: 0 };
    rows.forEach(function (r) { c[r.v.status]++; if (r.v.by === 'judgment') c.judgment++; });
    c.assessed = c.material + c.not;
    return c;
  };

  /* ---------- share-link encoding ---------- */
  C.compact = function (state, data, blank) {
    var o = { v: 1, s: state.sector, o: state.org, p: state.period, w: state.who, t: [state.th.i, state.th.f], a: state.agg, h: [state.hz.s, state.hz.m, state.hz.l], y: state.hzWhy, g: state.mag, c: state.custom, m: {} };
    if (!blank) Object.keys(state.m).forEach(function (id) {
      var m = state.m[id], isS = id.charAt(0) === 'S', b = C.blankMatter(isS), d = {}, any = false;
      Object.keys(b).forEach(function (k) { if (m[k] !== b[k] && m[k] !== undefined) { d[k] = m[k]; any = true; } });
      if (any) o.m[id] = d;
    });
    if (blank) o.w = '';
    return o;
  };
  C.expand = function (o, data) {
    var st = C.blankState(data);
    if (!o || typeof o !== 'object') return st;
    var str = function (x, n) { return typeof x === 'string' ? x.slice(0, n || 400) : ''; };
    var num = function (x, lo, hi, d) { x = Number(x); return isFinite(x) && x >= lo && x <= hi ? x : d; };
    st.sector = data.sectors.some(function (s) { return s.slug === o.s; }) ? o.s : '';
    st.org = str(o.o, 120); st.period = str(o.p, 60); st.who = str(o.w, 80);
    if (Array.isArray(o.t)) { st.th.i = num(o.t[0], 1, 5, st.th.i); st.th.f = num(o.t[1], 1, 5, st.th.f); }
    if (C.AGG[o.a]) st.agg = o.a;
    if (Array.isArray(o.h)) { st.hz.s = str(o.h[0], 80) || st.hz.s; st.hz.m = str(o.h[1], 80) || st.hz.m; st.hz.l = str(o.h[2], 80) || st.hz.l; }
    st.hzWhy = str(o.y); st.mag = str(o.g);
    var valid = {}; data.topics.forEach(function (t) { t.subtopics.forEach(function (s) { valid[s.id] = 1; }); });
    if (Array.isArray(o.c)) o.c.slice(0, 60).forEach(function (c) {
      if (c && /^c\d+$/.test(c.id) && (c.sub === 'ES' || valid[c.sub])) { st.custom.push({ id: c.id, sub: c.sub, name: str(c.name, 140) }); valid[c.id] = 1; }
    });
    if (o.m && typeof o.m === 'object') Object.keys(o.m).forEach(function (id) {
      if (!valid[id]) return;
      var d = o.m[id] || {}, m = C.blankMatter(id.charAt(0) === 'S');
      if (C.TYPES[d.ty]) m.ty = d.ty;
      if (d.hr !== undefined) m.hr = d.hr ? 1 : 0;
      ['sc', 'sp', 'ir', 'li', 'fm', 'fl'].forEach(function (k) { if (d[k] !== undefined) m[k] = Math.round(num(d[k], 0, 5, 0)); });
      if (d.fk === 'o' || d.fk === 'r') m.fk = d.fk;
      if (d.ov === 'm' || d.ov === 'n') m.ov = d.ov;
      if (C.VC[d.vc] !== undefined) m.vc = d.vc || '';
      if (C.HZ[d.hz] !== undefined) m.hz = d.hz || '';
      m.ra = str(d.ra, 1500); m.ev = str(d.ev, 600); m.st = str(d.st, 600); m.de = str(d.de, 600);
      st.m[id] = m;
    });
    return st;
  };
  C.b64e = function (bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return g.btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  C.b64d = function (str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); var s = g.atob(str), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };

  /* ---------- register ---------- */
  C.REG_HEAD = ['Ref', 'ESRS topic', 'Sub-topic', 'Impact, risk or opportunity (your description)', 'Impact type', 'Human rights impact', 'Value chain location', 'Time horizon',
    'Scale (1-5)', 'Scope (1-5)', 'Irremediable character (1-5)', 'Impact likelihood (1-5)', 'Severity', 'Impact score', 'Impact material?',
    'Financial effect', 'Financial magnitude (1-5)', 'Financial likelihood (1-5)', 'Financial score', 'Financially material?',
    'Judgment override', 'Conclusion', 'Rationale and judgments', 'Evidence and sources', 'Stakeholder input still to gather', 'Sector seed'];
  C.SEED = { likely: 'Likely for sector', consider: 'Consider for sector', none: 'Not seeded for sector', own: 'Added by team', '': '' };
  C.registerRows = function (rows) {
    return rows.map(function (r) {
      var m = r.m, v = r.v, n = function (x) { return x ? x : ''; }, s = function (x) { return x === null ? '' : x; };
      return [r.mt.code, r.mt.topicName, r.mt.custom ? (r.mt.sub === 'ES' ? r.mt.name : r.mt.full + ': ' + r.mt.name) : r.mt.full, m.de, C.TYPES[m.ty], isNeg(m) ? (m.hr ? 'Yes' : 'No') : 'n/a', C.VC[m.vc], C.HZ[m.hz],
        n(m.sc), n(m.sp), isNeg(m) ? n(m.ir) : '', isPot(m) ? n(m.li) : '', s(v.sev), s(v.imp), v.imp === null ? 'Not assessed' : v.impMat ? 'Yes' : 'No',
        m.fk === 'o' ? 'Opportunity' : 'Risk', n(m.fm), n(m.fl), s(v.fin), v.fin === null ? 'Not assessed' : v.finMat ? 'Yes' : 'No',
        m.ov === 'm' ? 'Material' : m.ov === 'n' ? 'Not material' : '', C.STATUS[v.status], m.ra, m.ev, m.st, C.SEED[r.mt.seed]];
    });
  };

  /* ---------- methodology note ---------- */
  C.fmtDate = function (iso) { var p = iso.split('-'), M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']; return Number(p[2]) + ' ' + M[Number(p[1]) - 1] + ' ' + p[0]; };
  C.note = function (state, data, today) {
    var rows = C.evaluate(state, data), c = C.counts(rows), sec = C.sector(state, data), S = [];
    var mat = rows.filter(function (r) { return r.v.status === 'material'; });
    var scTab = function (k) { return data.scales[k].map(function (x) { return [String(x.score), x.label, x.description]; }); };
    var lab = function (r) { return r.mt.code + ' ' + r.mt.name + (r.m.de ? ': ' + r.m.de : ''); };
    S.push({ h: '1. Purpose and status', lines: [
      'This note documents a first-draft double materiality assessment' + (state.org ? ' for ' + state.org : '') + (state.period ? ', reporting period ' + state.period : '') + '. It was prepared with the Novisto Double Materiality Starter on ' + C.fmtDate(today) + (state.who ? ' by ' + state.who : '') + '.',
      'Status: DRAFT. ' + c.assessed + ' of ' + c.total + ' matters have a conclusion; ' + c.partial + ' are incomplete and ' + c.unscored + ' are not yet scored. The draft has not been validated with affected stakeholders, reviewed by risk or finance, or approved by management. Section 9 lists what remains.'] });
    S.push({ h: '2. Basis of preparation', lines: [
      'Standard applied: ' + data.standard.name + ', ' + data.standard.citation + '. ' + data.standard.status,
      'The assessment follows ESRS 1 Chapter 3 (double materiality) and is intended to support the disclosures in ESRS 2 IRO-1 (process) and IRO-2 (outcome).',
      'Guidance considered: EFRAG IG 1 Materiality Assessment (May 2024). IG 1 is non-authoritative and was written for the 2023 ESRS; where it differs from the revised text, the revised text was followed.',
      'Standards text last checked by the tool maintainers: ' + C.fmtDate(data.meta.rulesLastChecked) + '.'] });
    S.push({ h: '3. Scope and long list', lines: [
      'Sector used to seed the long list: ' + (sec ? sec.name : 'none selected') + '.' + (sec ? ' Value chain areas considered as a starting point: ' + sec.valueChainHotSpots : ''),
      'The long list contains the ' + (c.total - state.custom.length) + ' sub-topics in ESRS 1 Appendix A (non-binding guidance)' + (state.custom.length ? ' and ' + state.custom.length + ' matter(s) added by the team, including any entity-specific matters under ESRS 1 paragraph 11' : '') + '. S1 and S2 sub-topics are listed separately.',
      'Sector seeds ("likely" and "consider") are the tool maintainers\' starting hypotheses, informed by GRI Sector Standards, SASB Standards, ENCORE and OECD due diligence guidance. They are prompts, not evidence, and do not replace the undertaking\'s own analysis of its activities, geographies and business relationships.',
      'TO COMPLETE: describe the reporting boundary, the parts of the upstream and downstream value chain covered, and the geographies or sites where heightened risk of negative impacts was considered (ESRS 2 IRO-1 paragraph 35(a) and (b)).'] });
    S.push({ h: '4. Scales', lines: ['Each criterion was scored 1 to 5 using the scales below. The standards do not prescribe scales; these are the tool defaults' + (state.mag ? ', with financial magnitude anchored as follows: ' + state.mag : '. TO COMPLETE: anchor the financial magnitude bands to the undertaking\'s own financial or enterprise-risk thresholds') + '.'],
      tables: [
        { cap: 'Scale: how serious a negative impact is, or how beneficial a positive one', head: ['Score', 'Label', 'Meaning'], rows: scTab('scale') },
        { cap: 'Scope: how widespread', head: ['Score', 'Label', 'Meaning'], rows: scTab('scope') },
        { cap: 'Irremediable character (negative impacts only)', head: ['Score', 'Label', 'Meaning'], rows: scTab('irremediability') },
        { cap: 'Likelihood (potential impacts; risks and opportunities)', head: ['Score', 'Label', 'Meaning'], rows: scTab('likelihood') },
        { cap: 'Magnitude of financial effects', head: ['Score', 'Label', 'Meaning'], rows: scTab('magnitude') }] });
    S.push({ h: '5. Scoring rules', lines: [
      '- Severity of a negative impact: ' + C.AGG[state.agg].charAt(0).toLowerCase() + C.AGG[state.agg].slice(1) + '. ESRS 1 AR 22 states that any of the three characteristics can make a negative impact severe.',
      '- Actual negative impact: impact score = severity (ESRS 1 paragraph 40).',
      '- Potential negative impact: impact score = square root of (severity x likelihood), which keeps the result on the 1 to 5 scale and gives both factors equal weight. Where the impact is flagged as a human rights impact, impact score = severity, because severity takes precedence over likelihood (paragraph 40). Impacts under S1 to S4 are flagged as human rights impacts by default; the flag can be changed per matter.',
      '- Positive impacts: assessed on scale and scope, plus likelihood where potential (paragraph 41). They are scored on their own and not netted against negative impacts (paragraph 44).',
      '- Financial score = square root of (magnitude x likelihood) (paragraph 50).',
      '- The standards don’t set combination formulas, so the ones used here are this tool’s choice. Scores were rounded to two decimals before comparison with thresholds.'] });
    S.push({ h: '6. Thresholds and time horizons', lines: [
      'Impact materiality threshold: impact score of ' + state.th.i + ' or more. Financial materiality threshold: financial score of ' + state.th.f + ' or more. A matter is material if it meets either threshold, or if it was concluded material by judgment.',
      'TO COMPLETE: explain why these thresholds are appropriate for the undertaking and who approved them.',
      'Time horizons: short term = ' + state.hz.s + '; medium term = ' + state.hz.m + '; long term = ' + state.hz.l + '. ESRS 1 paragraph 79 defines short term as the reporting period, medium term as up to five years and long term as more than five years.' + (state.hzWhy ? ' Reason for any departure (paragraph 81): ' + state.hzWhy : '')] });
    S.push({ h: '7. Draft results', lines: mat.length ? ['Matters concluded material in this draft (' + mat.length + '):'] : ['No matter has been concluded material yet.'],
      tables: mat.length ? [{ cap: 'Material matters', head: ['Ref', 'Matter', 'Impact score', 'Financial score', 'Basis'], rows: mat.map(function (r) { return [r.mt.code, r.mt.topicName + ': ' + r.mt.name, r.v.imp === null ? 'n/a' : String(r.v.imp), r.v.fin === null ? 'n/a' : String(r.v.fin), r.v.by === 'judgment' ? 'Judgment' : r.v.dims]; }) }] : [] });
    var J = [];
    rows.forEach(function (r) {
      if (r.v.by === 'judgment') J.push('- ' + lab(r) + ' was concluded ' + (r.m.ov === 'm' ? 'material' : 'not material') + ' by judgment' + (r.v.imp !== null || r.v.fin !== null ? ' (scores: impact ' + (r.v.imp === null ? 'n/a' : r.v.imp) + ', financial ' + (r.v.fin === null ? 'n/a' : r.v.fin) + ')' : ' without scoring (top-down approach, ESRS 1 paragraph 27)') + '. Rationale: ' + (r.m.ra || 'NOT RECORDED. Add one before relying on this conclusion.'));
      else if (r.m.ra) J.push('- ' + lab(r) + ' (' + C.STATUS[r.v.status].toLowerCase() + '): ' + r.m.ra);
    });
    var hrOff = rows.filter(function (r) { return r.mt.pillar === 'S' && r.m.ty === 'pn' && !r.m.hr && state.m[r.mt.id]; });
    if (hrOff.length) J.push('- The human rights flag was removed for: ' + hrOff.map(function (r) { return r.mt.code; }).join(', ') + '. Likelihood therefore reduces the impact score for these matters. Confirm this is appropriate.');
    var noRat = rows.filter(function (r) { return (r.v.status === 'material' || r.v.status === 'not') && !r.m.ra; }).length;
    S.push({ h: '8. Judgments made', lines: (J.length ? J : ['No judgments or rationales have been recorded yet.']).concat(noRat ? [noRat + ' concluded matter(s) have no recorded rationale. An assurance provider will expect one for each, including matters concluded not material.'] : []) });
    var ST = [];
    rows.forEach(function (r) { if (r.m.st) ST.push('- ' + lab(r) + ': ' + r.m.st); });
    var soc = {}; mat.forEach(function (r) { if (r.mt.pillar === 'S') soc[r.mt.topic] = 1; });
    var who = { S1: 'own workforce and workers\' representatives', S2: 'value chain workers or credible proxies such as trade unions and NGOs', S3: 'affected communities, including indigenous peoples where relevant', S4: 'consumers and end-users or their representatives' };
    Object.keys(soc).forEach(function (k) { ST.push('- ' + k + ' is material in this draft: record how the views of ' + who[k] + ' informed the scores, or plan that input.'); });
    if (mat.some(function (r) { return r.mt.pillar === 'E'; })) ST.push('- Environmental matters are material in this draft: ESRS 1 AR 23 notes that nature may be considered a silent stakeholder. Record the scientific data, site-level context or expert input used.');
    var O = [
      '- Stakeholder input. ESRS 1 paragraph 42 treats the results of engagement with affected stakeholders as a key input to impact materiality. AR 24 allows the use of existing due diligence engagement instead of a separate process. Input still to gather:'].concat(ST.length ? ST.map(function (x) { return '  ' + x; }) : ['  - Nothing recorded yet. Record, per matter, whose input is needed.']).concat([
      '- Evidence. ' + rows.filter(function (r) { return r.v.status !== 'unscored' && !r.m.ev; }).length + ' scored matter(s) have no evidence or source recorded. ESRS 1 paragraph 32 requires reasonable and supportable information available without undue cost or effort.',
      '- Unscored and incomplete matters: ' + (c.unscored + c.partial) + '. Either score them or record a top-down conclusion with a rationale.',
      '- Mitigation. Confirm that potential negative impacts were scored taking account only of implemented prevention and mitigation that can reasonably be assumed effective, and that actual impacts were scored as they manifested, without credit for remediation in the period (paragraph 43).',
      '- Dependencies and risks not linked to impacts. Confirm that risks and opportunities from dependencies and from other factors such as physical climate hazards were identified, not only those arising from impacts (paragraphs 36, 48 and 49).',
      '- Interaction. Consider whether any material impact is, or may become, financially material (paragraph 35).',
      '- Financial review. Have finance and risk management confirm the magnitude bands and the scores against the internal risk management framework (AR 29).',
      '- Entity-specific matters. Confirm whether any material impact, risk or opportunity is not covered by the topical standards (paragraph 11).',
      '- Governance. Record who reviewed and approved the assessment and when, and the date of the last update (ESRS 2 IRO-1 paragraph 35(e)).',
      '- Wording. ESRS 2 AR 24 asks for disclosure specific to the undertaking\'s own process and warns against boilerplate. Use this note as a working paper, not as disclosure text.']);
    S.push({ h: '9. Open items and stakeholder input still to gather', lines: O });
    S.push({ h: '10. Limitations and legal', lines: ['This tool starts a double materiality assessment. It does not finish one. ' + C.LEGAL] });
    return S;
  };
  C.noteText = function (S) {
    return S.map(function (s) {
      var t = s.h.toUpperCase() + '\n' + s.lines.join('\n');
      (s.tables || []).forEach(function (tb) { t += '\n\n' + tb.cap + '\n' + tb.rows.map(function (r) { return '  ' + r.join(' | '); }).join('\n'); });
      return t;
    }).join('\n\n');
  };

  C.summaryText = function (state, data, today, link) {
    var rows = C.evaluate(state, data), c = C.counts(rows), sec = C.sector(state, data);
    var mat = rows.filter(function (r) { return r.v.status === 'material'; });
    var L = ['Double materiality assessment: first draft' + (state.org ? ' for ' + state.org : ''), 'Prepared ' + C.fmtDate(today) + (state.who ? ' by ' + state.who : '') + ' with the Novisto Double Materiality Starter. Standard: ' + data.standard.name + '.',
      'Sector seed: ' + (sec ? sec.name : 'none') + '. Thresholds: impact ' + state.th.i + ', financial ' + state.th.f + ' (scores 1 to 5).',
      'Progress: ' + c.assessed + ' of ' + c.total + ' matters concluded; ' + c.material + ' material, ' + c.not + ' not material, ' + (c.partial + c.unscored) + ' still open.', ''];
    L.push(mat.length ? 'Material in this draft:' : 'Nothing concluded material yet.');
    mat.forEach(function (r) { L.push('- ' + r.mt.code + ' ' + r.mt.topicName + ': ' + r.mt.name + ' (' + (r.v.by === 'judgment' ? 'by judgment' : 'impact ' + (r.v.imp === null ? 'n/a' : r.v.imp) + ', financial ' + (r.v.fin === null ? 'n/a' : r.v.fin)) + ')'); });
    if (link) L.push('', 'Reopen this result: ' + link);
    return L.join('\n');
  };

  /* ---------- minimal .xlsx writer (stored zip, inline strings, formulas) ---------- */
  var enc = function (s) { return new g.TextEncoder().encode(s); };
  var crcT = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  var crc32 = function (b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  C.zip = function (files) {
    var parts = [], cd = [], off = 0;
    var u16 = function (n) { return [n & 255, (n >>> 8) & 255]; }, u32 = function (n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; };
    files.forEach(function (f) {
      var name = enc(f.name), d = enc(f.data), crc = crc32(d);
      var h = [].concat([0x50, 0x4b, 3, 4], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(d.length), u32(d.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(h), name, d);
      cd.push({ h: [].concat([0x50, 0x4b, 1, 2], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(d.length), u32(d.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off)), name: name });
      off += h.length + name.length + d.length;
    });
    var cs = off, cl = 0;
    cd.forEach(function (e) { parts.push(new Uint8Array(e.h), e.name); cl += e.h.length + e.name.length; });
    parts.push(new Uint8Array([].concat([0x50, 0x4b, 5, 6], u16(0), u16(0), u16(files.length), u16(files.length), u32(cl), u32(cs), u16(0))));
    var total = parts.reduce(function (a, p) { return a + p.length; }, 0), out = new Uint8Array(total), p = 0;
    parts.forEach(function (x) { out.set(x, p); p += x.length; });
    return out;
  };
  var xe = function (s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var col = function (i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - m - 1) / 26; } return s; };
  C.col = col;
  /* cell: string | number | {f:'formula', v:cached} | {v:..., s:styleIndex} */
  C.sheetXml = function (sh) {
    var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    x += '<sheetViews><sheetView workbookViewId="0">' + (sh.freeze ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : '') + '</sheetView></sheetViews>';
    x += '<cols>' + sh.widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>';
    sh.rows.forEach(function (row, r) {
      x += '<row r="' + (r + 1) + '">';
      row.forEach(function (cell, c) {
        if (cell === '' || cell === null || cell === undefined) return;
        var ref = col(c) + (r + 1), st = sh.header && r === 0 ? 1 : 2, o = cell;
        if (typeof o === 'object' && o.s !== undefined) st = o.s;
        var s = ' s="' + st + '"';
        if (typeof o === 'object' && o.f) {
          if (typeof o.v === 'number') x += '<c r="' + ref + '"' + s + '><f>' + xe(o.f) + '</f><v>' + o.v + '</v></c>';
          else x += '<c r="' + ref + '"' + s + ' t="str"><f>' + xe(o.f) + '</f><v>' + xe(o.v === null || o.v === undefined ? '' : o.v) + '</v></c>';
        } else {
          var v = typeof o === 'object' ? o.v : o;
          if (typeof v === 'number') x += '<c r="' + ref + '"' + s + '><v>' + v + '</v></c>';
          else x += '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + xe(v) + '</t></is></c>';
        }
      });
      x += '</row>';
    });
    x += '</sheetData>' + (sh.filter ? '<autoFilter ref="A1:' + col(sh.rows[0].length - 1) + sh.rows.length + '"/>' : '') + '</worksheet>';
    return x;
  };
  C.xlsx = function (sheets) {
    var files = [];
    files.push({ name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' });
    files.push({ name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
    files.push({ name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + xe(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>' });
    files.push({ name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' });
    /* styles: 0 default, 1 header, 2 wrapped body, 3 bold, 4 input (blue font), 5 formula (grey fill) */
    files.push({ name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF004FAC"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF000140"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F7FB"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>' });
    sheets.forEach(function (s, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: C.sheetXml(s) }); });
    return C.zip(files);
  };

  /* The workbook: README, IRO register with live formulas, Methodology & Assumptions, Open items, Sources. */
  C.workbook = function (state, data, today) {
    var rows = C.evaluate(state, data), reg = C.registerRows(rows), note = C.note(state, data, today), MS = "'Methodology & Assumptions'!";
    var B = function (v) { return { v: v, s: 3 }; }, IN = function (v) { return v === '' ? '' : { v: v, s: 4 }; };
    var negSev = state.agg === 'max' ? 'MAX(I#:K#)' : state.agg === 'avg' ? 'AVERAGE(I#:K#)' : 'IF(MAX(I#:K#)=5,5,AVERAGE(I#:K#))';
    var posSev = state.agg === 'max' ? 'MAX(I#:J#)' : 'AVERAGE(I#:J#)';
    var regRows = [C.REG_HEAD].concat(reg.map(function (r, i) {
      var n = i + 2, F = function (f, v) { return { f: f.replace(/#/g, n), v: v, s: 5 }; }, out = r.slice();
      [3, 4, 5, 6, 7, 8, 9, 10, 11, 15, 16, 17, 20, 22, 23, 24].forEach(function (k) { out[k] = IN(out[k]); });
      out[12] = F('IF(RIGHT(E#,8)="negative",IF(COUNT(I#:K#)<3,"",ROUND(' + negSev + ',2)),IF(COUNT(I#:J#)<2,"",ROUND(' + posSev + ',2)))', r[12]);
      out[13] = F('IF(M#="","",IF(LEFT(E#,6)="Actual",M#,IF(AND(RIGHT(E#,8)="negative",F#="Yes"),M#,IF(L#="","",ROUND(SQRT(M#*L#),2)))))', r[13]);
      out[14] = F('IF(N#="","Not assessed",IF(N#>=' + MS + '$B$4,"Yes","No"))', r[14]);
      out[18] = F('IF(COUNT(Q#:R#)<2,"",ROUND(SQRT(Q#*R#),2))', r[18]);
      out[19] = F('IF(S#="","Not assessed",IF(S#>=' + MS + '$B$5,"Yes","No"))', r[19]);
      out[21] = F('IF(U#<>"",U#,IF(OR(O#="Yes",T#="Yes"),"Material",IF(AND(O#="No",T#="No"),"Not material",IF(AND(O#="Not assessed",T#="Not assessed"),"Not scored","Incomplete"))))', r[21]);
      return out;
    }));
    var c = C.counts(rows), last = reg.length + 1;
    var readme = [[B('Double materiality assessment: first draft')], ['Prepared with the Novisto Double Materiality Starter on ' + C.fmtDate(today) + '.'],
      ['Organisation: ' + (state.org || 'not recorded') + '. Reporting period: ' + (state.period || 'not recorded') + '. Prepared by: ' + (state.who || 'not recorded') + '.'], [''],
      [B('Status')], ['DRAFT. This workbook starts a double materiality assessment. It does not finish one. See the Open items tab.'],
      [{ f: '"Matters concluded material: "&COUNTIF(\'IRO register\'!V2:V' + last + ',"Material")&" of "&COUNTA(\'IRO register\'!A2:A' + last + ')', v: 'Matters concluded material: ' + c.material + ' of ' + c.total, s: 5 }], [''],
      [B('How to use this workbook')], ['IRO register: one row per matter. Blue cells are inputs you can change. Shaded cells are formulas that recalculate from the inputs and from the thresholds on the Methodology & Assumptions tab.'],
      ['Methodology & Assumptions: scales, scoring rules, thresholds and time horizons, with the full methodology note.'], ['Open items: stakeholder input and other work still needed before the assessment can be relied on.'], ['Sources: the standards and guidance behind the method.'], [''],
      [B('Important')], [C.LEGAL]];
    var meth = [[B('Setting'), B('Value'), B('Notes')], ['Standard applied', data.standard.name, data.standard.citation], ['Sector seed', (C.sector(state, data) || { name: 'None selected' }).name, 'Seeds are starting hypotheses, not evidence.'],
      ['Impact materiality threshold', IN(state.th.i), 'Impact score at or above this value is material. Change it and the register recalculates.'],
      ['Financial materiality threshold', IN(state.th.f), 'Financial score at or above this value is material.'],
      ['Severity aggregation', C.AGG[state.agg], 'Fixed in the register formulas at export.'],
      ['Short term', state.hz.s, 'ESRS 1 paragraph 79(a)'], ['Medium term', state.hz.m, 'ESRS 1 paragraph 79(b)'], ['Long term', state.hz.l, 'ESRS 1 paragraph 79(c)'],
      ['Financial magnitude anchor', state.mag || 'Not recorded', 'How the 1 to 5 magnitude bands relate to your own financial thresholds.'], ['']];
    ['scale', 'scope', 'irremediability', 'likelihood', 'magnitude'].forEach(function (k) {
      meth.push([B('Scale: ' + k), B('Label'), B('Meaning')]);
      data.scales[k].forEach(function (x) { meth.push([x.score, x.label, x.description]); });
      meth.push(['']);
    });
    meth.push([B('Methodology note')]);
    note.forEach(function (s) { meth.push([B(s.h)]); s.lines.forEach(function (l) { meth.push(['', l]); }); });
    var open = [['Ref', 'Matter', 'Conclusion', 'Stakeholder input still to gather', 'Evidence recorded?', 'Rationale recorded?']].concat(rows.map(function (r) { return [r.mt.code, r.mt.topicName + ': ' + r.mt.name, C.STATUS[r.v.status], r.m.st, r.m.ev ? 'Yes' : 'No', r.m.ra ? 'Yes' : 'No']; }));
    open.push(['']); note[8].lines.forEach(function (l) { if (l.charAt(0) === '-') open.push(['', l.replace(/^- /, '')]); });
    var src = [['Group', 'Source', 'Link', 'Why it is here']].concat(data.sources.map(function (s) { return [s.group, s.title, s.url, s.note]; }));
    src.push(['']); src.push(['', 'Standards text last checked: ' + C.fmtDate(data.meta.rulesLastChecked)]);
    return C.xlsx([
      { name: 'README', rows: readme, widths: [120] },
      { name: 'IRO register', rows: regRows, widths: [7, 20, 34, 40, 16, 10, 18, 14, 8, 8, 11, 10, 9, 9, 11, 12, 10, 10, 9, 11, 12, 13, 44, 34, 34, 18], header: true, freeze: true, filter: true },
      { name: 'Methodology & Assumptions', rows: meth, widths: [34, 60, 70] },
      { name: 'Open items', rows: open, widths: [7, 60, 14, 50, 12, 12], header: true, freeze: true },
      { name: 'Sources', rows: src, widths: [20, 70, 60, 70], header: true }
    ]);
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = C; else g.DMACore = C;
})(typeof globalThis !== 'undefined' ? globalThis : this);
