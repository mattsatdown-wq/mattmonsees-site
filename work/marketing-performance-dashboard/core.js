/* Core: state, data loading, parsing, shared helpers. No framework. */
const FY = { label: 'FY27', start: '2026-04-01', startMonth: '2026-04' };
/* Lead objects created on these dates are a bulk backfill when the Lead object went live (a one-day spike far above the daily run rate), not real MQLs. */
/* Email send tiers. Engaged = has opened at least once; S = sends since last open or click (HubSpot). */
/* Send tiers, version 2 (Dec 2026). S = sends since last open or click. Changing any value starts a new, separate monthly series. */
const SEG_TIERS = { v: 2, coreSends: 1, clickDays: 180, warmMax: 10, engColdMax: 15, newMax: 3, coldMax: 10 };
const AEO_EXCLUDE_PAGES = ['/company/careers'];
/* Lead filter (marketing team, Nov 2026): drop leads and contacts whose Disqualified Reason is one of these. Values are HubSpot internal values on the contact property unqualified_reason. */
/* Unworkable reasons (marketing team, Dec 2026). The same list decides the lead filter, the Unworkable columns and the Graveyard bucket. */
const DQ_EXCLUDE = ['Competitor/Do Not Call', 'Other (students, etc.)', 'Out of ideal service area', 'Spam', 'Opt-out', 'Qualified Consultant', 'Existing Customer'];
const DQ_LABELS = 'Competitor, Not a Prospect (vendor, investor, student, job applicant), Bad Fit Country, Spam, Opt-out, Consultant or Existing Customer';
const DQ_SQL = DQ_EXCLUDE.map(v => ` AND unqualified_reason != '${v}'`).join('');
const isDqExcluded = v => { v = String(v || '').toLowerCase().trim(); return !!v && (/^competitor(?! preference)/.test(v) || /not a prospect|other \(students|bad fit country|out of ideal service area|^spam|^opt.?out|consultant|existing customer/.test(v)); };
/* Graveyard = Unworkable (the reason list above). Every other disqualified lead is nurture. */
const DQ_GRAVE_RE = /competitor\/do not call|^competitor$|^spam$|not a prospect|other \(students|out of ideal service area|bad fit country/;
const dqReason = l => String(l.dq || l.cdq || '').toLowerCase().trim();
const graveTest = l => isUnworkable(l);
const isGraveDQ = l => isUnworkable(l);
const isNurtureDQ = l => l.stage === 'dq' && !isUnworkable(l);
const LEAD_FILTER_NOTE = `Leads and contacts whose Disqualified Reason is ${DQ_LABELS} are Unworkable and excluded from MQL everywhere.`;
const LEAD_EXCLUDE_DATES = ['2026-04-01'];
const DEAL_HISTORY_START = '2025-04-01';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
const fi = n => (n == null || !isFinite(n)) ? '–' : Math.round(n).toLocaleString('en-US');
const f1 = n => (n == null || !isFinite(n)) ? '–' : (Math.round(n * 10) / 10).toLocaleString('en-US');
const pct = (a, b, d = 0) => (!b || !isFinite(a / b)) ? '–' : (a / b * 100).toFixed(d) + '%';
/* Dollar amounts always in full (no k / M abbreviations), rounded to the dollar, for scanability. */
const money = n => (n == null || !isFinite(n)) ? '–' : (n < 0 ? '−$' : '$') + Math.round(Math.abs(n)).toLocaleString('en-US');
const sum = (a, f = x => x) => a.reduce((t, x) => t + (+f(x) || 0), 0);
const groupBy = (a, f) => { const g = x => x.reduce((m, y) => { const k = f(y); (m[k] = m[k] || []).push(y); return m; }, {}), out = g(a); if (a._u) { const u = g(a._u); Object.keys(out).forEach(k => out[k] = mkSet(out[k], u[k])); } return out; };
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
const today = () => window.DEMO_TODAY || new Date().toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
const monthEnd = m => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10); };
const mLabel = m => { const [y, mo] = m.split('-').map(Number); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][mo - 1] + ' ' + String(y).slice(2); };
const nextMonth = (m, n = 1) => { let [y, mo] = m.split('-').map(Number); mo += n; while (mo > 12) { mo -= 12; y++; } while (mo < 1) { mo += 12; y--; } return y + '-' + String(mo).padStart(2, '0'); };
function monthsBetween(a, b) { const out = []; for (let m = a; m <= b; m = nextMonth(m)) out.push(m); return out; }
const curMonth = () => today().slice(0, 7);
const fyMonths = () => monthsBetween(FY.startMonth, curMonth() < FY.startMonth ? FY.startMonth : (curMonth() > '2027-03' ? '2027-03' : curMonth()));
const fyAll = () => monthsBetween(FY.startMonth, '2027-03');
const D = v => { v = String(v ?? '').trim(); if (!v || v === 'Unassigned') return ''; if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10); if (/^\d{10,}$/.test(v)) return new Date(+v).toISOString().slice(0, 10); const t = Date.parse(v + (/\d:\d/.test(v) ? '' : ' UTC')); return isNaN(t) ? '' : new Date(t).toISOString().slice(0, 10); };

/* ---------- vocabulary ---------- */
const CHANNELS = [
  ['organic_search', 'Web Organic Search'], ['direct', 'Web Direct/Unknown'], ['referrals', 'Web Referrals'], ['organic_social', 'Organic Social'],
  ['paid_search', 'Paid Search'], ['paid_social', 'Paid Social'], ['email', 'Email Marketing'], ['other', 'Other campaigns'], ['events', 'Industry Events'], ['abm', 'ABM']];
const CH_LABEL = Object.fromEntries(CHANNELS);
const CH_COLOR = { organic_search: '#2f7f5f', direct: '#5b6f80', referrals: '#9a8f5a', organic_social: '#3b8fb5', paid_search: '#c27a2c', paid_social: '#27548c', email: '#8a4f9e', other: '#7d8a8f', events: '#b3473f', abm: '#1f9e9a' };
const REGIONS = [['NAM', 'North America'], ['EU', 'Europe'], ['ME', 'Middle East & Africa'], ['APAC', 'Asia Pacific']];
const REG_LABEL = Object.fromEntries(REGIONS);
function chanKey(v) {
  v = String(v || '').toLowerCase();
  if (/organic search/.test(v)) return 'organic_search'; if (/organic social/.test(v)) return 'organic_social';
  if (/paid search/.test(v)) return 'paid_search'; if (/paid social/.test(v)) return 'paid_social';
  if (/direct\/unknown/.test(v)) return 'direct'; if (/web referrals/.test(v)) return 'referrals';
  if (/email/.test(v)) return 'email'; if (/industry events/.test(v)) return 'events';
  if (/inbound - other/.test(v)) return 'other'; if (/^abm/.test(v)) return 'abm'; return 'non_inbound';
}
function regKey(v) { v = String(v || '').toLowerCase(); if (/americ/.test(v)) return 'NAM'; if (/europe/.test(v)) return 'EU'; if (/middle|africa/.test(v)) return 'ME'; if (/asia|apac|pacific/.test(v)) return 'APAC'; return 'NA'; }
function srcKey(v) { v = String(v || '').toUpperCase().replace(/ /g, '_'); for (const k of ['AI_REFERRALS', 'ORGANIC_SEARCH', 'PAID_SEARCH', 'EMAIL_MARKETING', 'PAID_SOCIAL', 'REFERRALS', 'OTHER_CAMPAIGNS', 'DIRECT_TRAFFIC', 'OFFLINE']) if (v.includes(k)) return k; if (v.includes('SOCIAL')) return 'SOCIAL_MEDIA'; return v ? 'OTHER' : ''; }
const SRC_LABEL = { ORGANIC_SEARCH: 'Organic search', PAID_SEARCH: 'Paid search', EMAIL_MARKETING: 'Email', SOCIAL_MEDIA: 'Organic social', REFERRALS: 'Referrals', OTHER_CAMPAIGNS: 'Other campaigns', DIRECT_TRAFFIC: 'Direct', OFFLINE: 'Offline / import', PAID_SOCIAL: 'Paid social', AI_REFERRALS: 'AI referrals', OTHER: 'Other' };
function stageKey(v) { v = String(v || '').toLowerCase(); if (/unqualified|disqualified/.test(v)) return 'dq'; if (/qualified/.test(v)) return 'sql'; if (/discovery/.test(v)) return 'discovery'; if (/connected/.test(v)) return 'connected'; if (/attempting/.test(v)) return 'attempting'; return 'new'; }
function dealStage(v) { v = String(v || '').toLowerCase(); if (/closed won|closedwon/.test(v)) return 'won'; if (/closed lost|closedlost/.test(v)) return 'lost'; if (/appointmentscheduled|nbm/.test(v)) return 'nbm'; if (/qualifiedtobuy|qualified/.test(v)) return 'qualified'; if (/presentation|solution/.test(v)) return 'validation'; if (/shortlist/.test(v)) return 'shortlisted'; if (/award|decisionmaker/.test(v)) return 'award'; return 'open'; }
const DEAL_STAGE_LABEL = { nbm: 'NBM', qualified: 'Qualified', validation: 'Solution validation', shortlisted: 'Shortlisted', award: 'Award', won: 'Closed won', lost: 'Closed lost', open: 'Open' };
function convType(c) {
  if (c === MANUAL_CONV) return 'Created by a user (no form)';
  if (c === UPLOAD_CONV) return 'Uploaded list (event scan or import)';
  c = String(c || '').toLowerCase(); if (!c) return 'No conversion recorded';
  if (/linkedin lead gen/.test(c)) return 'LinkedIn lead form'; if (/chat/.test(c)) return 'Web chat';
  if (/watch|in action|pocket demo/.test(c)) return 'Watch demo'; if (/book a demo|demo/.test(c)) return 'Demo request';
  if (/pricing/.test(c)) return 'Pricing'; if (/contact|contactez/.test(c)) return 'Contact us'; if (/partner/.test(c)) return 'Partner';
  if (/brochure|solution brief|overview/.test(c)) return 'Brochure / solution brief'; if (/webinar/.test(c)) return 'Webinar';
  if (/newsletter/.test(c)) return 'Newsletter'; if (/guide|toolkit|playbook|report|whitepaper|facts|timeline|resources|checklist/.test(c)) return 'Guide / content offer';
  return 'Webinar / other content';
}
const isExcludedEvent = l => /forum|roundtable/i.test((l.conv || '') + ' ' + (l.camp || ''));
const isWebinar = l => /webinar/i.test(l.conv || '');
/* Goal progress uses counted MQLs (Unworkable leads are already out). */
/* One rule everywhere: a lead is Unworkable (graveyard) when its lead or contact Disqualified Reason is on the DQ_EXCLUDE list. MQL (Counted) = leads minus Unworkable. */
const isUnworkable = l => isDqExcluded(l.dq) || isDqExcluded(l.cdq);
const goalOK = l => !isUnworkable(l);
const GOAL_NOTE = 'Progress toward goal uses Counted MQLs: all leads minus Unworkable.';
const UNW_T = 'Unworkable (graveyard): the lead or contact Disqualified Reason is Competitor, Not a Prospect (vendor, investor, student, job applicant), Bad Fit Country, Spam, Opt-out, Consultant or Existing Customer. Not counted as MQL or toward goal. Small figure = share of all leads (Counted + Unworkable).';
const unwCol = (u, n) => ({ l: 'Unworkable', n: 1, raw: 1, t: UNW_T, f: r => { const a = u(r) || 0, b = n ? n(r) || 0 : 0; return `${fi(a)}${a ? ` <span class="small">${pct(a, a + b)}</span>` : ''}`; } });
/* HubSpot record links (demo portal). */
const HS_PORTAL = 'demo';
const hsDeal = id => `https://app.hubspot.com/contacts/${HS_PORTAL}/record/0-3/${encodeURIComponent(id)}`;
/* HubSpot has no stable link to a single lead record, so lead links open the lead's contact, which lists the lead in its Leads card. */
const hsLead = l => (l && l.cid) ? hsContact(l.cid) : `https://app.hubspot.com/contacts/${HS_PORTAL}/objects/0-136/views/all/list`;
const hsContact = id => `https://app.hubspot.com/contacts/${HS_PORTAL}/record/0-1/${encodeURIComponent(id)}`;
/* HubSpot's email pages use the Marketing email ID (hs_origin_asset_id), not the CRM record ID the analytics return. */
const hsEmail = id => `https://app.hubspot.com/email/${HS_PORTAL}/details/${encodeURIComponent((S._emAsset || {})[String(id)] || id)}/performance`;
const hsA = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
/* Brand search term (search query, keyword or utm_term), never the campaign name: contains-match, case-insensitive */
const BRAND_RE = /\bf[ae]rn\s?w[ae]?y/i;
const isBrandTerm = s => BRAND_RE.test(String(s || ''));
const isBrand = s => /brand/i.test(s || '') && !/non[\s_-]?brand|nonbrand|_nb_|generic/i.test(s || '') || /fernway/i.test(s || '');
const LLM_DEFAULT = [['ChatGPT', 'chatgpt'], ['ChatGPT', 'openai'], ['Perplexity', 'perplexity'], ['Claude', 'claude'], ['Claude', 'anthropic'], ['Gemini', 'gemini'], ['Gemini', 'bard.google'], ['Copilot', 'copilot'], ['DeepSeek', 'deepseek'], ['Grok', 'grok'], ['Meta AI', 'meta.ai'], ['Mistral', 'mistral'], ['You.com', 'you.com'], ['Phind', 'phind'], ['Poe', 'poe.com']];
function llmName(s) { s = String(s || '').toLowerCase(); if (!s) return ''; const pats = (S.d.sh_llm_sources && S.d.sh_llm_sources.length) ? S.d.sh_llm_sources.map(r => [r.label, String(r.match_text || '').toLowerCase()]).filter(p => p[0] && p[1]) : LLM_DEFAULT; for (const [label, t] of pats) if (s.includes(t.toLowerCase())) return label; return ''; }
const kwClean = v => String(v || '').replace(/[\u200B\uFEFF]/g, '').replace(/[,.;\s]+$/, '').trim().toLowerCase();
/* Target keywords from the kw_targets tab: keyword, tier, priority (1 = highest). Cleaned and de-duplicated, keeping the best priority. */
const kwList = () => { if (!(S.d.sh_kw_targets && S.d.sh_kw_targets.length)) return (cfg().keywords || []); const m = new Map(); S.d.sh_kw_targets.forEach(r => { const kw = kwClean(r.keyword); if (!kw) return; const pr = num(pk(r, /^priority/)) || null, cur = m.get(kw); if (!cur) m.set(kw, { kw, tier: r.tier || '', pri: pr }); else { if (pr && (!cur.pri || pr < cur.pri)) cur.pri = pr; if (!cur.tier && r.tier) cur.tier = r.tier; } }); return [...m.values()]; };
const KW_SORTS = [['pri', 'Priority'], ['pos', 'Best position'], ['im', 'Most impressions'], ['chg', 'Biggest gain'], ['kw', 'Keyword A\u2013Z']];
/* sortKws(rows, get): get(row) returns {kw, pri, pos, im, chg}; missing values sort last. */
function sortKws(rows, get) { const k = S.kwSort, last = v => v == null || v === '' || Number.isNaN(v), cmp = (a, b, f, asc) => { const x = f(get(a)), y = f(get(b)); if (last(x) && last(y)) return 0; if (last(x)) return 1; if (last(y)) return -1; return asc ? x - y : y - x; };
  const byPri = (a, b) => cmp(a, b, g => g.pri, true) || String(get(a).kw).localeCompare(String(get(b).kw));
  return [...rows].sort((a, b) => k === 'kw' ? String(get(a).kw).localeCompare(String(get(b).kw)) : k === 'pos' ? (cmp(a, b, g => g.pos, true) || byPri(a, b)) : k === 'im' ? (cmp(a, b, g => g.im, false) || byPri(a, b)) : k === 'chg' ? (cmp(a, b, g => g.chg, false) || byPri(a, b)) : byPri(a, b)); }
