const SEO_SITELINKS_N = 10;
/* Governance, budget audit trail, Webinars, Roundtable dinners, reconciliation and backups. Loaded after admin.js. */

/* ---------- people: ids are stored, names resolved at render ---------- */
S.names = S.names || {};
let _nameQ = new Set(), _nameT = null;
function nameOf(id) {
  if (!id) return 'Someone';
  if (Object.prototype.hasOwnProperty.call(S.names, id)) return S.names[id] || 'Someone';
  _nameQ.add(id); clearTimeout(_nameT); _nameT = setTimeout(fetchNames, 60); return '…';
}
async function fetchNames() {
  const u = S.cap.user, ids = [..._nameQ]; _nameQ.clear(); if (!ids.length) return;
  if (!u || !u.profiles) { ids.forEach(i => S.names[i] = ''); return; }
  const ps = await u.profiles(ids); ids.forEach(i => S.names[i] = (ps[i] && ps[i].name) || ''); softRender();
}

/* ---------- budget audit trail (events and dinners) ---------- */
function budgetLogNext(prev, budget) {
  const log = [...((prev && prev.budgetLog) || [])], old = prev ? (+prev.budget || 0) : null;
  if ((old === null && budget) || (old !== null && old !== budget)) log.push({ at: new Date().toISOString(), by: S.me || '', from: old, to: budget });
  return log;
}
const budgetHistTxt = log => (log || []).map(x => `${String(x.at).slice(0, 10)}: ${x.from == null ? 'set to' : money(x.from) + ' →'} ${money(x.to)} (${nameOf(x.by)})`).join('\n');
const budgetHistHtml = log => (log || []).map(x => `${esc(String(x.at).slice(0, 16).replace('T', ' '))} UTC · ${x.from == null ? 'set to ' : esc(money(x.from)) + ' → '}${esc(money(x.to))} · ${esc(nameOf(x.by))}`).join('<br>');
const budgetCell = r => (+r.budget ? money(+r.budget) : '–') + ((r.budgetLog || []).length > 1 ? ` <span class="pill m" title="${esc(budgetHistTxt(r.budgetLog))}">changed ${(r.budgetLog || []).length - 1}×</span>` : '');

/* ---------- governance ----------
   Server-enforced (db rules): config/* (goals, reforecast, spend, settings, page owners) and snapshots/* are writable by Editors only.
   In-page: each program page can name owners; only they and Editors get edit controls there. */
const ADMIN_TABS = ['inputs', 'readme', 'backups', 'recon', 'status'];
const VIEW_ACTS = new Set(['aeoAll', 'aeoMode', 'aeoOnly', 'aeoTog', 'evCancel', 'promoCancel', 'promoView', 'dnCancel', 'snapView', 'snapDl', 'bkDl']);
const tabOwners = t => (((cfg().settings || {}).ownerIds) || {})[t] || [];
function canEditTab(t) {
  if (S.isAdmin === true) return true;
  if (S.canWrite === false) return false;
  if (S.isAdmin == null) return true; // platform said nothing: keep controls, the server decides
  if (ADMIN_TABS.includes(t)) return false;
  const o = tabOwners(t); return !o.length || (!!S.me && o.includes(S.me));
}
function lockMsg(t) {
  if (S.canWrite === false) return 'You have view-only access to this report.';
  if (ADMIN_TABS.includes(t)) return 'Only report admins (Editors of this page) can change this.';
  return `Only ${tabOwners(t).map(nameOf).join(', ')} (owner of this page) and report admins can edit here.`;
}
function applyLocks() {
  const main = $('#main'); if (!main || !S.capReady) return;
  const goalsLocked = !!(cfg().settings || {}).goalsLocked;
  main.querySelectorAll('[data-chg],[data-act],textarea,input[type=file],input.ownq,#step-new').forEach(el => {
    if (el.dataset.open || el.closest('[data-open]')) return;
    if (el.dataset.act && VIEW_ACTS.has(el.dataset.act)) return;
    const t = el.dataset.tab || S.tab;
    let lock = !canEditTab(t);
    if (!lock && goalsLocked && S.tab === 'inputs' && (['goal', 'rf', 'rfMeta'].includes(el.dataset.chg) || el.dataset.act === 'rfCopy')) lock = true;
    if (lock) { el.disabled = true; el.classList.add('locked'); if (!el.title) el.title = goalsLocked && S.isAdmin ? 'Goals are locked. Unlock them at the top of this page.' : lockMsg(t); }
  });
  if (!ADMIN_TABS.includes(S.tab) && !canEditTab(S.tab)) { const r = $('#review'), h2 = r && r.querySelector('h2'); if (h2 && !r.querySelector('.lockmsg')) h2.insertAdjacentHTML('afterend', `<div class="note lockmsg">${esc(lockMsg(S.tab))}</div>`); }
}
function snapBanner() {
  if (!S.isAdmin || !S.snapsLoaded || S.tab !== 'overview') return;
  const pm = nextMonth(curMonth(), -1); if (pm < FY.startMonth || S.snaps[pm]) return;
  const main = $('#main'); if (!main || main.querySelector('.snapban')) return;
  main.insertAdjacentHTML('afterbegin', `<div class="note snapban" style="margin-bottom:10px">No backup snapshot has been saved for ${esc(mLabel(pm))} yet. <a href="#backups" data-tab="backups">Save it on the Backups page</a>.</div>`);
}
/* Data freshness banner: which sources come from the shared saved copy, and whether live HubSpot failed. */
function cacheBanner() {
  const main = $('#main'); if (!main || main.querySelector('.cacheban')) return;
  const deps = (V[S.tab] && V[S.tab].deps) || [], st = deps.map(k => [k, S.st[k]]).filter(([, x]) => x && x.state === 'ok' && x.cached);
  if (!st.length) return;
  const stale = st.filter(([, x]) => x.stale), oldest = Math.min(...st.map(([, x]) => x.at)), when = t => new Date(t).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const lim = stale.some(([, x]) => /daily limit/i.test(x.liveErr || '')), cool = Date.now() - oldest < 30 * 60e3;
  const btn = cool ? '' : ` <button class="sm" data-act="refreshLive">Refresh from HubSpot now</button>`;
  main.insertAdjacentHTML('afterbegin', stale.length
    ? `<div class="err cacheban" style="margin-bottom:10px"><b>Live data couldn't load${lim ? ' (HubSpot\'s daily query limit for the portal is used up; it resets daily)' : ''}.</b> Showing the last saved copy, from ${esc(when(oldest))}, for ${esc(stale.map(([k]) => DS[k].label).join('; '))}. Everything else on the page works as normal.${lim ? '' : btn}</div>`
    : `<div class="small cacheban" style="margin:0 0 8px">Data as of ${esc(when(oldest))}, from the team's shared copy (refreshed from HubSpot at most every 6 hours, whoever opens the page first).${btn}</div>`);
}
ACT.refreshLive = () => { const deps = (V[S.tab] && V[S.tab].deps) || []; S._freshUntil = Date.now() + 3 * 60e3; if (S.cap.mcp && S.cap.mcp.invalidate) S.cap.mcp.invalidate().catch(() => { }); deps.forEach(k => { delete S.st[k]; }); need(deps); render(); };
const _render0 = render;
render = function () { _render0(); try { applyLocks(); } catch (e) { console.warn(e); } try { snapBanner(); } catch (e) { console.warn(e); } try { cacheBanner(); } catch (e) { console.warn(e); } };

const _sub0 = subscribe;
subscribe = function () {
  _sub0(); const db = S.cap.db; if (!db) return; const fail = e => console.warn('db', e);
  db.collection('aifb').onSnapshot(s => { S.aifb = s.docs.map(d => ({ id: d.id, ...d.data() })); softRender(); }, () => { });
  db.collection('dinners').onSnapshot(s => { S.dinners = s.docs.map(d => ({ id: d.id, ...d.data() })); softRender(); }, fail);
  db.collection('snapshots').onSnapshot(s => { S.snaps = {}; s.docs.forEach(d => S.snaps[d.id] = d.data()); S.snapsLoaded = true; softRender(); }, fail);
};

/* Owners and goal lock, shown at the top of Goals & inputs. */
function govSection() {
  const st = cfg().settings || {}, tabs = NAV.flatMap(g => g[1]).filter(t => V[t] && V[t].notes !== false);
  const who = S.isAdmin ? 'You are a report admin (Editor): you can change everything, including goals and page owners.' : S.canWrite === false ? 'You have view-only access.' : `You can edit the pages you own${tabs.filter(t => tabOwners(t).includes(S.me)).length ? ' (' + tabs.filter(t => tabOwners(t).includes(S.me)).map(t => esc(V[t].nav || V[t].title)).join(', ') + ')' : ''} and pages with no owner set. Goals, spend and settings are admin only.`;
  const lock = `<div class="ctl" style="margin:8px 0">${st.goalsLocked ? '<span class="pill b">Goals locked</span>' : '<span class="pill m">Goals unlocked</span>'} ${S.isAdmin ? `<button class="sm" data-act="${st.goalsLocked ? 'goalsUnlock' : 'goalsLock'}" data-tab="inputs">${st.goalsLocked ? 'Unlock goals' : 'Lock goals'}</button>` : ''}<span class="small">${st.goalsLocked ? `Locked ${esc(String(st.goalsLockedAt || '').slice(0, 10))} by ${esc(nameOf(st.goalsLockedBy))}. Nobody can edit goals or the reforecast until an admin unlocks them.` : 'Locking stops accidental edits to goals and the reforecast, admins included, until someone unlocks them.'}</span></div>`;
  const rows = tabs.map(t => ({ t, ids: tabOwners(t) }));
  const tableH = tbl([{ l: 'Page', f: r => V[r.t].nav || V[r.t].title }, { l: 'Can edit', raw: 1, f: r => r.ids.length ? r.ids.map(id => `<span class="pill g" style="margin-right:4px">${esc(nameOf(id))}${S.isAdmin ? ` <button class="sm ghost" data-act="ownDel" data-k="${r.t}" data-id="${esc(id)}" data-tab="inputs" aria-label="Remove">×</button>` : ''}</span>`).join('') : '<span class="small">Anyone with Contributor access (no owner set)</span>' }, { l: 'Add an owner', raw: 1, f: r => `<input class="ownq" data-k="${r.t}" data-tab="inputs" type="text" placeholder="Type a name" style="width:100%;min-width:140px" autocomplete="off"><div class="small" id="own-res-${r.t}"></div>` }], rows);
  return sec('Who can edit', 'manual', 'Report admins are the people with Editor access on this page (set in the Share menu). Give the marketing leads Editor access and everyone else Contributor. Goals, reforecast, spend, settings and backups can only be changed by admins: the page database itself refuses anyone else. Page owners below are enforced by the page: on a page with owners, only those people and admins see working edit controls.', `<p class="small">${who}</p>${lock}${tableH}`);
}
const _inputsR = V.inputs.render;
V.inputs.render = function () { return govSection() + _inputsR.call(this); };
ACT.goalsLock = () => saveCfg(c => { c.settings.goalsLocked = true; c.settings.goalsLockedAt = new Date().toISOString(); c.settings.goalsLockedBy = S.me || ''; }).then(render);
ACT.goalsUnlock = () => saveCfg(c => { c.settings.goalsLocked = false; c.settings.goalsLockedAt = new Date().toISOString(); c.settings.goalsLockedBy = S.me || ''; }).then(render);
ACT.ownDel = t => saveCfg(c => { const o = (c.settings.ownerIds = c.settings.ownerIds || {}); o[t.dataset.k] = (o[t.dataset.k] || []).filter(x => x !== t.dataset.id); }).then(render);
ACT.ownAdd = t => saveCfg(c => { const o = (c.settings.ownerIds = c.settings.ownerIds || {}); const k = t.dataset.k; o[k] = [...new Set([...(o[k] || []), t.dataset.id])]; if (!((c.settings.owners || {})[k])) { c.settings.owners = c.settings.owners || {}; c.settings.owners[k] = S.names[t.dataset.id] || ''; } }).then(render);
document.addEventListener('input', async e => {
  const el = e.target; if (!el.classList || !el.classList.contains('ownq')) return;
  const box = document.getElementById('own-res-' + el.dataset.k), u = S.cap.user; if (!box) return;
  if (!u || !u.search) { box.textContent = 'People search is not available in this view.'; return; }
  const hits = await u.search(el.value.trim()); box.innerHTML = '';
  hits.slice(0, 8).forEach(p => { S.names[p.id] = p.name || ''; const b = document.createElement('button'); b.className = 'sm'; b.style.margin = '3px 4px 0 0'; b.dataset.act = 'ownAdd'; b.dataset.k = el.dataset.k; b.dataset.id = p.id; b.dataset.tab = 'inputs'; b.textContent = p.name || 'Someone'; box.appendChild(b); });
  if (!hits.length && el.value.trim()) box.textContent = 'No match.';
});

