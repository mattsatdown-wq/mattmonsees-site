/* ---------- Year over year (Search Console + GA4) ----------
   Lead data starts in FY27, so YoY covers search and traffic only.
   Sources: gsc_daily (site totals, Search Console keeps 16 months: data from 4 Aug 2025), calc_gsc_pages + calc_gsc_pages_fy26 (pages),
   FY26_TARGETS (target keywords, Aug 2025 to Mar 2026; in this demo it comes from the synthetic dataset),
   ga4_channels (sessions, last 24 months). */
const FY26_TARGETS = (window.DEMO && window.DEMO.fy26Targets) || [];
const yoyMo = mo => nextMonth(mo, -12);
const yoyPct = (a, b) => { if (a == null || b == null) return '–'; if (!b) return a ? '<span class="up">new</span>' : '–'; const d = (a - b) / b, r = Math.round(d * 100); return r === 0 ? '<span>0%</span>' : `<span class="${r > 0 ? 'up' : 'dn'}">${r > 0 ? '+' : ''}${r}%</span>`; };
const yoyPos = (a, b) => a && b ? `<span class="${a <= b ? 'up' : 'dn'}">${a <= b ? '▲' : '▼'} ${Math.abs(b - a).toFixed(1)}</span>` : '–';
/* Daily site totals for a month against the same calendar days a year earlier, only days present in both years. Removed impression spikes come out of both years. */
function yoyDaily(mo) {
  if (!ok('sh_gsc_daily')) return null;
  const R = {}; (S.d.sh_gsc_daily || []).forEach(r => { const d = D(r.date); if (d) R[d] = { cl: num(r.clicks), im: num(r.impressions), pos: num(r.position) }; });
  const AN = V.seo && V.seo.anom ? V.seo.anom() : [], ex = {}; if (!S.seoRaw) AN.forEach(a => { if (anomOn('seo', a.d)) ex[a.d] = a.ex; });
  const cur = { cl: 0, im: 0, pw: 0 }, prv = { cl: 0, im: 0, pw: 0 }; let days = 0, first = '', last = '';
  Object.keys(R).filter(d => d.slice(0, 7) === mo).sort().forEach(d => { const p = yoyMo(d.slice(0, 7)) + d.slice(7); if (!R[p]) return; days++; first = first || d; last = d;
    [[cur, d], [prv, p]].forEach(([o, k]) => { const x = R[k], im = Math.max(0, x.im - (ex[k] || 0)); o.cl += x.cl; o.im += im; o.pw += x.pos * x.im; o.rim = (o.rim || 0) + x.im; }); });
  if (!days) return null;
  const fin = o => ({ cl: o.cl, im: o.im, pos: o.rim ? o.pw / o.rim : null });
  const dim = new Date(Date.UTC(+mo.slice(0, 4), +mo.slice(5, 7), 0)).getUTCDate();
  return { cur: fin(cur), prv: fin(prv), days, full: days === dim, first, last };
}
function yoyGa4() {
  if (!ok('sh_ga4_channels')) return [];
  return (S.d.sh_ga4_channels || []).map(r => ({ m: rowMonth(r), ch: String(pick(r, 'channel_group', 'session_default_channel_group', 'channel')).toLowerCase(), s: num(r.sessions), e: num(pick(r, 'engaged_sessions')) })).filter(r => r.m);
}
const yoyGaM = (G, re, mo) => { const v = G.filter(x => x.m === mo && re.test(x.ch)); return v.length ? { s: sum(v, x => x.s), e: sum(v, x => x.e) } : null; };
function yoySeoSec() {
  if (!ok('sh_gsc_daily')) return '';
  const m = S.month, ms = fyMonths().filter(mo => mo <= m), G = yoyGa4(), cm = curMonth();
  const rows = ms.map(mo => { const y = yoyDaily(mo), ga = yoyGaM(G, /organic search/, mo), gp = yoyGaM(G, /organic search/, yoyMo(mo)); return { mo, y, ga, gp }; });
  const note = r => !r.y ? '<span class="pill m" title="Search Console keeps 16 months of data; the oldest day available was 4 Aug 2025">no prior-year data</span>' : r.y.full ? '' : `<span class="pill m" title="Compared on the same calendar days in both years">${esc(r.y.first.slice(8))}–${esc(r.y.last.slice(8))} only</span>`;
  const cols = [{ l: 'Month', raw: 1, f: r => mLabel(r.mo) + (r.mo === cm ? ' (MTD)' : '') + ' ' + note(r) },
    { l: 'Clicks', n: 1, f: r => r.y ? fi(r.y.cur.cl) : '–' }, { l: 'Last year', n: 1, f: r => r.y ? fi(r.y.prv.cl) : '–' }, { l: 'YoY', n: 1, raw: 1, f: r => r.y ? yoyPct(r.y.cur.cl, r.y.prv.cl) : '–' },
    { l: 'Impressions', n: 1, f: r => r.y ? fi(r.y.cur.im) : '–', cls: () => 'grpstart' }, { l: 'Last year', n: 1, f: r => r.y ? fi(r.y.prv.im) : '–' }, { l: 'YoY', n: 1, raw: 1, f: r => r.y ? yoyPct(r.y.cur.im, r.y.prv.im) : '–' },
    { l: 'Avg position', n: 1, f: r => r.y && r.y.cur.pos ? r.y.cur.pos.toFixed(1) : '–', cls: () => 'grpstart' }, { l: 'Last year', n: 1, f: r => r.y && r.y.prv.pos ? r.y.prv.pos.toFixed(1) : '–' }, { l: 'Change', n: 1, raw: 1, t: 'Up = better rank', f: r => r.y ? yoyPos(r.y.cur.pos, r.y.prv.pos) : '–' },
    { l: 'GA4 organic sessions', n: 1, f: r => r.ga ? fi(r.ga.s) : '–', cls: () => 'grpstart' }, { l: 'Last year', n: 1, f: r => r.gp ? fi(r.gp.s) : '–' }, { l: 'YoY', n: 1, raw: 1, f: r => r.mo === cm ? '<span class="small" title="Current month to date against a full month">MTD</span>' : r.ga && r.gp ? yoyPct(r.ga.s, r.gp.s) : '–' }];
  const done = rows.filter(r => r.y && r.mo < cm), sc = k => sum(done, r => r.y.cur[k]), sp = k => sum(done, r => r.y.prv[k]);
  const sum1 = done.length ? `Across ${fi(done.length)} completed month${done.length > 1 ? 's' : ''} with prior-year data: clicks ${yoyPct(sc('cl'), sp('cl'))}, impressions ${yoyPct(sc('im'), sp('im'))} year over year.` : '';
  return sec('Year over year: search', ['sheet'], `Site totals from Search Console (<code>gsc_daily</code>), compared day for day with the same dates a year earlier, so a partial month is compared with the same partial month. Search Console only keeps 16 months, and the oldest day still available when this was set up was 4 Aug 2025, so April to July have no prior-year figures; from August on every month has one. Impression spikes removed on the <a href="#anomalies" data-tab="anomalies">Anomalies</a> page come out of both years. Brand vs non-brand is not split for last year (the query import never kept that history). GA4 organic sessions come from <code>ga4_channels</code> (last 24 months); the current month is month to date against a full month, so its YoY is not shown. Leads have no YoY: the Lead object started this fiscal year. ${sum1}`, tbl(cols, rows, { nosort: 1, groups: [['', 1], ['Search Console clicks', 3], ['Impressions', 3], ['Position', 3], ['GA4', 3]] }));
}
/* Target keywords: last year's month from FY26_TARGETS (Aug–Mar), this year's from the weekly rows. */
function yoyKw(kw, mo) { const q = kwClean(kw), pm = yoyMo(mo); if (pm < '2025-08' || pm > '2026-03') return null; const r = FY26_TARGETS.find(x => x[0] === pm && x[1] === q); return r ? { cl: r[2], im: r[3], pos: r[4] } : { cl: 0, im: 0, pos: null }; }
const yoyKwAvail = mo => { const pm = yoyMo(mo); return pm >= '2025-08' && pm <= '2026-03'; };
/* Content groups: last year's month from calc_gsc_pages_fy26. */
function yoyPagesPrev(mo) { if (!ok('sh_gsc_pages_fy26')) return null; const pm = yoyMo(mo); const R = (S.d.sh_gsc_pages_fy26 || []).filter(r => String(r.month || '').slice(0, 7) === pm); return R.length ? R : null; }
function yoyWebSec() {
  const G = yoyGa4(); if (!G.length) return '';
  const m = S.month, ms = fyMonths().filter(mo => mo <= m), cm = curMonth(), re = /^direct$/;
  const L = leads().filter(l => WEB_CH.includes(l.ch));
  const rows = ms.map(mo => ({ mo, c: yoyGaM(G, re, mo), p: yoyGaM(G, re, yoyMo(mo)), n: L.filter(l => l.m === mo).length }));
  const er = x => x && x.s ? (x.e / x.s * 100).toFixed(0) + '%' : '–';
  const cols = [{ l: 'Month', raw: 1, f: r => mLabel(r.mo) + (r.mo === cm ? ' (MTD)' : '') }, { l: 'Direct sessions', n: 1, f: r => r.c ? fi(r.c.s) : '–' }, { l: 'Last year', n: 1, f: r => r.p ? fi(r.p.s) : '–' }, { l: 'YoY', n: 1, raw: 1, f: r => r.mo === cm ? '<span class="small" title="Month to date against a full month">MTD</span>' : r.c && r.p ? yoyPct(r.c.s, r.p.s) : '–' },
    { l: 'Engaged sessions', n: 1, f: r => r.c ? fi(r.c.e) : '–', cls: () => 'grpstart' }, { l: 'Last year', n: 1, f: r => r.p ? fi(r.p.e) : '–' }, { l: 'YoY', n: 1, raw: 1, f: r => r.mo === cm ? '<span class="small">MTD</span>' : r.c && r.p ? yoyPct(r.c.e, r.p.e) : '–' },
    { l: 'Engagement rate', n: 1, f: r => er(r.c), cls: () => 'grpstart' }, { l: 'Last year', n: 1, f: r => er(r.p) }, { l: 'Direct / unknown MQL', n: 1, t: 'No prior-year figure: the Lead object started this fiscal year', f: r => fi(r.n), cls: () => 'grpstart' }];
  return sec('Year over year: direct traffic', 'sheet', 'GA4 sessions with default channel group Direct, from <code>ga4_channels</code> (the import keeps the last 24 months). Engaged sessions are GA4\'s count of sessions that lasted over 10 seconds, had a key event, or had 2+ page views; the engagement rate helps separate real visitors from bot-like direct hits. The current month is month to date, so its YoY is left out. Leads have no prior year: the Lead object started this fiscal year.', tbl(cols, rows, { nosort: 1, groups: [['', 1], ['Sessions', 3], ['Engaged sessions', 3], ['', 3]] }));
}