const kwSortBar = () => `<div class="chips" role="group" aria-label="Sort keyword tables"><span class="small">Sort keyword tables by</span>${KW_SORTS.map(([k, l]) => `<button class="chip ghost ${S.kwSort === k ? 'on' : ''}" data-act="kwSort" data-k="${k}" aria-pressed="${S.kwSort === k}">${l}</button>`).join('')}</div>`;
const priPill = p => p ? `<span class="pill ${p === 1 ? 'g' : p === 2 ? 'w' : 'm'}" title="Priority from the kw_targets tab (1 = highest)">P${fi(p)}</span>` : '<span class="small">–</span>';

/* ---------- state ---------- */
const S = { tab: 'overview', month: null, region: 'ALL', cohortDim: 'all', cohortVal: '', d: {}, st: {}, cap: {}, cfg: null, notes: {}, promos: [], events: [], segsnap: {}, suppsnap: {}, journeys: {}, dinners: [], webinarsLog: [], snaps: {}, me: null, canWrite: null, isAdmin: null, dbReady: false, charts: [] };
const DEFAULT_CFG = { goals: { mql: {}, sql: {} }, reforecast: { active: false, effectiveMonth: '', note: '', mql: {}, sql: {} }, spend: {}, settings: { sheetId: '', paidSocialUrl: '', owners: {} }, keywords: [] };
const cfg = () => S.cfg || DEFAULT_CFG;

/* ---------- HubSpot + Sheets through the viewer's connectors ---------- */
const HS = 'HubSpot', GS = 'Google Sheets';
function parseHS(p) {
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch { p = { results: [{ content: p }] }; } }
  const res = (p && p.results) || []; if (!res.length) return [];
  const c0 = String(res[0].content || ''); const i = c0.indexOf('Dataset TSV:');
  /* Row results come back as JSON with raw internal values; dropdowns whose labels the dashboard matches on are swapped for their labels, as the table format gives them. */
  if (i < 0) return res.map(r => { try { const p = JSON.parse(r.content).properties || {}; HS_LABEL_KEYS.forEach(k => { if (p[k + '_formatted'] != null && p[k + '_formatted'] !== '') p[k] = p[k + '_formatted']; }); return p; } catch { return {}; } });
  const lines = c0.slice(i + 12).replace(/^[ \t]*\n/, '').split('\n'); const seen = {};
  const hdr = lines[0].split('\t').map(x => { const m = x.match(/\[([^\]]+)\]\s*$/); let k = m ? m[1] : x.trim(); if (seen[k]) k = k + '_' + (++seen[k]); else seen[k] = 1; return k; });
  const cIdx = lines[0].split('\t').findIndex(x => /^\s*Contact\s*\[hs_object_id\]\s*$/.test(x));
  const out = [];
  for (let j = 1; j < lines.length; j++) { const l = lines[j]; if (!l.trim() || /^Showing \d+ of/.test(l)) continue; const c = l.split('\t'); const o = {}; hdr.forEach((k, x) => { const v = c[x] ?? ''; o[k] = v === 'Unassigned' ? '' : v; }); if (cIdx >= 0) o.contact_id = c[cIdx] || ''; out.push(o); }
  return out;
}
const HS_LABEL_KEYS = ['hs_lead_disqualification_reason', 'unqualified_reason', 'dealtype', 'region', 'country', 'hs_pipeline_stage', 'dealstage'];
async function hsCall(tool, input) {
  if (!S.cap.mcp) throw { code: 'no_mcp', message: 'Connector access is not available in this view.' };
  const r = await S.cap.mcp.callTool(HS, tool, input, { cache: { staleTime: 30 * 60e3, gcTime: 12 * 3600e3, refresh: (S._freshUntil || 0) > Date.now() } });
  return r.payload !== undefined ? r.payload : (r.content && r.content[0] && r.content[0].text);
}
const hsql = async sql => parseHS(await hsCall('query_crm_data', { sql, verbosityLevel: 'LOW' }));
async function sheet(tab) {
  const id = (cfg().settings.sheetId || '').trim(); if (!id) throw { code: 'sheet_unset', message: 'No data-layer sheet ID saved yet.' };
  if (!S.cap.mcp) throw { code: 'no_mcp', message: 'Connector access is not available in this view.' };
  const r = await S.cap.mcp.callTool(GS, 'get_values', { spreadsheetId: id, range: `'${tab}'!A1:Z20000` }, { cache: { staleTime: 30 * 60e3, gcTime: 12 * 3600e3, refresh: (S._freshUntil || 0) > Date.now() } });
  let p = r.payload !== undefined ? r.payload : (r.content && r.content[0] && r.content[0].text); if (typeof p === 'string') { try { p = JSON.parse(p); } catch { p = {}; } }
  const v = p.values || (p.valueRange && p.valueRange.values) || (Array.isArray(p) ? p : []); if (!v.length) return [];
  /* Coefficient puts a banner in row 1 and the headers in row 2, so take the first row with 2+ filled cells as the header. */
  let hi = v.slice(0, 8).findIndex(r => (r || []).filter(c => String(c).trim() !== '').length >= 2); if (hi < 0) return [];
  const hdr = v[hi].map(h => String(h).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  return v.slice(hi + 1).filter(r => r.some(c => String(c).trim() !== '')).map(r => Object.fromEntries(hdr.map((h, i) => [h, r[i] ?? ''])));
}
const pk = (o, re, not) => { for (const k in o) if (re.test(k) && !(not && not.test(k)) && o[k] !== '' && o[k] != null) return o[k]; return ''; };
/* Google Ads cost by region: rules on the campaign name, editable under Goals & inputs. First match wins. */
const AD_RULES_DEFAULT = 'nam_ | NAM\n_nam | NAM\nnoram | NAM\ncanada | NAM\nemea | EU\nmena | ME\nmiddle | ME\napac | APAC\nanz | APAC\neu_ | EU\nuk | EU\ndach | EU';
const adRules = () => String(cfg().settings.adRegionRules || AD_RULES_DEFAULT).split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p[0] && REG_LABEL[(p[1] || '').toUpperCase()]).map(p => [p[0].toLowerCase(), p[1].toUpperCase()]);
const adRegion = camp => { const c = String(camp || '').toLowerCase(); for (const [t, r] of adRules()) if (c.includes(t)) return r; return 'NA'; };
const C_AMER = /^(us|usa|united states|ca|canada|mx|mexico|br|brazil|ar|argentina|cl|chile|co|colombia|pe|peru|cr|costa rica|pa|panama|uy|uruguay|ec|ecuador|do|dominican republic|pr|puerto rico|gt|guatemala)$/i, C_MEA = /^(ae|united arab emirates|sa|saudi arabia|qa|qatar|kw|kuwait|bh|bahrain|om|oman|il|israel|jo|jordan|lb|lebanon|eg|egypt|tr|turkey|türkiye|za|south africa|ng|nigeria|ke|kenya|ma|morocco|gh|ghana|tn|tunisia|dz|algeria|et|ethiopia|iq|iraq|tz|tanzania|ug|uganda)$/i, C_APAC = /^(au|australia|nz|new zealand|jp|japan|sg|singapore|in|india|cn|china|hk|hong kong|kr|south korea|my|malaysia|th|thailand|id|indonesia|ph|philippines|vn|vietnam|tw|taiwan|pk|pakistan|bd|bangladesh|lk|sri lanka)$/i;
const countryRegion = c => { c = String(c || '').trim(); if (!c) return 'NA'; return C_AMER.test(c) ? 'NAM' : C_MEA.test(c) ? 'ME' : C_APAC.test(c) ? 'APAC' : /^\d+$/.test(c) ? 'NA' : 'EU'; };
const fk = (o, name) => { if (!o || typeof o !== 'object') return undefined; const t = name.toLowerCase().replace(/_/g, ''); const k = Object.keys(o).find(x => x.toLowerCase().replace(/_/g, '') === t); return k === undefined ? undefined : o[k]; };
const pv = (o, ...ks) => { for (const k of ks) { const v = fk(o, k); if (v !== undefined && v !== null && v !== '') return v; } return ''; };
const pick = (o, ...ks) => { for (const k of ks) if (o[k] !== undefined && o[k] !== '') return o[k]; return ''; };
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function toMonth(v, yr) { const s = String(v ?? '').trim(); if (!s || s[0] === '#') return '';
  let m; if ((m = s.match(/^(\d{4})-(\d{2})/))) return m[1] + '-' + m[2]; if (/^\d{6}$/.test(s)) return s.slice(0, 4) + '-' + s.slice(4);
  if ((m = s.match(/^([A-Za-z]{3})[a-z]*\.?[ ,-]+(\d{4})$/)) && MON.includes(m[1].toLowerCase())) return m[2] + '-' + String(MON.indexOf(m[1].toLowerCase()) + 1).padStart(2, '0');
  if ((m = s.match(/^(\d{4})[ ,-]+([A-Za-z]{3})/)) && MON.includes(m[2].toLowerCase())) return m[1] + '-' + String(MON.indexOf(m[2].toLowerCase()) + 1).padStart(2, '0');
  let mo = /^\d{1,2}$/.test(s) ? +s : MON.indexOf(s.slice(0, 3).toLowerCase()) + 1; if (mo >= 1 && mo <= 12) { const now = new Date(today() + 'T12:00:00Z'), cy = now.getUTCFullYear(), y = /^\d{4}$/.test(String(yr || '')) ? +yr : (mo > now.getUTCMonth() + 1 ? cy - 1 : cy); return y + '-' + String(mo).padStart(2, '0'); }
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return m[3] + '-' + m[1].padStart(2, '0');
  return ''; }