/* ---------- Webinars ---------- */
/* A webinar lead is any lead whose conversion names a webinar, whatever its channel. The channel pages still count these leads under their channel; this tab is the program view. */
function webName(conv) {
  const s = String(conv || ''), parts = s.split(/\s*\|\s*fernway:\s*/i); let f = parts[1] && /webinar/i.test(parts[1]) && !/_form_/i.test(parts[1]) ? parts[1] : parts[0];
  f = f.replace(/^(zoom\s+)?webinar\s*(\w+\s*)?-\s*/i, '').replace(/^recording\s*-\s*/i, '').replace(/^webinar\s*-\s*recording\s*-\s*/i, '').replace(/^thank you\s*-\s*/i, '').replace(/…$/, '').trim();
  f = f.replace(/^recording\s*-\s*/i, ''); return f ? f.charAt(0).toUpperCase() + f.slice(1, 90) : '(unnamed webinar)';
}
const webFmt = conv => /recording|on-demand|ondemand/i.test(conv || '') ? 'On-demand' : 'Live';
V.webinars = { title: 'Webinars', sub: 'A webinar is an offer, not a channel. Every lead here is credited to the channel that brought them in (email, paid social, organic search…) on the Top line, the channel tabs and goal pace. This page regroups those same leads by the webinar they converted on, and its numbers are never added to channel totals, so nothing is counted twice.', deps: ['leads', 'deals', 'emailStats'],
  facts() { const L = leads().filter(isWebinar), m = S.month; return { month: mLabel(m), webinar_mql_month: L.filter(l => l.m === m).length, webinar_mql_fytd: L.filter(l => l.m <= m).length, by_webinar_fytd: Object.entries(groupBy(L.filter(l => l.m <= m), l => webName(l.conv))).map(([k, v]) => ({ webinar: k, mql: v.length, sql: v.filter(isSQL).length, deals: new Set(v.flatMap(l => l.deals)).size })).sort((a, b) => b.mql - a.mql).slice(0, 15), by_channel_fytd: Object.entries(groupBy(L.filter(l => l.m <= m), l => CH_LABEL[l.ch] || l.ch)).map(([k, v]) => ({ channel: k, mql: v.length })) }; },
  render() {
    const g = gate(['leads', 'deals']); if (g) return g;
    const m = S.month, L = leads().filter(isWebinar), F = L.filter(l => l.m <= m), cm = L.filter(l => l.m === m), dsOf = a => [...new Set(a.flatMap(l => l.deals))].map(id => dealById().get(id)).filter(Boolean), DF = dsOf(F);
    let h = `<div class="tiles">${tile('Webinar MQL (Lead) ' + mLabel(m), fi(cm.length), delta(cm.length, L.filter(l => l.m === prevMonth()).length), spMonths().map(mo => L.filter(l => l.m === mo).length))}${tile('Webinar MQL FYTD', fi(F.length), `${fi(F.filter(l => webFmt(l.conv) === 'Live').length)} live · ${fi(F.filter(l => webFmt(l.conv) === 'On-demand').length)} on-demand`)}${tile('Lead → SQL, FYTD', F.length >= 15 ? pct(F.filter(isSQL).length, F.length, 1) : 'n=' + F.length, fi(F.filter(isSQL).length) + ' SQL')}${tile('Deals from webinar leads', fi(DF.length), money(sum(DF, d => d.amount)) + ' pipeline · ' + fi(DF.filter(isQual).length) + ' qualified · ' + fi(DF.filter(d => d.won).length) + ' customers, ' + money(wonAmt(DF)) + ' revenue')}</div>`;
    const byW = Object.entries(groupBy(F, l => webName(l.conv))).map(([k, v]) => { const ds = dsOf(v), chs = Object.entries(groupBy(v, l => CH_LABEL[l.ch] || l.ch)).sort((a, b) => b[1].length - a[1].length); return { k, v, unw: unwN(v), fmt: [...new Set(v.map(l => webFmt(l.conv)))].join(' + '), first: v.map(l => l.date).sort()[0], n: v.length, sql: v.filter(isSQL).length, d: ds.length, q: ds.filter(isQual).length, pipe: sum(ds, d => d.amount), cu: ds.filter(d => d.won).length, rev: wonAmt(ds), top: chs.slice(0, 2).map(([c, x]) => `${c} (${x.length})`).join(', ') }; }).sort((a, b) => b.n - a.n);
    h += sec('By webinar, fiscal year to date', 'live', 'Grouped by the webinar named in the form or page of the conversion. Live = registration; On-demand = a recording form. One webinar can show twice if its live and recording forms carry different titles.', tbl([{ l: 'Webinar', k: 'k' }, { l: 'Format', k: 'fmt' }, { l: 'First lead', k: 'first' }, trendCol((r, mo) => r.v.filter(l => l.m === mo).length), { l: 'MQL (Lead)', n: 1, f: r => fi(r.n) }, unwCol(r => r.unw, r => r.n), { l: 'Share of total', n: 1, f: r => shareOf(r.n, F.length) }, { l: 'SQL', n: 1, f: r => fi(r.sql) }, { l: 'Lead → SQL', n: 1, raw: 1, f: r => rate(r.sql, r.n) }, { l: 'Deals', n: 1, f: r => fi(r.d) }, { l: 'Qualified', n: 1, f: r => fi(r.q) }, { l: 'Pipeline', n: 1, f: r => money(r.pipe) }, ...custCols(r => r.cu, r => r.rev), { l: 'Top channels', k: 'top' }], byW, { empty: 'No webinar leads this fiscal year.' }));
    const byC = CHANNELS.map(([c, l]) => ({ k: l, c, v: F.filter(x => x.ch === c) })).filter(r => r.v.length).sort((a, b) => b.v.length - a.v.length);
    h += sec('Which channels drove webinar leads, FYTD', 'live', 'Lead channel of each webinar lead.', tbl([{ l: 'Channel', k: 'k' }, trendCol((r, mo) => L.filter(l => l.ch === r.c && l.m === mo).length), { l: 'MQL (Lead)', n: 1, f: r => fi(r.v.length) }, unwCol(r => unwN(r.v), r => r.v.length), { l: 'Share of total', n: 1, f: r => shareOf(r.v.length, F.length) }, { l: 'Lead → SQL', n: 1, raw: 1, f: r => rate(r.v.filter(isSQL).length, r.v.length) }, { l: 'Deals', n: 1, f: r => fi(dsOf(r.v).length) }], byC));
    h += sec('Webinar lead cohorts', 'live', 'Leads by month created and what followed.', tbl([{ l: 'Lead month', f: r => mLabel(r.m) }, { l: 'MQL (Lead)', n: 1, f: r => fi(r.n) }, unwCol(r => r.unw, r => r.n), { l: 'Live', n: 1, f: r => fi(r.live) }, { l: 'On-demand', n: 1, f: r => fi(r.n - r.live) }, { l: 'SQL', n: 1, f: r => fi(r.sql) }, { l: 'Disqualified', n: 1, raw: 1, f: r => rate(r.dq, r.n) }, { l: 'With deal', n: 1, f: r => fi(r.d) }, { l: 'Qualified deal', n: 1, f: r => fi(r.q) }, { l: 'Pipeline', n: 1, f: r => money(r.p) }, ...custCols(r => r.cu, r => r.rev)], fyMonths().filter(mo => mo <= m).map(mo => { const c = L.filter(l => l.m === mo), ds = dsOf(c); return { m: mo, n: c.length, unw: unwN(c), live: c.filter(l => webFmt(l.conv) === 'Live').length, sql: c.filter(isSQL).length, dq: c.filter(l => l.stage === 'dq').length, d: c.filter(l => l.deals.length).length, q: c.filter(leadQual).length, p: sum(ds, d => d.amount), cu: ds.filter(d => d.won).length, rev: wonAmt(ds) }; })));
    h += outcomeSec('Lead status mix by lead month', 'Lead month', fyMonths().filter(mo => mo <= m).map(mo => [mLabel(mo), allLeads().filter(l => isWebinar(l) && l.m === mo)]));
    if (ok('emailStats')) { const p1 = x => x == null ? '–' : (x * 100).toFixed(1) + '%', W = S.d.emailStats.emails.filter(e => /webinar/i.test(emailTypeOf(e).type) && e.totalDelivered >= 50).sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);
      h += sec('Webinar emails', 'live', 'Marketing emails with Email Type (Fernway) "Webinar - Invite" or "Webinar - Recording", 50+ delivered. Click-to-open = unique people who clicked ÷ unique people who opened, bots excluded.', tbl([{ l: 'Email', raw: 1, f: r => hsA(hsEmail(r.id), r.name) }, { l: 'Type', f: r => emailTypeOf(r).type }, { l: 'Sent', f: r => r.date || '–' }, { l: 'Delivered', n: 1, f: r => fi(r.totalDelivered) }, { l: 'Open rate', n: 1, f: r => p1(r.openRateExcludingBots) }, { l: 'Click-to-open', n: 1, f: r => p1(ctoOf(r)) }], W.slice(0, 30), { empty: 'No webinar emails with 50+ delivered this fiscal year.' })); }
    else h += sec('Webinar emails', 'live', '', gate(['emailStats'], 'Webinar email performance'));
    return h;
  } };

/* ---------- Roundtable dinners ---------- */
/* Registrations come from contacts whose first or most recent conversion is an Roundtable form. A registrant whose Roundtable form was neither their first nor their latest conversion is missed, so the dinner log lets the owner type the true registered count. Attendance is not tracked in HubSpot and is typed in. */
function dinnerKey(cv) {
  const s = String(cv || '').toLowerCase(), parts = s.split(/\s*\|\s*fernway:\s*/); let f = parts[1] && /roundtable/.test(parts[1]) ? parts[1] : parts[0];
  if (/_form_/.test(f)) { const mm = f.match(/roundtabledinner-([a-z]+?)-?(jan|feb|mar|apr|may|jun|jul|aug|sept|sep|oct|nov|dec)?(\d{4})?_/); f = mm ? [mm[1], mm[2], mm[3]].filter(Boolean).join(' ') : parts[0]; }
  f = f.replace(/^999\s*-\s*/, '').replace(/roundtable dinner\s*/, '').replace(/\[.*?\]/g, '').replace(/\s+-\s+/g, ' ').replace(/\s+/g, ' ').trim();
  return f.replace(/\b\w/g, c => c.toUpperCase()) || '(unnamed)';
}
const dinnerCity = cv => { const t = String(cv || '').split(/\s*\|\s*/)[0].replace(/roundtable dinner\s*/i, '').trim(); return t.replace(/\b\w/g, c => c.toUpperCase()); };
DS.roundtable = { label: 'Roundtable dinner registrations (contacts)', src: 'HubSpot', mode: 'live', async load() {
  const cols = 'hs_object_id, createdate, recent_conversion_event_name, recent_conversion_date, first_conversion_event_name, first_conversion_date, region, hs_lead_status, lifecyclestage, DEAL.hs_object_id';
  const [a, b] = await Promise.all([hsql(`SELECT ${cols} FROM CONTACT WHERE recent_conversion_event_name LIKE '%levate%' LIMIT 5000`), hsql(`SELECT ${cols} FROM CONTACT WHERE first_conversion_event_name LIKE '%levate%' LIMIT 5000`)]);
  const regs = new Map(), dl = {};
  [...a, ...b].forEach(r => { const id = r.hs_object_id; if (!id) return; if (r.hs_object_id_2) (dl[id] = dl[id] || new Set()).add(String(r.hs_object_id_2));
    [[r.recent_conversion_event_name, r.recent_conversion_date_iso || r.recent_conversion_date], [r.first_conversion_event_name, r.first_conversion_date_iso || r.first_conversion_date]].forEach(([cv, dt]) => { cv = String(cv || '').replace(/&amp;/g, '&'); if (!/roundtable/i.test(cv)) return; const k = dinnerKey(cv), key = id + '|' + k; if (!regs.has(key)) regs.set(key, { cid: id, conv: cv, dinner: k, city: dinnerCity(cv), date: D(dt), region: regKey(r.region), ls: r.hs_lead_status || '', stage: r.lifecyclestage || '' }); }); });
  return [...regs.values()].map(x => ({ ...x, deals: [...(dl[x.cid] || [])] }));
} };
function dinnerGroups() { return Object.entries(groupBy(S.d.roundtable || [], r => r.dinner)).map(([k, v]) => { const first = v.map(r => r.date).filter(Boolean).sort()[0] || '', last = v.map(r => r.date).filter(Boolean).sort().pop() || ''; const ds = [...new Set(v.flatMap(r => r.deals))].map(id => dealById().get(id)).filter(d => d && (!first || d.created >= first)); return { k, v, city: v[0].city, first, last, n: new Set(v.map(r => r.cid)).size, regions: Object.entries(groupBy(v, r => REG_LABEL[r.region] || 'Unassigned')).map(([x, y]) => `${x} ${y.length}`).join(', '), ds, q: ds.filter(isQual).length, pipe: sum(ds, d => d.amount), cu: ds.filter(d => d.won).length, rev: wonAmt(ds) }; }).sort((a, b) => b.last < a.last ? -1 : 1); }
function dinnerMatch(dn) { const mt = String(dn.match || dn.city || dn.name || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean); if (!mt.length) return []; const lo = dn.date ? addDays(dn.date, -120) : '', hi = dn.date ? addDays(dn.date, 2) : '9999'; return (S.d.roundtable || []).filter(r => mt.some(t => (r.dinner + ' ' + r.conv).toLowerCase().includes(t)) && (!lo || !r.date || (r.date >= lo && r.date <= hi))); }
V.roundtable = { title: 'Roundtable dinners', sub: 'Roundtable dinner series. No booth or cold list: registrations come from HubSpot, attendance and notes are typed in by the program owner. These leads stay out of MQL totals and goals.', deps: ['roundtable', 'deals'],
  facts() { return { dinners: S.dinners.map(d => { const R = dinnerMatch(d); return { name: d.name, date: d.date, registered_hubspot: new Set(R.map(r => r.cid)).size, registered_entered: +d.registered || null, attended: +d.attended || null, budget: +d.budget || 0, spend: +d.spend || 0, notes: String(d.notes || '').slice(0, 600) }; }) }; },
  render() {
    const g = gate(['roundtable', 'deals']); if (g) return g;
    const G = dinnerGroups(), fy = G.filter(x => x.last >= FY.start), DN = [...S.dinners].sort((a, b) => (a.date || '') < (b.date || '') ? 1 : -1).map(d => { const R = dinnerMatch(d), ids = new Set(R.map(r => r.cid)), ds = [...new Set(R.flatMap(r => r.deals))].map(id => dealById().get(id)).filter(x => x && (!d.date || x.created >= addDays(d.date, -30))); const reg = +d.registered || ids.size; return { ...d, R, regH: ids.size, reg, att: +d.attended || 0, ds, q: ds.filter(isQual).length, pipe: sum(ds, x => x.amount), cu: ds.filter(x => x.won).length, rev: wonAmt(ds) }; });
    const fyD = DN.filter(d => (d.date || '') >= FY.start), regF = sum(fyD, d => d.reg), attF = sum(fyD, d => d.att), dsF = [...new Set(fyD.flatMap(d => d.ds))];
    let h = `<div class="tiles">${tile('Dinners logged, FY', fi(fyD.length), fi(fy.length) + ' dinners with HubSpot registrations')}${tile('Registered, FY', fi(regF), 'from the dinner log')}${tile('Attended, FY', attF ? fi(attF) : '–', attF && regF ? pct(attF, regF, 1) + ' of registered' : 'typed in per dinner')}${tile('Deals from registrants', fi(dsF.length), money(sum(dsF, d => d.amount)) + ' pipeline · ' + fi(dsF.filter(isQual).length) + ' qualified · ' + fi(dsF.filter(d => d.won).length) + ' customers, ' + money(wonAmt(dsF)) + ' revenue')}${tile('Spend, FY', money(sum(fyD, d => +d.spend || 0)), 'budget ' + money(sum(fyD, d => +d.budget || 0)))}</div>`;
    h += sec('Dinner log', ['manual', 'live'], 'One row per dinner. Registered = the number typed in, or if blank the HubSpot registrants matched by the dinner\'s match text in the 120 days before the dinner. Attended is typed in. Deals are New Business deals associated with registrants, created from 30 days before the dinner on.', tbl([{ l: 'Dinner', raw: 1, f: r => `${esc(r.name)}<div class="small">${esc(r.date || '')} · ${esc(REG_LABEL[r.region] || r.region || '')}</div>` }, { l: 'Registered', n: 1, raw: 1, f: r => fi(r.reg) + (+r.registered ? ` <span class="small" title="HubSpot shows ${r.regH}">typed</span>` : ' <span class="small">HubSpot</span>') }, { l: 'Attended', n: 1, f: r => r.att ? fi(r.att) : '–' }, { l: 'Show rate', n: 1, f: r => r.att && r.reg ? pct(r.att, r.reg) : '–' }, { l: 'Deals', n: 1, f: r => fi(r.ds.length) }, { l: 'Qualified', n: 1, f: r => fi(r.q) }, { l: 'Pipeline', n: 1, f: r => money(r.pipe) }, ...custCols(r => r.cu, r => r.rev), { l: 'Budget', n: 1, raw: 1, f: r => budgetCell(r) }, { l: 'Spend', n: 1, f: r => money(+r.spend || 0) }, { l: 'Cost / attendee', n: 1, f: r => r.att && +r.spend ? money(r.spend / r.att) : '–' }, { l: '', raw: 1, f: r => `<button class="sm" data-act="dnEdit" data-id="${esc(r.id)}">Edit</button>` }], DN, { empty: 'No dinners logged yet. Add one below; HubSpot registrations by dinner are listed further down to help.' }));
    const e = S._dnEdit || {}, fld = (k, l, type = 'text', ph = '') => `<label class="small" for="dn-${k}">${l}<br><input id="dn-${k}" type="${type}" value="${esc(e[k] ?? '')}" placeholder="${esc(ph)}" style="width:100%"></label>`;
    h += sec(e.id ? 'Edit dinner' : 'Add a dinner', 'manual', '', `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">${fld('name', 'Dinner name', 'text', 'Roundtable Toronto')}${fld('date', 'Date', 'date')}<label class="small" for="dn-region">Region<br><select id="dn-region" style="width:100%">${REGIONS.map(r => `<option value="${r[0]}" ${e.region === r[0] ? 'selected' : ''}>${r[1]}</option>`).join('')}</select></label>${fld('match', 'HubSpot match text', 'text', 'toronto')}${fld('registered', 'Registered (optional override)', 'number')}${fld('attended', 'Attended', 'number')}${fld('budget', 'Projected budget (USD)', 'number')}${fld('spend', 'Actual spend (USD)', 'number')}</div><label class="small" for="dn-notes" style="display:block;margin-top:8px">Qualitative notes: who came, conversations, follow-ups, what to change<textarea id="dn-notes" rows="4" style="width:100%">${esc(e.notes || '')}</textarea></label>${(e.budgetLog || []).length ? `<div class="small" style="margin-top:8px"><b>Budget history</b><br>${budgetHistHtml(e.budgetLog)}</div>` : ''}<div class="ctl" style="margin-top:10px"><button class="pri" data-act="dnSave">${e.id ? 'Save changes' : 'Add dinner'}</button>${e.id ? '<button data-act="dnCancel">Cancel</button>' : ''}</div>`, 'dn-form');
    const withNotes = DN.filter(d => String(d.notes || '').trim());
    h += sec('Qualitative notes', 'manual', 'From the dinner log, newest first.', withNotes.length ? withNotes.map(d => `<div style="border-top:1px solid var(--line);padding:10px 0"><b>${esc(d.name)}</b> <span class="small">${esc(d.date || '')}${d.updatedBy ? ' · last edited by ' + esc(nameOf(d.updatedBy)) : ''}</span><div class="ai" style="margin-top:4px">${esc(d.notes)}</div></div>`).join('') : '<div class="ph">No notes yet. Add them when you log or edit a dinner.</div>');
    h += sec('Registrations in HubSpot, by dinner', 'live', 'Contacts whose first or most recent conversion is an Roundtable form, grouped by the form. A registrant whose Roundtable form was neither their first nor their latest conversion is not counted here, so these are a floor. Use the dinner name or city as match text in the log.', tbl([{ l: 'Dinner (from the form)', k: 'k' }, { l: 'Page', k: 'city' }, { l: 'Registrants', n: 1, f: r => fi(r.n) }, { l: 'Registrations from', f: r => r.first ? r.first + ' to ' + r.last : '–' }, { l: 'Regions', k: 'regions' }, { l: 'Deals', n: 1, f: r => fi(r.ds.length) }, { l: 'Qualified', n: 1, f: r => fi(r.q) }, { l: 'Pipeline', n: 1, f: r => money(r.pipe) }, ...custCols(r => r.cu, r => r.rev)], G, { empty: 'No Roundtable registrations found in HubSpot.' }));
    const dAll = [...new Set(DN.flatMap(d => d.ds))].sort((a, b) => a.created < b.created ? 1 : -1);
    if (dAll.length) h += sec('Deals from dinner registrants', 'live', '', tbl([{ l: 'Deal', raw: 1, f: r => hsA(hsDeal(r.id), r.name) }, { l: 'Created', k: 'created' }, { l: 'Stage', f: r => DEAL_STAGE_LABEL[r.stage] }, { l: 'Amount', n: 1, f: r => money(r.amount) }], dAll.slice(0, 40)));
    return h;
  } };
