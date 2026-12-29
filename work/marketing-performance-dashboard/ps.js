/* ---------- Paid social: LinkedIn delivery, cost and influence from Fibbler, joined to HubSpot leads by ad set ---------- */
const FIB = 'Fibbler MCP Server', LI_ACC = 'demo';
async function fibCall(tool, input) {
  if (!S.cap.mcp) throw { code: 'no_mcp', message: 'Connector access is not available in this view.' };
  const r = await S.cap.mcp.callTool(FIB, tool, input, { cache: { staleTime: 60 * 60e3, gcTime: 24 * 3600e3, refresh: (S._freshUntil || 0) > Date.now() } });
  let p = r.payload !== undefined ? r.payload : r.content;
  if (p && Array.isArray(p.content)) p = p.content;
  if (Array.isArray(p)) p = p.map(c => (c && c.text) || '').join('\n');
  if (typeof p === 'string') { const i = p.indexOf('{'), j = p.lastIndexOf('}'); try { p = JSON.parse(p.slice(i, j + 1)); } catch { throw { code: 'parse', message: 'Fibbler sent an answer this page could not read.' }; } }
  return p || {};
}
const fibN = v => { const n = +v; return isFinite(n) ? n : 0; };
/* Monthly LinkedIn spend, delivery and influenced pipeline for the fiscal year */
DS.fibTrend = { label: 'LinkedIn Ads by month (Fibbler)', src: 'Fibbler', srv: FIB, mode: 'live', async load() {
  const n = Math.max(1, Math.min(24, fyMonths().filter(m => m < curMonth()).length));
  const p = await fibCall('get_trend_data', { months: n });
  const out = {}; (p.adMetrics || []).forEach(r => out[r.month] = { ...r }); (p.pipelineTrend || []).forEach(r => { out[r.month] = { ...(out[r.month] || { month: r.month }), pipe: r }; });
  return out;
} };
/* One month's ad sets, account insights and job titles, loaded when the month is viewed */
const fibKey = m => { const k = 'fib_' + m; if (!DS[k]) DS[k] = { label: 'LinkedIn Ads ' + mLabel(m) + ' (Fibbler)', src: 'Fibbler', srv: FIB, mode: 'live', async load() {
  const per = { time_period: 'custom', start_month: m, end_month: m };
  const [ins, cp, ti] = await Promise.all([fibCall('get_company_insights', per), fibCall('get_campaign_performance', { ...per, limit: 60, sort_by: 'spend' }), fibCall('get_audience_titles', { start_month: m, end_month: m, title_limit: 25, scope: 'total' }).catch(e => ({ _err: e }))]);
  return { ins, cp, ti };
} }; return k; };
/* Which LinkedIn ad set (hsa_grp) each paid social lead came from: the tracked URL whose utm_campaign matches the lead's drill-down 2 */
DS.psUrls = { label: 'Paid social lead ad sets (HubSpot tracking URLs)', src: 'HubSpot', mode: 'live', async load() {
  const rows = await hsql(`SELECT hs_object_id, latest_channel__drill_down_2, CONTACT.hs_analytics_last_url, CONTACT.hs_analytics_first_url FROM LEAD WHERE hs_createdate >= '${FY.start}' AND channel = 'Inbound - Paid Social' LIMIT 3000`);
  const qp = u => { const o = {}; String(u || '').replace(/&amp;/g, '&').split(/[?&#]/).slice(1).forEach(kv => { const [k, v] = kv.split('='); if (k) { try { o[k.toLowerCase()] = decodeURIComponent((v || '').replace(/\+/g, ' ')); } catch { o[k.toLowerCase()] = v || ''; } } }); return o; };
  const byLead = {}, name2grp = {};
  rows.forEach(r => { const d2 = String(r.latest_channel__drill_down_2 || '').toLowerCase().trim(); const us = [r.hs_analytics_last_url, r.hs_analytics_first_url].map(qp).filter(q => q.hsa_grp);
    let hit = us.find(q => d2 && String(q.utm_campaign || '').toLowerCase().trim() === d2); if (!hit && !d2) hit = us[0];
    if (hit) { byLead[r.hs_object_id] = { grp: hit.hsa_grp, ad: hit.hsa_ad || '' }; if (d2) name2grp[d2] = hit.hsa_grp; } });
  return { byLead, name2grp, n: rows.length };
} };
MODE_NOTE.fib = 'Read live from Fibbler with your own Fibbler connector, cached for an hour (Refresh data reloads it). Fibbler reads LinkedIn Campaign Manager and HubSpot deals.';
V.paidsocial.deps.push('fibTrend', 'psUrls');
V.overview.deps.push('fibTrend');
{ const _eh = errHelp; errHelp = function (k) { const ds = DS[k] || {}; if (ds.srv !== FIB) return _eh(k); const s = S.st[k] || {}; const m = { server_not_connected: 'Fibbler is not connected for you. Add the Fibbler connector in claude.ai Settings → Connectors, then press Retry. HubSpot numbers on this tab still work without it.', needs_reauth: 'Reconnect Fibbler in claude.ai Settings → Connectors, then press Retry.', not_in_manifest: 'Fibbler is turned off for this page. Allow it in the page\'s connector settings, then press Retry.', no_mcp: 'Connector access is not available in this view.' }; return m[s.code] || (s.msg ? 'Fibbler returned an error: ' + String(s.msg).slice(0, 260) : 'Could not load.'); }; }
/* LinkedIn spend for cost tables everywhere: the li_ads sheet when it has rows, else Fibbler's monthly billed spend */
{ const _as = adSpendM; adSpendM = (ch, m) => { const v = _as(ch, m); if (v != null || ch !== 'paid_social' || !ok('fibTrend')) return v; const r = S.d.fibTrend[m]; return r && r.spend != null ? fibN(r.spend) : null; }; }

/* Paid social leads in a month, every region (Fibbler spend has no region split), with their ad set */
function psLeads(m) {
  const map = ok('psUrls') ? S.d.psUrls : { byLead: {}, name2grp: {} };
  return (S.d.leadsAll || []).filter(l => !l.excluded && l.ch === 'paid_social' && (!m || l.m === m)).map(l => { const x = map.byLead[l.id]; const grp = x ? x.grp : map.name2grp[String(l.d2 || '').toLowerCase().trim()] || ''; return Object.assign(l, { grp, adId: x ? x.ad : '' }); });
}
const psAgg = L => { const c = L.filter(l => !isUnworkable(l)); const dl = [...new Set(c.flatMap(l => l.deals))].map(id => dealById().get(id)).filter(Boolean); return { resp: L.length, mql: c.length, unw: L.length - c.length, nw: L.filter(l => l.isNew).length, sql: c.filter(isSQL).length, deal: c.filter(l => l.deals.length).length, qual: c.filter(leadQual).length, won: dl.filter(isWon).length }; };
const cpx = (s, n) => n && s ? money(s / n) : '–';
const psCM = id => id ? `https://www.linkedin.com/campaignmanager/accounts/${LI_ACC}/campaigns/${encodeURIComponent(id)}` : '';
const psFmt = f => String(f || '').replace(/^SPONSORED UPDATE NATIVE /i, '').replace(/ AD$/i, '').toLowerCase().replace(/^./, c => c.toUpperCase());
const PS_FIB_T = 'From Fibbler, read live from LinkedIn Campaign Manager. Spend is what LinkedIn billed in the month, in US$. All regions: LinkedIn spend has no region split.';
const PS_INF_T = 'Fibbler influence: a deal counts when someone at the company engaged with a paid LinkedIn ad in the 6 months before the deal was created. Company level, any channel the deal came from, so it overlaps with other channels and is correlation, not proof.';

/* Ad set rows: Fibbler ad sets plus any ad set that produced HubSpot leads in the month without spend */
function psAdSets(m, f) {
  const L = psLeads(m), by = {}; L.forEach(l => { const k = l.grp || '?'; (by[k] = by[k] || []).push(l); });
  const camps = (f && f.cp && f.cp.campaigns) || [], seen = new Set();
  const rows = camps.map(c => { seen.add(String(c.id)); const a = psAgg(by[String(c.id)] || []); return { id: String(c.id), name: c.name, fmt: psFmt(c.format), aud: c.audience || '', tla: c.isTLA, spend: fibN(c.spend), imp: fibN(c.impressions), clk: fibN(c.clicks), eng: fibN(c.engagements), reach: fibN(c.companiesReached), cEng: c.companiesEngaged, cPipe: c.companiesCameIntoPipeline, infl: c.influencedPipeline, nc: c.notCounted, ...a }; });
  Object.entries(by).forEach(([k, ls]) => { if (seen.has(k)) return; const a = psAgg(ls); rows.push({ id: k === '?' ? '' : k, name: k === '?' ? '(ad set not identified)' : ls.map(l => l.d2).find(Boolean) || ('Ad set ' + k), fmt: '', aud: '', spend: 0, imp: 0, clk: 0, eng: 0, reach: 0, cEng: null, cPipe: null, infl: null, noSpend: true, ...a }); });
  return rows;
}
/* Areas of improvement: rule-based flags for the month */
function psFlags(m, f, rows) {
  const out = [], tot = sum(rows, r => r.spend), resp = sum(rows, r => r.resp), avg = resp ? tot / resp : null;
  rows.filter(r => r.spend >= 500 && !r.resp && !r.cPipe && !r.nc).forEach(r => out.push(['No measurable return', `<b>${esc(r.name)}</b> spent ${money(r.spend)} with no HubSpot responses and no companies that came into the pipeline.`]));
  if (avg) rows.filter(r => r.spend >= 300 && r.resp && r.spend / r.resp >= 2 * avg).forEach(r => out.push(['High cost per response', `<b>${esc(r.name)}</b>: ${money(r.spend / r.resp)} per response, ${(r.spend / r.resp / avg).toFixed(1)}× the account's ${money(avg)}.`]));
  rows.filter(r => r.noSpend && r.id && r.resp).forEach(r => out.push(['Responses without spend this month', `<b>${esc(r.name)}</b> (ad set ${esc(r.id)}) has ${fi(r.resp)} response${r.resp > 1 ? 's' : ''} in HubSpot but no LinkedIn spend in ${esc(mLabel(m))}. Usually a renamed or paused ad set whose lead form is still being filled, or a delayed sync. Check it in Campaign Manager.`]));
  const t = f && f.ti && !f.ti._err && ((f.ti.total && (f.ti.total.titles || f.ti.total)) || f.ti.titles);
  const T = Array.isArray(t) ? t : []; const ti = sum(T, x => fibN(x.impressions)), te = sum(T, x => fibN(x.engagements)), ar = ti ? te / ti : 0;
  if (ar) { T.filter(x => fibN(x.impressions) >= Math.max(2000, ti * 0.04)).forEach(x => { const r = fibN(x.engagements) / fibN(x.impressions); const nm = esc(x.title || x.jobTitle || x.name || ''); if (r <= ar / 2) out.push(['Title not responding', `<b>${nm}</b> took ${pct(fibN(x.impressions), ti)} of impressions with an engagement rate of ${(r * 100).toFixed(1)}% vs ${(ar * 100).toFixed(1)}% across the top titles.`]); else if (r >= ar * 2) out.push(['Title over-responding', `<b>${nm}</b> engages at ${(r * 100).toFixed(1)}%, ${(r / ar).toFixed(1)}× the top-title average. Worth more of the budget if it fits the buyer.`]); }); }
  return out;
}
const psTitles = f => { const t = f && f.ti && !f.ti._err && ((f.ti.total && (f.ti.total.titles || f.ti.total)) || f.ti.titles); return Array.isArray(t) ? t : []; };

V.paidsocial.sub = 'LinkedIn Ads. Spend, delivery and company influence from Fibbler (read live from LinkedIn); responses, MQL and deals from HubSpot, joined by LinkedIn ad set.';
{ const _r = V.paidsocial.render; V.paidsocial.render = function () {
  const g = gate(['leads', 'deals']); if (g) return g;
  const m = S.month, k = fibKey(m); need([k]);
  let h = _r.call(this);
  /* the old sheet placeholder section is replaced below */
  h = h.replace(/<section class="sec"><h2>LinkedIn Ads delivery and cost[\s\S]*?<\/section>/, '');
  const fOK = ok(k), f = fOK ? S.d[k] : null, tr = ok('fibTrend') ? S.d.fibTrend : null;
  const L = psLeads(m), a = psAgg(L), sp = f ? fibN(f.cp && f.cp.totals && f.cp.totals.spend) || fibN(f.ins && f.ins.adSpend && f.ins.adSpend.value) : null;
  const T = f && f.cp && f.cp.totals || {}, ins = f && f.ins || {}, tn = ins.threeNumbers || {};
  const prev = tr && tr[nextMonth(m, -1)], cur = tr && tr[m];
  const sparkOf = fn => tr ? spMonths().map(mo => tr[mo] ? fn(tr[mo]) : 0) : null;
  const ip = ins.influencedPipeline || {};
  let top = '';
  if (f) {
    top = `<div class="tiles">${tile('Spend ' + mLabel(m), money(sp), prev ? 'vs ' + money(fibN(prev.spend)) + ' in ' + mLabel(nextMonth(m, -1)) + (cur && cur.isPartial ? ' (month in progress)' : '') : '', sparkOf(r => fibN(r.spend)), PS_FIB_T)}${tile('Responses', fi(a.resp), 'cost per response ' + cpx(sp, a.resp) + ' · ' + pct(a.nw, a.resp, 1) + ' new contacts', null, 'Every paid social lead in HubSpot created in the month, Unworkable included, all regions. New contacts = the contact was created within a day of the lead.')}${tile('MQL (counted)', fi(a.mql), 'cost per MQL ' + cpx(sp, a.mql) + ' · ' + fi(a.unw) + ' unworkable', null, 'Responses less Unworkable (Unworkable = ' + UNW_T + ')')}${tile('SQL from these leads', fi(a.sql), 'cost per SQL ' + cpx(sp, a.sql), null, 'Leads created in the month that reached SQL or have a deal, so far. Cohort view: it grows as the month\'s leads progress.')}</div>`
      + `<div class="tiles">${tile('Impressions', fi(fibN(T.impressions)), 'CPM ' + cpx(sp * 1000, fibN(T.impressions)), sparkOf(r => fibN(r.impressions)), 'LinkedIn\'s delivered impressions. Fibbler treats them as a floor when LinkedIn\'s report has not caught up.')}${tile('Engagements', fi(fibN(T.engagements)), 'cost per engagement ' + cpx(sp, fibN(T.engagements)), sparkOf(r => fibN(r.engagements)), 'LinkedIn\'s engagement count: clicks on the ad plus reactions, comments, shares and follows. Message ads count opens, so their rate runs above 100%.')}${tile('Companies reached · engaged', fi(fibN((tn.companiesReached || {}).value)) + ' · ' + fi(fibN((tn.companiesEngaged || {}).value)), esc(((tn.companiesReached || {}).trend || {}).line || ''), sparkOf(r => fibN(r.companiesEngaged)), 'Fibbler: companies the paid ads reached and engaged, each counted once. Spark shows companies engaged by month.')}${tile('Influenced pipeline', money(fibN(ip.value)), fi(fibN((tn.companiesCameIntoPipeline || {}).value)) + ' companies came into the pipeline', sparkOf(r => fibN(r.pipe && r.pipe.influencedPipeline)), PS_INF_T + ' ' + ((ins.cameIntoPipeline || {}).sentence || ''))}</div>`;
  } else top = gate([k], 'LinkedIn spend and delivery');
  /* monthly table: Fibbler delivery and spend beside HubSpot responses */
  const ms = fyMonths().filter(mo => mo <= S.month);
  const monthly = tr ? tbl([{ l: 'Month', f: r => mLabel(r.m) + (r.t.isPartial ? ' (to date)' : '') }, { l: 'Spend', n: 1, f: r => money(fibN(r.t.spend)) }, { l: 'Impr.', n: 1, f: r => fi(fibN(r.t.impressions)) }, { l: 'CPM', n: 1, f: r => cpx(fibN(r.t.spend) * 1000, fibN(r.t.impressions)) }, { l: 'Engage­ments', n: 1, f: r => fi(fibN(r.t.engagements)) }, { l: 'Companies engaged', n: 1, f: r => fi(fibN(r.t.companiesEngaged)) },
    { l: 'Responses', n: 1, f: r => fi(r.a.resp) }, { l: 'Cost / response', n: 1, f: r => cpx(fibN(r.t.spend), r.a.resp) }, { l: 'MQL', n: 1, f: r => fi(r.a.mql) }, { l: 'Cost / MQL', n: 1, f: r => cpx(fibN(r.t.spend), r.a.mql) }, { l: 'SQL', n: 1, f: r => fi(r.a.sql) }, { l: 'Cost / SQL', n: 1, f: r => cpx(fibN(r.t.spend), r.a.sql) },
    { l: 'Companies into pipeline', n: 1, f: r => fi(fibN(r.t.pipe && r.t.pipe.companiesCameIntoPipeline)) }, { l: 'Influenced pipeline', n: 1, f: r => money(fibN(r.t.pipe && r.t.pipe.influencedPipeline)) }],
    ms.filter(mo => tr[mo]).map(mo => ({ m: mo, t: tr[mo], a: psAgg(psLeads(mo)) })), { groups: [['', 1], ['LinkedIn (Fibbler)', 5], ['HubSpot leads by lead month', 6], ['Fibbler influence', 2]] }) : gate(['fibTrend'], 'LinkedIn spend by month');
  let s = sec('LinkedIn cost and delivery, ' + mLabel(m), ['fib', 'live'], 'Spend and delivery from Fibbler; responses, MQL and SQL from HubSpot. Both sides cover every region, so the region filter does not apply to this block.', top);
  s += sec('LinkedIn by month, FYTD', ['fib', 'live'], 'Cost per response, MQL and SQL divide the month\'s LinkedIn spend by HubSpot paid social leads created that month. SQL is a cohort count and keeps growing for recent months. Influenced pipeline is Fibbler\'s company-level measure and is not additive across months or channels. All regions.', monthly);
  /* ad set detail */
  if (f) {
    const rows = psAdSets(m, f), tot = sum(rows, r => r.spend);
    const flags = psFlags(m, f, rows);
    s += sec('Areas of improvement, ' + mLabel(m), ['fib', 'live'], 'Rule-based flags, not judgements: no measurable return (US$500+ spent, no HubSpot responses and no companies into the pipeline); cost per response at least 2× the account average (US$300+ spent); HubSpot responses from an ad set with no spend this month; job titles with 4%+ of impressions that engage at half or double the top-title rate.', flags.length ? '<ul class="flags" style="margin:0;padding-left:18px">' + flags.map(([t, x]) => `<li style="margin:4px 0"><span class="pill ${/over-resp/i.test(t) ? 'g' : 'm'}">${esc(t)}</span> ${x}</li>`).join('') + '</ul>' : '<div class="ph">Nothing flagged this month.</div>');
    s += sec('By ad set, ' + mLabel(m), ['fib', 'live'], 'One row per LinkedIn ad set (LinkedIn\'s "campaign"). HubSpot leads are matched to the ad set through the hsa_grp code on the tracked LinkedIn URL whose utm_campaign matches the lead\'s campaign. Fibbler\'s influence columns overlap: a deal counts under every ad set its company engaged with, so they do not add up. All regions.',
      tbl([{ l: 'Ad set', raw: 1, f: r => (r.id && !r.noSpend ? `<a href="${psCM(r.id)}" target="_blank" rel="noopener">${esc(r.name)}</a>` : esc(r.name)) + (r.noSpend ? ' <span class="pill m">no spend</span>' : '') + (r.nc ? ' <span class="pill m" title="Fibbler does not count follower, text or spotlight ads toward influence">not counted</span>' : '') }, { l: 'Format', f: r => r.fmt + (r.tla ? ' (thought leader)' : '') + (r.aud === 'retargeting' ? ' · retarget' : '') },
        { l: 'Spend', n: 1, f: r => money(r.spend) }, { l: 'Share', n: 1, f: r => pct(r.spend, tot) }, { l: 'Impr.', n: 1, f: r => fi(r.imp) }, { l: 'Engage­ments', n: 1, f: r => fi(r.eng) },
        { l: 'Responses', n: 1, f: r => fi(r.resp) }, { l: 'Cost / response', n: 1, f: r => cpx(r.spend, r.resp) }, { l: 'MQL', n: 1, f: r => fi(r.mql) }, { l: 'Cost / MQL', n: 1, f: r => cpx(r.spend, r.mql) }, { l: 'SQL', n: 1, f: r => fi(r.sql) },
        { l: 'Companies engaged', n: 1, f: r => r.cEng == null ? '–' : fi(r.cEng) }, { l: 'Into pipeline', n: 1, f: r => r.cPipe == null ? '–' : fi(r.cPipe) }, { l: 'Influenced pipeline', n: 1, f: r => r.infl == null ? '–' : money(r.infl) }],
        rows.sort((x, y) => y.spend - x.spend || y.resp - x.resp), { groups: [['', 2], ['LinkedIn (Fibbler)', 4], ['HubSpot leads', 5], ['Fibbler influence', 3]] }));
    /* job titles */
    const TT = psTitles(f);
    s += sec('Job titles reached, ' + mLabel(m), 'fib', 'Who the paid ads were shown to and how each title responded, from LinkedIn\'s own reporting via Fibbler. Top 25 titles by impressions. Engagements include clicks and social actions; CTR is clicks only.',
      TT.length ? tbl([{ l: 'Job title', f: r => r.title || r.jobTitle || r.name || '' }, { l: 'Impr.', n: 1, f: r => fi(fibN(r.impressions)) }, { l: 'Share', n: 1, f: r => pct(fibN(r.impressions), sum(TT, x => fibN(x.impressions))) }, { l: 'Clicks', n: 1, f: r => fi(fibN(r.clicks)) }, { l: 'CTR', n: 1, f: r => r.ctrPercent != null ? (+r.ctrPercent).toFixed(2) + '%' : pct(fibN(r.clicks), fibN(r.impressions), 2) }, { l: 'Engage­ments', n: 1, f: r => fi(fibN(r.engagements)) }, { l: 'Engagement rate', n: 1, f: r => pct(fibN(r.engagements), fibN(r.impressions), 1) }], TT) : `<div class="ph">${f.ti && f.ti._err ? 'Fibbler could not return job titles for this month: ' + esc(String(f.ti._err.message || f.ti._err.code || 'error').slice(0, 200)) : 'No job title data for this month.'}</div>`);
    /* warm accounts */
    const wa = ins.warmAccounts || {};
    if ((wa.top || []).length) s += sec('Warm accounts (last 30 days)', 'fib', esc(wa.rule || '') + ` ${fi(fibN(wa.total))} in total; the top ${wa.top.length} by engagement are below. Always the last 30 days, whatever month is selected.`, tbl([{ l: 'Company', f: r => r.company }, { l: 'Engagements, 30 days', n: 1, f: r => fi(fibN(r.engagementsLast30Days)) }, { l: '30 days before', n: 1, f: r => fi(fibN(r.engagements30DaysBefore)) }, { l: 'Trend', f: r => r.tag || '' }, { l: 'Top ad set', f: r => r.topCampaign || '' }], wa.top));
  }
  const rd = sec('Reading the numbers: LinkedIn blocks', 'manual', '', `<div class="note"><ul style="margin:0;padding-left:18px">
<li><b>Sources.</b> Spend, impressions, engagements, companies reached and engaged, job titles and influenced pipeline come from Fibbler, which reads LinkedIn Campaign Manager and HubSpot deals. Responses, MQL, Unworkable, SQL and deals come from HubSpot leads. Spend is in US$, the ad account's currency.</li>
<li><b>Response</b> = a HubSpot paid social lead (Unworkable included). <b>MQL</b> = responses less Unworkable. Cost per response, MQL and SQL use the month's spend over leads created in that month.</li>
<li><b>Ad set join.</b> A lead belongs to the ad set in the hsa_grp code of its tracked LinkedIn URL (lead form or landing page) whose utm_campaign matches the lead's campaign. Leads with no tracked URL fall back to the ad set name; the rest show as "ad set not identified".</li>
<li><b>Fibbler influence</b> is company level: a deal counts when anyone at the company engaged with a paid ad in the 6 months before the deal was created, whichever channel HubSpot credits. It overlaps with other channels and between ad sets, and lines up with pipeline rather than proving the ads caused it. It is never used in cost ratios here.</li>
<li><b>Region.</b> LinkedIn spend has no region split, so this tab's cost and ad set blocks use every region. The lead tables further down follow the region filter.</li>
<li><b>Left out on purpose.</b> CPC and blended engagement rate: message ads count opens as engagements, which inflates the account rate. LinkedIn's own lead-form counts and ad-level copy are not shown: they need the Campaign Manager ad export, and HubSpot responses already cover lead forms.</li>
<li><b>Not available here.</b> Audience saturation (lifetime reach and frequency) and ads that never served. Use Campaign Manager for those.</li></ul></div>`);
  /* insert the new blocks after the top tiles of the original view */
  const i = h.indexOf('<section class="sec"><h2>Paid social leads in HubSpot');
  return (i < 0 ? h + s : h.slice(0, i) + s + h.slice(i)) + rd;
}; }