const rowMonth = r => toMonth(pick(r, 'year_month', 'yearmonth', 'month', 'date', 'week'), r.year);

/* ---------- datasets ---------- */
/* Lead columns are all on the LEAD object (no cross-object join), so the main lead load never touches HubSpot's daily cross-object query limit.
   Contact fields are fetched in a second, single-object CONTACT query by the lead's Primary Associated Contact ID. */
const LEAD_COLS = 'hs_object_id, hs_createdate, channel, recent_campaign_at_mql, conversion_at_mql_lead, hs_pipeline_stage, hs_lead_source, latest_channel__drill_down_1, latest_channel__drill_down_2, hs_lead_disqualification_reason, hs_contact_num_webpage_views, hs_company_is_target_account, hs_associated_company_name, hs_created_by_user_id, hs_primary_contact_id';
const LEAD_CONTACT_COLS = 'hs_object_id, region, country, createdate, unqualified_reason, recent_conversion_event_name, recent_conversion_date';
/* Single-object lookups by ID, in batches. */
async function hsqlByIds(obj, cols, ids, size = 150) { const u = [...new Set(ids.filter(x => /^\d+$/.test(String(x))))], out = []; for (let i = 0; i < u.length; i += size * 3) { const grp = []; for (let j = i; j < Math.min(u.length, i + size * 3); j += size) grp.push(hsql(`SELECT ${cols} FROM ${obj} WHERE hs_object_id IN (${u.slice(j, j + size).join(', ')}) LIMIT ${size}`)); (await Promise.all(grp)).forEach(r => out.push(...r)); } return out; }
/* Single-object row queries return at most 500 rows, so they are run per month and split further if a month hits 500. */
async function hsqlRange(mk, a, b) { const r = await hsql(mk(a, b)); if (r.length < 500) return r; const da = Date.parse(a + 'T00:00:00Z'), days = Math.round((Date.parse(b + 'T00:00:00Z') - da) / 864e5); if (days <= 1) return r; const mid = new Date(da + Math.floor(days / 2) * 864e5).toISOString().slice(0, 10); return [...await hsqlRange(mk, a, mid), ...await hsqlRange(mk, mid, b)]; }
async function hsqlMonthly(mk, from, step = 1) { const ms = []; for (let m = from.slice(0, 7); m <= curMonth(); m = nextMonth(m, step)) ms.push(m); const out = []; for (let i = 0; i < ms.length; i += 3) (await Promise.all(ms.slice(i, i + 3).map(m => hsqlRange(mk, m + '-01', nextMonth(m, step) + '-01')))).forEach(r => out.push(...r)); return out; }
/* A source whose optional enrichment failed still loads; runDS then prefers the last complete saved copy if there is one. */
const degrade = (k, why) => { S._degraded = S._degraded || {}; S._degraded[k] = why; };
function fyQuarters() { const q = []; for (let m = FY.startMonth; m <= curMonth() && m <= '2027-03'; m = nextMonth(m, 3)) q.push([m + '-01', nextMonth(m, 3) + '-01']); return q; }
const MANUAL_CONV = '(lead created by a user, no form)', UPLOAD_CONV = '(uploaded list, no form)';
/* Lead conversion: the lead's own Conversion at MQL; if empty, the contact's most recent conversion when it falls 45 days before to 3 days after the lead was created; if still empty and a HubSpot user created the lead, it is marked as created by hand. */
function leadConv(r, date) { const own = (r.conversion_at_mql_lead || '').replace(/&amp;/g, '&'); if (own) return [own, 'lead'];
  const cc = (r.recent_conversion_event_name || '').replace(/&amp;/g, '&'), cd = D(r.recent_conversion_date_iso || r.recent_conversion_date);
  if (cc && cd && date && daysBetween(cd, date) <= 45 && daysBetween(date, cd) <= 3) return [cc, 'contact'];
  if (/^\d+$/.test(String(r.hs_created_by_user_id || '').trim())) return [MANUAL_CONV, 'manual'];
  if (srcKey(r.hs_lead_source) === 'OFFLINE') return [UPLOAD_CONV, 'upload']; return ['', 'none']; }