ACT.dnEdit = t => { S._dnEdit = { ...(S.dinners.find(d => d.id === t.dataset.id) || {}) }; render(); const f = $('#dn-form'); f && f.scrollIntoView(); };
ACT.dnCancel = () => { S._dnEdit = null; render(); };
ACT.dnSave = async () => { const e = S._dnEdit || {}, v = k => ($('#dn-' + k) || {}).value || ''; const doc = { name: v('name').trim(), date: v('date'), region: v('region'), match: v('match').trim(), registered: num(v('registered')), attended: num(v('attended')), budget: num(v('budget')), spend: num(v('spend')), notes: v('notes').slice(0, 20000), updatedAt: new Date().toISOString(), updatedBy: S.me || '' };
  if (!doc.name) return flash('Dinner name is required.'); doc.budgetLog = budgetLogNext(e.id ? S.dinners.find(x => x.id === e.id) : null, doc.budget);
  try { await dbSet('dinners/' + (e.id || ('d' + Date.now().toString(36))), doc); S._dnEdit = null; flash('Dinner saved.'); render(); } catch { } };
if (typeof RM_WHERE !== 'undefined') RM_WHERE.roundtable = 'CONTACT object: first or most recent conversion is an Roundtable form';

/* ---------- Reconciliation ---------- */
/* Recomputes each page's headline counts the way that page does, and checks them against the top line. Any row that is not a match is either explained in the row or worth a look. */
V.recon = { title: 'Reconciliation', nav: 'Reconciliation', sub: 'Cross-checks the top-line numbers against the sum of what the program pages report, so drift or a gap between pages shows up here first. Uses the selected month, region and fiscal year to date.', notes: false, deps: ['leads', 'deals', 'contactAgg'],
  render() {
    const g = gate(['leads', 'deals']); if (g) return g;
    const m = S.month, L = leads(), inM = a => a.filter(x => x.m === m), upTo = a => a.filter(x => x.m <= m), fd = fyDeals().filter(inboundDeal);
    const st = (a, b, why) => a === b ? '<span class="pill g">match</span>' : why ? `<span class="pill w" title="${esc(why)}">explained</span>` : '<span class="pill b">check</span>';
    const row = (k, page, a, b, why) => ({ k, page, a, b, why });
    // 1. MQL by channel: top line vs the program page that reports it
    const pageCount = { email: ['Email marketing', x => x.ch === 'email'], paid_search: ['Paid search', x => x.ch === 'paid_search'], paid_social: ['Paid social', x => x.ch === 'paid_social'], organic_social: ['Organic social', x => x.ch === 'organic_social'], organic_search: ['SEO', x => x.ch === 'organic_search'], direct: ['Direct / unknown', x => x.ch === 'direct'], referrals: ['(not shown: web referrals)', x => x.ch === 'referrals'], events: ['Conferences + Webinars', x => x.ch === 'events'] };
    const chRows = chList().map(c => { const p = pageCount[c]; const top = upTo(L).filter(x => x.ch === c).length; if (!p) return row(CH_LABEL[c], 'No program page', top, null, 'This channel only appears on the top line and Cohorts.');
      if (c === 'events') { const conf = upTo(L).filter(x => x.ch === 'events' && !isWebinar(x)).length, web = upTo(L).filter(x => x.ch === 'events' && isWebinar(x)).length; return row(CH_LABEL[c], `Conferences ${fi(conf)} + Webinars ${fi(web)}`, top, conf + web, ''); }
      return row(CH_LABEL[c], p[0], top, upTo(L).filter(p[1]).length, ''); });
    const sumCh = sum(chList(), c => upTo(L).filter(x => x.ch === c).length), totFY = upTo(L).length;
    const webPage = upTo(L).filter(l => WEB_CH.includes(l.ch)).length, webCh = upTo(L).filter(l => WEB_CH.includes(l.ch)).length;
    const regSum = sum([...REGIONS.map(r => r[0]), 'NA'], r => upTo(leadPool().filter(l => l.region === r)).length), allRegTot = upTo(leadPool()).length;
    const campSum = sum(Object.values(groupBy(upTo(L), l => l.camp)), v => v.length);
    const unw = unwN(upTo(L));
    const allFY = upTo(allLeads()), dropped = allFY.filter(isUnworkable).length;
    const totals = [
      row('MQL FYTD: tile vs sum of channels', 'Top line', totFY, sumCh, ''),
      row('MQL FYTD: all regions vs sum of region rows (incl. Unassigned)', 'Top line, by region', allRegTot, regSum, ''),
      row('MQL FYTD: tile vs sum of campaign themes', 'Top line, by campaign', totFY, campSum, ''),
      row('Unworkable FYTD: Unworkable columns vs status mix Graveyard', 'Goal tables, status mix tables', unw, dropped, ''),
      row('Direct / unknown page vs its channel', 'Direct / unknown', webCh, webPage, ''),
      row('All leads FYTD vs Counted + Unworkable', 'Goal tables, status mix tables', allFY.length, totFY + unw, ''),
      row('MQL ' + mLabel(m) + ': tile vs sum of channels', 'Top line', inM(L).length, sum(chList(), c => inM(L).filter(x => x.ch === c).length), ''),
    ];
    const dTot = upTo(fd).length, dCh = sum(chList(), c => upTo(fd).filter(d => d.ch === c).length), dReg = sum([...REGIONS.map(r => r[0]), 'NA'], r => upTo(fyDeals().filter(d => inboundDeal(d) && d.region === r)).length), dAll = upTo(fyDeals().filter(inboundDeal)).length;
    const deals = [row('Deals created FYTD: tile vs sum of deal channels', 'Top line', dTot, dCh, ''), row('Deals created FYTD: all regions vs sum of region rows', 'Top line, by region', dAll, dReg, ''), row('Pipeline FYTD: tile vs sum of channels ($k)', 'Top line', Math.round(sum(upTo(fd), d => d.amount) / 1e3), Math.round(sum(chList(), c => sum(upTo(fd).filter(d => d.ch === c), d => d.amount)) / 1e3), '')];
    const cols = [{ l: 'Check', k: 'k' }, { l: 'Where', k: 'page' }, { l: 'A', n: 1, f: r => fi(r.a) }, { l: 'B', n: 1, f: r => r.b == null ? '–' : fi(r.b) }, { l: 'Difference', n: 1, f: r => r.b == null ? '–' : fi(r.b - r.a) }, { l: 'Status', raw: 1, f: r => r.b == null ? '<span class="pill m">top line only</span>' : st(r.a, r.b, r.why) }];
    const all = [...totals, ...chRows, ...deals], bad = all.filter(r => r.b != null && r.a !== r.b && !r.why).length;
    let h = `<div class="tiles">${tile('Checks run', fi(all.length), 'for ' + mLabel(m) + ' and FYTD')}${tile('Need a look', fi(bad), bad ? 'see the red rows' : 'everything ties out')}${tile('Explained differences', fi(all.filter(r => r.b != null && r.a !== r.b && r.why).length), 'hover the pill for the reason')}</div>`;
    h += sec('Totals', 'live', 'A is the top-line figure; B is the same thing summed another way. They should match.', tbl(cols, totals));
    h += sec('MQL by channel, FYTD: top line vs program page', 'live', 'A = the channel row on the top line. B = what the program page counts for that channel.', tbl(cols, chRows));
    h += sec('Deals and pipeline', 'live', '', tbl(cols, deals));
    // reporting gaps
    const F = upTo(L), pctF = n => pct(n, F.length);
    const fb = F.filter(l => l.convSrc === 'contact'), fbM = fb.map(l => l.m).sort(), fbLast = fbM[fbM.length - 1], fbPast = fbLast && fbLast < nextMonth(curMonth(), -1);
    const gaps = [['Leads created by hand by a HubSpot user (no form)', F.filter(l => l.convSrc === 'manual').length, 'Sales-created leads. Their channel may not reflect a real marketing touch.'], ['Leads with no conversion and no upload source', F.filter(l => l.convSrc === 'none').length, 'Neither the lead, the contact nor an offline import explains where these came from.'], ['Leads with no Recent Campaign at MQL', F.filter(l => !l.camp || l.camp === '(none)').length, 'They fall into "(none)" on campaign tables.'], ['Leads with no region on the contact', F.filter(l => l.region === 'NA').length, 'They appear as Unassigned and drop out when a region is selected.'], ['Deals with no amount', upTo(fd).filter(d => !d.amount).length, 'They add to deal counts but not pipeline.'], ['Deals with no region', upTo(fd).filter(d => d.region === 'NA').length, '']];
    if (fb.length && !fbPast) gaps.unshift(['Leads whose conversion came from the contact, not the lead', fb.length, `Conversion at MQL is still missing on recent leads (latest ${mLabel(fbLast)}), so the contact's most recent conversion is used. Check the workflow that stamps it.`]);
    h += sec('Reporting gaps, FYTD', 'live', 'Records that are counted but are missing something the pages rely on. Share is of MQL FYTD (deal rows: of deals FYTD).', tbl([{ l: 'Gap', f: r => r[0] }, { l: 'Records', n: 1, f: r => fi(r[1]) }, { l: 'Share', n: 1, f: r => /^Deals/.test(r[0]) ? pct(r[1], upTo(fd).length) : pctF(r[1]) }, { l: 'What it means', f: r => r[2] }], gaps.filter(r => r[1] > 0), { empty: 'No open gaps.' }));
    const known = [];
    if (fb.length && fbPast) known.push([`Conversion at MQL not stamped on leads, ${mLabel(fbM[0])} to ${mLabel(fbLast)}`, fb.length, `Known past gap, none since ${mLabel(nextMonth(fbLast, 1))}. For these leads the contact's most recent conversion is used instead, so conversion-type tables stay complete.`]);
    const up = F.filter(l => l.convSrc === 'upload');
    if (up.length) known.push(['Leads from uploaded lists (event scans and imports)', up.length, `Expected: uploaded leads have no form. ${fi(up.filter(l => l.ch === 'events').length)} of them are Industry Events lists. They show as "Uploaded list" in conversion-type tables.`]);
    known.push(['Unworkable leads, left out of MQL', unw, 'Expected: Disqualified Reason is Competitor, Not a Prospect, Bad Fit Country, Spam, Opt-out, Consultant or Existing Customer. Shown in every Unworkable column and as Graveyard. Share is against counted MQLs.']);
    h += sec('Known and expected, FYTD', 'live', 'Not gaps: past issues already handled in the numbers, and records that are missing a form on purpose.', tbl([{ l: 'Item', f: r => r[0] }, { l: 'Records', n: 1, f: r => fi(r[1]) }, { l: 'Share', n: 1, f: r => pctF(r[1]) }, { l: 'Why it is fine', f: r => r[2] }], known.filter(r => r[1] > 0), { empty: 'Nothing to note.' }));
    const errs = Object.keys(DS).filter(k => (S.st[k] || {}).state === 'error');
    h += sec('Data sources that did not load for you', 'live', 'Any source in error leaves its pages incomplete, which shows up as a gap rather than a mismatch.', errs.length ? tbl([{ l: 'Source', f: k => DS[k].label }, { l: 'Problem', f: k => errHelp(k) }], errs) : '<div class="ph">All sources loaded.</div>');
    return h;
  } };

/* ---------- Backups: monthly snapshots, download, restore ---------- */
/* snapshots/<YYYY-MM>: notes and next steps for that month, every manual input (goals, reforecast, spend, owners, events, promotions, dinners) and, in snapshots/<YYYY-MM>/pages/<tab>, the numbers each page fed to Claude for that month. Editors only. */
const SNAP_TABS = () => NAV.flatMap(g => g[1]).filter(t => V[t] && V[t].facts);
async function takeSnapshot(m) {
  const db = S.cap.db; if (!db) throw new Error('The page database is not available in this view.');
  const sv = S.month, pages = {}; S.month = m;
  try { for (const t of SNAP_TABS()) { try { const f = V[t].facts(); const j = JSON.stringify(f); pages[t] = j.length > 240000 ? { truncated: true, json: j.slice(0, 240000) } : f; } catch (e) { pages[t] = { error: String(e && e.message || e) }; } } } finally { S.month = sv; }
  const notes = {}; Object.entries(S.notes).forEach(([k, n]) => { if (n.month === m || n.month === nextMonth(m, -1)) notes[k] = n; });
  const main = { month: m, takenAt: new Date().toISOString(), by: S.me || '', version: 1, notes, config: cfg(), events: S.events, promos: S.promos, dinners: S.dinners, counts: { notes: Object.keys(notes).length, events: S.events.length, promos: S.promos.length, dinners: S.dinners.length, pages: Object.keys(pages).length } };
  const body = JSON.parse(JSON.stringify(main)); if (JSON.stringify(body).length > 250000) { body.events = body.events.map(e => ({ ...e, budgetLog: undefined })); body.promos = body.promos.map(p => ({ ...p, htmlText: (p.htmlText || '').slice(0, 2000) })); }
  await db.doc('snapshots/' + m).set(body);
  for (const [t, f] of Object.entries(pages)) await db.doc(`snapshots/${m}/pages/${t}`).set({ tab: t, month: m, facts: JSON.parse(JSON.stringify(f ?? {})) });
}
async function fullBackup() {
  const db = S.cap.db, out = { exportedAt: new Date().toISOString(), artifact: 'Marketing Performance FY27', collections: {} };
  for (const c of ['config', 'notes', 'aifb', 'sitelinks', 'seoLanding', 'events', 'promos', 'dinners', 'journeys', 'segsnap', 'suppsnap', 'snapshots']) { try { const s = await db.collection(c).get(); out.collections[c] = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); } catch (e) { out.collections[c] = { _error: String(e && e.message || e) }; } }
  for (const m of Object.keys(out.collections.snapshots || {})) { try { const s = await db.collection(`snapshots/${m}/pages`).get(); out.collections['snapshots/' + m + '/pages'] = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); } catch { } }
  return out;
}
async function saveFile(name, obj) { const dl = await claude.use('downloads'); if (!dl) return flash('Downloads are not available in this view.'); try { await dl.save({ filename: name, data: JSON.stringify(obj, null, 1) }); } catch (e) { if (e && e.code !== 'declined') flash('Download failed: ' + (e.message || e.code)); } }
V.backups = { title: 'Backups', nav: 'Backups', sub: 'A frozen copy of each month: notes, next steps, every typed-in input, and the numbers on every page. Restore from here if data is lost or overwritten. The page code itself is versioned separately (see How restore works).', notes: false, noFilters: true, deps: Object.keys(DS),
  render() {
    const snaps = Object.values(S.snaps || {}).sort((a, b) => a.month < b.month ? 1 : -1), pm = nextMonth(curMonth(), -1), missing = fyMonths().filter(mo => mo < curMonth() && !S.snaps[mo]);
    const loading = Object.keys(DS).filter(k => loadingDS(k)).length;
    let h = `<div class="tiles">${tile('Snapshots saved', fi(snaps.length), snaps[0] ? 'latest ' + mLabel(snaps[0].month) : 'none yet')}${tile('Closed months without one', fi(missing.length), missing.map(mLabel).join(', ') || 'none')}${tile('Data still loading', fi(loading), loading ? 'wait before saving, so the numbers are complete' : 'all sources answered')}</div>`;
    const sel = S._snapM || (missing[missing.length - 1] || pm);
    h += sec('Save a snapshot', 'manual', 'Saves the selected month. Do it once each month after owners finish their notes; saving again replaces that month\'s snapshot. Only report admins can save.', `<div class="ctl"><label class="small" for="snap-m">Month</label><select id="snap-m" data-set="_snapM">${fyMonths().slice().reverse().map(mo => `<option value="${mo}" ${mo === sel ? 'selected' : ''}>${mLabel(mo)}${S.snaps[mo] ? ' (saved ' + esc(String(S.snaps[mo].takenAt).slice(0, 10)) + ')' : ''}</option>`).join('')}</select><button class="pri" data-act="snapTake" data-tab="backups" data-m="${sel}">${S.snaps[sel] ? 'Replace snapshot' : 'Save snapshot'} for ${mLabel(sel)}</button><span class="small" id="snap-msg">${loading ? 'Some sources are still loading.' : ''}</span></div>`);
    h += sec('Saved snapshots', 'manual', '', tbl([{ l: 'Month', f: r => mLabel(r.month) }, { l: 'Saved', f: r => String(r.takenAt || '').slice(0, 16).replace('T', ' ') + ' UTC' }, { l: 'By', f: r => nameOf(r.by) }, { l: 'Notes', n: 1, f: r => fi((r.counts || {}).notes) }, { l: 'Events', n: 1, f: r => fi((r.counts || {}).events) }, { l: 'Promotions', n: 1, f: r => fi((r.counts || {}).promos) }, { l: 'Dinners', n: 1, f: r => fi((r.counts || {}).dinners) }, { l: 'Pages', n: 1, f: r => fi((r.counts || {}).pages) }, { l: '', raw: 1, f: r => `<button class="sm" data-act="snapView" data-m="${r.month}">View</button> <button class="sm ghost" data-act="snapDl" data-m="${r.month}">Download</button>` }], snaps, { empty: 'No snapshots yet.' }) + '<div id="snap-view"></div>');
    h += sec('Full backup and restore', 'manual', 'Download writes everything in the page database (all notes, inputs, events, promotions, dinners, snapshots) to one JSON file you keep outside Claude. Restore reads such a file back. Restore is for report admins only and overwrites the records it contains.', `<div class="ctl" data-open="1"><button class="pri" data-act="bkDl">Download full backup (.json)</button></div><div class="ctl" style="margin-top:12px"><label class="small" for="bk-file">Restore from a backup file <input id="bk-file" type="file" accept=".json" data-tab="backups"></label><button data-act="bkCheck" data-tab="backups">Check file</button></div><div id="bk-plan"></div>`);
    h += sec('How restore works', '', '', `<dl class="kv"><dt>Lost or overwritten notes, inputs, events</dt><dd>Open the month's snapshot here (View) to read what was there, or restore from a downloaded full backup. Claude can also read this page's database and put individual records back: ask it in a chat.</dd><dt>Page code broken by an edit</dt><dd>The page code and its data are stored separately: republishing the code never touches the data. Every publish is a new version of the artifact, and each Google Drive backup holds a full copy of the code, so Claude can republish any earlier version from those files.</dd><dt>Dashboard deleted</dt><dd>Deleting the artifact deletes its database too. The Google Drive backups hold both the code and a full data export, so the dashboard can be rebuilt from the latest one.</dd></dl>`);
    return h;
  } };
const loadingDS = k => !S.st[k] || S.st[k].state === 'loading';
ACT.snapTake = async t => { const m = t.dataset.m, msg = $('#snap-msg'); t.disabled = true; if (msg) msg.textContent = ' Saving…'; try { await takeSnapshot(m); flash('Snapshot saved for ' + mLabel(m) + '.'); } catch (e) { flash('Snapshot not saved: ' + (e && e.code === 'invalid_argument' ? 'only report admins (Editors) can save snapshots.' : (e && e.message) || e)); } t.disabled = false; render(); };
ACT.snapView = async t => { const m = t.dataset.m, s = S.snaps[m], el = $('#snap-view'); if (!s || !el) return; let pages = {}; try { const q = await S.cap.db.collection(`snapshots/${m}/pages`).get(); q.docs.forEach(d => pages[d.id] = d.data().facts); } catch { }
  const ns = Object.values(s.notes || {}).filter(n => n.month === m && V[n.tab]);
  el.innerHTML = `<div class="note"><b>${esc(mLabel(m))} snapshot</b>, saved ${esc(String(s.takenAt).slice(0, 10))}<h3 class="h3">Owner notes and next steps</h3>${ns.length ? ns.map(n => `<div style="border-top:1px solid var(--line);padding:6px 0"><b>${esc(V[n.tab].nav || V[n.tab].title)}</b><div class="ai">${esc(n.obs || '')}</div>${n.noAction && !(n.steps || []).length ? '<div class="small">No action needed.</div>' : ''}${(n.steps || []).map(x => `<div class="small">• ${esc(x.text)} (${esc(x.owner || '')}, ${esc(x.status || 'open')})${x.outcome ? ' – ' + esc(x.outcome) : ''}</div>`).join('')}${(n.aiItems || []).length ? `<div class="small">Claude: ${(n.aiItems || []).map(a => esc(a.obs)).join(' / ')}</div>` : ''}</div>`).join('') : '<div class="small">No notes for this month.</div>'}<h3 class="h3">Numbers by page</h3>${Object.entries(pages).map(([k, f]) => `<details><summary class="small">${esc((V[k] && (V[k].nav || V[k].title)) || k)}</summary><pre class="small mono" style="white-space:pre-wrap;max-height:320px;overflow:auto">${esc(JSON.stringify(f, null, 1))}</pre></details>`).join('') || '<div class="small">No page numbers stored.</div>'}</div>`; };
ACT.snapDl = async t => { const m = t.dataset.m, s = S.snaps[m]; if (!s) return; let pages = {}; try { const q = await S.cap.db.collection(`snapshots/${m}/pages`).get(); q.docs.forEach(d => pages[d.id] = d.data()); } catch { } saveFile(`marketing-performance-snapshot-${m}.json`, { ...s, pages }); };
ACT.bkDl = async () => { if (!S.cap.db) return flash('The page database is not available in this view.'); flash('Preparing the backup…'); saveFile(`marketing-performance-backup-${today()}.json`, await fullBackup()); };
const RESTORABLE = ['config', 'notes', 'events', 'promos', 'dinners', 'journeys'];
ACT.bkCheck = async () => { const f = ($('#bk-file') || {}).files && $('#bk-file').files[0], el = $('#bk-plan'); if (!f || !el) return flash('Pick a backup file first.'); let j; try { j = JSON.parse(await f.text()); } catch { return flash('That file is not valid JSON.'); } const c = j.collections || {};
  S._restore = c; el.innerHTML = `<div class="note">Backup from ${esc(String(j.exportedAt || 'unknown date').slice(0, 16))}. It holds: ${RESTORABLE.map(k => `${esc(k)} ${fi(Object.keys(c[k] || {}).length)}`).join(' · ')}. Restoring writes each of these records back, replacing the current version of any record with the same id. Records added since the backup are kept.<div class="ctl" style="margin-top:8px"><button class="pri" data-act="bkRestore" data-tab="backups">Restore these records</button></div></div>`; applyLocks(); };
ACT.bkRestore = async t => { if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = 'Press again to restore'; return; } const c = S._restore || {}, db = S.cap.db; let n = 0, fail = 0;
  for (const k of RESTORABLE) for (const [id, d] of Object.entries(c[k] || {})) { if (!d || typeof d !== 'object' || d._error) continue; try { await db.doc(`${k}/${id}`).set(d); n++; } catch { fail++; } }
  flash(`Restored ${n} records${fail ? `, ${fail} refused (only admins can restore goals and settings)` : ''}.`); S._restore = null; render(); };