function normLead(r) {
  const date = D(r.hs_createdate), cc = D(r.createdate), [lconv, convSrc] = leadConv(r, date);
  const tv = String(r.hs_createdate ?? '').trim(), tms = /^\d{12,}$/.test(tv) ? +tv : /\d:\d/.test(tv) ? Date.parse(tv) : NaN;
  return { id: r.hs_object_id, date, t: isNaN(tms) ? null : tms, m: date.slice(0, 7), ch: chanKey(r.channel), camp: r.recent_campaign_at_mql || '(none)', conv: lconv, convSrc, cid: String(r.hs_primary_contact_id || r.hs_object_id_2 || ''), stage: stageKey(r.hs_pipeline_stage), src: srcKey(r.hs_lead_source), d1: r.latest_channel__drill_down_1 || '', d2: r.latest_channel__drill_down_2 || '', dq: r.hs_lead_disqualification_reason || '', cdq: r.unqualified_reason || '', pv: num(r.hs_contact_num_webpage_views), ta: /true/i.test(r.hs_company_is_target_account), company: r.hs_associated_company_name || '', region: regKey(r.region), country: r.country || '', contactCreated: cc, isNew: !!cc && daysBetween(cc, date) <= 1, deals: [] };
}
const DS = {
  leads: { label: 'Leads, inbound + ABM (lead object)', src: 'HubSpot', mode: 'live', async load() {
    const parts = [await hsqlMonthly((a, b) => `SELECT ${LEAD_COLS} FROM LEAD WHERE hs_createdate >= '${a}' AND hs_createdate < '${b}' AND channel_category = 'Inbound' ORDER BY hs_createdate DESC LIMIT 500`, FY.start),
      await hsqlRange((a, b) => `SELECT ${LEAD_COLS} FROM LEAD WHERE hs_createdate >= '${a}' AND hs_createdate < '${b}' AND channel = 'ABM' ORDER BY hs_createdate DESC LIMIT 500`, FY.start, nextMonth(curMonth(), 1) + '-01').catch(() => [])];
    const rows = new Map(); parts.flat().forEach(r => { if (r.hs_object_id && !rows.has(r.hs_object_id)) rows.set(r.hs_object_id, r); });
    let cmap = new Map(); try { (await hsqlByIds('CONTACT', LEAD_CONTACT_COLS, [...rows.values()].map(r => r.hs_primary_contact_id))).forEach(c => cmap.set(String(c.hs_object_id), c)); } catch (e) { degrade('leads', 'contact details (region, contact create date, recent conversion): ' + ((e && e.message) || e)); }
    const map = new Map(); rows.forEach((r, id) => { const c = cmap.get(String(r.hs_primary_contact_id || '')) || {}; map.set(id, normLead({ ...r, region: c.region, country: c.country, createdate: c.createdate, unqualified_reason: c.unqualified_reason, recent_conversion_event_name: c.recent_conversion_event_name, recent_conversion_date: c.recent_conversion_date })); });
    /* Lead-to-deal links need a cross-object query; optional, so a failure only drops the links. */
    const links = await hsql(`SELECT hs_object_id, hs_createdate, DEAL.hs_object_id FROM LEAD WHERE hs_createdate >= '${FY.start}' AND hs_lead_associated_deals_count >= 1 LIMIT 3000`).catch(e => { degrade('leads', 'lead-to-deal links: ' + ((e && e.message) || e)); return []; });
    links.forEach(r => { const l = map.get(r.hs_object_id); if (l && r.hs_object_id_2 && !l.deals.includes(r.hs_object_id_2)) l.deals.push(r.hs_object_id_2); });
    const all = [...map.values()];
    S.d.leadsAll = all.filter(l => l.date && l.ch !== 'non_inbound' && !LEAD_EXCLUDE_DATES.includes(l.date)).map(l => (l.excluded = isExcludedEvent(l), l));
    S.dqDropped = all.filter(l => l.date && l.ch !== 'non_inbound' && !LEAD_EXCLUDE_DATES.includes(l.date) && isUnworkable(l)).length;
    return all.filter(l => l.date && l.ch !== 'non_inbound' && !LEAD_EXCLUDE_DATES.includes(l.date) && !isUnworkable(l)).map(l => (l.excluded = isExcludedEvent(l), l));
  } },
  deals: { label: 'New Business pipeline deals since Apr 2025', src: 'HubSpot', mode: 'live', async load() {
    /* Deal fields in one single-object query; contact region and company country are a second, cross-object query that is optional. */
    const base = await hsqlMonthly((a, b) => `SELECT hs_object_id, dealname, createdate, closedate, dealstage, amount_in_home_currency, channel, latest_channel__drill_down_1, latest_channel__drill_down_2, dealtype, hs_v2_date_entered_qualifiedtobuy FROM DEAL WHERE pipeline = 'default' AND createdate >= '${a}' AND createdate < '${b}' ORDER BY createdate DESC LIMIT 500`, DEAL_HISTORY_START, 3);
    const xr = await hsql(`SELECT hs_object_id, CONTACT.region, COMPANY.country, CONTACT.hs_object_id FROM DEAL WHERE pipeline = 'default' AND createdate >= '${DEAL_HISTORY_START}' ORDER BY createdate DESC LIMIT 5000`).catch(e => { degrade('deals', 'deal contact region and company country: ' + ((e && e.message) || e)); return []; });
    const bmap = new Map(base.map(r => [r.hs_object_id, r]));
    const rows = xr.length ? xr.filter(r => bmap.has(r.hs_object_id)).map(r => ({ ...bmap.get(r.hs_object_id), region: r.region, country: r.country, contact_id: r.contact_id })) : [];
    const seenX = new Set(rows.map(r => r.hs_object_id)); base.forEach(r => { if (!seenX.has(r.hs_object_id)) rows.push({ ...r }); });
    const map = new Map();
    rows.forEach(r => { if (!r.hs_object_id || /upgrade|upsell|renewal|billing/i.test(r.dealtype || '')) return; const reg = regKey(r.region); const e = map.get(r.hs_object_id);
      if (e) { e.regs.push([String(r.contact_id || ''), reg]); if (r.contact_id && !e.cids.includes(r.contact_id)) e.cids.push(r.contact_id); return; }
      const created = D(r.createdate), st = dealStage(r.dealstage);
      map.set(r.hs_object_id, { id: r.hs_object_id, name: (r.dealname || '').replace(/&amp;/g, '&'), created, m: created.slice(0, 7), closed: D(r.closedate), stage: st, amount: num(r.amount_in_home_currency), ch: chanKey(r.channel), chRaw: r.channel || '', d1: r.latest_channel__drill_down_1 || '', d2: r.latest_channel__drill_down_2 || '', region: reg, country: r.country || '', qual: D(r.hs_v2_date_entered_qualifiedtobuy), won: st === 'won', lost: st === 'lost', cids: r.contact_id ? [r.contact_id] : [], regs: [[String(r.contact_id || ''), reg]] }); });
    map.forEach(d => { d.regionContact = d.region = majorityRegion(d.regs); });
    return [...map.values()];
  } },
  contactAgg: { label: 'Contact counts: responses and new contacts', src: 'HubSpot', mode: 'live', async load() {
    const q = (dateP, dim, where = '') => hsql(`SELECT DATE_TRUNC(${dateP}, 'MONTH'), ${dim}, COUNT(*) FROM CONTACT WHERE ${dateP} >= '${FY.start}' ${where}${DQ_SQL} GROUP BY DATE_TRUNC(${dateP}, 'MONTH'), ${dim}`).then(rows => rows.map(r => ({ m: D(r[dateP]).slice(0, 7), k: r[dim], n: num(r.count) })));
    const [respSrc, respReg, newSrc, newReg] = await Promise.all([
      q('recent_conversion_date', 'hs_latest_source'), q('recent_conversion_date', 'region'),
      q('createdate', 'hs_analytics_source'), q('createdate', 'region', "AND hs_analytics_source != 'OFFLINE'")]);
    return { respSrc, respReg, newSrc, newReg };
  } },
  emailStats: { label: 'Marketing email performance', src: 'HubSpot', mode: 'live', async load() {
    const end = today();
    const [per, monthly, health, list] = await Promise.all([
      hsCall('get_marketing_email_analytics', { analysisRequest: { _type: 'OVERVIEW', statisticsSection: { startDate: FY.start, endDate: end, frequency: 'TOTAL', dimensions: ['MARKETING_EMAIL_OBJECT_ID'] } } }),
      hsCall('get_marketing_email_analytics', { analysisRequest: { _type: 'OVERVIEW', statisticsSection: { startDate: FY.start, endDate: end, frequency: 'MONTHLY' } } }),
      hsCall('get_marketing_email_analytics', { analysisRequest: { _type: 'HEALTH', healthScoresSection: { numberOfMonths: 6, scoreType: 'GLOBAL' } } }).catch(() => null),
      hsql(`SELECT hs_object_id, hs_origin_asset_id, hs_name, hs_subject, hs_publish_date, hs_state, hs_subcategory, email_type, hs_rendered_text FROM MARKETING_EMAIL WHERE hs_publish_date >= '${FY.start}' ORDER BY hs_publish_date DESC LIMIT 500`)]);
    const J = x => typeof x === 'string' ? JSON.parse(x) : x;
    const names = {}; S._emAsset = S._emAsset || {}; list.forEach(e => { if (e.hs_origin_asset_id) S._emAsset[String(e.hs_object_id)] = String(e.hs_origin_asset_id); }); list.forEach(e => names[String(e.hs_object_id)] = { name: (e.hs_name || '').replace(/&amp;/g, '&'), subject: (e.hs_subject || '').replace(/&amp;/g, '&'), date: D(e.hs_publish_date_iso || e.hs_publish_date), state: e.hs_state_formatted || e.hs_state || '', sub: String(e.hs_subcategory || '').toLowerCase(), ntype: e.email_type || '', text: String(e.hs_rendered_text || '').replace(/&amp;/g, '&').slice(0, 2500) });
    const emails = ((J(per).statisticsResult || {}).dataPoints || []).map(p => ({ id: String(p.marketingEmailObjectId), ...(names[String(p.marketingEmailObjectId)] || { name: 'Email ' + p.marketingEmailObjectId, subject: '', date: '' }), ...p.metrics }));
    const months = ((J(monthly).statisticsResult || {}).dataPoints || []).map(p => ({ m: p.periodStart.slice(0, 7), ...p.metrics })).sort((a, b) => a.m < b.m ? -1 : 1);
    const hp = health ? ((J(health).healthScoresResult || {}).periodScores || []) : [];
    return { emails, months, health: hp };
  } },
  emailSeg: { label: 'Email list engagement segments', src: 'HubSpot', mode: 'live', async load() {
    const g = (dim, where) => hsql(`SELECT ${dim}, COUNT(*) FROM CONTACT WHERE ${where} GROUP BY ${dim}`).then(r => r.map(x => ({ k: num(x[dim]), n: num(x.count) })));
    const [openedBySince, neverByDelivered, openedByDelivered, allBySince] = await Promise.all([
      g('hs_email_sends_since_last_engagement', 'hs_email_delivered >= 5 AND hs_email_open >= 1'),
      g('hs_email_delivered', 'hs_email_delivered >= 1 AND hs_email_open IS NULL'),
      g('hs_email_delivered', 'hs_email_delivered >= 1 AND hs_email_open >= 1'),
      g('hs_email_sends_since_last_engagement', 'hs_email_delivered >= 1')]);
    return { openedBySince, neverByDelivered, openedByDelivered, allBySince };
  } },
  emailTiers: { label: 'Email send tiers (5 engagement buckets)', src: 'HubSpot', mode: 'live', async load() {
    const T = SEG_TIERS, base = `hs_email_delivered >= 1 AND hs_email_optout != 'true' AND hs_email_hard_bounce_reason_enum IS NULL`, d30 = addDays(today(), -30), dClick = addDays(today(), -T.clickDays);
    const g = where => hsql(`SELECT hs_email_sends_since_last_engagement, COUNT(*) FROM CONTACT WHERE ${base} AND ${where} GROUP BY hs_email_sends_since_last_engagement`).then(r => r.map(x => ({ k: num(x.hs_email_sends_since_last_engagement), n: num(x.count) })));
    const ENG = 'hs_email_open >= 1', CLK = `hs_email_open >= 1 AND hs_email_click >= 1 AND hs_email_last_click_date >= '${dClick}'`, NEV = 'hs_email_open IS NULL AND hs_email_click IS NULL', R30 = ` AND hs_email_last_send_date >= '${d30}'`;
    const [eng, clk, nev, engS, clkS, nevS] = await Promise.all([g(ENG), g(CLK), g(NEV), g(ENG + R30), g(CLK + R30), g(NEV + R30)]);
    const tiers = (e, c, n) => { const s = (a, f) => sum(a.filter(x => f(x.k)), x => x.n), eo = f => Math.max(0, s(e, f) - s(c, f)), z = k => k > T.coreSends;
      return [s(e, k => k <= T.coreSends) + s(c, z), eo(k => z(k) && k <= T.warmMax), s(n, k => k <= T.newMax), eo(k => k > T.warmMax && k <= T.engColdMax) + s(n, k => k > T.newMax && k <= T.coldMax), eo(k => k > T.engColdMax) + s(n, k => k > T.coldMax)]; };
    return { asOf: today(), rules: T, counts: tiers(eng, clk, nev), sent30: tiers(engS, clkS, nevS) };
  } },
  emailSupp: { label: 'Contacts lost to low-engagement suppression', src: 'HubSpot', mode: 'live', async load() {
    const byM = where => hsql(`SELECT DATE_TRUNC(hs_email_last_send_date, 'MONTH'), COUNT(*) FROM CONTACT WHERE ${where} GROUP BY DATE_TRUNC(hs_email_last_send_date, 'MONTH')`).then(r => r.map(x => ({ m: D(x.hs_email_last_send_date).slice(0, 7), n: num(x.count) })).filter(x => x.m && x.n));
    const cnt = where => hsql(`SELECT hs_email_optout, COUNT(*) FROM CONTACT WHERE ${where} GROUP BY hs_email_optout`).then(r => sum(r, x => num(x.count)));
    const [never, lapsed, ge16, mid, base, never11] = await Promise.all([byM('hs_email_sends_since_last_engagement = 11 AND hs_email_open IS NULL'), byM('hs_email_sends_since_last_engagement = 16 AND hs_email_open IS NOT NULL'), cnt('hs_email_sends_since_last_engagement >= 16'), cnt('hs_email_sends_since_last_engagement >= 11 AND hs_email_sends_since_last_engagement <= 15 AND hs_email_open IS NULL'), cnt('hs_email_first_send_date IS NOT NULL'), cnt('hs_email_sends_since_last_engagement = 11 AND hs_email_open IS NULL')]);
    return { asOf: today(), never, lapsed, current: ge16 + mid, base, undatable: never11 - sum(never, x => x.n) };
  } },
  aeoLinks: { label: 'Links cited and linked in AI answers (tracked prompts)', src: 'HubSpot AEO', mode: 'live', async load() {
    const A = S.d.aeoHS; if (!A) throw { code: 'not_ready', message: 'Load the AEO data first.' };
    const P = A.prompts, pl = (Array.isArray(P) ? P : (fk(P, 'prompts') || [])) || [], m = A.month, s = m + '-01', e = monthEnd(m) > today() ? today() : monthEnd(m);
    const J = x => typeof x === 'string' ? JSON.parse(x) : x, out = [];
    for (let i = 0; i < pl.length; i += 5) { const batch = pl.slice(i, i + 5); const res = await Promise.all(batch.map(p => hsCall('manage_aeo_prompts', { operation: { _operationType: 'RESPONSES', promptId: +pv(p, 'id', 'promptId'), startDate: s, endDate: e, maxRuns: 5 } }).then(J).catch(() => null)));
      res.forEach((r, k) => { ((r || {}).runs || []).forEach(run => out.push({ prompt: pv(batch[k], 'prompt', 'promptText'), model: run.aiModel || run.vendor || '', cited: run.citationUrls || [], text: String(run.responseText || '') })); }); }
    return { month: m, runs: out };
  } },
  aeoHS: { label: 'HubSpot AEO tracked prompts', src: 'HubSpot AEO', mode: 'live', async load() {
    const J = x => { if (typeof x === 'string') { try { return JSON.parse(x); } catch { throw { code: 'hs_error', message: x.slice(0, 300) }; } } return x; };
    const call = (input) => hsCall('get_aeo_metrics', input).then(J);
    const ms = fyMonths().filter(m => m >= '2026-04'), end = today();
    const monthly = await Promise.all(ms.map(m => { const s = m + '-01', e = monthEnd(m) > end ? end : monthEnd(m); return call({ include: ['SUMMARY', 'SENTIMENT'], startDate: s, endDate: e }).then(r => ({ m, ...((r || {}).summary || {}), sentiment: (r || {}).sentiment || null })).catch(() => ({ m })); }));
    const m = S.month, s = m + '-01', e = monthEnd(m) > end ? end : monthEnd(m);
    const pm = nextMonth(m, -1);
    const [det, prompts, prevCit] = await Promise.all([call({ include: ['SUMMARY', 'ASSISTANT_BREAKDOWN', 'COMPETITORS', 'CITATIONS', 'RUN_STATUS', 'LIMITS', 'SENTIMENT'], startDate: s, endDate: e, compareToPreviousPeriod: true, maxCitationUrls: 60 }), call({ include: ['PROMPTS'], startDate: s, endDate: e, maxPrompts: 250, promptSortBy: 'VISIBILITY_SCORE', promptSortOrder: 'DESC' }), pm >= '2026-04' ? call({ include: ['CITATIONS'], startDate: pm + '-01', endDate: monthEnd(pm), maxCitationUrls: 100 }).then(r => ({ m: pm, ...((r || {}).citations || {}) })).catch(() => null) : null]);
    return { month: m, monthly, det: det || {}, prompts: ((prompts || {}).prompts || {}), prevCit };
  } },
  psContacts: { label: 'Paid search contacts: responses and new contacts with region, campaign, keyword', src: 'HubSpot', mode: 'live', async load() {
    const cols = 'hs_object_id, createdate, recent_conversion_date, recent_conversion_event_name, region, hs_analytics_source, hs_latest_source, hs_latest_source_data_1, hs_latest_source_data_2, hs_analytics_source_data_1, hs_analytics_source_data_2';
    const [a, b] = await Promise.all([hsql(`SELECT ${cols} FROM CONTACT WHERE recent_conversion_date >= '${FY.start}' AND hs_latest_source = 'PAID_SEARCH'${DQ_SQL} ORDER BY recent_conversion_date DESC LIMIT 500`), hsql(`SELECT ${cols} FROM CONTACT WHERE createdate >= '${FY.start}' AND hs_analytics_source = 'PAID_SEARCH'${DQ_SQL} ORDER BY createdate DESC LIMIT 500`)]);
    const map = new Map(); [...a, ...b].forEach(r => { if (!r.hs_object_id || map.has(r.hs_object_id)) return;
      if (/@fernway\.example$/i.test(r.email || '') || /\btest/i.test((r.firstname || '') + ' ' + (r.lastname || '') + ' ' + (r.email || ''))) return;
      const created = D(r.createdate_iso || r.createdate), resp = D(r.recent_conversion_date_iso || r.recent_conversion_date), conv = (r.recent_conversion_event_name || '').replace(/&amp;/g, '&');
      map.set(r.hs_object_id, { id: r.hs_object_id, created, cm: created.slice(0, 7), resp, rm: resp.slice(0, 7), conv, region: regKey(r.region), origPS: srcKey(r.hs_analytics_source) === 'PAID_SEARCH', latestPS: srcKey(r.hs_latest_source) === 'PAID_SEARCH', campL: r.hs_latest_source_data_1 || '', kwL: r.hs_latest_source_data_2 || '', campO: r.hs_analytics_source_data_1 || '', kwO: r.hs_analytics_source_data_2 || '', excluded: /forum|roundtable/i.test(conv) }); });
    return [...map.values()];
  } },
  journeyLeads: { label: 'Leads with 5+ tracked page views (entry page, first conversion)', src: 'HubSpot', mode: 'live', async load() {
    const rows = await hsql(`SELECT hs_object_id, hs_createdate, hs_contact_num_webpage_views, CONTACT.hs_analytics_first_url, CONTACT.first_conversion_event_name, CONTACT.first_conversion_date, CONTACT.hs_analytics_first_timestamp, CONTACT.hs_analytics_num_visits FROM LEAD WHERE hs_createdate >= '${FY.start}' AND channel_category = 'Inbound' AND hs_contact_num_webpage_views >= 5 LIMIT 3000`);
    const o = {}; rows.forEach(r => o[r.hs_object_id] = { firstUrl: (r.hs_analytics_first_url || '').replace(/&amp;/g, '&'), firstConv: (r.first_conversion_event_name || '').replace(/&amp;/g, '&'), firstConvDate: D(r.first_conversion_date), firstSeen: D(r.hs_analytics_first_timestamp), visits: num(r.hs_analytics_num_visits) }); return o;
  } },
};
const SHEETS = {
  ga4_llm: ['GA4 sessions from LLM sources (filtered in the sheet from the raw ga4_llm import)', 'month, source, landing_page, sessions, engaged_sessions, key_events', 'GA4 via Coefficient', 'calc_ga4_llm'],
  llm_sources: ['LLM source list (which GA4 sources count as LLMs)', 'label, match_text', 'Manual', 'llm_sources'],
  kw_targets: ['SEO target keywords', 'keyword, tier, priority', 'Manual', 'kw_targets'],
  page_groups: ['Content group rules (which URL paths make up each content group)', 'order, group, regex', 'Manual', 'page_groups'],
  li_ads: ['LinkedIn Ads delivery and spend', 'month, campaign, campaign_group, creative, spend, impressions, clicks, reach, frequency, leads', 'LinkedIn Ads via Coefficient'],
  ga4_channels: ['GA4 sessions by default channel group', 'month, channel_group, sessions, engaged_sessions, key_events', 'GA4 via Coefficient'],
  gsc_monthly: ['Search Console monthly totals plus every query containing nav/nev/nov (totals from gsc_daily, queries from gsc_queries_12m; the dashboard decides brand vs non-brand)', 'month, query, clicks, impressions', 'Search Console via Coefficient', 'calc_gsc_monthly'],
  gsc_targets: ['Search Console target keywords by week (summarised in the sheet from the one-time backfill (gsc_backfill_1/2, 30 Mar–2 Dec 2026) plus the weekly append import gsc_queries_weekly)', 'date, query, clicks, impressions, pos_x_impr', 'Search Console: Search Analytics for Sheets backfill + Coefficient weekly append', 'calc_gsc_targets'],
  gsc_spikes: ['Search Console pages with 1,000+ and queries with 300+ impressions on a day (context for flagged impression spikes; zero-click queries are mostly missing because the query import keeps the rows with clicks)', 'date, type, item, clicks, impressions', 'Search Console via Coefficient', 'calc_gsc_spikes'],
  gsc_pages_fy26: ['Search Console clicks and impressions by page and month, Aug 2025 to Mar 2026 (prior year for YoY; summarised from the static import gsc_pages_fy26, which never refreshes)', 'month, page, clicks, impressions', 'Search Console via Coefficient (one-time import)', 'calc_gsc_pages_fy26'],
  gsc_daily: ['Search Console daily totals from 4 Aug 2025 (YoY and bot-like impression spike checks)', 'date, clicks, impressions, position', 'Search Console via Coefficient', 'gsc_daily'],
  gsc_top: ['Search Console queries with 50+ monthly impressions (the dashboard removes brand queries)', 'month, query, clicks, impressions', 'Search Console via Coefficient', 'calc_gsc_top'],
  gads: ['Google Ads performance', 'month, campaign, ad_group, ad, landing_page, impressions, clicks, cost, conversions', 'Google Ads via Coefficient'],
  gads_geo: ['Google Ads cost by user country (optional, sharpens regional cost)', 'month, country, cost, clicks, impressions', 'Google Ads via Coefficient'],
  li_page: ['LinkedIn page followers and totals', 'month, followers_total, followers_gained, followers_lost, impressions, reactions, comments, shares, posts', 'LinkedIn via Coefficient or monthly export'],
  li_posts: ['LinkedIn organic posts', 'date, post, impressions, clicks, reactions, comments, shares', 'LinkedIn via Coefficient or monthly export'],
  serp: ['SERP top 10 for target keywords', 'month, keyword, rank, url, domain, page_type', 'Semrush, monthly Claude task'],
  kw_clusters: ['Semrush keyword clusters by month (Position Tracking tags)', 'month, cluster, visibility_pct, avg_position', 'Semrush, monthly Claude task', 'kw_clusters'],
  kw_positions: ['Weekly target keyword positions', 'date, keyword, position, url', 'Semrush, weekly or monthly'],
  bing_ai_queries: ['Bing AI Performance: grounding queries (the questions Copilot and Bing AI used when they cited fernway.example)', 'month, query, citations', 'Bing Webmaster Tools, copied by hand monthly (manual for now)'],
  gsc_ai_pages: ['Search Console generative AI report: fernway.example pages shown in AI Overviews and AI Mode', 'month, page, clicks, impressions', 'Search Console, copied by hand monthly (manual for now)'],
  email_links: ['Top clicked links per email', 'month, email, link, clicks', 'HubSpot export, monthly'],
};
DS.aeoHS.monthly = true; DS.aeoLinks.monthly = true;
Object.entries(SHEETS).forEach(([k, [label, cols, via, tab]]) => DS['sh_' + k] = { label, cols, src: via, mode: /Manual/.test(via) ? 'manual' : /monthly|Semrush/.test(via) ? 'monthly' : 'sheet', sheet: tab || k, load: () => sheet(tab || k).then(rows => rows.filter(r => !/^#/.test(String(Object.values(r)[0] || '')))) });

function need(keys) { keys.forEach(k => { if (!S.st[k]) runDS(k); }); }
/* ---------- shared cache ----------
   The last good result of every data source is saved in the page database (cloud, shared by everyone who opens the page).
   - A fresh-enough copy (under CACHE_TTL) is used instead of calling HubSpot, so one refresh serves the whole team.
   - When a live call fails (HubSpot daily limit, connector down, expired sign-in) the saved copy is shown, with its date.
   - Only a successful live load overwrites it, so the copy never goes blank. Retry / Refresh live skip the cache. */
const CACHE_TTL = { hubspot: 6 * 3600e3, fibbler: 6 * 3600e3, sheet: 2 * 3600e3 };
const CACHE_CHUNK = 300000;
const cacheTTL = k => DS[k].sheet ? CACHE_TTL.sheet : DS[k].srv ? CACHE_TTL.fibbler : CACHE_TTL.hubspot;
const cacheKey = k => ('c_' + k + (DS[k].monthly ? '_' + S.month : '')).replace(/[^a-zA-Z0-9_-]/g, '_');
const CACHE_SIDE = { leads: { get: () => ({ leadsAll: S.d.leadsAll }), put: x => { if (x && x.leadsAll) S.d.leadsAll = x.leadsAll; } }, emailStats: { get: () => ({ emAsset: S._emAsset }), put: x => { if (x && x.emAsset) S._emAsset = x.emAsset; } } };
async function gzEnc(str) { if (!window.CompressionStream) return { enc: 'json', s: str }; const buf = await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); const u = new Uint8Array(buf); let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return { enc: 'gzip64', s: btoa(b) }; }
async function gzDec(enc, s) { if (enc !== 'gzip64') return s; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
async function cacheGet(k) {
  const db = S.cap.db; if (!db) return null; const key = cacheKey(k);
  const m = await db.doc('cache/' + key).get(); if (!m || !m.exists) return null; const meta = m.data(); if (!meta || !meta.chunks) return null;
  const parts = await Promise.all([...Array(meta.chunks)].map((_, i) => db.doc('cache/' + key + '_' + i).get()));
  if (parts.some(p => !p || !p.exists || (p.data() || {}).ver !== meta.ver)) return null;
  const body = JSON.parse(await gzDec(meta.enc, parts.map(p => p.data().s).join('')));
  return { at: meta.at, d: body.d, side: body.side };
}
async function cachePut(k, d) {
  const db = S.cap.db; if (!db || S.canWrite === false) return; const key = cacheKey(k);
  try {
    const body = JSON.stringify({ d, side: CACHE_SIDE[k] ? CACHE_SIDE[k].get() : null }), z = await gzEnc(body), ver = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const n = Math.max(1, Math.ceil(z.s.length / CACHE_CHUNK));
    for (let i = 0; i < n; i++) await db.doc('cache/' + key + '_' + i).set({ ver, s: z.s.slice(i * CACHE_CHUNK, (i + 1) * CACHE_CHUNK) });
    await db.doc('cache/' + key).set({ ver, chunks: n, enc: z.enc, at: Date.now(), ds: k, month: DS[k].monthly ? S.month : '', bytes: z.s.length, by: S.me || '' });
  } catch (e) { console.warn('cache save', k, e); }
}
const cacheApply = (k, c) => { S.d[k] = c.d; if (CACHE_SIDE[k]) CACHE_SIDE[k].put(c.side); };
async function runDS(k) {
  S.st[k] = { state: 'loading' };
  const ds = DS[k], live = (S._freshUntil || 0) > Date.now(), canCache = !!S.cap.db && !ds.noCache;
  let c = null;
  if (canCache) { try { c = await cacheGet(k); } catch (e) { c = null; } }
  if (c && !live && Date.now() - c.at < cacheTTL(k)) { cacheApply(k, c); S.st[k] = { state: 'ok', at: c.at, n: Array.isArray(c.d) ? c.d.length : null, cached: true }; softRender(); return; }
  try {
    if (S._degraded) delete S._degraded[k];
    const d = await ds.load();
    const why = S._degraded && S._degraded[k];
    if (why && c) { cacheApply(k, c); S.st[k] = { state: 'ok', at: c.at, n: Array.isArray(c.d) ? c.d.length : null, cached: true, stale: true, liveErr: 'Part of the live load failed (' + why + ')' }; return; }
    S.d[k] = d; S.st[k] = { state: (Array.isArray(d) && !d.length && ds.sheet) ? 'empty' : 'ok', at: Date.now(), n: Array.isArray(d) ? d.length : null };
    if (why) S.st[k].partial = why;
    if (canCache && !why && !(Array.isArray(d) && !d.length)) cachePut(k, d);
  } catch (e) {
    if (c && !(e && e.code === 'sheet_unset')) { cacheApply(k, c); S.st[k] = { state: 'ok', at: c.at, n: Array.isArray(c.d) ? c.d.length : null, cached: true, stale: true, liveErr: (e && e.message) || String(e) }; }
    else S.st[k] = { state: e && e.code === 'sheet_unset' ? 'unset' : 'error', code: (e && e.code) || 'error', msg: (e && e.message) || String(e) };
  } finally { softRender(); }
}
const ok = k => S.st[k] && S.st[k].state === 'ok';
const loading = k => !S.st[k] || S.st[k].state === 'loading';
function errHelp(k) {
  const s = S.st[k] || {}, srv = DS[k].sheet ? GS : HS;
  const m = { needs_reauth: `Reconnect ${srv} in claude.ai Settings → Connectors, then press Retry.`, server_not_connected: `Add the ${srv} connector in claude.ai Settings → Connectors, then press Retry.`, selection_required: `You have more than one ${srv} connector. Choose one when Claude asks, then press Retry.`, not_in_manifest: `${srv} is turned off for this page. Allow it in the page's connector settings, then press Retry.`, approval_required: `This read needs your approval. Press Retry and allow ${srv}.`, consent_required: `Allow ${srv} for this page when asked, then press Retry.`, blocked_by_policy: `Your organization blocks this ${srv} tool. Ask an admin.`, no_mcp: 'This view cannot reach your connectors. Open the page in claude.ai while signed in.', server_unavailable: `${srv} did not answer. Press Retry in a minute.` };
  return m[s.code] || (s.msg ? `${srv} returned an error: ${String(s.msg).slice(0, 260)}` : 'Could not load.');
}
/* Block shown in place of a section whose data is not there yet. Returns '' when the data is ready. */
function gate(keys, what) {
  const out = [];
  for (const k of keys) {
    const s = S.st[k] || { state: 'loading' }, ds = DS[k];
    if (s.state === 'ok') continue;
    if (s.state === 'loading') out.push(`<div class="ph">Loading ${esc(ds.label)}…</div>`);
    else if (s.state === 'unset') out.push(`<div class="ph"><b>Waiting on the data-layer sheet.</b> ${esc(what || ds.label)} reads the <code>${esc(ds.sheet)}</code> tab. Save the sheet ID under Goals &amp; inputs → Settings.</div>`);
    else if (s.state === 'empty') out.push(`<div class="ph"><b>Placeholder: no rows yet in <code>${esc(ds.sheet)}</code>.</b> ${esc(what || ds.label)} fills in once this tab has data (${esc(ds.src)}). Expected columns: <code>${esc(ds.cols)}</code>.</div>`);
    else out.push(`<div class="err"><b>${esc(ds.label)}:</b> ${esc(errHelp(k))} <button class="sm" data-retry="${k}">Retry</button></div>`);
  }
  return out.join('');
}

/* ---------- filters and shared calcs ---------- */
const regOK = x => S.region === 'ALL' || x.region === S.region;
/* LeadSet: counted leads that carry their Unworkable twins in ._u. filter() and groupBy() apply the same test to both, so any slice of leads() knows its own Unworkable count via unwN(). */
class LeadSet extends Array { static get [Symbol.species]() { return Array; } filter(f, t) { return mkSet(Array.prototype.filter.call(this, f, t), (this._u || []).filter(f, t)); } }
const mkSet = (c, u) => { const r = new LeadSet(); c.forEach(x => r.push(x)); r._u = u || []; return r; };
const unwN = a => (a && a._u ? a._u.length : 0);
/* Lead-spike days a user removed on the Anomalies page drop out everywhere. */
const anomOutLead = l => !!(S.anomLeadOut && S.anomLeadOut.size && S.anomLeadOut.has(l.ch + '|' + l.date));
const leadPool = all => mkSet((S.d.leads || []).filter(l => !isUnworkable(l) && !anomOutLead(l) && (all || !l.excluded)), (S.d.leadsAll || S.d.leads || []).filter(l => isUnworkable(l) && !anomOutLead(l) && (all || !l.excluded)));
const leads = (all) => leadPool(all).filter(regOK);
/* Lead status mix: every inbound lead before the Disqualified Reason filter (Apr 1 backfill, Forum and Roundtable still out). Only the status mix tables use it. */
const allLeads = () => (S.d.leadsAll || []).filter(l => !l.excluded && !anomOutLead(l) && regOK(l));
const OUT_DESC = 'Every inbound lead, split by where it stands today. The columns add up to Leads. Graveyard = Unworkable. Nurture = every other disqualified lead. The rest are split by lead stage.';
const OUT_ST = [['g', 'Graveyard', 'Unworkable: removed from MQL (same rule as the Unworkable columns)'], ['nu', 'Nurture', 'Disqualified, any other status'], ['new', 'New', 'Lead stage New: not worked yet'], ['attempting', 'Attempting', 'Lead stage Attempting'], ['connected', 'Connected', 'Lead stage Connected'], ['discovery', 'Discovery', 'Lead stage Discovery'], ['sql', 'SQL', 'Lead stage Sales Qualified']];
function outcomeTbl(first, groups) { const row = (k, v) => { const o = { k, n: v.length, g: v.filter(isGraveDQ).length, nu: v.filter(isNurtureDQ).length }; ['new', 'attempting', 'connected', 'discovery', 'sql'].forEach(st => o[st] = v.filter(l => l.stage === st && !isUnworkable(l)).length); return o; };
  const R = groups.map(([k, v]) => row(k, v)).filter(r => r.n), all = groups.flatMap(x => x[1]); if (R.length) R.push({ ...row('Total', all), _tot: 1 });
  const c = (k, l, t) => ({ l, n: 1, raw: 1, t, f: r => `${fi(r[k])} <span class="small">${pct(r[k], r.n)}</span>` });
  return tbl([{ l: first, k: 'k' }, { l: 'Leads', n: 1, t: 'Every inbound HubSpot lead. The columns to the right add up to this.', f: r => fi(r.n) }, ...OUT_ST.map(x => c(...x))], R, { empty: 'No leads for this selection.' }); }
const outcomeSec = (title, first, groups) => sec(title, 'live', OUT_DESC, outcomeTbl(first, groups));
/* Deal region, fixed so it does not depend on the order HubSpot returns contacts in:
   1) the region of the inbound lead's contact linked to the deal (latest lead created on or before the deal; else earliest), so deal and lead tables agree;
   2) otherwise the most common region among the deal's contacts (ties: lowest contact ID). */
function majorityRegion(regs) { const c = {}; regs.filter(x => x[1] !== 'NA').sort((a, b) => (a[0].length - b[0].length) || (a[0] < b[0] ? -1 : 1)).forEach(([, r], i) => { c[r] = c[r] || { n: 0, i }; c[r].n++; }); const k = Object.keys(c).sort((a, b) => c[b].n - c[a].n || c[a].i - c[b].i); return k[0] || 'NA'; }
function fixDealRegions() { const D0 = S.d.deals, L0 = S.d.leadsAll || S.d.leads; if (!D0 || !L0 || (S._drSrc === D0 && S._drL === L0)) return; S._drSrc = D0; S._drL = L0;
  const by = new Map(); L0.forEach(l => (l.deals || []).forEach(id => { const a = by.get(id); a ? a.push(l) : by.set(id, [l]); }));
  D0.forEach(d => { const ls = (by.get(d.id) || []).filter(l => l.region && l.region !== 'NA'); if (!ls.length) { d.region = d.regionContact; return; } const before = ls.filter(l => l.date <= d.created).sort((a, b) => a.date < b.date ? 1 : -1); d.region = (before[0] || ls.slice().sort((a, b) => a.date < b.date ? -1 : 1)[0]).region; }); }
const deals = () => { fixDealRegions(); return (S.d.deals || []).filter(regOK); };
/* Customers and revenue: new business deals (the only deals this report loads) that closed won. */
const wonAmt = ds => sum((ds || []).filter(d => d && d.won), d => d.amount);
const COHORT_T = 'Cohort view: deals are counted by when they were created (on lead tables, by when the lead was created) and followed forward, so later stages keep filling in. A deal created before Apr 1, 2026 is not counted here, even if it closed this year.';
const CUR_T = 'Amounts are in company currency (US$), converted by HubSpot.';
const CUST_T = 'Customers = new business deals in this row that have closed won. Revenue = their closed-won amount.';
const custCols = (n, a) => [{ l: 'Customers', n: 1, t: CUST_T, f: r => fi(n(r)) }, { l: 'Revenue', n: 1, t: CUST_T, f: r => money(a(r)) }];
const fyDeals = () => deals().filter(d => d.created >= FY.start);
const inboundDeal = d => d.ch !== 'non_inbound';
const dealById = () => { if (!S._dmap || S._dmapSrc !== S.d.deals) { S._dmap = new Map((S.d.deals || []).map(d => [d.id, d])); S._dmapSrc = S.d.deals; } return S._dmap; };
const leadDeals = l => l.deals.map(id => dealById().get(id)).filter(Boolean);
/* A deal counts as qualified once it has entered the Qualified stage. Every deal past Qualified carries that date, so the date is the test; later stages are a fallback. */
const isQual = d => !!(d && (d.qual || ['qualified', 'validation', 'shortlisted', 'award', 'won'].includes(d.stage)));
const qualDate = d => d.qual || (isQual(d) ? d.created : '');
const leadQual = l => leadDeals(l).some(isQual);
const isSQL = l => l.stage === 'sql' || l.deals.length > 0;
const prevMonth = () => nextMonth(S.month, -1);
function goalFor(kind, ch, month) { const c = cfg(), rf = c.reforecast; const t = (rf.active && rf.effectiveMonth && month >= rf.effectiveMonth && rf[kind] && Object.keys(rf[kind]).length) ? rf[kind] : c.goals[kind]; const row = (t && t[ch]) || {}; return S.region === 'ALL' ? sum(REGIONS, r => row[r[0]]) : (+row[S.region] || 0); }
const goalMonth = (kind, ch, month) => goalFor(kind, ch, month) / 12;
const goalPace = (kind, ch, uptoMonth) => { let t = 0; for (const m of monthsBetween(FY.startMonth, uptoMonth)) { const frac = m === curMonth() ? +today().slice(8, 10) / +monthEnd(m).slice(8) : 1; t += goalMonth(kind, ch, m) * frac; } return t; };
/* closed-won goal: one full-year number for customers (n) and revenue (rev), all regions, paced like the other goals (÷ 12, current month pro-rated) */
const wonGoal = k => +((cfg().goals.won || {})[k]) || 0;
const wonPace = (k, upto) => { const g = wonGoal(k); if (!g) return 0; let t = 0; for (const m of monthsBetween(FY.startMonth, upto)) t += g / 12 * (m === curMonth() ? +today().slice(8, 10) / +monthEnd(m).slice(8) : 1); return t; };
const goalFY = (kind, ch) => { let t = 0; for (const m of fyAll()) t += goalMonth(kind, ch, m); return t; };
function pacePill(actual, pace, unw) { const uTxt = unw ? ` <span class="small" title="${esc(UNW_T)}">${fi(unw)} Unworkable not counted</span>` : ''; if (!pace) return '<span class="pill m">no goal</span>' + uTxt; const r = actual / pace; return `<span class="pill ${r >= 0.95 ? 'g' : r >= 0.75 ? 'w' : 'b'}" title="${esc(fi(actual) + ' counted toward goal. ' + GOAL_NOTE)}">${(r * 100).toFixed(1)}% of pace</span>` + uTxt; }
/* Spend per channel and month. Paid search and paid social use ad-platform cost from the data-layer sheet (Google Ads and LinkedIn Ads via Coefficient) for any month the sheet has; otherwise the amount typed in under Goals & inputs. */
let adSpendM = (ch, m) => { try { if (ch === 'paid_search' && ok('sh_gads')) { const a = V.paidsearch.ads().filter(r => r.m === m); return a.length ? sum(a, r => r.cost) : null; } if (ch === 'paid_social' && ok('sh_li_ads')) { const a = (S.d.sh_li_ads || []).filter(r => (rowMonth(r) || toMonth(pk(r, /month|date/))) === m); return a.length ? sum(a, r => num(pk(r, /^(spend|cost)$|(^|_)(spend|cost)(_|$)/, /per|avg|average|cpc|cpm/))) : null; } } catch (e) { } return null; };
/* Spend by channel and month. One source per channel: ad data (paid search, paid social), program tabs (Publishers into Other campaigns, Conferences into Industry Events), else the amounts typed under Goals & inputs. */
const inMonth = (d, m) => String(d || '').slice(0, 7) === m;
const PROG_SPEND = { other: { tab: 'publishers', label: 'Publishers tab', f: m => sum((S.promos || []).filter(p => inMonth(p.date, m)), p => +p.cost || 0) }, events: { tab: 'conferences', label: 'Conferences tab', f: m => sum((S.events || []).filter(e => inMonth(e.date, m)), e => +e.spend || +e.budget || 0) } };
const AD_SPEND = { paid_search: 'Google Ads (data-layer sheet)', paid_social: 'LinkedIn Ads via Fibbler' };
const roundtableSpendM = m => sum((S.dinners || []).filter(d => inMonth(d.date, m)), d => +d.spend || +d.budget || 0);
const spendTyped = (ch, m) => +((cfg().spend[m] || {})[ch]) || 0;
const spendSrc = (ch, m) => AD_SPEND[ch] ? (adSpendM(ch, m) != null ? 'ads' : '') : PROG_SPEND[ch] ? 'tab' : spendTyped(ch, m) ? 'typed' : '';
const spendM = (ch, m) => { if (AD_SPEND[ch]) { const a = adSpendM(ch, m); return a != null ? a : 0; } if (PROG_SPEND[ch]) return PROG_SPEND[ch].f(m); return spendTyped(ch, m); };
const spendFor = (ch, months) => sum(months, m => spendM(ch, m));
/* month-over-month change. While the report month is still in progress, the previous month is scaled to the same share of the month (days elapsed ÷ days in month), so month length does not matter. */
function delta(cur, prev) { if (!prev) return ''; const inP = S.month === curMonth(), day = +today().slice(8, 10), dim = +monthEnd(S.month).slice(8), f = inP ? day / dim : 1, base = prev * f, d = (cur - base) / base * 100, pl = mLabel(prevMonth());
  const tip = inP ? `MTD vs LMTD: ${mLabel(S.month)} to date (day ${day} of ${dim}, ${Math.round(f * 100)}% of the month) against ${pl} pro-rated to the same share of the month: ${fi(Math.round(prev))} × ${Math.round(f * 100)}% = ${fi(Math.round(base))}. Pro-rating by share of the month means 30- and 31-day months compare fairly.` : `Full month vs full month: ${mLabel(S.month)} is complete, so it is compared with all of ${pl}. MTD vs LMTD (pro-rated) applies only while the report month is still in progress.`;
  return `<span class="${d >= 0 ? 'up' : 'dn'}" title="${esc(tip)}">${d >= 0 ? '+' : ''}${d.toFixed(1)}% ${inP ? 'MTD vs LMTD' : 'vs ' + pl + ' (full months)'}</span>`; }
/* FYTD actual against the goal's expected-by-now figure, for tiles */
const paceVs = (actual, pace, unw) => pace ? `vs ${fi(Math.round(pace))} expected by now ${pacePill(actual, pace, unw)}` : pacePill(actual, pace, unw);
const rate = (a, b, min = 15) => b < min ? `<span class="small" title="Fewer than ${min} records; rate hidden">n=${b}</span>` : pct(a, b);

/* ---------- small renderers ---------- */
const tag = mode => ({ live: '<span class="tag live">LIVE · HubSpot</span>', sheet: '<span class="tag live">SCHEDULED · Sheet</span>', sheetr: '<span class="tag live">SCHEDULED · Sheet</span>', monthly: '<span class="tag monthly">MONTHLY PROVISION</span>', manual: '<span class="tag manual">MANUAL ENTRY</span>', fib: '<span class="tag live">LIVE · Fibbler</span>' }[mode] || '');
const readmeUrl = () => { const id = (cfg().settings.sheetId || '').trim(); return id ? `https://docs.google.com/spreadsheets/d/${id}/edit` : ''; };
const MODE_NOTE = { live: 'Read live from HubSpot through your own HubSpot connector each time the page opens (cached 30 minutes).', sheet: 'Read from the data-layer Google Sheet, which Coefficient refreshes on a schedule.', sheetr: 'Read from the data-layer Google Sheet, which Coefficient refreshes on a schedule.', monthly: 'Filled once a month by a Claude task or a manual export into the data-layer sheet.', manual: 'Typed in by the team on this dashboard and saved for everyone.' };
/* Source notes for key sections, matched on the start of the section title. */
const SRC_NOTES = [
  ['MQL (Lead) vs goal', 'HubSpot Lead objects created in the month, Channel Category = Inbound plus channel ABM, grouped by the lead\'s Channel property. Forum and Roundtable leads, the Apr 1 backfill and leads with an excluded Disqualified Reason (Consultant, No contact information, Competitor, Existing Customer, Too small, Spam, Not a Prospect) are excluded. Goals come from the FY2027 Marketing Plan, entered under Goals & inputs; pace = FY goal ÷ 12 per month.'],
  ['Deals created', 'HubSpot deals in the New Business pipeline, by the deal\'s Channel property and create date. Renewals, upsells and billing deals are excluded.'],
  ['Qualified deals', 'A deal is qualified once it has entered the Qualified stage of the New Business pipeline (HubSpot property: Date entered Qualified). Deals that later moved on, won or lost still count.'],
  ['By region', 'Region is the HubSpot Region property on the lead\'s contact. A deal takes the region of the contact on its linked inbound lead (the contact whose MQL the spend drove); a deal with no linked lead takes the most common region among its contacts.'],
  ['By Campaign', 'Recent Campaign at MQL on the Lead object. Deals follow the lead-to-deal association, so totals can differ from the channel tables.'],
  ['Cost and return', 'Spend: typed in monthly under Goals & inputs. MQL: HubSpot leads by channel. Deals, qualified, won and pipeline: HubSpot New Business deals created this fiscal year with that deal channel.'],
  ['All inbound leads', 'HubSpot Lead objects grouped by month created. Deal columns use the lead\'s associated deals and the first deal created on or after the lead date. Qualified = that deal entered the Qualified stage.'],
  ['By channel', 'HubSpot Lead objects grouped by the lead\'s Channel property, then by month created.'],
  ['Top emails', 'HubSpot marketing email analytics, totals since each email was published. Opens and clicks exclude bot activity. Email copy is HubSpot\'s stored body text.'],
  ['Deliverability', 'HubSpot marketing email analytics by month. Suppressed = sends HubSpot withheld from contacts it classes as unengaged.'],
  ['List engagement', 'HubSpot contact counters: marketing emails delivered, opened, and sends since last engagement (all time).'],
  ['Cost and HubSpot conversions', 'Cost, impressions and clicks: Google Ads via Coefficient (gads tab). Responses, new contacts, MQLs, SQL, qualified and deals: HubSpot only, never Google Ads conversions.'],
  ['Traffic by LLM', 'GA4 sessions via Coefficient (ga4_llm tab), kept when the session source contains a match text from the llm_sources tab.'],
  ['Target keywords', 'Google Search Console via Coefficient, summarised by formulas in calc_gsc_targets. Position is impression-weighted.'],
  ['Page types on the results', 'Semrush top 10 organic results (US) for each top-tier keyword, pulled monthly by Claude, with page type labelled by Claude.'],
  ['Follower growth', 'LinkedIn Pages via Coefficient (li_page and li_posts tabs).'],
  ['LinkedIn Ads', 'LinkedIn Ads via Coefficient (li_ads tab) for spend and delivery. Every conversion figure is from HubSpot.'],
];
const srcNote = (title, mode) => { const hit = SRC_NOTES.find(([k]) => String(title).startsWith(k)); return hit ? hit[1] : [].concat(mode).map(m => MODE_NOTE[m]).filter(Boolean).join(' '); };
const infoTip = text => text ? `<span class="info" tabindex="0" aria-label="Data source">i<span class="tip" role="tooltip">${esc(text)}${readmeUrl() ? ` <a href="${readmeUrl()}" target="_blank" rel="noopener">Learn more</a>` : ''} · <a href="#status" data-tab="status">Data status</a></span></span>` : '';
const sec = (title, mode, desc, body, id) => `<section class="sec"${id ? ` id="${id}"` : ''}><h2>${esc(title)} ${infoTip(srcNote(title, mode))} ${Array.isArray(mode) ? mode.map(tag).join(' ') : tag(mode)}${S.region !== 'ALL' && [].concat(mode).some(x => x === 'sheet' || x === 'monthly') && ![].concat(mode).includes('live') ? ' <span class="tag" title="This source has no region breakdown, so the region filter does not apply here">ALL REGIONS</span>' : ''}</h2>${desc ? `<p class="d">${desc}</p>` : ''}${body}</section>`;
/* Sparkline: one value per month (or week). null = no data. reverse = lower is better (rank positions). */
function spark(vals, opt = {}) { const v = (vals || []).map(x => (x == null || !isFinite(x)) ? null : +x), pts = v.filter(x => x != null); if (pts.length < 2) return ''; const w = opt.w || 78, h = opt.h || 22, mn = Math.min(...pts), mx = Math.max(...pts), rg = (mx - mn) || 1, n = v.length, X = i => 3 + i * (w - 6) / (n - 1), Y = x => { const t = (x - mn) / rg; return (opt.reverse ? t : 1 - t) * (h - 8) + 4; }; let d = '', pen = false, last = null, area = ''; v.forEach((x, i) => { if (x == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1); pen = true; last = [X(i), Y(x)]; });
  if (pts.length === v.length) area = `<path d="${d}L${X(n - 1).toFixed(1)} ${h - 1}L${X(0).toFixed(1)} ${h - 1}Z" fill="currentColor" opacity=".12"/>`;
  return `<svg class="sp" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Trend: ${pts.map(x => Math.round(x * 10) / 10).join(', ')}"><title>${pts.map(x => Math.round(x * 10) / 10).join(' → ')}</title>${area}<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.3" fill="var(--accent)"/></svg>`; }
const shareOf = (v, tot) => tot ? (v / tot * 100).toFixed(0) + '%' : '–';
const withShare = (txt, v, tot) => `${txt} <span class="small">${shareOf(v, tot)}</span>`;
const spMonths = () => fyMonths().filter(m => m <= S.month);
const trendCol = (fn, label = 'Trend', opt) => ({ l: label, raw: 1, t: 'By month, April to the selected month', f: r => r._tot && !opt ? spark(spMonths().map(m => fn(r, m))) : spark(spMonths().map(m => fn(r, m)), opt) });
const tile = (l, v, s, sp, note) => `<div class="tile"><div class="l"><span>${esc(curLabel(l))}${note || curTip(l) ? ' ' + infoTip([note, curTip(l)].filter(Boolean).join(' ')) : ''}</span>${sp ? spark(sp.v || sp, sp.o) : ''}</div><div class="v">${v}</div><div class="s">${s || '&nbsp;'}</div></div>`;
/* Currency for cost and spend, per page. Google Ads and LinkedIn spend arrive in US$ (the ad accounts' currency, confirmed in Fibbler); HubSpot deal amounts are US$.
   Every typed cost is entered in USD (US$): publisher promotions, conference events, Roundtable dinners and the Goals & inputs spend table. Everything on the dashboard is US$. */
const CUR_TAB = { paidsearch: ['US$', 'Google Ads cost, in the ad account currency (US$).'], paidsocial: ['US$', 'LinkedIn Ads spend, in the ad account currency (US$).'], publishers: ['US$', 'Promotion costs are entered in USD (US$).'], conferences: ['US$', 'Event budget and spend are entered in USD (US$), the same currency as deal amounts.'], roundtable: ['US$', 'Dinner budget and spend are entered in USD (US$).'], overview: ['US$', 'All spend is in USD (US$): paid search and paid social from the ad accounts, the rest from the program tabs and Goals & inputs.'], inputs: ['US$', 'All spend is in USD (US$). Enter amounts in USD.'], commercial: ['US$', 'Deal amounts in company currency (US$).'] };
const COST_RE = /\b(cost|spend|budget|cpc)\b/i;
const curLabel = l => { const c = CUR_TAB[S.tab]; return c && COST_RE.test(l) && !/\$|USD|mixed/i.test(l) ? `${l} (${c[0]})` : l; };
const curTip = l => { const c = CUR_TAB[S.tab]; return c && COST_RE.test(l) ? c[1] : ''; };
function tbl(cols, rows, opt = {}) {
  if (!rows.length) return `<div class="ph">${esc(opt.empty || 'No rows for this selection.')}</div>`;
  /* grouped headers: the first column of every group after the first gets a divider (class gs) in the header and body, so each column reads as part of its group */
  const gs = new Set(); if (opt.groups) opt.groups.reduce((at, [, sp], gi) => { if (gi) gs.add(at); return at + sp; }, 0);
  /* deal columns and deal groups get the cohort note (and the currency note for amounts) in their hover text */
  const tip = c => { const l = String(c.l || '').toLowerCase(), deal = /^(deals?( fytd| created)?|qualified( deal)?|pipeline( fytd)?|amount|customers|revenue|won|with deal|deal → qualified|lead → deal|lead → qualified|≤\s?\d+\s?d(ays)?|to date|91–180d|181d\+|median days( to deal)?)$/.test(l), amt = /^(pipeline( fytd)?|amount|revenue)$/.test(l); return [c.t, deal ? COHORT_T : '', amt ? CUR_T : '', curTip(c.l || '')].filter(Boolean).join(' '); };
  const gTip = gl => /deal|qualified|pipeline|closed won|value/i.test(gl) ? COHORT_T : '';
  const cell = (c, r, i) => { const v = c.f ? c.f(r) : r[c.k]; return `<td class="${c.n ? 'n' : ''} ${c.cls ? c.cls(r) : ''}${gs.has(i) ? ' gs' : ''}">${c.raw ? v : esc(v)}</td>`; };
  return `<div class="tw"><table${opt.nosort ? '' : ' class="srt"'}><thead>${opt.groups ? `<tr class="grp">${opt.groups.map(([gl, sp], gi) => `<th colspan="${sp}" class="grp${gi ? ' gs' : ''}"${gTip(gl) ? ` title="${esc(gTip(gl))}"` : ''}>${gl ? `<span>${esc(gl)}</span>` : ''}</th>`).join('')}</tr>` : ''}<tr>${cols.map((c, i) => `<th class="${c.n ? 'n' : ''}${opt.nosort || !c.l ? '' : ' sortable'}${gs.has(i) ? ' gs' : ''}"${opt.nosort || !c.l ? '' : ` data-sc="${i}" tabindex="0" aria-sort="none"`}${tip(c) ? ` title="${esc(tip(c))}"` : ''}>${esc(curLabel(c.l || ''))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr class="${r._tot ? 'tot' : ''} ${r._dim ? 'dim' : ''}${r._pin ? ' pin' : ''}${r._cls ? ' ' + r._cls : ''}"${r._title ? ` title="${esc(r._title)}"` : ''}>${cols.map((c, i) => cell(c, r, i)).join('')}</tr>`).join('')}</tbody></table></div>${opt.foot ? `<div class="small" style="margin-top:6px">${opt.foot}</div>` : ''}`;
}
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function chart(id, type, labels, datasets, opt = {}) {
  const el = document.getElementById(id); if (!el || !window.Chart) return;
  const ink = css('--ink'), muted = css('--muted'), line = css('--line');
  Chart.defaults.font.family = css('--f-body'); Chart.defaults.color = muted;
  const c = new Chart(el, { type, data: { labels, datasets }, options: { responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
    plugins: { legend: { display: datasets.length > 1 && !opt.noLegend, position: 'bottom', labels: { boxWidth: 10, boxHeight: 10, color: ink, font: { size: 11 } } }, tooltip: { callbacks: opt.tip ? { label: opt.tip } : {} } },
    scales: opt.noScales ? {} : { x: { stacked: !!opt.stacked, grid: { display: false }, ticks: { color: muted } }, y: { stacked: !!opt.stacked, beginAtZero: true, grid: { color: line }, ticks: { color: muted, callback: opt.yfmt || (v => v.toLocaleString('en-US')) }, reverse: !!opt.reverse, ...(opt.ymax ? { max: opt.ymax } : {}) }, ...(opt.y2 ? { y2: { position: 'right', beginAtZero: true, grid: { display: false }, ticks: { color: muted, callback: opt.y2fmt || (v => v) } } } : {}) } } });
  S.charts.push(c);
}
const canvas = (id, small) => `<div class="cw ${small ? 's' : ''}"><canvas id="${id}" role="img" aria-label="chart"></canvas></div>`;
const series = (label, data, color, extra = {}) => ({ label, data, backgroundColor: color, borderColor: color, borderWidth: extra.type === 'line' || extra.line ? 2 : 0, pointRadius: extra.type === 'line' || extra.line ? 2 : 0, tension: .25, ...extra });

/* ---------- views registry and render ---------- */
const V = {};
const NAV = [['Summary', ['overview', 'cohorts']], ['Programs', ['seo', 'web', 'publishers', 'roundtable', 'paidsearch', 'paidsocial', 'conferences', 'webinars', 'email', 'aeo', 'social', 'journeys']], ['Record', ['log', 'inputs', 'recon', 'anomalies', 'backups', 'status', 'readme']]];
const noteKey = (m, t) => m + '__' + t;
function renderNav() {
  const af = document.activeElement; if (af && /^f-/.test(af.id || '') && $('#nav').children.length && !S._navForce) return;
  $('#nav').innerHTML = sideFilters() + NAV.map(([g, tabs]) => `<div class="nav-g">${g}</div>` + tabs.map(t => { const n = S.notes[noteKey(S.month, t)]; const has = n && ((n.obs || '').trim() || (n.steps || []).length); const dot = V[t].notes === false ? '' : `<span class="dot ${has ? 'has' : ''}" title="${has ? 'Owner notes entered for ' + mLabel(S.month) : 'No owner notes yet for ' + mLabel(S.month)}"></span>`; return `<a data-tab="${t}" class="${S.tab === t ? 'on' : ''}" href="#${t}">${esc(V[t].nav || V[t].title)}${dot}</a>`; }).join('')).join('');
}
function header(v) { return `<div class="bar"><div><h1>${esc(v.title)}</h1><div class="sub">${v.sub || ''}</div></div><div class="ctl small">${v.noFilters ? '' : `Showing <b style="color:var(--ink)">${mLabel(S.month)}${S.month === curMonth() ? ' (month to date)' : ''}</b> and fiscal year to date · ${S.region === 'ALL' ? 'all regions' : esc(REG_LABEL[S.region])}`}</div></div>`; }
function sideFilters() { const months = fyMonths(); return `<div class="filt"><label for="f-month">Report month</label><select id="f-month">${months.map(m => `<option value="${m}" ${m === S.month ? 'selected' : ''}>${mLabel(m)}${m === curMonth() ? ' (to date)' : ''}</option>`).join('')}</select><label for="f-region">Region</label><select id="f-region"><option value="ALL">All regions</option>${REGIONS.map(r => `<option value="${r[0]}" ${S.region === r[0] ? 'selected' : ''}>${r[1]}</option>`).join('')}</select><div class="small">One month for the whole report. Every page shows this month and the fiscal year to date.</div><button class="sm" data-act="refreshAll" style="margin-top:8px;width:100%" title="Re-reads HubSpot and the data sheet now, skipping the 30-minute cache. Use it after changing something in HubSpot.">Refresh data</button><div class="small" id="f-loaded">${(() => { const t = Math.min(...Object.values(S.st).filter(x => x && x.at).map(x => x.at)); return isFinite(t) ? 'Data loaded ' + new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''; })()}</div></div>`; }
function render() {
  S.charts.forEach(c => c.destroy()); S.charts = [];
  const v = V[S.tab] || V.overview; if (S.capReady) need(v.deps || []);
  renderNav();
  try { fixDealRegions(); } catch (e) { console.error(e); }
  let body; try { body = v.render(); } catch (e) { console.error(e); body = `<div class="err">This view hit an error while drawing: ${esc(e.message)}</div>`; }
  $('#main').innerHTML = header(v) + (v.notes === false ? '' : notesPanel(S.tab)) + body;
  try { splitTiles(); } catch (e) { console.error(e); }
  try { v.after && v.after(); } catch (e) { console.error(e); }
}
/* Card rows: month cards on top, fiscal-year-to-date and annual cards in their own labelled row below. */
const TILE_FY_RE = /FYTD|\bFY\b|fiscal|annual|year to date|cohort|since |trailing|this year/i;
function splitTiles() { const ml = mLabel(S.month); $('#main').querySelectorAll('.tiles').forEach(box => { if (box.dataset.split) return; const ts = [...box.children].filter(x => x.classList.contains('tile')); if (ts.length < 2 || ts.length !== box.children.length) return;
  const lab = t => { const sp = t.querySelector('.l span'); return sp ? [...sp.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('') : t.textContent; }, fy = ts.filter(t => TILE_FY_RE.test(lab(t))), mo = ts.filter(t => !fy.includes(t));
  if (!fy.length || !mo.length || !mo.some(t => t.textContent.includes(ml) || /month/i.test(t.textContent))) return;
  const mk = (title, arr, cls) => { const w = document.createElement('div'); w.className = 'tilegrp ' + cls; w.innerHTML = `<div class="tilegrp-h">${esc(title)}</div>`; const g = document.createElement('div'); g.className = 'tiles'; g.dataset.split = 1; arr.forEach(t => g.appendChild(t)); w.appendChild(g); return w; };
  const frag = document.createDocumentFragment(); frag.appendChild(mk('Month · ' + ml, mo, 'mo')); frag.appendChild(mk('Fiscal year to date and annual', fy, 'fy')); box.replaceWith(frag); }); }
let _rt; function softRender() { clearTimeout(_rt); _rt = setTimeout(() => { const a = document.activeElement; if (a && $('#main').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && !/^f-/.test(a.id)) { S._pending = true; renderNav(); return; } S._pending = false; render(); }, 120); }
document.addEventListener('focusout', () => { if (S._pending) setTimeout(softRender, 200); });

/* ---------- db ---------- */
async function dbSet(path, data) { if (!S.cap.db) return flash('Saving needs the page database, which is not available in this view.'); try { await S.cap.db.doc(path).set(data); } catch (e) { flash(e && e.code === 'invalid_argument' ? 'Not saved: your access to this page is view-only. Ask the owner for Contributor access.' : 'Not saved: ' + ((e && e.message) || e)); throw e; } }
function flash(msg) { let f = $('#flash'); if (!f) { f = document.createElement('div'); f.id = 'flash'; f.style.cssText = 'position:fixed;right:16px;bottom:16px;max-width:360px;background:var(--ink);color:var(--paper);padding:10px 14px;border-radius:6px;font-size:13px;z-index:9'; document.body.appendChild(f); } f.textContent = msg; f.style.display = 'block'; clearTimeout(f._t); f._t = setTimeout(() => f.style.display = 'none', 5000); }
function subscribe() {
  const db = S.cap.db; if (!db) return;
  const fail = e => console.warn('db', e);
  db.doc('config/main').onSnapshot(s => { S.cfg = s.exists ? deepMerge(JSON.parse(JSON.stringify(DEFAULT_CFG)), s.data()) : JSON.parse(JSON.stringify(DEFAULT_CFG)); S.dbReady = true; Object.keys(S.st).forEach(k => { if (S.st[k].state === 'unset') delete S.st[k]; }); softRender(); }, fail);
  db.collection('notes').onSnapshot(s => { S.notes = {}; s.docs.forEach(d => S.notes[d.id] = d.data()); softRender(); }, fail);
  db.collection('promos').onSnapshot(s => { S.promos = s.docs.map(d => ({ id: d.id, ...d.data() })); softRender(); }, fail);
  db.collection('anomalies').onSnapshot(s => { S.anoms = {}; s.docs.forEach(d => S.anoms[d.id] = d.data()); S.anomLeadOut = new Set(Object.values(S.anoms).filter(a => a.kind === 'lead' && a.status === 'remove' && a.key).map(a => a.key)); S.anomVer = (S.anomVer || 0) + 1; S._pubA = null; softRender(); }, () => {});
  db.collection('suppsnap').onSnapshot(s => { S.suppsnap = {}; s.docs.forEach(d => S.suppsnap[d.id] = d.data()); softRender(); }, () => {});
  db.collection('segsnap').onSnapshot(s => { S.segsnap = {}; s.docs.forEach(d => S.segsnap[d.id] = d.data()); softRender(); }, () => {});
  db.collection('events').onSnapshot(s => { S.events = s.docs.map(d => ({ id: d.id, ...d.data() })); softRender(); }, fail);
  db.collection('journeys').onSnapshot(s => { S.journeys = {}; s.docs.forEach(d => S.journeys[d.id] = d.data()); softRender(); }, fail);
}
function deepMerge(a, b) { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) deepMerge(a[k], b[k]); else a[k] = b[k]; } return a; }
async function saveCfg(mut) { const c = JSON.parse(JSON.stringify(cfg())); mut(c); c.updatedAt = new Date().toISOString(); S.cfg = c; await dbSet('config/main', c); }

async function boot() {
  const cm = curMonth(), fm = fyMonths(); S.month = fm.length > 1 && cm === fm[fm.length - 1] ? fm[fm.length - 2] : fm[fm.length - 1];
  const h = location.hash.slice(1); if (V[h]) S.tab = h;
  render();
  const use = n => window.DEMO_USE ? window.DEMO_USE(n) : (window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null));
  const [db, mcp, user, sample, assets] = await Promise.all(['db', 'mcp', 'user', 'sample', 'assets'].map(use));
  S.cap = { db, mcp, user, sample, assets };
  if (user) { try { S.me = await user.id(); S.canWrite = await user.can('data.write'); S.isAdmin = await user.canEdit(); } catch { } }
  if (!db) { S.cfg = JSON.parse(JSON.stringify(DEFAULT_CFG)); S.dbReady = true; }
  subscribe(); S.st = {}; S.capReady = true; render();
}
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (V[h] && h !== S.tab) { S.tab = h; render(); window.scrollTo(0, 0); } });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]'); if (t) { e.preventDefault(); S.tab = t.dataset.tab; try { history.replaceState(null, '', '#' + S.tab); } catch { location.hash = S.tab; } render(); window.scrollTo(0, 0); return; }
  const r = e.target.closest('[data-retry]'); if (r) { S._freshUntil = Date.now() + 3 * 60e3; if (S.cap.mcp && S.cap.mcp.invalidate) S.cap.mcp.invalidate().catch(() => { }); runDS(r.dataset.retry); render(); return; }
  const a = e.target.closest('[data-act]'); if (a && ACT[a.dataset.act]) ACT[a.dataset.act](a, e);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'f-month') { S.month = t.value; t.blur(); render(); } else if (t.id === 'f-region') { S.region = t.value; t.blur(); render(); }
  else if (t.dataset.set) { S[t.dataset.set] = isNaN(+t.value) || t.value === '' ? t.value : +t.value; render(); }
  else if (t.dataset.chg && CHG[t.dataset.chg]) CHG[t.dataset.chg](t, e);
});
const ACT = {}, CHG = {};