/* ---------- Google Drive backup: anyone on the team, through their own Google Drive connector ---------- */
const DRIVE_FOLDER = '1VuROCHUm3hreMQS94QTE2NjBmQWrPqlF'; // "Claude Performance Dashboard Backups" (shared drive; Marketing group can add files)
const CODE_FILES = [['index.html', 'text/html'], ['core.js', 'text/javascript'], ['views1.js', 'text/javascript'], ['views2.js', 'text/javascript'], ['admin.js', 'text/javascript'], ['gov.js', 'text/javascript']];
const driveFolder = () => ((cfg().settings || {}).driveFolderId || DRIVE_FOLDER).trim();
S.bklog = S.bklog || [];
const _sub1 = subscribe;
subscribe = function () { _sub1(); const db = S.cap.db; if (!db) return; db.collection('backuplog').onSnapshot(s => { S.bklog = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.at < b.at ? 1 : -1); S.bklogLoaded = true; softRender(); }, e => console.warn('db', e)); };
async function driveCall(input) {
  if (!S.cap.mcp) throw { code: 'no_mcp', message: 'Connector access is not available in this view.' };
  const r = await S.cap.mcp.callTool('Google Drive', 'create_file', input); let p = r.payload !== undefined ? r.payload : (r.content && r.content[0] && r.content[0].text);
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch { } } if (!p || !p.id) throw { code: 'drive_error', message: 'Google Drive did not return a file id: ' + String(typeof p === 'string' ? p : JSON.stringify(p)).slice(0, 200) }; return p;
}
const DRIVE_ERR = { needs_reauth: 'Reconnect Google Drive in claude.ai Settings → Connectors, then try again.', server_not_connected: 'Add the Google Drive connector in claude.ai Settings → Connectors, then try again.', not_in_manifest: 'Google Drive is turned off for this page. Allow it in the page\'s connector settings, then try again.', consent_required: 'Allow Google Drive for this page when asked, then try again.', approval_required: 'Approve the Google Drive request when asked, then try again.', blocked_by_policy: 'Your organization blocks the Google Drive tool. Ask an admin.' };
async function driveBackup(btn) {
  const msg = $('#drv-msg'), say = t => { if (msg) msg.textContent = ' ' + t; }, me = S.cap.user ? await S.cap.user.me() : { name: '' }, stamp = new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', 'h');
  btn.disabled = true;
  try {
    say('Creating the backup folder…');
    const folder = await driveCall({ title: `${stamp} UTC backup${me.name ? ' (' + me.name + ')' : ''}`, contentMimeType: 'application/vnd.google-apps.folder', parentId: driveFolder() });
    let n = 0;
    for (const [f, mime] of CODE_FILES) { say(`Saving page code: ${f}…`); const txt = await (await fetch(f, { cache: 'no-store' })).text(); await driveCall({ title: f, parentId: folder.id, contentMimeType: mime, textContent: txt, disableConversionToGoogleType: true }); n++; }
    say('Exporting the page database…');
    const data = S.cap.db ? await fullBackup() : { error: 'The page database was not available in this view.' };
    await driveCall({ title: `data-${stamp.slice(0, 10)}.json`, parentId: folder.id, contentMimeType: 'application/json', textContent: JSON.stringify(data, null, 1), disableConversionToGoogleType: true }); n++;
    const note = `# Marketing Performance FY27 backup, ${stamp} UTC\n\nCode: the six page files. Data: data-*.json (every notes, goals, events, promotions, dinners, journeys and snapshot record in the page database).\n\nTo restore the code, attach these files in a Claude chat and ask Claude to republish them to the Marketing Performance FY27 artifact (29cb32e4-9193-4f9e-a1d2-e16293da9eea), or to publish them as a new artifact if it was deleted.\nTo restore data, open Backups on the dashboard and use Restore from a backup file with the JSON.\n\nCapabilities the page needs: assets {upload: interact}; db rules config and snapshots write admin; downloads; mcp HubSpot (query_crm_data, get_marketing_email_analytics, get_aeo_metrics), Google Sheets (get_values), Google Drive (create_file); sample; user {scopes: [profile]}.\n`;
    await driveCall({ title: 'RESTORE.md', parentId: folder.id, contentMimeType: 'text/markdown', textContent: note, disableConversionToGoogleType: true }); n++;
    const url = folder.viewUrl || `https://drive.google.com/drive/folders/${folder.id}`;
    if (S.cap.db) { try { await S.cap.db.doc('backuplog/' + Date.now().toString(36)).set({ at: new Date().toISOString(), by: S.me || '', folderId: folder.id, url, files: n }); } catch { } }
    say(`Done: ${n} files saved to Google Drive.`); flash('Backup saved to Google Drive.');
  } catch (e) { say('Backup did not finish: ' + (DRIVE_ERR[e && e.code] || (e && e.message) || String(e))); }
  btn.disabled = false;
}
ACT.driveBk = t => driveBackup(t);
const lastDrive = () => (S.bklog || [])[0];
const _bkR = V.backups.render;
V.backups.render = function () {
  const L = lastDrive(), days = L ? daysBetween(String(L.at).slice(0, 10), today()) : null;
  const sec1 = sec('Back up to Google Drive', 'manual', 'Saves the page code and a full export of the page database into a new dated folder in the team\'s "Claude Performance Dashboard Backups" folder. Anyone on the team can run it: it uses your own Google Drive connector, and you need to be able to add files to that folder (the Marketing group can). The first time, Claude asks you to allow Google Drive for this page. Run it once a month, after the snapshot.', `<div class="ctl" data-open="1"><button class="pri" data-act="driveBk">Back up to Google Drive now</button><a href="https://drive.google.com/drive/folders/${esc(driveFolder())}" target="_blank" rel="noopener" class="small">Open the backup folder</a><span class="small" id="drv-msg">${(() => { const pm = nextMonth(curMonth(), -1); return (pm >= FY.startMonth ? (driveDoneFor(pm) ? `${esc(mLabel(pm))} version backed up.` : `<b>${esc(mLabel(pm))} version not backed up yet.</b>`) + ' ' : '') + (L ? `Last backup ${esc(String(L.at).slice(0, 10))} by ${esc(nameOf(L.by))}.` : 'No Drive backup recorded yet.'); })()}</span></div>` + ((S.bklog || []).length ? tbl([{ l: 'When', f: r => String(r.at).slice(0, 16).replace('T', ' ') + ' UTC' }, { l: 'By', f: r => nameOf(r.by) }, { l: 'Files', n: 1, f: r => fi(r.files) }, { l: 'Folder', raw: 1, f: r => /^https:\/\//.test(r.url || '') ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">Open</a>` : '–' }], S.bklog.slice(0, 12)) : ''));
  return sec1 + _bkR.call(this);
};
const _ban0 = snapBanner;
/* A month's version counts as backed up once a Drive backup was made after that month ended. */
const driveDoneFor = mo => (S.bklog || []).some(r => String(r.at).slice(0, 7) > mo);
snapBanner = function () {
  _ban0(); if (S.canWrite === false || !S.bklogLoaded || S.tab !== 'overview') return; const pm = nextMonth(curMonth(), -1), main = $('#main');
  if (pm < FY.startMonth || driveDoneFor(pm) || !main || main.querySelector('.drvban')) return;
  main.insertAdjacentHTML('afterbegin', `<div class="note drvban" style="margin-bottom:10px">The ${esc(mLabel(pm))} version of this dashboard (its code and data as of month end) has not been backed up to Google Drive yet. <a href="#backups" data-tab="backups">Back it up on the Backups page</a>; it takes a minute.</div>`);
};

/* ---------- Sortable tables: click a column header to sort, click again to reverse ----------
   Sorts by the value shown: money, counts and percentages as numbers, month labels in calendar order, text A–Z.
   Blanks, "–" and rates hidden for small samples ("n=4") always go to the bottom; total rows stay pinned last.
   The choice is remembered per table until the page is reloaded. */
S.sorts = S.sorts || {};
(() => { const st = document.createElement('style'); st.textContent = 'th{white-space:normal;min-width:5ch;max-width:16ch;letter-spacing:.01em;padding:5px 6px}td{padding:5px 6px}th.n{white-space:normal}input.cell{width:64px}th.sortable{cursor:pointer;user-select:none}th.sortable:hover{color:var(--ink)}th.sortable .arr{font-size:9px;margin-left:3px;opacity:.75;white-space:nowrap}tr.grp th.grp{text-align:center;border-bottom:none;color:var(--ink);max-width:none;padding:4px 8px 0}tr.grp th.grp>span{display:block;border-bottom:2px solid var(--ink);padding-bottom:3px}th.gs,td.gs{border-left:1px solid var(--line)}'; document.head.appendChild(st); })();
const MON_IDX = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function sortVal(td) {
  const t = (td ? td.textContent : '').replace(/\s+/g, ' ').trim();
  if (!t || /^[–—-]$/.test(t) || /^n=\d/.test(t) || /^(no goal|none)$/i.test(t)) return null;
  let m = t.match(/^(FYTD|Total)$/i); if (m) return null;
  m = t.match(/^([A-Z][a-z]{2}) (\d{2})\b/); if (m && MON_IDX[m[1].toLowerCase()]) return { n: 2000 + +m[2] + MON_IDX[m[1].toLowerCase()] / 100 };
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return { n: +(m[1] + m[2] + m[3]) };
  m = t.match(/^([+\-−]?)\$?(\d[\d,]*\.?\d*)\s*([kKM]?)(%?)/);
  if (m) { let v = parseFloat(m[2].replace(/,/g, '')); if (m[3] === 'k' || m[3] === 'K') v *= 1e3; if (m[3] === 'M') v *= 1e6; if (m[1] === '-' || m[1] === '−') v = -v; return { n: v }; }
  return { s: t.toLowerCase() };
}
const hdrCells = tb => [...tb.tHead.rows[tb.tHead.rows.length - 1].cells];
const tblKey = tb => { const sec = tb.closest('section'), h = sec && sec.querySelector('h2'); return ((h ? h.firstChild && h.firstChild.textContent || h.textContent : '') + '|' + hdrCells(tb).map(th => th.textContent.replace(/[▲▼]/g, '')).join('|')).slice(0, 400); };
function sortTable(tb, i, dir) {
  const body = tb.tBodies[0]; if (!body) return; const rows = [...body.rows], pin = [...rows.filter(r => r.classList.contains('pin') && !r.classList.contains('tot')), ...rows.filter(r => r.classList.contains('tot'))], rest = rows.filter(r => !r.classList.contains('tot') && !r.classList.contains('pin'));
  rest.forEach((r, k) => { r._k = k; r._v = sortVal(r.cells[i]); });
  rest.sort((a, b) => { const x = a._v, y = b._v; if (!x && !y) return a._k - b._k; if (!x) return 1; if (!y) return -1;
    if (x.n !== undefined && y.n !== undefined) return (x.n - y.n) * dir || a._k - b._k; if (x.n !== undefined) return -1; if (y.n !== undefined) return 1; return x.s.localeCompare(y.s) * dir || a._k - b._k; });
  [...rest, ...pin].forEach(r => body.appendChild(r));
  hdrCells(tb).forEach((th, k) => { const a = th.querySelector('.arr'); if (a) a.remove(); th.setAttribute('aria-sort', k === i ? (dir > 0 ? 'ascending' : 'descending') : 'none'); if (k === i) th.insertAdjacentHTML('beforeend', `<span class="arr">${dir > 0 ? '▲' : '▼'}</span>`); });
}
function applySorts() { const main = $('#main'); if (!main) return; main.querySelectorAll('table.srt').forEach(tb => { const s = S.sorts[tblKey(tb)]; if (s) sortTable(tb, s.i, s.dir); }); }
function onSortClick(th) {
  const tb = th.closest('table'), i = +th.dataset.sc, key = tblKey(tb), cur = S.sorts[key];
  let dir; if (cur && cur.i === i) dir = -cur.dir; else { const v = [...tb.tBodies[0].rows].map(r => sortVal(r.cells[i])).find(Boolean); dir = v && v.n !== undefined ? -1 : 1; }
  S.sorts[key] = { i, dir }; sortTable(tb, i, dir);
}
document.addEventListener('click', e => { const th = e.target.closest && e.target.closest('th[data-sc]'); if (th && $('#main').contains(th)) onSortClick(th); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('th[data-sc]')) { e.preventDefault(); onSortClick(e.target); } });
const _render1 = render;
render = function () { _render1(); try { applySorts(); } catch (e) { console.warn(e); } };
/* Refresh data: clear the connector cache and reload every dataset this viewer has loaded, so a change just made in HubSpot shows up. */
ACT.refreshAll = async () => { S._freshUntil = Date.now() + 3 * 60e3; if (S.cap.mcp && S.cap.mcp.invalidate) { try { await S.cap.mcp.invalidate(); } catch { } } const ks = Object.keys(S.st).filter(k => DS[k] && S.st[k] && S.st[k].state !== 'unset'); ks.forEach(runDS); flash(`Reloading ${ks.length} data sets from HubSpot and the sheet. Numbers update as each one finishes.`); render(); };
/* ---------- SEO: brand vs non-brand organic search leads and deals, by landing page ----------
   Search Console hides the query behind most organic visits, so the landing page stands in for it.
   Landing page = the contact's First Page Seen, used only when the contact's original source is Organic Search
   (then the first page is the organic landing page). Brand = a homepage; landing on one of the 10 most recent sitelinks = not determined
   Google showed for "fernway" (entered on the SEO page). Everything else with a known landing page is non-brand. */
DS.seoLand = { label: 'Organic search landing pages (lead and deal contacts)', src: 'HubSpot', mode: 'live', monthly: true, async load() {
  const lr = await hsql(`SELECT hs_object_id, CONTACT.hs_analytics_first_url, CONTACT.hs_analytics_source FROM LEAD WHERE hs_createdate >= '${FY.start}' AND channel = 'Inbound - Organic search' LIMIT 3000`);
  const dr = await hsql(`SELECT hs_object_id, CONTACT.hs_analytics_first_url, CONTACT.hs_analytics_source FROM DEAL WHERE createdate >= '${FY.start}' AND channel = 'Inbound - Organic search' LIMIT 3000`).catch(() => []);
  const leads = {}, deals = {};
  lr.forEach(r => { if (r.hs_object_id) leads[r.hs_object_id] = { url: r.hs_analytics_first_url || '', src: srcKey(r.hs_analytics_source) }; });
  dr.forEach(r => { if (r.hs_object_id) (deals[r.hs_object_id] = deals[r.hs_object_id] || []).push({ url: r.hs_analytics_first_url || '', src: srcKey(r.hs_analytics_source) }); });
  return { leads, deals, n: lr.length };
} };
V.seo.deps.push('seoLand');
DS.sh_gsc_pages = { label: 'Search Console clicks by page and month (summarised in the sheet from the gsc_pages import)', cols: 'month, page, clicks, impressions', src: 'Search Console via Coefficient', mode: 'sheet', sheet: 'calc_gsc_pages', load: () => sheet('calc_gsc_pages') };
V.seo.deps.push('sh_gsc_pages');
/* Search Console clicks per landing page path, report fiscal year to date; returns { map, from, to } */
function seoGscPages() { if (!ok('sh_gsc_pages')) return null; const map = {}, ms = new Set(); (S.d.sh_gsc_pages || []).forEach(r => { const mo = String(r.month || '').slice(0, 7); if (!mo || mo < FY.startMonth || mo > S.month) return; ms.add(mo); const k = seoNorm(r.page).replace(/^fernway\.example/, '') || '/'; map[k] = (map[k] || 0) + num(r.clicks); }); const a = [...ms].sort(); return { map, from: a[0], to: a[a.length - 1] }; }
const seoNorm = u => { u = String(u || '').trim().toLowerCase(); if (!u) return ''; u = u.replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[?#]/)[0].replace(/\/+$/, ''); return u; };
const seoHome = n => /^fernway\.example(\/(fr|de|en|es|it|nl))?$/.test(n);
const seoLinks = () => { const seen = new Set(); return (S.sitelinks || []).filter(x => !x.removed && x.url).sort((a, b) => (b.seen || '').localeCompare(a.seen || '') || (b.at || '').localeCompare(a.at || '')).filter(x => { const n = seoNorm(x.url); if (seen.has(n)) return false; seen.add(n); return true; }); };
const seoClassOf = (url, src) => { if (src !== 'ORGANIC_SEARCH' || !url) return 'unknown'; const n = seoNorm(url), top = seoLinks().slice(0, SEO_SITELINKS_N).map(x => seoNorm(x.url)); return seoHome(n) ? 'brand' : top.includes(n) ? 'undetermined' : 'nonbrand'; };
/* the true landing page of the organic session that produced the lead, read from HubSpot page-view events and saved in seoLanding/<leadId>; falls back to the contact's First Page Seen */
const seoLandOf = l => { const o = (S.seoLanding || {})[l.id]; if (o && o.url) return { url: o.url, src: 'ORGANIC_SEARCH', ev: 1 }; if (o && o.none) return null; return ((S.d.seoLand || {}).leads || {})[l.id] || null; };
const seoLead = l => { const x = seoLandOf(l); return x ? seoClassOf(x.url, x.src) : 'unknown'; };
const seoLeadPage = l => { const x = seoLandOf(l); return x && x.src === 'ORGANIC_SEARCH' ? seoNorm(x.url).replace(/^fernway\.example/, '') || '/' : ''; };
const seoDeal = d => { const ls = (S.d.leadsAll || []).filter(l => l.ch === 'organic_search' && l.deals.includes(d.id) && l.date <= d.created).sort((a, b) => b.date.localeCompare(a.date));
  for (const l of ls) { const c = seoLead(l); if (c !== 'unknown') return c; }
  const cs = (((S.d.seoLand || {}).deals || {})[d.id] || []).map(x => seoClassOf(x.url, x.src)); return cs.includes('brand') ? 'brand' : cs.includes('nonbrand') ? 'nonbrand' : cs.includes('undetermined') ? 'undetermined' : 'unknown'; };
const SEO_CLS = [['brand', 'Brand (homepage)'], ['nonbrand', 'Non-brand'], ['undetermined', 'Brand or non-brand, not determined (sitelink page)'], ['unknown', 'Landing page not recorded']];
const SEO_GENERIC = /newsletter|subscri|pop-?up|one[ -]?liner|blog/i;
function seoBrandSecs() {
  if (!ok('leads') || !ok('deals')) return '';
  const g = gate(['seoLand'], 'Brand vs non-brand by landing page'); if (g) return sec('Organic search MQL and deals: brand vs non-brand', 'live', '', g) + seoLinksSec();
  const m = S.month, L = leads().filter(l => l.ch === 'organic_search' && l.m <= m), D = fyDeals().filter(d => inboundDeal(d) && d.ch === 'organic_search' && d.m <= m);
  const row = (k, lab) => { const v = L.filter(l => seoLead(l) === k), ds = D.filter(d => seoDeal(d) === k); return { k: lab, v, n: v.length, u: unwN(v), sql: v.filter(isSQL).length, d: ds.length, q: ds.filter(isQual).length, pipe: sum(ds, x => x.amount), won: ds.filter(x => x.won).length, rev: wonAmt(ds) }; };
  const R = SEO_CLS.map(([k, l]) => row(k, l)), T = { k: 'Total', _tot: 1, n: sum(R, r => r.n), u: sum(R, r => r.u), sql: sum(R, r => r.sql), d: sum(R, r => r.d), q: sum(R, r => r.q), pipe: sum(R, r => r.pipe), won: sum(R, r => r.won), rev: sum(R, r => r.rev) };
  const top5 = seoLinks().slice(0, SEO_SITELINKS_N);
  let h = sec('Organic search MQL and deals: brand vs non-brand, FYTD', 'live', `Most organic searches arrive with the keyword hidden, so the landing page of the organic visit decides. <b>Brand (homepage)</b> = landed on a homepage (any language). <b>Non-brand</b> = landed on any page that is not a homepage and not one of the 10 most recent brand sitelinks. <b>Not determined</b> = landed on one of those sitelink pages${top5.length ? '' : ' (none entered yet, so nothing falls here)'}, which a brand search could reach through a sitelink and a non-brand search could reach directly. <b>Landing page not recorded</b> = no organic landing page on file. The landing page is read from HubSpot page-view events for the organic session before the lead was created (${fi(Object.keys(S.seoLanding || {}).length)} leads checked so far); leads not yet checked use the contact's First Page Seen when their first visit was organic. Deals take the class of their most recent organic lead, else of their contacts.`,
    tbl([{ l: 'Landing page', k: 'k' }, { l: 'Leads', n: 1, t: 'Counted + Unworkable', f: r => fi(r.n + r.u) }, unwCol(r => r.u, r => r.n), { l: 'MQL', n: 1, raw: 1, f: r => `<b>${fi(r.n)}</b>` }, { l: 'Share', n: 1, f: r => r._tot ? '100%' : shareOf(r.n, T.n) }, { l: 'Lead → SQL', n: 1, raw: 1, f: r => rate(r.sql, r.n) }, { l: 'Deals', n: 1, f: r => fi(r.d) }, { l: 'Qualified', n: 1, f: r => fi(r.q) }, { l: 'Pipeline', n: 1, f: r => money(r.pipe) }, ...custCols(r => r.won, r => r.rev)], [...R, T], { groups: [['', 1], ['Leads, fiscal year to date', 5], ['Deals created, fiscal year to date', 5]] }));
  const ms = fyMonths().filter(mo => mo <= m), by = (k, mo) => L.filter(l => l.m === mo && seoLead(l) === k).length;
  h += sec('Brand vs non-brand organic MQL by month', 'live', 'Same rule as above, by the month the lead was created.', tbl([{ l: 'Month', f: r => mLabel(r.m) }, { l: 'Brand', n: 1, f: r => fi(by('brand', r.m)) }, { l: 'Non-brand', n: 1, f: r => fi(by('nonbrand', r.m)) }, { l: 'Not determined', n: 1, f: r => fi(by('undetermined', r.m)) }, { l: 'Not recorded', n: 1, f: r => fi(by('unknown', r.m)) }, { l: 'Non-brand share of classified', n: 1, t: 'Non-brand ÷ (brand + non-brand). Not determined and not recorded are left out.', f: r => pct(by('nonbrand', r.m), by('brand', r.m) + by('nonbrand', r.m)) }], ms.map(mo => ({ m: mo }))));
  const NB = L.filter(l => seoLead(l) === 'nonbrand'), CR = cohortRows(NB);
  h += sec('Non-brand organic leads: cohort progression', 'live', 'Each row is the non-brand organic leads created that month, followed forward to SQL, deals and revenue. Hatched cells are windows the cohort has not finished yet.', NB.length || unwN(NB) ? tbl(COHORT_FULL, [...CR, cohortTotal(CR)], { groups: [['', 4], ['Share of counted', 4], ['Leads with a deal within', 4], ['Conversion to deal', 4], ['Value', 3]] }) : '<div class="ph">No non-brand organic leads yet this fiscal year.</div>');
  const pg = Object.entries(groupBy(NB, seoLeadPage)).map(([k, v]) => { const ds = [...new Set(v.flatMap(l => l.deals))].map(id => dealById().get(id)).filter(Boolean); const cv = Object.entries(groupBy(v, l => (l.conv || '').trim() || '(no conversion recorded)')).map(([c, x]) => [c, x.length]).sort((a, b) => b[1] - a[1]); return { k: k || '(not recorded)', n: v.length, cv, gen: v.filter(l => SEO_GENERIC.test(l.conv || '')).length, sql: v.filter(isSQL).length, d: ds.length, q: ds.filter(isQual).length, pipe: sum(ds, x => x.amount) }; }).sort((a, b) => b.n - a.n).slice(0, 20);
  const GSC_PG = seoGscPages();
  if (pg.length) h += sec('Non-brand landing pages, FYTD', 'live', 'Where non-brand organic leads first landed, and what they converted on. Hover the MQL number for every conversion behind it (Recent Conversion at MQL on the lead). Generic sign-ups flag MQLs that came through a newsletter, subscribe, pop-up or "one liner" brochure form rather than an offer on the page, so the page\'s link to the MQL is weaker. Search clicks come from Search Console for the same page (hover the header for the months covered); the small figure beside them is MQL per 100 clicks. Deals are any deals linked to these leads.', tbl([{ l: 'Landing page', f: r => r.k }, { l: 'MQL', n: 1, raw: 1, t: 'Hover a number to see the conversion (form or offer) behind each MQL.', f: r => `<span title="${esc('Conversions behind these MQLs:\n' + r.cv.map(([c, n]) => n + ' × ' + c).join('\n'))}" style="border-bottom:1px dotted currentColor;cursor:help">${fi(r.n)}</span>` }, { l: 'Top conversion', f: r => r.cv.length ? r.cv[0][0].replace(/^LinkedIn Lead Generation Ad:\s*/, '').split(/\s*[|:]\s*/)[0].slice(0, 60) + (r.cv.length > 1 ? ` (+${r.cv.length - 1} more)` : '') : '' }, { l: 'Search clicks', n: 1, raw: 1, t: GSC_PG ? `Google Search Console clicks to this page, ${GSC_PG.from ? mLabel(GSC_PG.from) + ' to ' + mLabel(GSC_PG.to) : 'no months in range'}, all queries combined (brand included), from the page-level Search Console import (gsc_pages tab, refreshed daily). ${GSC_PG.from && GSC_PG.from > FY.startMonth ? 'The import only goes back to ' + mLabel(GSC_PG.from) + ', so this is not the full fiscal year.' : ''}` : 'Search Console page data not loaded.', f: r => !GSC_PG ? '…' : r.k === '(not recorded)' ? '–' : fi(GSC_PG.map[r.k] || 0) + (GSC_PG.map[r.k] && r.n ? ` <span class="small" title="MQL per 100 clicks">${(r.n / GSC_PG.map[r.k] * 100).toFixed(1)}/100</span>` : '') }, { l: 'Generic sign-ups', n: 1, t: 'MQLs whose conversion looks like a generic sign-up (newsletter, subscribe, pop-up or the \"one liner\" form, blog), so the page drove the visit but not a page-specific offer.', raw: 1, f: r => r.gen ? `<span class="pill m">${fi(r.gen)}</span>` : '0' }, { l: 'SQL', n: 1, f: r => fi(r.sql) }, { l: 'Deals', n: 1, f: r => fi(r.d) }, { l: 'Qualified', n: 1, f: r => fi(r.q) }, { l: 'Pipeline', n: 1, f: r => money(r.pipe) }], pg));
  return h + seoLinksSec();
}
function seoLinksSec() {
  const all = seoLinks(), top = all.slice(0, SEO_SITELINKS_N).map(x => x.id);
  const how = `<div class="note"><b>How to keep this list current</b><ol style="margin:6px 0 0 18px;padding:0"><li>Open a private (incognito) browser window, go to google.com and search <b>fernway</b>. Check from more than one region if you can (a VPN or a colleague in another office), since sitelinks can differ.</li><li>Under the Fernway result, note the indented links Google shows (the sitelinks), for example Contact, Pricing, Request a demo.</li><li>Click each one and copy its address from the browser bar. Paste it below with today's date and click Add. Add every sitelink you saw, even ones already listed: a new date keeps them current.</li><li>Check once a month, or whenever the sitelinks change.</li></ol><p class="small" style="margin:6px 0 0">Only the <b>10 most recent</b> distinct pages count: leads landing on them are marked <b>not determined</b>, since a brand search could reach them through a sitelink and a non-brand search could reach them directly. Older sitelinks age out on their own. Homepages (fernway.example, /fr, /de) always count as brand. Addresses are matched on the page path, so tracking codes after a ? are ignored.</p></div>`;
  const form = `<div class="ctl" style="margin-top:10px"><input type="text" id="sl-url" placeholder="https://fernway.example/company/contact" style="flex:1;min-width:260px" aria-label="Sitelink address"><input type="date" id="sl-date" value="${today()}" aria-label="Date seen"><button class="sm pri" data-act="slAdd">Add</button></div>`;
  const list = all.length ? tbl([{ l: 'Sitelink page', f: r => seoNorm(r.url).replace(/^fernway\.example/, '') || '/' }, { l: 'Last seen', k: 'seen' }, { l: 'In the current 10', raw: 1, f: r => top.includes(r.id) ? '<span class="pill g">yes</span>' : '<span class="pill m">no, older</span>' }, { l: 'Added by', f: r => nameOf(r.by) || '' }, { l: '', raw: 1, f: r => `<button class="sm ghost" data-act="slDel" data-id="${esc(r.id)}">Remove</button>` }], all, { nosort: 1 }) : '<div class="ph">No sitelinks entered yet. Until some are added, only homepage landings count as brand.</div>';
  const un = (ok('leads') ? seoUnchecked() : []).length, nChk = Object.keys(S.seoLanding || {}).length;
  const chk = `<div class="note" style="margin-top:12px"><b>Landing pages checked from HubSpot page views:</b> ${fi(nChk)} leads${un ? `, <b>${fi(un)}</b> organic search lead${un > 1 ? 's' : ''} not checked yet` : ', all organic search leads this fiscal year checked'}. HubSpot does not store the landing page of the visit that produced a lead, so each lead's page-view history is read once and the first page of its last organic visit before the lead was created is saved here. <div class="ctl" style="margin-top:6px"><button class="sm" data-act="seoCheck">Check new leads now</button><span class="small" id="seo-chk-msg"> Runs for the dashboard owner only, in the Claude desktop app (it uses the HubSpot events tool on their computer). Up to 30 leads per click.</span></div></div>`;
  return sec('Brand search sitelinks (input)', 'manual', 'The pages Google shows as sitelinks when someone searches "fernway". A lead that landed on one of the 10 most recent is marked not determined.', how + list + form + chk);
}
ACT.slAdd = async () => { const u = ($('#sl-url') || {}).value || '', d = ($('#sl-date') || {}).value || today(); if (!/fernway\./i.test(u)) return flash('Paste the full sitelink address, e.g. https://fernway.example/company/contact'); const id = Date.now() + '-' + Math.random().toString(36).slice(2, 6); const x = { url: u.trim(), seen: d, at: new Date().toISOString(), by: S.me || '' }; S.sitelinks = [...(S.sitelinks || []), { id, ...x }]; await dbSet('sitelinks/' + id, x); render(); };
ACT.slDel = async t => { const x = (S.sitelinks || []).find(s => s.id === t.dataset.id); if (!x) return; const { id, ...rest } = x; x.removed = true; await dbSet('sitelinks/' + id, { ...rest, removed: true }); render(); };
{ const _seoR = V.seo.render; V.seo.render = function () { return _seoR.call(this) + seoBrandSecs(); }; }
{ const _sub2 = subscribe; subscribe = function () { _sub2(); const db = S.cap.db; if (!db) return; db.collection('sitelinks').onSnapshot(s => { S.sitelinks = s.docs.map(d => ({ id: d.id, ...d.data() })); softRender(); }, () => { }); db.collection('seoLanding').onSnapshot(s => { S.seoLanding = {}; s.docs.forEach(d => S.seoLanding[d.id] = d.data()); softRender(); }, () => { }); }; }
/* ---------- Check landing pages from HubSpot page-view events (owner only: runs through the hubspot-events tool on the dashboard owner's computer, in the Claude desktop app) ---------- */
const SEO_HOSTS = ['host:hubspot-events', 'host:plugin_hubspot-events_hubspot-events'];
function seoLandingFromEvents(evs, date) {
  const lo = Date.parse(date + 'T04:00:00Z'), hi = lo + 864e5, t = e => Date.parse(e.occurredAt);
  const forms = evs.filter(e => e.eventType === 'e_submitted_form' && t(e) >= lo && t(e) < hi).map(t), cut = forms.length ? Math.min(...forms) : hi;
  const pv = evs.filter(e => e.eventType === 'e_visited_page' && t(e) <= cut).sort((a, b) => t(a) - t(b));
  const starts = pv.filter(e => e.hs_visit_source === 'organic' && !/fernway\.example/.test(e.hs_referrer || ''));
  const pick = starts.length ? starts[starts.length - 1] : pv.find(e => e.hs_visit_source === 'organic');
  if (pick) return { url: String(pick.hs_url || '').split('?')[0], sessionAt: pick.occurredAt, engine: pick.hs_visit_source_details_2 || '' };
  const srcs = [...new Set(evs.filter(e => e.eventType === 'e_visited_page' && t(e) <= hi).map(e => e.hs_visit_source))].filter(Boolean);
  return { none: true, reason: srcs.length ? 'no organic visit before the lead was created (' + srcs.join(', ') + ')' : 'no tracked page views before the lead was created' };
}
const seoUnchecked = () => leads(true).filter(l => l.ch === 'organic_search' && l.date >= FY.start && !(S.seoLanding || {})[l.id]);
ACT.seoCheck = async btn => {
  const msg = $('#seo-chk-msg'), say = t => { if (msg) msg.textContent = ' ' + t; };
  if (!S.cap.mcp) return say('Connector access is not available in this view.');
  let srv = null; try { const lt = await S.cap.mcp.listTools(); srv = (lt.servers || []).find(s => SEO_HOSTS.includes(s.server) && (s.tools || []).some(x => x.name === 'hubspot_contact_events')); srv = srv && srv.server; } catch (e) { }
  if (!srv) return say('This check reads page views through the HubSpot events tool on the dashboard owner\'s computer, so it only runs for the dashboard owner in the Claude desktop app. Anyone else: ask the owner, or ask Claude in chat to check new organic leads.');
  const todo = seoUnchecked().filter(l => l.cid).slice(0, 30); if (!todo.length) return say('Every organic search lead this fiscal year has been checked.');
  btn.disabled = true; let done = 0, fail = 0;
  for (const l of todo) {
    say(`Checking ${done + fail + 1} of ${todo.length}…`);
    try { const after = new Date(Date.parse(l.date) - 60 * 864e5).toISOString(), before = new Date(Date.parse(l.date) + 2 * 864e5).toISOString();
      const r = await S.cap.mcp.callTool(srv, 'hubspot_contact_events', { contactIds: [l.cid], occurredAfter: after, occurredBefore: before, eventTypes: ['e_visited_page', 'e_submitted_form'], maxEventsPerContact: 2000 }, { cache: false });
      let p = r.payload; if (typeof p === 'string') { try { p = JSON.parse(p); } catch { p = {}; } }
      const doc = { ...seoLandingFromEvents((p && p.events) || [], l.date), contactId: l.cid, checked: today(), via: 'HubSpot page-view events (page button)' };
      (S.seoLanding = S.seoLanding || {})[l.id] = doc; await dbSet('seoLanding/' + l.id, doc); done++;
    } catch (e) { fail++; if (e && /not_connected|not_granted|capability|approval/.test(e.code || '')) { say('Stopped: ' + (e.message || e.code)); break; } }
  }
  btn.disabled = false; render(); flash(`Checked ${done} lead${done === 1 ? '' : 's'}${fail ? `, ${fail} failed` : ''}.${seoUnchecked().length ? ` ${seoUnchecked().length} still to check: click again.` : ''}`);
};

/* Lead → deal links. HubSpot does not always associate a deal with the lead that produced it (CHS - New Deal is one).
   When an inbound deal has no associated lead, link it to the most recent lead of one of its contacts created on or before the deal's create date. */
function linkDealsByContact() {
  if (!ok('leads') || !ok('deals')) return; const key = S.st.leads.at + '|' + S.st.deals.at; if (S._dlKey === key) return; S._dlKey = key;
  const all = [...(S.d.leadsAll || []), ...(S.d.leads || [])], byC = {}; all.forEach(l => { if (l.cid) (byC[l.cid] = byC[l.cid] || new Set()).add(l); });
  const linked = new Set(all.flatMap(l => l.deals)); let n = 0;
  (S.d.deals || []).forEach(d => { if (linked.has(d.id) || !(d.cids || []).length || !inboundDeal(d)) return; const cand = [...new Set(d.cids.flatMap(c => [...(byC[c] || [])]))].filter(l => l.date && l.date <= d.created).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (cand) { const twins = all.filter(l => l.id === cand.id); twins.forEach(l => { if (!l.deals.includes(d.id)) l.deals.push(d.id); }); d.viaContact = true; n++; } });
  S.dealsLinkedByContact = n;
}
{ const _r3 = render; render = function () { try { linkDealsByContact(); } catch (e) { console.warn('link', e); } return _r3.apply(this, arguments); }; }
/* Source lead for a deal (Top line "Deals created" list): the FY lead it is linked to; else, fetched on demand, an older lead of one of its contacts, or the contact's most recent form conversion */
function dealSrcHtml(d) {
  const ls = (S.d.leadsAll || []).filter(l => l.deals.includes(d.id) && l.date <= d.created).sort((a, b) => b.date.localeCompare(a.date));
  if (ls.length) return `${esc(ls[0].date)} <span class="pill g" title="Lead created this fiscal year: counts in the cohort view">FY lead</span>${d.viaContact ? ' <span class="small" title="HubSpot has no lead–deal association; linked through a shared contact">via contact</span>' : ''}`;
  const c = (S._dealCtx || {})[d.id]; if (!c) return '<span class="small">checking…</span>';
  if (c.err) return '<span class="small">could not check</span>';
  if (c.lead) return c.lead >= FY.start ? `${esc(c.lead)} <span class="pill m" title="A lead created this fiscal year that is not an inbound lead (for example outbound or another channel category), so it is not in the inbound cohort">non-inbound lead</span>` : `${esc(c.lead)} <span class="pill m" title="Lead created before Apr 1: the deal is outside the cohort view">pre-FY lead</span>`;
  if (c.conv) return `<span class="small">no lead · contact's last conversion</span> ${esc(c.conv)}`;
  return '<span class="small">no lead or form conversion</span>';
}
async function dealCtxFetch(ds) {
  S._dealCtx = S._dealCtx || {}; const need = ds.filter(d => !(S.d.leadsAll || []).some(l => l.deals.includes(d.id) && l.date <= d.created) && !S._dealCtx[d.id] && !(S._dealCtxBusy || {})[d.id]);
  if (!need.length) return; S._dealCtxBusy = S._dealCtxBusy || {}; need.forEach(d => S._dealCtxBusy[d.id] = 1);
  const cids = [...new Set(need.flatMap(d => d.cids || []))].filter(x => /^\d+$/.test(x));
  try {
    let lr = [], cr = [];
    if (cids.length) { const inl = cids.join(', ');
      lr = await hsql(`SELECT hs_object_id, hs_createdate, CONTACT.hs_object_id FROM LEAD WHERE CONTACT.hs_object_id IN (${inl}) LIMIT 1000`).catch(() => []);
      cr = await hsql(`SELECT hs_object_id, recent_conversion_date FROM CONTACT WHERE hs_object_id IN (${inl}) LIMIT 1000`).catch(() => []); }
    const leadsByC = {}; lr.forEach(r => { const c = r.contact_id || r.hs_object_id_2; if (c) (leadsByC[c] = leadsByC[c] || []).push(D(r.hs_createdate)); });
    const convByC = {}; cr.forEach(r => { convByC[r.hs_object_id] = D(r.recent_conversion_date_iso || r.recent_conversion_date); });
    need.forEach(d => { const lds = (d.cids || []).flatMap(c => leadsByC[c] || []).filter(x => x && x <= d.created).sort(), cv = (d.cids || []).map(c => convByC[c]).filter(Boolean).sort();
      S._dealCtx[d.id] = { lead: lds.length ? lds[lds.length - 1] : '', conv: cv.length ? cv[cv.length - 1] : '' }; });
  } catch (e) { need.forEach(d => S._dealCtx[d.id] = { err: 1 }); }
  softRender();
}

/* ---------- Reconciliation: SEO sources ---------- */
V.recon.deps.push('sh_gsc_monthly', 'sh_gsc_pages', 'sh_gsc_targets', 'sh_kw_positions', 'sh_kw_targets');
function reconSEO() {
  const m = S.month, ms = fyMonths().filter(x => x <= m), ttl = 'SEO: how the Search Console and Semrush numbers line up';
  const why = [
    ['Search Console site totals (gsc_daily)', 'Complete', 'Daily totals for the whole site, no row limit. The reference for total clicks and impressions.'],
    ['Search Console by page (gsc_pages)', 'Complete', 'Every page, every day. Clicks match the site total closely; impressions run higher, because Google counts an impression for each of our URLs on the results page, while the site total counts the results page once.'],
    ['Search Console by query (gsc_queries_12m → target keyword tables)', 'Incomplete', 'Coefficient caps this import at 150,000 rows and keeps the rows with the most clicks, so query-days with impressions but no clicks are dropped. Target-keyword impressions read low, and positions read better than reality because only days with a click survive. Being fixed: a one-off backfill plus a small weekly import.'],
    ['The SEO owner’s Looker Studio report', 'Complete', 'Reads Search Console directly with no row cap, so its per-keyword impressions and positions are the ones to trust until the fix lands.'],
    ['Semrush position tracking (kw_positions)', 'Different measure', 'Semrush checks rank itself, once per check date, from one location and device, for its own keyword list. Search Console averages every real search across locations and devices. The two will not match and are not meant to; use Semrush for which page ranks, Search Console for traffic.']];
  let h = sec(ttl, 'sheet', 'Where each SEO number comes from and whether it is complete. Rows marked Incomplete explain most mismatches with the Looker Studio report.', tbl([{ l: 'Source', f: r => r[0] }, { l: 'Status', raw: 1, f: r => `<span class="pill ${r[1] === 'Complete' ? 'g' : r[1] === 'Incomplete' ? 'b' : 'w'}">${r[1]}</span>` }, { l: 'What it means', f: r => r[2] }], why, { nosort: 1 }));
  if (ok('sh_gsc_monthly') && ok('sh_gsc_pages')) {
    const tot = mo => { const r = (S.d.sh_gsc_monthly || []).filter(x => toMonth(x.month) === mo && String(x.query) === '*'); return { cl: sum(r, x => num(x.clicks)), im: sum(r, x => num(x.impressions)) }; };
    const pg = mo => { const r = (S.d.sh_gsc_pages || []).filter(x => String(x.month || '').slice(0, 7) === mo); return { cl: sum(r, x => num(x.clicks)), im: sum(r, x => num(x.impressions)) }; };
    const G = ok('sh_gsc_targets') ? V.seo.gsc() : [], tq = mo => { const r = G.filter(x => x.m === mo); return { cl: sum(r, x => x.cl), im: sum(r, x => x.im) }; };
    const rows = ms.map(mo => ({ mo, t: tot(mo), p: pg(mo), q: tq(mo) }));
    h += sec('Search Console totals by month: site vs pages vs target-keyword rows', 'sheet', 'Site totals are complete. Page rows should carry about the same clicks (impressions run higher, see above). Target-keyword rows are only the tracked keywords, and only the days that had a click, so they are a small slice by design; watch the click share rather than impressions.', tbl([{ l: 'Month', f: r => mLabel(r.mo) }, { l: 'Site clicks', n: 1, f: r => fi(r.t.cl) }, { l: 'Page-row clicks', n: 1, raw: 1, f: r => `${fi(r.p.cl)} <span class="small">${r.t.cl ? pct(r.p.cl, r.t.cl) : ''}</span>` }, { l: 'Clicks gap', n: 1, raw: 1, f: r => { if (!r.t.cl) return "–"; const d = r.p.cl - r.t.cl, rel = Math.abs(d) / r.t.cl; return `<span class="pill ${rel <= 0.05 ? 'g' : 'w'}">${d >= 0 ? '+' : ''}${fi(d)}</span>`; } }, { l: 'Site impressions', n: 1, f: r => fi(r.t.im) }, { l: 'Page-row impressions', n: 1, f: r => fi(r.p.im) }, { l: 'Target-keyword clicks', n: 1, raw: 1, f: r => `${fi(r.q.cl)} <span class="small">${r.t.cl ? pct(r.q.cl, r.t.cl) : ''}</span>` }, { l: 'Target-keyword impressions', n: 1, f: r => fi(r.q.im) }], rows, { nosort: 1 }));
  }
  if (ok('sh_gsc_targets')) {
    const G = V.seo.gsc(), K = ok('sh_kw_positions') ? (S.d.sh_kw_positions || []).map(r => ({ d: D(r.date), kw: kwClean(r.keyword), pos: num(r.position) })) : [], lastD = K.map(r => r.d).sort().pop();
    const rows = kwList().map(k => { const r = G.filter(x => x.q === k.kw && x.m === m), im = sum(r, x => x.im), sp = K.find(x => x.kw === k.kw && x.d === lastD); return { kw: k.kw, pri: k.pri, wk: r.length, im, cl: sum(r, x => x.cl), pos: im ? sum(r, x => x.pos * x.im) / im : null, sem: sp && sp.pos ? sp.pos : null }; });
    const shown = sortKws(rows, r => ({ kw: r.kw, pri: r.pri, pos: r.pos, im: r.im, chg: null }));
    h += sec('Target keywords, ' + mLabel(m) + ': what the dashboard has today', 'sheet', `Weeks with data counts the weeks in ${mLabel(m)} that have any row for the keyword. Fewer than 4 usually means days were dropped by the row cap, so impressions and position here should not be compared with the Looker Studio report yet. Semrush position is from the latest check (${lastD || 'none'}) and measures something different.`, tbl([{ l: 'Priority', raw: 1, f: r => priPill(r.pri) }, { l: 'Keyword', k: 'kw' }, { l: 'Weeks with data', n: 1, f: r => fi(r.wk) }, { l: 'Impressions (dashboard)', n: 1, f: r => fi(r.im) }, { l: 'Clicks', n: 1, f: r => fi(r.cl) }, { l: 'Avg position (dashboard)', n: 1, f: r => r.pos ? r.pos.toFixed(1) : '–' }, { l: 'Semrush position', n: 1, f: r => r.sem ? fi(r.sem) : '–' }, { l: 'Status', raw: 1, f: r => r.wk >= 4 ? '<span class="pill g">full month</span>' : r.wk ? '<span class="pill w">partial: days dropped</span>' : '<span class="pill b">no rows: impressions-only days dropped</span>' }], shown));
  }
  return h;
}
{ const _rr = V.recon.render; V.recon.render = function () { return _rr.call(this) + reconSEO(); }; }

/* ---------- anomalies ---------- */
/* Each detector proposes a list of anomalies. A decision (remove / keep, plus a note) is saved per anomaly in the "anomalies" collection.
   Without a decision the detector's default applies: impression spikes are removed (the bot pattern is clear-cut), lead spikes are kept
   (they are often a real import day or a big send) until someone removes them. */
S.anoms = S.anoms || {};
const anomId = (kind, key) => (kind + '_' + key).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
const ANOM_DEFAULT = { seo: 'remove', lead: 'keep' };
const anomStatus = (kind, key) => { const d = S.anoms[anomId(kind, key)]; return d && (d.status === 'remove' || d.status === 'keep') ? d.status : ''; };
const anomOn = (kind, key) => (anomStatus(kind, key) || ANOM_DEFAULT[kind]) === 'remove';
const anomPill = (kind, key) => { const s = anomStatus(kind, key), on = anomOn(kind, key); return `<span class="pill ${on ? 'w' : 'm'}">${on ? 'Removed' : 'Kept'}${s ? '' : ' (default)'}</span>`; };
/* Context shown under each flagged point, to help tell a real event from bots or an import. */
const anomTop = (a, f, n = 3) => Object.entries(groupBy(a, f)).filter(([k]) => k && k !== '(none)').sort((x, y) => y[1].length - x[1].length).slice(0, n);
const anomSig = (t, c) => `<span class="pill ${c}">${t}</span>`;
function anomCtxHtml(sigs, reads, blocks) {
  return `<details class="small" style="margin-top:4px"><summary>Context</summary>${sigs.length ? `<div style="display:flex;gap:4px;flex-wrap:wrap;margin:4px 0">${sigs.join('')}</div>` : ''}${reads.length ? `<div style="margin:4px 0"><b>Reads as:</b> ${reads.join(' ')}</div>` : ''}${blocks.join('')}</details>`;
}
function seoAnomCtx(a, all) {
  const R = (S.d.sh_gsc_daily || []).map(r => ({ d: D(r.date), cl: num(r.clicks), im: num(r.impressions), pos: num(r.position) })).filter(r => r.d && r.im).sort((x, y) => x.d < y.d ? -1 : 1);
  const i = R.findIndex(r => r.d === a.d), w = R.slice(Math.max(0, i - 28), Math.max(0, i)), tCl = median(w.map(r => r.cl)) || 0, tPos = median(w.map(r => r.pos).filter(Boolean)), tCtr = median(w.map(r => r.im ? r.cl / r.im : 0)) || 0;
  const set = new Set(all.map(x => x.d)); let run = 1; for (let k = i - 1; k >= 0 && set.has(R[k].d); k--) run++; for (let k = i + 1; k < R.length && set.has(R[k].d); k++) run++;
  const SP = ok('sh_gsc_spikes') ? (S.d.sh_gsc_spikes || []).map(r => ({ d: D(r.date), ty: String(r.type || ''), it: String(r.item || ''), cl: num(r.clicks), im: num(r.impressions) })).filter(r => r.d && r.it) : null;
  const sigs = [], reads = [], blocks = [];
  sigs.push(anomSig(`Clicks ${fi(a.cl)} vs typical ${fi(Math.round(tCl))}`, a.cl >= 2 * Math.max(tCl, 3) ? 'g' : 'm'));
  sigs.push(anomSig(`CTR ${pct(a.cl, a.im, 2)} vs typical ${(tCtr * 100).toFixed(2)}%`, 'm'));
  if (a.pos && tPos) sigs.push(anomSig(`Avg position ${a.pos.toFixed(1)} vs typical ${tPos.toFixed(1)}`, Math.abs(a.pos - tPos) >= 5 ? 'w' : 'm'));
  sigs.push(anomSig(run > 1 ? `Part of a ${run}-day run` : 'One day only', run > 3 ? 'w' : 'm'));
  let topShare = 0, nonLatin = false;
  if (SP) {
    const pg = SP.filter(r => r.ty === 'page' && r.d === a.d).sort((x, y) => y.im - x.im), qs = SP.filter(r => r.ty === 'query' && r.d === a.d).sort((x, y) => y.im - x.im);
    const seenQ = new Set(), qu = qs.filter(r => !seenQ.has(r.it) && seenQ.add(r.it));
    const days = new Set(w.map(r => r.d)), usual = it => { const v = SP.filter(r => r.ty === 'page' && r.it === it && days.has(r.d)); return v.length >= 14 ? 'usually ' + fi(Math.round(median(v.map(r => r.im)))) + '/day' : v.length ? `1,000+ on only ${fi(v.length)} of the prior ${fi(w.length)} days` : 'usually under 1,000/day'; };
    if (pg.length) { topShare = pg[0].im / a.im; sigs.push(anomSig(`${pct(pg[0].im, a.im)} of the day's impressions on one page`, topShare >= 0.5 ? 'w' : 'm')); }
    nonLatin = qu.some(r => /[^\u0000-\u024F\u2000-\u206F]/.test(r.it)); if (nonLatin) sigs.push(anomSig('Non-Latin query', 'w'));
    blocks.push(pg.length ? `<div style="margin-top:4px"><b>Pages with 1,000+ impressions that day</b>${pg.slice(0, 4).map(r => `<div>${esc(r.it.replace(/^https?:\/\/(www\.)?fernway\.example/, '') || '/')}: ${fi(r.im)} impr, ${fi(r.cl)} clicks · ${usual(r.it)}</div>`).join('')}</div>` : '<div style="margin-top:4px">No single page had 1,000+ impressions that day, so the spike was spread across pages.</div>');
    blocks.push(qu.length ? `<div style="margin-top:4px"><b>Queries with 300+ impressions that day</b>${qu.slice(0, 4).map(r => `<div>${esc(r.it)}: ${fi(r.im)} impr, ${fi(r.cl)} clicks</div>`).join('')}</div>` : '<div style="margin-top:4px">No query found. Zero-click queries are usually missing here because the query import keeps the rows with clicks; Search Console (Performance, filtered to this date) shows them.</div>');
  } else blocks.push('<div style="margin-top:4px">Page and query detail loads from the calc_gsc_spikes sheet tab.</div>');
  const clicksUp = a.cl >= 2 * Math.max(tCl, 3);
  if (clicksUp) reads.push('Clicks rose with impressions, which fits real interest (news, a post, an AI Overview) more than bots.');
  else if (topShare >= 0.5 || nonLatin) reads.push('Impressions jumped with no extra clicks and were concentrated on one page or an odd query: the usual pattern of automated checks or rank trackers.');
  else reads.push('Impressions jumped with no extra clicks, spread across pages: often a Google test or a change in where we show, less often bots.');
  return anomCtxHtml(sigs, reads, blocks);
}
function leadAnomCtx(ls, ch, date) {
  const n = ls.length, sigs = [], reads = [], blocks = [];
  const unw = ls.filter(isUnworkable).length, co = ls.filter(l => l.company).length, ta = ls.filter(l => l.ta).length, nw = ls.filter(l => l.isNew).length;
  const pvs = ls.map(l => l.pv || 0), lowPv = pvs.filter(v => v <= 1).length, manual = ls.filter(l => l.convSrc === 'manual' || l.convSrc === 'upload').length;
  const ts = ls.map(l => l.t).filter(Boolean).sort((x, y) => x - y); let win = 0; for (let i = 0, j = 0; i < ts.length; i++) { while (ts[i] - ts[j] > 6e5) j++; win = Math.max(win, i - j + 1); }
  sigs.push(anomSig(`${fi(unw)} of ${fi(n)} Unworkable`, unw / n >= 0.5 ? 'w' : 'm'));
  sigs.push(anomSig(`${fi(co)} with a company`, co / n < 0.4 ? 'w' : 'g'));
  if (ta) sigs.push(anomSig(`${fi(ta)} target account${ta > 1 ? 's' : ''}`, 'g'));
  sigs.push(anomSig(`${fi(nw)} new contacts, ${fi(n - nw)} existing`, 'm'));
  sigs.push(anomSig(`Median ${fi(median(pvs) || 0)} page views · ${fi(lowPv)} with 0–1`, lowPv / n >= 0.7 ? 'w' : 'm'));
  if (manual) sigs.push(anomSig(`${fi(manual)} created by a user or list upload`, manual / n >= 0.5 ? 'w' : 'm'));
  if (ts.length >= Math.min(n, 5)) sigs.push(anomSig(`Busiest 10 minutes: ${fi(win)} leads`, win / n >= 0.5 && n >= 10 ? 'w' : 'm'));
  const sends = ok('emailStats') ? (S.d.emailStats.emails || []).filter(e => e.date === date && (e.totalDelivered || 0) >= 50).sort((x, y) => (y.totalDelivered || 0) - (x.totalDelivered || 0)) : [];
  if (sends.length) sigs.push(anomSig(`${fi(sends.length)} email send${sends.length > 1 ? 's' : ''} that day`, 'g'));
  const list = (t, a) => a.length ? `<div style="margin-top:4px"><b>${t}</b> ${a.map(([k, v]) => `${esc(String(k).slice(0, 80))} (${v.length})`).join(' · ')}</div>` : '';
  blocks.push(list('Conversions:', anomTop(ls, l => l.conv, 4)), list('Source detail:', anomTop(ls, l => l.d2 || l.d1, 3)), list('Countries:', anomTop(ls, l => l.country, 4)), list('Companies:', anomTop(ls, l => l.company, 4)));
  if (sends.length) blocks.push(`<div style="margin-top:4px"><b>Emails sent that day:</b> ${sends.slice(0, 3).map(e => `${esc(e.name)} (${fi(e.totalDelivered)} delivered)`).join(' · ')}</div>`);
  if (manual / n >= 0.5) reads.push('Mostly created by a user or a list upload rather than forms: likely an import or a list from an event or partner.');
  else if (lowPv / n >= 0.7 && co / n < 0.4) reads.push('Most have no site visits and no company: worth checking for bot or spam form fills.');
  else if (n >= 10 && ts.length >= n * 0.8 && win / n >= 0.5 && !sends.length) reads.push('Most arrived within 10 minutes with no email send that day: check for a bulk submission.');
  else if (sends.length || anomTop(ls, l => l.conv, 1).some(([, v]) => v.length / n >= 0.5)) reads.push('Most came through one form' + (sends.length ? ' on a day we sent email' : '') + ', which fits a real campaign response.');
  else reads.push('No strong signal either way; the lists below show where they came from.');
  if (!ts.length) blocks.push('<div style="margin-top:4px">Arrival times show after the next live lead refresh.</div>');
  return anomCtxHtml(sigs, reads, blocks);
}
function anomList() {
  const out = [], m = S.month;
  if (V.seo && V.seo.anom && ok('sh_gsc_daily')) { const AA = V.seo.anom(); AA.filter(a => a.m <= m).forEach(a => out.push({ ctx: () => seoAnomCtx(a, AA), kind: 'seo', key: a.d, date: a.d, what: 'Search impressions spike' + (a.m < FY.startMonth ? ' (last year)' : ''), where: a.m < FY.startMonth ? 'SEO year over year' : 'SEO · AEO', tab: 'seo', val: a.im, typ: a.base, ex: a.ex, unit: 'impressions', detail: `${fi(a.cl)} clicks (CTR ${pct(a.cl, a.im, 2)}), average position ${a.pos ? a.pos.toFixed(1) : '–'}`, effect: 'Removed: the excess impressions come out of non-brand and All impressions on the SEO tab and in AI Overviews in context. Clicks are untouched.' })); }
  if (ok('leads')) {
    const L = [...(S.d.leads || []), ...((S.d.leadsAll || []).filter(l => isUnworkable(l)))].filter(l => !l.excluded && l.date >= FY.start && l.date <= monthEnd(m));
    const by = groupBy(L, l => l.ch + '|' + l.date), chs = [...new Set(L.map(l => l.ch))];
    const days = []; for (let d = new Date(FY.start + 'T00:00:00Z'); d.toISOString().slice(0, 10) <= monthEnd(m); d.setUTCDate(d.getUTCDate() + 1)) days.push(d.toISOString().slice(0, 10));
    chs.forEach(ch => { const ser = days.map(d => (by[ch + '|' + d] || []).length);
      ser.forEach((v, i) => { const w = ser.slice(Math.max(0, i - 28), i); if (w.length < 7 || v < 10) return; const mean = sum(w, x => x) / w.length; if (v <= Math.max(5 * mean, mean + 8)) return;
        const ls = by[ch + '|' + days[i]], top = Object.entries(groupBy(ls, l => l.conv || l.d1 || '(none)')).sort((a, b) => b[1].length - a[1].length)[0];
        const day = days[i]; out.push({ ctx: () => leadAnomCtx(ls, ch, day), kind: 'lead', key: ch + '|' + days[i], date: days[i], what: 'Lead spike: ' + (CH_LABEL[ch] || ch), where: 'All lead counts', tab: 'overview', val: v, typ: mean, ex: v - mean, unit: 'leads', detail: `${fi(unwN(ls))} Unworkable; most common: ${esc(String(top[0]).slice(0, 90))} (${top[1].length})`, effect: 'Removed: these leads drop out of every MQL count, pacing and table on the dashboard. Their deals stay.' }); }); });
  }
  return out.sort((a, b) => a.date < b.date ? 1 : -1);
}
ACT.anomSet = async t => { const k = t.dataset.kind, key = t.dataset.key, id = anomId(k, key), cur = S.anoms[id] || {}, st = t.dataset.s;
  const doc = { ...cur, kind: k, key, status: st === 'clear' ? '' : st, at: new Date().toISOString(), by: S.me || '' }; S.anoms[id] = doc;
  if (k === 'lead') S.anomLeadOut = new Set(Object.values(S.anoms).filter(a => a.kind === 'lead' && a.status === 'remove' && a.key).map(a => a.key));
  S.anomVer = (S.anomVer || 0) + 1; S._pubA = null; render(); await dbSet('anomalies/' + id, doc); };
CHG.anomNote = async t => { const k = t.dataset.kind, key = t.dataset.key, id = anomId(k, key), cur = S.anoms[id] || {}; const doc = { ...cur, kind: k, key, note: t.value, noteAt: new Date().toISOString(), noteBy: S.me || '' }; S.anoms[id] = doc; await dbSet('anomalies/' + id, doc); };
ACT.anomFilter = t => { S.anomFilter = t.dataset.k; render(); };
V.anomalies = { title: 'Anomalies', nav: 'Anomalies', notes: false, sub: 'Data points that look wrong: flagged automatically, then removed, kept or noted by the team. Decisions are saved for everyone and change the numbers on the pages listed.', deps: ['leads', 'sh_gsc_daily', 'sh_gsc_spikes', 'emailStats'],
  render() {
    const g = gate(['leads']); if (g) return g;
    const A = anomList(), f = S.anomFilter || 'open', dec = a => anomStatus(a.kind, a.key), canW = S.canWrite !== false && !!S.cap.db;
    const rows = A.filter(a => f === 'all' || (f === 'open' ? !dec(a) : f === 'removed' ? anomOn(a.kind, a.key) : !anomOn(a.kind, a.key)));
    const nOpen = A.filter(a => !dec(a)).length, nRem = A.filter(a => anomOn(a.kind, a.key)).length;
    let h = `<div class="tiles">${tile('Flagged', fi(A.length), `${fi(A.filter(a => a.date < FY.start).length)} from last year (search, used in YoY)`)}${tile('Waiting for a decision', fi(nOpen), 'the default applies until someone decides')}${tile('Removed', fi(nRem), fi(A.length - nRem) + ' kept')}</div>`;
    const chips = `<div class="chips" role="group" aria-label="Filter anomalies"><span class="small">Show</span>${[['open', 'No decision yet'], ['removed', 'Removed'], ['kept', 'Kept'], ['all', 'All']].map(([k, l]) => `<button class="chip ghost ${f === k ? 'on' : ''}" data-act="anomFilter" data-k="${k}" aria-pressed="${f === k}">${l}</button>`).join('')}</div>`;
    const btn = (a, s, l) => `<button class="sm${(dec(a) || '') === s ? ' pri' : ''}" data-act="anomSet" data-kind="${a.kind}" data-key="${esc(a.key)}" data-s="${s}" ${canW ? '' : 'disabled'}>${l}</button>`;
    const cols = [{ l: 'Date', k: 'date' }, { l: 'What', raw: 1, f: a => `<b>${esc(a.what)}</b><div class="small">${a.detail}</div>${a.ctx ? a.ctx() : ''}` }, { l: 'Affects', raw: 1, f: a => `<a href="#${a.tab}" data-tab="${a.tab}">${esc(a.where)}</a>` }, { l: 'Value', n: 1, f: a => fi(a.val) }, { l: 'Typical day', n: 1, f: a => fi(Math.round(a.typ)) }, { l: 'Excess', n: 1, f: a => fi(Math.round(a.ex)) },
      { l: 'Now', raw: 1, f: a => anomPill(a.kind, a.key) }, { l: 'Decision', raw: 1, f: a => `<div style="display:flex;gap:4px;flex-wrap:wrap">${btn(a, 'remove', 'Remove')}${btn(a, 'keep', 'Keep')}${dec(a) ? btn(a, 'clear', 'Reset') : ''}</div>${(S.anoms[anomId(a.kind, a.key)] || {}).at && dec(a) ? `<div class="small">${(S.anoms[anomId(a.kind, a.key)].by === S.me ? 'you' : 'a teammate')}, ${String(S.anoms[anomId(a.kind, a.key)].at).slice(0, 10)}</div>` : ''}` },
      { l: 'Note', raw: 1, f: a => `<textarea rows="2" style="width:100%;min-width:180px" data-chg="anomNote" data-kind="${a.kind}" data-key="${esc(a.key)}" placeholder="Why removed or kept" ${canW ? '' : 'disabled'}>${esc((S.anoms[anomId(a.kind, a.key)] || {}).note || '')}</textarea>` }];
    h += sec('Flagged data points', ['live', 'sheet'], `Decide each one: <b>Remove</b> takes it out of the numbers, <b>Keep</b> leaves it in, and the note records why. Open <b>Context</b> on a row for the signals behind it (clicks, pages, forms, page views, timing, email sends) and a short read on whether it looks real. Without a decision the default applies: impression spikes are removed, lead spikes are kept. Anyone who can edit this page can decide; the date of each decision is saved. ${A.some(a => a.kind === 'lead') ? 'Removing a lead spike removes those leads from every MQL count and pace on the dashboard (their deals stay).' : ''}`, chips + tbl(cols, rows, { nosort: 1, empty: f === 'open' ? 'Nothing is waiting for a decision.' : 'Nothing here.' }));
    h += sec('How anomalies are flagged', 'manual', '', `<div class="small"><p><b>Search impressions spike</b> (Search Console daily totals, <code>gsc_daily</code>): a day with more than 3× the median impressions of the 28 days before it <i>and</i> a click-through rate under a third of that window's median. Excess = the day's impressions minus that median. Default: removed.</p><p><b>Lead spike</b> (HubSpot leads, per channel): a day with 10 or more leads in one channel and more than 5× that channel's daily average over the 28 days before it (and at least 8 above it). Usually a list import, a webinar upload or a big send; check the most common conversion shown. Default: kept.</p><p>More detectors can be added (cost, sessions, email sends) as the same list.</p></div>`);
    return h;
  } };
