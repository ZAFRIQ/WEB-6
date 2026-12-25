/* ════════════════════════════════════════════════════════════
   ZAFRIQ INTERIOR CABINETS · Business app (version 2)
   A member of the African Loyalties Group of Companies

   Everything is saved on the device first, so the app works with no
   signal. When sync is switched on in Settings, the same data is kept
   in your own Supabase database, so the iPhone and the laptop match.
   No client or staff details live in this file: they come in through
   Settings (Job Tracker CSV or a backup file) and stay on your devices
   and in your database.
   ════════════════════════════════════════════════════════════ */
const STORE_KEY = 'zafriq_data_v2';
const OLD_STORE_KEY = 'zafriq_data_v1';
const META_KEY = 'zafriq_meta_v2';
const APP_VERSION = '2.4.0';
const CUR = 'K';

const STAGES = ['Survey','Design','Quoted','Contract agreed','Deposit paid','In production','Installed','Balance paid','Lost'];
const MONEY_STAGES = ['Contract agreed','Deposit paid','In production','Installed'];
const CLOSED_STAGES = ['Balance paid','Lost'];
const LEAD_STATUSES = ['New','Contacted','Site visit booked','Converted','Lost'];
const LEAD_SOURCES = ['WhatsApp','Facebook','Instagram','LinkedIn','Google','Website','Referral','Walk-in','Other'];

function emptyDB(){
  return { version:2, updatedAt:'', jobs:[], leads:[], payments:[], invoices:[], staff:[],
           expenses:[], transfers:[], debts:[], bills:[], plans:[], deleted:{},
           settings:{ payrollDay:25, owner:'Gabriel', booksStart:'2027-01-01', opening:{}, vatOpen:0,
                      vatOn:true, vatRate:16, savePct:10, bufferMonths:3,
                      saveMode:'percent', floatAmount:0, goalStep:500000, goalAmount:2000000,
                      truckCap:0, bigMonths:[6,12] } };
}

/* ── Storage ── */
/* Declared before the first load: the load below uses it straight away. */
const ARRAY_KEYS = ['jobs','leads','payments','invoices','staff','expenses','transfers','debts','bills','plans'];
let DB = load();
let META = loadMeta();

function load(){
  try{
    const d = localStorage.getItem(STORE_KEY);
    if (d) return normalise(JSON.parse(d));
    const old = localStorage.getItem(OLD_STORE_KEY);   // May 2026 version on this device
    if (old) return migrateV1(JSON.parse(old));
  }catch(e){}
  return emptyDB();
}
function loadMeta(){ try{ return JSON.parse(localStorage.getItem(META_KEY)) || {}; }catch(e){ return {}; } }
function saveMeta(){ localStorage.setItem(META_KEY, JSON.stringify(META)); }
function writeLocal(){ try{ localStorage.setItem(STORE_KEY, JSON.stringify(DB)); }catch(e){ toast('This device is out of storage space'); } }

/* Every change goes through save(): stamps the time and queues a sync. */
function save(){
  DB.updatedAt = new Date().toISOString();
  writeLocal();
  META.dirty = true; saveMeta();
  queueSync();
}

/* A deleted record is remembered by id, so the other device does not bring it back when both changed. */
function forget(id){ if(!DB.deleted) DB.deleted={}; DB.deleted[id]=isoToday(); }
/* Joins two copies that both changed since the last sync: nothing added on either device is lost. */
function mergeDB(local, remote){
  const newer = (Date.parse(local.updatedAt||'')||0) >= (Date.parse(remote.updatedAt||'')||0) ? local : remote;
  const older = newer===local ? remote : local;
  const out = normalise(JSON.parse(JSON.stringify(newer)));
  out.deleted = Object.assign({}, older.deleted||{}, newer.deleted||{});
  ARRAY_KEYS.forEach(k=>{
    const seen = new Set((out[k]||[]).map(x=>x.id));
    (older[k]||[]).forEach(x=>{ if(x && x.id && !seen.has(x.id)) out[k].push(JSON.parse(JSON.stringify(x))); });
    out[k] = out[k].filter(x=>!(x && out.deleted[x.id]));
  });
  return out;
}
function normalise(d){
  const base = emptyDB();
  const out = Object.assign(base, d || {});
  ARRAY_KEYS.forEach(k=>{ if(!Array.isArray(out[k])) out[k]=[]; });
  if (!out.deleted || typeof out.deleted!=='object' || Array.isArray(out.deleted)) out.deleted = {};
  out.settings = Object.assign(emptyDB().settings, (d && d.settings) || {});
  if (!out.settings.opening || typeof out.settings.opening!=='object') out.settings.opening = {};
  if (!Array.isArray(out.settings.bigMonths) || !out.settings.bigMonths.length) out.settings.bigMonths = [6,12];
  // A monthly "Repay <name>" cost kept beside a debt becomes that debt's own instalments (version 2.4).
  out.debts.forEach(dbt=>{
    if (num(dbt.monthly)) return;
    const b = out.bills.find(x=>x.name==='Repay '+dbt.who && x.category==='Loan or debt repayment');
    if (!b) return;
    dbt.monthly = num(b.amount); dbt.day = +b.day||1; dbt.start = dbt.start || (out.settings.booksStart||'2027-01-01').slice(0,7);
    dbt.months = dbt.months || Math.round(num(dbt.amount)/dbt.monthly) || 1;
    out.bills = out.bills.filter(x=>x.id!==b.id); out.deleted[b.id] = new Date().toISOString().slice(0,10);
  });
  out.version = 2;
  return out;
}

/* The May 2026 app kept leads, quotes, projects, invoices and staff. */
function migrateV1(v){
  const d = emptyDB();
  const now = isoToday();
  (v.leads||[]).forEach(l=>{
    d.leads.push({ id:uid(), name:l.name||'', phone:l.phone||'', source:l.source||'Other', interest:l.interest||'',
      status: l.status==='Won' ? 'Converted' : (l.status==='Quoted' ? 'Contacted' : (l.status||'New')),
      value:num(l.value), next:l.next||'', nextDate:l.nextDate||'', notes:l.notes||'', created:now });
  });
  (v.quotes||[]).forEach(q=>{
    d.jobs.push(newJob({ client:q.client, rooms:q.items, ref:q.ref, stage: q.status==='Accepted'?'Contract agreed':'Quoted',
      quoteValue:num(q.value), notes:q.notes||'' }));
  });
  (v.projects||[]).forEach(p=>{
    if (d.jobs.some(j=>j.client===p.client)) return;
    d.jobs.push(newJob({ client:p.client, rooms:p.type, ref:p.ref, stage:'In production', quoteValue:num(p.value), notes:p.site||'' }));
  });
  (v.invoices||[]).forEach(i=>d.invoices.push({ id:uid(), ref:i.ref, client:i.client, type:i.type, amount:num(i.amount), status:i.status||'Unpaid', date:i.date||'' }));
  (v.staff||[]).forEach(s=>d.staff.push({ id:uid(), name:s.name, role:s.role, basic:num(s.basic), method:s.method||'Cash' }));
  if (v.settings && v.settings.payrollDay) d.settings.payrollDay = v.settings.payrollDay;
  return d;
}

/* ── Helpers ── */
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function num(v){ if (v===null||v===undefined||v==='') return 0; const n = parseFloat(String(v).replace(/[^0-9.\-]/g,'')); return isNaN(n)?0:n; }
function numOrBlank(v){ return (v===null||v===undefined||String(v).trim()==='') ? '' : num(v); }
function money(n){ return CUR + Number(n||0).toLocaleString('en-US',{maximumFractionDigits:2}); }
function esc(s){ return String(s===undefined||s===null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function initials(name){ return (String(name||'?').replace(/^(Mr|Mrs|Ms|Dr)\.?\s+/i,'').split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join('')||'?').toUpperCase(); }
function today(){ const d = new Date(); d.setHours(0,0,0,0); return d; }
function isoToday(){ return toISO(today()); }
function toISO(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function parseDate(s){ if(!s) return null; const d = new Date(s+'T00:00:00'); return isNaN(d)?null:d; }
function daysUntil(s){ const d=parseDate(s); if(!d) return null; return Math.round((d-today())/86400000); }
function fmtDate(s){ const d=parseDate(s); if(!d) return '—'; return d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year: d.getFullYear()===today().getFullYear()?undefined:'numeric'}); }
const MONTHS = {jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,sept:8,oct:9,nov:10,dec:11};
/* Reads "15 Dec 2026", "Jul 2026", "2026-12-15" or "15/12/2026". */
function looseDate(s){
  s = String(s||'').trim(); if(!s) return '';
  let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[0];
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\.?\s+(\d{4})/))){ const mo = MONTHS[m[2].slice(0,4).toLowerCase()] ?? MONTHS[m[2].slice(0,3).toLowerCase()]; if(mo!==undefined) return toISO(new Date(+m[3],mo,+m[1])); }
  if ((m = s.match(/^([A-Za-z]{3,})\.?\s+(\d{4})/))){ const mo = MONTHS[m[1].slice(0,3).toLowerCase()]; if(mo!==undefined) return toISO(new Date(+m[2],mo,1)); }
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return toISO(new Date(+m[3],+m[2]-1,+m[1]));
  return '';
}
function byId(arr,id){ return arr.find(x=>x.id===id); }
function val(id){ const el=document.getElementById(id); return el ? el.value.trim() : ''; }

function newJob(f){
  return Object.assign({ id:uid(), priority:3, client:'', phone:'', rooms:'', ref:'', stage:'Survey',
    quoteValue:'', options:'', paid:0, balance:'', balanceDue:'', lastNews:'', lastNewsDate:'',
    nextAction:'', nextDate:'', toConfirm:'', notes:'', created:isoToday() }, f||{});
}
function balanceOf(j){
  if (j.balance!=='' && j.balance!==null && j.balance!==undefined) return num(j.balance);
  if (j.quoteValue!=='' && MONEY_STAGES.includes(j.stage)) return Math.max(0, num(j.quoteValue)-num(j.paid));
  return 0;
}
function stageBadge(s){
  const c = {Survey:'b-blue',Design:'b-blue',Quoted:'b-purple','Contract agreed':'b-amber','Deposit paid':'b-amber','In production':'b-amber',Installed:'b-green','Balance paid':'b-green',Lost:'b-red'}[s]||'';
  return `<span class="badge ${c}">${esc(s)}</span>`;
}
function leadBadge(s){
  const c = {New:'b-blue',Contacted:'b-amber','Site visit booked':'b-purple',Converted:'b-green',Lost:'b-red'}[s]||'';
  return `<span class="badge ${c}">${esc(s)}</span>`;
}
function waNumber(phone){ let n = String(phone||'').replace(/\D/g,''); if(!n) return ''; if(n.startsWith('0')) n='260'+n.slice(1); else if(n.length===9) n='260'+n; return n; }

/* ── Reminders engine ── */
function buildReminders(){
  const R = [];
  DB.jobs.forEach(j=>{
    if (CLOSED_STAGES.includes(j.stage)) return;
    const bal = balanceOf(j);
    if (bal>0 && j.balanceDue){
      const d = daysUntil(j.balanceDue);
      const cal = calForBalance(j);
      if (d<0) R.push({type:'urgent',icon:'cash',title:`Balance overdue: ${j.client}`,sub:`${money(bal)} was due ${fmtDate(j.balanceDue)}`,time:`${Math.abs(d)} day(s) overdue`,sort:d,open:()=>openJob(j.id),cal});
      else if (d<=5) R.push({type:'soon',icon:'cash',title:`Balance due: ${j.client}`,sub:money(bal),time:d===0?'Due today':`Due in ${d} day(s)`,sort:d,open:()=>openJob(j.id),cal});
    }
    const d = daysUntil(j.nextDate);
    if (d!==null){
      const cal = calForJob(j);
      if (d<0) R.push({type:'urgent',icon:'phone',title:`Follow up: ${j.client}`,sub:j.nextAction||'Next step',time:`Was due ${fmtDate(j.nextDate)}`,sort:d,open:()=>openJob(j.id),cal});
      else if (d<=2) R.push({type:'soon',icon:'phone',title:`Follow up: ${j.client}`,sub:j.nextAction||'Next step',time:d===0?'Due today':`Due in ${d} day(s)`,sort:d,open:()=>openJob(j.id),cal});
    } else if (j.stage==='Quoted' && j.lastNewsDate){
      const quiet = -daysUntil(j.lastNewsDate);
      if (quiet>=14) R.push({type:'soon',icon:'file',title:`No answer on quote: ${j.client}`,sub:`Last news ${fmtDate(j.lastNewsDate)}`,time:`${quiet} days quiet`,sort:10,open:()=>openJob(j.id)});
    }
  });
  DB.leads.forEach(l=>{
    if (['Converted','Lost'].includes(l.status)) return;
    const d = daysUntil(l.nextDate);
    if (d===null) return;
    const cal = calForLead(l);
    if (d<0) R.push({type:'urgent',icon:'leads',title:`Lead: ${l.name}`,sub:l.next||'Follow up',time:`Was due ${fmtDate(l.nextDate)}`,sort:d,open:()=>openLead(l.id),cal});
    else if (d<=2) R.push({type:'soon',icon:'leads',title:`Lead: ${l.name}`,sub:l.next||'Follow up',time:d===0?'Due today':`Due in ${d} day(s)`,sort:d,open:()=>openLead(l.id),cal});
  });
  DB.invoices.forEach(i=>{
    if (i.status==='Paid') return;
    R.push({type:i.status==='Overdue'?'urgent':'soon',icon:'file',title:`Unpaid invoice: ${i.client}`,sub:`${i.ref} · ${money(i.amount)}`,time:i.status==='Overdue'?'Overdue':'Awaiting payment',sort:6,open:()=>openInvoice(i.id)});
  });
  if (DB.staff.length){
    const pd = +DB.settings.payrollDay || 25;
    const t = today();
    let next = new Date(t.getFullYear(), t.getMonth(), pd);
    if (next < t) next = new Date(t.getFullYear(), t.getMonth()+1, pd);
    const d = Math.round((next - t)/86400000);
    if (d<=5){
      const total = DB.staff.reduce((s,x)=>s+num(x.basic),0);
      R.push({type:'info',icon:'users',title:'Payroll coming up',sub:`${DB.staff.length} staff · ${money(total)} basic`,time:d===0?'Pay today':`In ${d} day(s), on the ${pd}th`,sort:d,open:()=>go('team'),
        cal:{key:'payroll-'+toISO(next), date:toISO(next), title:'Zafriq: payroll day', details:`${DB.staff.length} staff · ${money(total)} basic salaries`}});
    }
  }
  if (typeof edReminders === 'function') R.push(...edReminders());
  if (typeof moneyReminders === 'function') R.push(...moneyReminders());
  R.sort((a,b)=>a.sort-b.sort);
  return R;
}

/* ── Icons ── */
const ICON = {
  home:'<path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M9 22V12h6v10"/>',
  jobs:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2M3 13h18"/>',
  leads:'<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>',
  money:'<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
  more:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  agents:'<path d="M12 3l1.9 5.8a2 2 0 001.3 1.3L21 12l-5.8 1.9a2 2 0 00-1.3 1.3L12 21l-1.9-5.8a2 2 0 00-1.3-1.3L3 12l5.8-1.9a2 2 0 001.3-1.3z"/>',
  phone:'<path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.573 2.81.7A2 2 0 0122 16.92z"/>',
  file:'<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/>',
  cash:'<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/>',
  users:'<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>',
  bell:'<path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>',
  design:'<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="2"/>',
  boq:'<path d="M9 11H3v10h6zM21 3h-6v18h6zM15 7H9v14h6z"/>',
  share:'<path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
  check:'<polyline points="20 6 9 17 4 12"/>',
  download:'<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload:'<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  sync:'<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.5 9a9 9 0 0114.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0020.5 15"/>',
  install:'<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
  wa:'<path d="M21 11.5a8.4 8.4 0 01-12.5 7.4L3 21l2.1-5.3A8.4 8.4 0 1121 11.5z"/>',
  calendar:'<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M12 14v4M10 16h4"/>',
  trash:'<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>',
};
function svg(name,sw){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw||1.8}" stroke-linecap="round" stroke-linejoin="round">${ICON[name]||''}</svg>`; }

/* ── Navigation ── */
const NAV = [
  {id:'home',label:'Home',icon:'home'},{id:'jobs',label:'Jobs',icon:'jobs'},{id:'leads',label:'Leads',icon:'leads'},
  {id:'money',label:'Money',icon:'money'},{id:'more',label:'More',icon:'more'}];
const SIDE = [
  {id:'home',label:'Home',icon:'home'},{id:'jobs',label:'Jobs',icon:'jobs'},{id:'leads',label:'Leads',icon:'leads'},
  {id:'money',label:'Money',icon:'money'},{id:'team',label:'Team',icon:'users'},{id:'reminders',label:'Reminders',icon:'bell'},
  {id:'agents',label:'AI Agents',icon:'agents'},{id:'settings',label:'Settings',icon:'gear'}];
const TITLES = {home:'Dashboard',jobs:'Jobs',leads:'Leads',money:'Money',team:'Team',reminders:'Reminders',agents:'AI Agents',settings:'Settings',more:'More'};
const MORE_IDS = ['team','reminders','agents','settings','more'];
let current = 'home';
let REM = [];

function renderNav(){
  const navActive = MORE_IDS.includes(current) ? 'more' : current;
  document.getElementById('nav').innerHTML = NAV.map(t=>`<button class="${t.id===navActive?'active':''}" onclick="go('${t.id}')">${svg(t.icon)}<span>${t.label}</span></button>`).join('');
  document.getElementById('sidebar').innerHTML = `
    <div class="brand"><div class="logo">Z</div><div><h1>Zafriq</h1><p>Interior Cabinets</p></div></div>
    ${SIDE.map(t=>`<button class="side-btn ${t.id===current?'active':''}" onclick="go('${t.id}')">${svg(t.icon)} ${t.label}</button>`).join('')}
    <div class="side-foot"><span class="gold">ZAFRIQ INTERIOR CABINETS</span><br>A member of the African Loyalties Group of Companies<br>Lusaka, Zambia</div>`;
}
let filters = { jobs:'Active', leads:'Open', q:'', leadsTab:'edward', edward:'To call', money:'Overview', spend:'This month', sq:'', plp:'This month' };
function go(screen){
  current = screen;
  closeSheet();
  renderNav(); render();
  window.scrollTo(0,0);
  document.getElementById('fab').style.display = ['home','jobs','leads','money','team'].includes(screen) ? 'flex' : 'none';
  if (['leads','home','reminders'].includes(screen) && Sync.signedIn() && Date.now() - Edward.fetchedAt() > 20000) edRefresh(false);
}
function render(){
  const s = document.getElementById('screen');
  const fn = {home:screenHome,jobs:screenJobs,leads:screenLeads,money:screenMoney,team:screenTeam,reminders:screenReminders,agents:screenAgents,settings:screenSettings,more:screenMore}[current] || screenHome;
  REM = buildReminders();
  // Keep what was typed in the sync boxes when the screen redraws
  // (for example on coming back from another tab to copy the key).
  const kept = {};
  ['sy_url','sy_key','sy_email','sy_pass'].forEach(id=>{ const el=document.getElementById(id); if(el && el.value) kept[id]=el.value; });
  s.innerHTML = fn();
  Object.keys(kept).forEach(id=>{ const el=document.getElementById(id); if(el && !el.value) el.value=kept[id]; });
  document.getElementById('bellDot').style.display = REM.some(r=>r.type!=='info') ? 'block':'none';
  const dt = document.getElementById('desktopTitle');
  dt.textContent = window.innerWidth>=900 ? (TITLES[current]||'') : '';
  updatePill();
}
function remList(list){
  return list.map((r,i)=>`
    <div class="rem ${r.type}" onclick="REM[${REM.indexOf(r)}].open()">
      <div class="ico">${svg(r.icon)}</div>
      <div style="flex:1"><div class="rt">${esc(r.title)}</div><div class="rs">${esc(r.sub)}</div><div class="rtime">${esc(r.time)}</div></div>
      ${r.cal?`<button class="calbtn" title="Add to calendar" onclick="event.stopPropagation();openCalendar(REM[${REM.indexOf(r)}].cal)">${svg('calendar')}</button>`:''}
    </div>`).join('');
}
function emptyState(t,s){ return `<div class="empty">${svg('check',1.5)}<p><b>${esc(t)}</b><br>${esc(s)}</p></div>`; }

/* ════════ HOME ════════ */
function screenHome(){
  const t = today();
  const hr = new Date().getHours();
  const greet = hr<12?'Good morning':hr<17?'Good afternoon':'Good evening';
  const active = DB.jobs.filter(j=>!CLOSED_STAGES.includes(j.stage));
  const quoted = DB.jobs.filter(j=>j.stage==='Quoted');
  const owed = DB.jobs.filter(j=>!CLOSED_STAGES.includes(j.stage)).reduce((s,j)=>s+balanceOf(j),0);
  const mStart = toISO(new Date(t.getFullYear(),t.getMonth(),1));
  const inMonth = DB.payments.filter(p=>p.date>=mStart).reduce((s,p)=>s+num(p.amount),0);
  const urgent = REM.filter(r=>r.type!=='info').slice(0,4);
  const openLeads = DB.leads.filter(l=>!['Converted','Lost'].includes(l.status)).length + (Sync.signedIn() ? edToCall().length : 0);

  const empty = !DB.jobs.length && !DB.leads.length;
  const stageOrder = ['Survey','Design','Quoted','Contract agreed','Deposit paid','In production','Installed'];
  const counts = stageOrder.map(s=>[s, DB.jobs.filter(j=>j.stage===s).length]).filter(x=>x[1]);
  const colors = {Survey:'var(--blue)',Design:'#4f78ad','Quoted':'var(--purple)','Contract agreed':'var(--amber)','Deposit paid':'#c98f2e','In production':'#a8772a',Installed:'var(--green)'};
  const total = counts.reduce((s,x)=>s+x[1],0)||1;

  return `
  <div class="greet">
    <div class="hello">${greet},<br><span>${esc(DB.settings.owner||'Gabriel')}</span></div>
    <div class="date">${t.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</div>
  </div>
  ${installHint()}
  ${empty ? `
    <div class="sec"><h3>Get started</h3></div>
    <div class="panel">No jobs yet. To start your books: type the money you hold on the start day in <b>Settings → ${esc(String(DB.settings.booksStart||'2027-01-01').slice(0,4))} books</b>, check your team, then add each job with <b>+</b>. If your other device already has data, turn on sync in Settings to load it.
      <button class="btn" onclick="go('settings')">Set up my books</button></div>` : ''}
  ${urgent.length ? `
    <div class="sec"><h3>Needs your attention</h3><button class="act" onclick="go('reminders')">See all ${REM.length}</button></div>
    <div class="list">${remList(urgent)}</div>` : ''}
  ${typeof safeToSpend==='function' ? `<div class="sec"><h3>Your cash today</h3></div>${safeCard(safeToSpend())}` : ''}
  <div class="sec"><h3>Business at a glance</h3></div>
  <div class="kpi-grid">
    <div class="kpi" onclick="filters.jobs='Active';go('jobs')"><div class="label">Active jobs</div><div class="value">${active.length}</div><div class="meta">${openLeads} open lead(s)</div></div>
    <div class="kpi amber" onclick="filters.jobs='Quoted';go('jobs')"><div class="label">Quotes waiting</div><div class="value">${quoted.length}</div><div class="meta">no answer yet</div></div>
    <div class="kpi red" onclick="go('money')"><div class="label">Balances owed</div><div class="value">${money(owed)}</div><div class="meta">on contracted jobs</div></div>
    <div class="kpi green" onclick="go('money')"><div class="label">Collected this month</div><div class="value">${money(inMonth)}</div><div class="meta">payments recorded</div></div>
  </div>
  ${counts.length ? `
  <div class="sec"><h3>Where the jobs stand</h3></div>
  <div class="pipe">
    <div class="v">${active.length} job${active.length===1?'':'s'}</div><div class="l">from survey to installation</div>
    <div class="bar">${counts.map(([s,n])=>`<div style="width:${n/total*100}%;background:${colors[s]}"></div>`).join('')}</div>
    <div class="legend">${counts.map(([s,n])=>`<span><i style="background:${colors[s]}"></i>${esc(s)} · ${n}</span>`).join('')}</div>
  </div>`:''}
  <div class="footer"><span class="gold">ZAFRIQ INTERIOR CABINETS</span><br>A member of the African Loyalties Group of Companies · Lusaka</div>`;
}

let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e=>{ e.preventDefault(); deferredInstall = e; if(current==='home'||current==='settings') render(); });
function isStandalone(){ return window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches; }
function isIOS(){ return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1); }
function installHint(){
  if (isStandalone() || META.hideInstall) return '';
  let msg;
  if (deferredInstall) msg = `<b>Install the app:</b> put Zafriq on this device like a normal app. <button class="sec act" style="padding:0" onclick="doInstall()">Install now</button>`;
  else if (isIOS()) msg = `<b>Install on iPhone:</b> in Safari, tap the Share button, then <b>Add to Home Screen</b>.`;
  else msg = `<b>Install the app:</b> on a laptop, click the install icon at the right of the Chrome or Edge address bar. On an Android phone, open Chrome's menu and tap Install app.`;
  return `<div class="note">${svg('install')}<div>${msg}</div><button class="x" onclick="META.hideInstall=true;saveMeta();render()">&times;</button></div>`;
}
async function doInstall(){ if(!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall=null; render(); }

/* ════════ JOBS ════════ */
function screenJobs(){
  const f = filters.jobs, q = filters.q.toLowerCase();
  let list = DB.jobs.filter(j=>{
    if (f==='Active' && CLOSED_STAGES.includes(j.stage)) return false;
    if (f==='Owing' && !(balanceOf(j)>0 && !CLOSED_STAGES.includes(j.stage))) return false;
    if (!['All','Active','Owing'].includes(f) && j.stage!==f) return false;
    if (q && !(`${j.client} ${j.rooms} ${j.ref} ${j.notes}`.toLowerCase().includes(q))) return false;
    return true;
  });
  list.sort((a,b)=>(num(a.priority)||9)-(num(b.priority)||9) || (a.nextDate||'9').localeCompare(b.nextDate||'9'));
  const chips = ['Active','Owing','Survey','Design','Quoted','Contract agreed','Deposit paid','In production','Installed','Balance paid','Lost','All'];
  return `
  <div class="title"><h2>Jobs</h2><div class="sub">${DB.jobs.filter(j=>!CLOSED_STAGES.includes(j.stage)).length} active · ${DB.jobs.length} in total</div></div>
  <div class="chips">${chips.map(c=>`<span class="chip ${c===f?'on':''}" onclick="filters.jobs='${c}';render()">${c}</span>`).join('')}</div>
  <input class="search" placeholder="Search client, room or job ref" value="${esc(filters.q)}" oninput="filters.q=this.value;clearTimeout(window._st);window._st=setTimeout(()=>{render();const s=document.querySelector('.search');s.focus();s.setSelectionRange(s.value.length,s.value.length)},250)">
  <div class="list">
    ${list.length ? list.map(j=>{
      const bal = balanceOf(j);
      const d = daysUntil(j.nextDate);
      const late = d!==null && d<0;
      const sub = late ? `⚠ ${j.nextAction||'Follow up'} · was due ${fmtDate(j.nextDate)}` : (j.rooms || j.nextAction || '');
      return `<div class="item" onclick="openJob('${j.id}')">
        <div class="ava">${esc(initials(j.client))}</div>
        <div class="body"><div class="t">${esc(j.client)}</div><div class="s ${late?'warn':''}">${esc(sub)}</div></div>
        <div class="right">${bal>0&&MONEY_STAGES.includes(j.stage)?`<div class="amt">${money(bal)}</div>`:(j.quoteValue!==''?`<div class="amt" style="color:var(--txt2)">${money(j.quoteValue)}</div>`:'')}${stageBadge(j.stage)}</div>
      </div>`; }).join('') : emptyState(DB.jobs.length?'Nothing here':'No jobs yet', DB.jobs.length?'Try another filter':'Tap + to add a job, or bring them in from Settings')}
  </div>`;
}

function openJob(id){
  const j = byId(DB.jobs,id); if(!j) return;
  const bal = balanceOf(j);
  const pays = DB.payments.filter(p=>p.jobId===id).sort((a,b)=>b.date.localeCompare(a.date));
  openSheet(`
    <h3>${esc(j.client)}</h3>
    <div class="ssub">${esc(j.rooms||'')}${j.ref?' · '+esc(j.ref):''}</div>
    <div class="field"><label>Stage</label><select onchange="setJobStage('${id}',this.value)">${STAGES.map(s=>`<option ${s===j.stage?'selected':''}>${s}</option>`).join('')}</select></div>
    <div class="drow"><span class="k">Quote value</span><span class="v gold">${j.quoteValue!==''?money(j.quoteValue):'—'}</span></div>
    <div class="drow"><span class="k">Paid so far</span><span class="v">${money(j.paid)}</span></div>
    <div class="drow"><span class="k">Balance</span><span class="v" style="color:${bal>0?'var(--amber)':'var(--txt)'}">${money(bal)}${j.balanceDue?' · due '+fmtDate(j.balanceDue):''}</span></div>
    <div class="drow"><span class="k">Next step</span><span class="v">${esc(j.nextAction||'—')}${j.nextDate?'\n'+fmtDate(j.nextDate):''}</span></div>
    <div class="drow"><span class="k">Phone</span><span class="v">${esc(j.phone||'—')}</span></div>
    <div class="drow"><span class="k">Priority</span><span class="v">${esc(j.priority||'—')}</span></div>
    ${j.options?`<div class="block"><b>Quote options</b>${esc(j.options)}</div>`:''}
    ${j.lastNews?`<div class="block"><b>Last news ${j.lastNewsDate?'· '+fmtDate(j.lastNewsDate):''}</b>${esc(j.lastNews)}</div>`:''}
    ${j.toConfirm?`<div class="block"><b>To confirm</b>${esc(j.toConfirm)}</div>`:''}
    ${j.notes?`<div class="block"><b>Notes</b>${esc(j.notes)}</div>`:''}
    ${(()=>{ const sp=jobSpent(j), pl=jobPlanTotal(j); return (sp||pl||MONEY_STAGES.includes(j.stage)) ? `<div class="drow" style="cursor:pointer" onclick="openJobCosts('${id}')"><span class="k">Job costs</span><span class="v gold">Spent ${money(sp)}${pl?' of '+money(pl)+' planned':''} ›</span></div>` : ''; })()}
    ${pays.length?`<div class="block"><b>Payments</b>${pays.map(p=>`${fmtDate(p.date)} · ${money(p.amount)}${p.note?' · '+esc(p.note):''}`).join('\n')}</div>`:''}
    <button class="btn" onclick="openPaymentForm('${id}')">Record a payment</button>
    <button class="btn ghost" onclick="openJobCosts('${id}')">Job costs and receipts</button>
    <button class="btn ghost" onclick="openCalendar(calForJob(byId(DB.jobs,'${id}')))">${'Add next step to my calendar'}</button>
    ${bal>0&&j.balanceDue?`<button class="btn ghost" onclick="openCalendar(calForBalance(byId(DB.jobs,'${id}')))">Add balance due date to my calendar</button>`:''}
    ${j.phone?`<button class="btn ghost" onclick="openWhatsApp('${esc(j.phone)}', followUpText('${id}'))">${'Message on WhatsApp'}</button>`:''}
    <button class="btn ghost" onclick="openJobForm('${id}')">Edit job</button>
    <button class="btn danger" onclick="deleteJob('${id}')">Delete job</button>
  `);
}
function setJobStage(id,s){ const j=byId(DB.jobs,id); if(!j) return; j.stage=s; j.lastNews=`Stage changed to ${s}`; j.lastNewsDate=isoToday(); save(); render(); toast('Stage updated'); }
function deleteJob(id){ const j=byId(DB.jobs,id); if(!j||!confirm(`Delete ${j.client}'s job? Its payments stay in Money.`)) return; DB.jobs=DB.jobs.filter(x=>x.id!==id); forget(id); save(); closeSheet(); render(); toast('Job deleted'); }

function openJobForm(id){
  const j = id ? byId(DB.jobs,id) : newJob();
  openSheet(`
    <h3>${id?'Edit job':'New job'}</h3><div class="ssub">${id?esc(j.client):'Add a client job to track'}</div>
    <div class="field"><label>Client</label><input id="j_client" value="${esc(j.client)}" placeholder="e.g. Mr Banda"></div>
    <div class="row2">
      <div class="field"><label>Phone / WhatsApp</label><input id="j_phone" inputmode="tel" value="${esc(j.phone)}" placeholder="0977 000 000"></div>
      <div class="field"><label>Job ref</label><input id="j_ref" value="${esc(j.ref)}" placeholder="ZAF-2026-0XX"></div>
    </div>
    <div class="field"><label>Job / rooms</label><input id="j_rooms" value="${esc(j.rooms)}" placeholder="e.g. Kitchen + 3 wardrobes"></div>
    <div class="row2">
      <div class="field"><label>Stage</label><select id="j_stage">${STAGES.map(s=>`<option ${s===j.stage?'selected':''}>${s}</option>`).join('')}</select></div>
      <div class="field"><label>Priority (1 = top)</label><select id="j_priority">${[1,2,3,4].map(p=>`<option ${p==j.priority?'selected':''}>${p}</option>`).join('')}</select></div>
    </div>
    <div class="row2">
      <div class="field"><label>Quote value (${CUR})</label><input id="j_quote" type="number" inputmode="decimal" step="0.01" value="${esc(j.quoteValue)}"></div>
      <div class="field"><label>Paid so far (${CUR})</label><input id="j_paid" type="number" inputmode="decimal" step="0.01" value="${esc(j.paid||'')}"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Balance (${CUR}), blank = quote − paid</label><input id="j_balance" type="number" inputmode="decimal" step="0.01" value="${esc(j.balance)}"></div>
      <div class="field"><label>Balance due date</label><input id="j_baldue" type="date" value="${esc(j.balanceDue)}"></div>
    </div>
    <div class="field"><label>Quote options</label><textarea id="j_options">${esc(j.options)}</textarea></div>
    <div class="row2">
      <div class="field"><label>Next step</label><input id="j_next" value="${esc(j.nextAction)}" placeholder="e.g. Call for the deposit"></div>
      <div class="field"><label>Next step date</label><input id="j_nextDate" type="date" value="${esc(j.nextDate)}"></div>
    </div>
    <div class="field"><label>Latest news</label><textarea id="j_news">${esc(j.lastNews)}</textarea></div>
    <div class="field"><label>To confirm</label><textarea id="j_confirm">${esc(j.toConfirm)}</textarea></div>
    <div class="field"><label>Notes</label><textarea id="j_notes">${esc(j.notes)}</textarea></div>
    <button class="btn" onclick="saveJob('${id||''}')">Save job</button>
    <button class="btn ghost" onclick="${id?`openJob('${id}')`:'closeSheet()'}">Cancel</button>`);
}
function saveJob(id){
  const client = val('j_client'); if(!client){ toast('Please enter the client'); return; }
  const j = id ? byId(DB.jobs,id) : newJob();
  const news = val('j_news');
  Object.assign(j, { client, phone:val('j_phone'), ref:val('j_ref'), rooms:val('j_rooms'), stage:val('j_stage'), priority:+val('j_priority'),
    quoteValue:numOrBlank(val('j_quote')), paid:num(val('j_paid')), balance:numOrBlank(val('j_balance')), balanceDue:val('j_baldue'),
    options:val('j_options'), nextAction:val('j_next'), nextDate:val('j_nextDate'), toConfirm:val('j_confirm'), notes:val('j_notes') });
  if (news !== j.lastNews){ j.lastNews = news; j.lastNewsDate = isoToday(); }
  if (!id) DB.jobs.push(j);
  save(); openJob(j.id); render(); toast('Job saved');
}

/* ── Payments ── */
function openPaymentForm(jobId){
  const j = byId(DB.jobs,jobId); if(!j) return;
  openSheet(`
    <h3>Record a payment</h3><div class="ssub">${esc(j.client)} · balance ${money(balanceOf(j))}</div>
    <div class="row2">
      <div class="field"><label>Amount (${CUR})</label><input id="p_amount" type="number" inputmode="decimal" step="0.01"></div>
      <div class="field"><label>Date received</label><input id="p_date" type="date" value="${isoToday()}"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Paid into</label><select id="p_account">${['Bank','Cash','Mobile money'].map(a=>`<option>${a}</option>`).join('')}</select></div>
      <div class="field"><label>Note</label><input id="p_note" placeholder="e.g. Deposit"></div>
    </div>
    <button class="btn" onclick="savePayment('${jobId}')">Save payment</button>
    <button class="btn ghost" onclick="openJob('${jobId}')">Cancel</button>`);
}
function savePayment(jobId){
  const j = byId(DB.jobs,jobId); const amt = num(val('p_amount'));
  if (!j || amt<=0){ toast('Please enter the amount'); return; }
  const date = val('p_date') || isoToday(), note = val('p_note');
  DB.payments.push({ id:uid(), jobId, client:j.client, date, amount:amt, note, account:val('p_account')||'Bank' });
  const balBefore = balanceOf(j);
  j.paid = num(j.paid) + amt;
  if (j.balance!=='' && j.balance!==null) j.balance = Math.max(0, Math.round((num(j.balance)-amt)*100)/100);
  if (balBefore>0 && balanceOf(j)===0 && MONEY_STAGES.includes(j.stage) && j.stage==='Installed') j.stage = 'Balance paid';
  j.lastNews = `Payment of ${money(amt)} received${note?' ('+note+')':''}`; j.lastNewsDate = date;
  save(); openJob(jobId); render();
  if (DB.settings.saveMode==='rest' && typeof savingsDue==='function'){ const sd = savingsDue(); toast(sd>=1 ? `Payment saved. ${money(sd)} is left over to move to savings.` : 'Payment saved'); return; }
  const sv = (typeof exVat==='function' && inBooks(date)) ? Math.round(exVat(amt,true)*num(DB.settings.savePct))/100 : 0;
  toast(sv>=1 ? `Payment saved. Move ${money(sv)} to savings.` : 'Payment saved');
}

/* ── WhatsApp follow-up (a simple message you can edit before sending) ── */
function followUpText(jobId){
  const j = byId(DB.jobs,jobId); if(!j) return '';
  const name = j.client;
  const bal = balanceOf(j);
  if (bal>0 && MONEY_STAGES.includes(j.stage)) return `Hello ${name}, I hope you're well. This is a kind reminder from Zafriq Interior Cabinets that the balance of ${money(bal)} on your ${j.rooms||'job'} is ${j.balanceDue?'due on '+fmtDate(j.balanceDue):'now due'}. Thank you.`;
  if (j.stage==='Quoted') return `Hello ${name}, I hope you're well. I'm following up on the Zafriq quotation for your ${j.rooms||'project'}. Have you had a chance to look at the options? I'm happy to go through them with you.`;
  return `Hello ${name}, this is Zafriq Interior Cabinets following up on your ${j.rooms||'project'}.`;
}
function openWhatsApp(phone,text){
  const n = waNumber(phone); if(!n){ toast('No phone number'); return; }
  window.open(`https://wa.me/${n}?text=${encodeURIComponent(text||'')}`,'_blank');
}

/* ════════ LEADS ════════ */
function screenLeads(){
  const tab = filters.leadsTab === 'mine' ? 'mine' : 'edward';
  const nEd = Sync.signedIn() ? edToCall().length : 0;
  const nMine = DB.leads.filter(l=>!['Converted','Lost'].includes(l.status)).length;
  const tabs = `<div class="chips" style="padding-bottom:4px">
    <span class="chip ${tab==='edward'?'on':''}" onclick="filters.leadsTab='edward';render()">From Edward${nEd?' · '+nEd+' to call':''}</span>
    <span class="chip ${tab==='mine'?'on':''}" onclick="filters.leadsTab='mine';render()">Added by me${nMine?' · '+nMine:''}</span></div>`;
  if (tab === 'edward') return `
  <div class="title"><h2>Leads</h2><div class="sub">Every lead Edward alerts you about in Telegram, with what happened on the call</div></div>
  ${tabs}${edListHTML()}`;
  return screenMyLeads(tabs);
}
function screenMyLeads(tabs){
  const f = filters.leads;
  const list = DB.leads.filter(l=> f==='All' ? true : f==='Open' ? !['Converted','Lost'].includes(l.status) : l.status===f)
    .sort((a,b)=>(a.nextDate||'9').localeCompare(b.nextDate||'9'));
  return `
  <div class="title"><h2>Leads</h2><div class="sub">New enquiries before they become a job · ${DB.leads.filter(l=>!['Converted','Lost'].includes(l.status)).length} open</div></div>
  ${tabs}
  <div class="chips">${['Open',...LEAD_STATUSES,'All'].map(c=>`<span class="chip ${c===f?'on':''}" onclick="filters.leads='${c}';render()">${c}</span>`).join('')}</div>
  <div class="list">
    ${list.length ? list.map(l=>{
      const d = daysUntil(l.nextDate), late = d!==null && d<0 && !['Converted','Lost'].includes(l.status);
      return `<div class="item" onclick="openLead('${l.id}')">
        <div class="ava">${esc(initials(l.name))}</div>
        <div class="body"><div class="t">${esc(l.name)}</div><div class="s ${late?'warn':''}">${esc([l.interest,l.source].filter(Boolean).join(' · '))}${late?' · ⚠ follow-up overdue':''}</div></div>
        <div class="right">${num(l.value)?`<div class="amt">${money(l.value)}</div>`:''}${leadBadge(l.status)}</div>
      </div>`; }).join('') : emptyState('No leads here','Tap + to add an enquiry')}
  </div>`;
}
function openLead(id){
  const l = byId(DB.leads,id); if(!l) return;
  openSheet(`
    <h3>${esc(l.name)}</h3><div class="ssub">${esc([l.interest, l.source?'from '+l.source:''].filter(Boolean).join(' · '))}</div>
    <div class="field"><label>Status</label><select onchange="setLeadStatus('${id}',this.value)">${LEAD_STATUSES.map(s=>`<option ${s===l.status?'selected':''}>${s}</option>`).join('')}</select></div>
    <div class="drow"><span class="k">Phone</span><span class="v">${esc(l.phone||'—')}</span></div>
    <div class="drow"><span class="k">Estimated value</span><span class="v gold">${num(l.value)?money(l.value):'—'}</span></div>
    <div class="drow"><span class="k">Next step</span><span class="v">${esc(l.next||'—')}${l.nextDate?'\n'+fmtDate(l.nextDate):''}</span></div>
    ${l.notes?`<div class="block"><b>Notes</b>${esc(l.notes)}</div>`:''}
    ${l.status!=='Converted'?`<button class="btn" onclick="convertLead('${id}')">Turn into a job</button>`:''}
    <button class="btn ghost" onclick="openCalendar(calForLead(byId(DB.leads,'${id}')))">Add next step to my calendar</button>
    ${l.phone?`<button class="btn ghost" onclick="openWhatsApp('${esc(l.phone)}','Hello ${esc(l.name).replace(/'/g,'')}, thank you for contacting Zafriq Interior Cabinets.')">Message on WhatsApp</button>`:''}
    <button class="btn ghost" onclick="openLeadForm('${id}')">Edit lead</button>
    <button class="btn danger" onclick="deleteLead('${id}')">Delete lead</button>`);
}
function setLeadStatus(id,s){ const l=byId(DB.leads,id); if(!l) return; l.status=s; save(); render(); toast('Status updated'); }
function deleteLead(id){ const l=byId(DB.leads,id); if(!l||!confirm(`Delete the lead for ${l.name}?`)) return; DB.leads=DB.leads.filter(x=>x.id!==id); forget(id); save(); closeSheet(); render(); toast('Lead deleted'); }
function convertLead(id){
  const l = byId(DB.leads,id); if(!l) return;
  const j = newJob({ client:l.name, phone:l.phone, rooms:l.interest, stage:'Survey', notes:l.notes, nextAction:'Book the site survey', nextDate:isoToday() });
  DB.jobs.push(j); l.status='Converted'; save(); toast('Added to Jobs'); current='jobs'; renderNav(); render(); openJob(j.id);
}
function openLeadForm(id){
  const l = id ? byId(DB.leads,id) : {name:'',phone:'',source:'WhatsApp',interest:'',status:'New',value:'',next:'Call to qualify',nextDate:isoToday(),notes:''};
  openSheet(`
    <h3>${id?'Edit lead':'New lead'}</h3><div class="ssub">Capture an enquiry so it never slips through</div>
    <div class="field"><label>Name</label><input id="l_name" value="${esc(l.name)}" placeholder="e.g. Mrs Phiri"></div>
    <div class="row2">
      <div class="field"><label>Phone / WhatsApp</label><input id="l_phone" inputmode="tel" value="${esc(l.phone)}"></div>
      <div class="field"><label>Source</label><select id="l_source">${LEAD_SOURCES.map(s=>`<option ${s===l.source?'selected':''}>${s}</option>`).join('')}</select></div>
    </div>
    <div class="row2">
      <div class="field"><label>Interested in</label><input id="l_interest" value="${esc(l.interest)}" placeholder="e.g. Kitchen, wardrobes"></div>
      <div class="field"><label>Estimated value (${CUR})</label><input id="l_value" type="number" inputmode="decimal" value="${esc(l.value)}"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Next step</label><input id="l_next" value="${esc(l.next)}"></div>
      <div class="field"><label>Next step date</label><input id="l_nextDate" type="date" value="${esc(l.nextDate)}"></div>
    </div>
    <div class="field"><label>Notes</label><textarea id="l_notes">${esc(l.notes)}</textarea></div>
    <button class="btn" onclick="saveLead('${id||''}')">Save lead</button>
    <button class="btn ghost" onclick="${id?`openLead('${id}')`:'closeSheet()'}">Cancel</button>`);
}
function saveLead(id){
  const name = val('l_name'); if(!name){ toast('Please enter a name'); return; }
  const l = id ? byId(DB.leads,id) : {id:uid(), status:'New', created:isoToday()};
  Object.assign(l,{ name, phone:val('l_phone'), source:val('l_source'), interest:val('l_interest'), value:numOrBlank(val('l_value')),
    next:val('l_next'), nextDate:val('l_nextDate'), notes:val('l_notes') });
  if (!id) DB.leads.push(l);
  save(); openLead(l.id); render(); toast('Lead saved');
}

/* ════════ MONEY ════════
   The Money screen, spending, job costs, cash flow, profit and loss and
   savings live in money.js. Payments and invoices stay here. */
function openPaymentDetail(id){
  const p = byId(DB.payments,id); if(!p) return;
  openSheet(`<h3>${money(p.amount)}</h3><div class="ssub">${esc(p.client)} · ${fmtDate(p.date)} · into ${esc(payAccount(p))}</div>
    ${p.note?`<div class="block"><b>Note</b>${esc(p.note)}</div>`:''}
    ${p.jobId&&byId(DB.jobs,p.jobId)?`<button class="btn" onclick="openJob('${p.jobId}')">Open the job</button>`:''}
    <button class="btn danger" onclick="deletePayment('${id}')">Delete this payment</button>`);
}
function deletePayment(id){
  const p = byId(DB.payments,id); if(!p||!confirm(`Delete the ${money(p.amount)} payment from ${p.client}? The job's paid and balance figures are put back.`)) return;
  const j = byId(DB.jobs,p.jobId);
  if (j){ j.paid = Math.max(0,num(j.paid)-num(p.amount)); if (j.balance!=='' && j.balance!==null) j.balance = num(j.balance)+num(p.amount); }
  DB.payments = DB.payments.filter(x=>x.id!==id); forget(id); save(); closeSheet(); render(); toast('Payment deleted');
}
function openInvoiceForm(){
  const yr = today().getFullYear();
  const n = DB.invoices.filter(i=>String(i.ref).includes(String(yr))).length + 1;
  const ref = `INV-${yr}-${String(n).padStart(3,'0')}`;
  openSheet(`<h3>New invoice</h3><div class="ssub">${ref}</div>
    <div class="field"><label>Client</label><input id="i_client" list="clientList"><datalist id="clientList">${DB.jobs.map(j=>`<option value="${esc(j.client)}">`).join('')}</datalist></div>
    <div class="row2">
      <div class="field"><label>Type</label><select id="i_type"><option>Deposit</option><option>Progress claim</option><option>Final invoice</option></select></div>
      <div class="field"><label>Amount (${CUR})</label><input id="i_amount" type="number" inputmode="decimal" step="0.01"></div>
    </div>
    <button class="btn" onclick="saveInvoice('${ref}')">Save invoice</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>`);
}
function saveInvoice(ref){
  const client = val('i_client'); if(!client){ toast('Please enter the client'); return; }
  DB.invoices.push({ id:uid(), ref, client, type:val('i_type'), amount:num(val('i_amount')), status:'Unpaid', date:isoToday() });
  save(); closeSheet(); render(); toast('Invoice saved');
}
function openInvoice(id){
  const i = byId(DB.invoices,id); if(!i) return;
  openSheet(`<h3>${esc(i.ref)}</h3><div class="ssub">${esc(i.client)} · ${esc(i.type)}</div>
    <div class="drow"><span class="k">Amount</span><span class="v gold">${money(i.amount)}</span></div>
    <div class="drow"><span class="k">Raised</span><span class="v">${fmtDate(i.date)}</span></div>
    <div class="field" style="margin-top:14px"><label>Status</label><select onchange="setInvoiceStatus('${id}',this.value)">${['Unpaid','Paid','Overdue'].map(s=>`<option ${s===i.status?'selected':''}>${s}</option>`).join('')}</select></div>
    <button class="btn danger" onclick="deleteInvoice('${id}')">Delete invoice</button>`);
}
function setInvoiceStatus(id,s){ const i=byId(DB.invoices,id); if(!i) return; i.status=s; save(); render(); toast('Invoice updated'); }
function deleteInvoice(id){ if(!confirm('Delete this invoice?')) return; DB.invoices=DB.invoices.filter(x=>x.id!==id); forget(id); save(); closeSheet(); render(); }

/* ════════ TEAM ════════ */
function screenTeam(){
  const total = DB.staff.reduce((s,x)=>s+num(x.basic),0);
  return `
  <div class="title"><h2>Team</h2><div class="sub">${DB.staff.length} staff · ${money(total)} basic a month · payroll on the ${DB.settings.payrollDay}th</div></div>
  <div class="list" style="margin-top:8px">${DB.staff.length ? DB.staff.map(p=>`
    <div class="item" onclick="openStaff('${p.id}')"><div class="ava">${esc(initials(p.name))}</div>
      <div class="body"><div class="t">${esc(p.name)}</div><div class="s">${esc(p.role)}</div></div>
      <div class="right"><div class="amt">${money(p.basic)}</div><div style="font-size:11px;color:var(--txt3)">${esc(p.method)}</div></div></div>`).join('')
    : emptyState('No staff yet','Tap + to add a team member')}</div>
  ${DB.staff.length?`<div style="padding:12px 18px 0"><button class="btn" onclick="openPaySalaries()">Pay salaries for this month</button></div>`:''}`;
}
function openStaff(id){
  const p = byId(DB.staff,id); if(!p) return;
  openSheet(`<h3>${esc(p.name)}</h3><div class="ssub">${esc(p.role)}</div>
    <div class="drow"><span class="k">Basic salary</span><span class="v gold">${money(p.basic)} a month</span></div>
    <div class="drow"><span class="k">Paid by</span><span class="v">${esc(p.method)}</span></div>
    <button class="btn" onclick="openPayslip('${id}')">Make this month's payslip</button>
    <button class="btn ghost" onclick="openStaffForm('${id}')">Edit</button>
    <button class="btn danger" onclick="deleteStaff('${id}')">Remove from team</button>`);
}
function openStaffForm(id){
  const p = id ? byId(DB.staff,id) : {name:'',role:'',basic:'',method:'Cash'};
  openSheet(`<h3>${id?'Edit team member':'New team member'}</h3><div class="ssub">&nbsp;</div>
    <div class="field"><label>Name</label><input id="s_name" value="${esc(p.name)}"></div>
    <div class="field"><label>Role</label><input id="s_role" value="${esc(p.role)}" placeholder="e.g. Cabinet fitter"></div>
    <div class="row2">
      <div class="field"><label>Basic salary (${CUR})</label><input id="s_basic" type="number" inputmode="decimal" value="${esc(p.basic)}"></div>
      <div class="field"><label>Paid by</label><select id="s_method">${['Cash','EFT','Mobile money'].map(m=>`<option ${m===p.method?'selected':''}>${m}</option>`).join('')}</select></div>
    </div>
    <button class="btn" onclick="saveStaff('${id||''}')">Save</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>`);
}
function saveStaff(id){
  const name = val('s_name'); if(!name){ toast('Please enter a name'); return; }
  const p = id ? byId(DB.staff,id) : {id:uid()};
  Object.assign(p,{ name, role:val('s_role'), basic:num(val('s_basic')), method:val('s_method') });
  if(!id) DB.staff.push(p);
  save(); closeSheet(); render(); toast('Saved');
}
function deleteStaff(id){ const p=byId(DB.staff,id); if(!p||!confirm(`Remove ${p.name} from the team?`)) return; DB.staff=DB.staff.filter(x=>x.id!==id); forget(id); save(); closeSheet(); render(); }
function openPayslip(id){
  const p = byId(DB.staff,id); if(!p) return;
  const month = today().toLocaleDateString('en-GB',{month:'long',year:'numeric'});
  openSheet(`<div id="payslip">
    <div style="text-align:center;font-size:10px;color:var(--txt3);letter-spacing:1.4px">AFRICAN LOYALTIES · ZAFRIQ INTERIOR CABINETS</div>
    <h3 style="text-align:center;margin-top:6px">Payslip</h3><div class="ssub" style="text-align:center">${month}</div>
    <div class="drow"><span class="k">Employee</span><span class="v">${esc(p.name)}</span></div>
    <div class="drow"><span class="k">Role</span><span class="v">${esc(p.role)}</span></div>
    <div class="drow"><span class="k">Basic salary</span><span class="v">${money(p.basic)}</span></div>
    <div class="row2" style="margin-top:12px">
      <div class="field"><label>Site nights (${CUR}50 each)</label><input id="ps_nights" type="number" value="0" oninput="calcSlip(${num(p.basic)})"></div>
      <div class="field"><label>Holiday days (${CUR}100 each)</label><input id="ps_days" type="number" value="0" oninput="calcSlip(${num(p.basic)})"></div>
    </div>
    <div class="field"><label>Deductions (${CUR})</label><input id="ps_ded" type="number" value="0" oninput="calcSlip(${num(p.basic)})"></div>
    <div class="drow"><span class="k">Gross pay</span><span class="v" id="ps_gross" style="color:var(--green)">${money(p.basic)}</span></div>
    <div class="drow"><span class="k"><b>Net pay</b></span><span class="v gold" id="ps_net" style="font-size:18px">${money(p.basic)}</span></div>
    <div class="ssub" style="text-align:center;margin-top:10px">Paid by ${esc(p.method)}</div></div>
    <button class="btn" onclick="window.print()">Print or save as PDF</button>
    <button class="btn ghost" onclick="openStaff('${id}')">Close</button>`);
}
function calcSlip(basic){
  const gross = basic + num(val('ps_nights'))*50 + num(val('ps_days'))*100;
  document.getElementById('ps_gross').textContent = money(gross);
  document.getElementById('ps_net').textContent = money(gross - num(val('ps_ded')));
}

/* ════════ REMINDERS ════════ */
function screenReminders(){
  const n = upcomingCalItems().length;
  return `<div class="title"><h2>Reminders</h2><div class="sub">${REM.length} item(s), worked out from your jobs, leads, invoices and payroll</div></div>
    <div class="note">${svg('calendar')}<div><b>Your phone rings by itself:</b> booked site visits, call-backs, job follow-ups, balances due, your own leads and payroll day go onto your Google Calendar automatically, with an alert, a minute or so after you save them here or in Telegram.${n?` <button class="act" style="background:none;border:none;color:var(--gold);cursor:pointer;padding:0;font-size:13px" onclick="downloadAllIcs()">Or put all ${n} upcoming dates in one calendar file</button>`:''}</div></div>
    <div class="list" style="margin-top:8px">${REM.length ? remList(REM) : emptyState('All clear','Nothing needs you right now')}</div>
    <div class="footer">This app shows reminders while it's open. Google Calendar does the ringing.</div>`;
}

/* ════════ AI AGENTS ════════ */
const AGENTS = [
  {n:1,icon:'phone',name:'Lead & Follow-up Agent',role:'Answers and qualifies new enquiries',status:'Live on WhatsApp',cls:'b-green',
   desc:'Edward already answers new enquiries on the Zafriq WhatsApp number. Every lead he alerts you about in Telegram now also appears in Leads → From Edward, where you can mark it booked, no answer, denied or call back.'},
  {n:2,icon:'design',name:'Design Agent',role:'Layout → 3D cabinet design in your style',status:'Coming soon',cls:'',
   desc:'You give it a room layout and the client\'s wishes. It drafts the cabinet layout and 3D views in your design language for your approval.'},
  {n:3,icon:'boq',name:'BOQ Agent + Board Optimizer',role:'Approved design → BOQ + cutting list',status:'Coming soon',cls:'',
   desc:'Reads the approved design and produces the bill of quantities and cutting layouts, with offcut sizes on every sheet.'},
  {n:4,icon:'file',name:'Quote Agent',role:'BOQ → branded PDF quotation',status:'Coming soon',cls:'',
   desc:'Turns the BOQ into a client quotation with the Zafriq header and bank details, for you to check before it goes out.'},
  {n:5,icon:'cash',name:'Finance Monitor Agent',role:'Weekly money briefing',status:'Coming soon',cls:'',
   desc:'Reads the balances and payments in this app and gives you a short weekly summary of what is owed and what came in.'},
  {n:6,icon:'share',name:'Social Media Ad Agent',role:'Prepares your Facebook and Instagram ads',status:'Runs weekly',cls:'b-amber',
   desc:'Drafts the weekly ads from real project photos for you to approve in Meta. It never publishes or spends on its own.'},
];
function screenAgents(){
  return `<div class="title"><h2>AI Agents</h2><div class="sub">Your background workforce, switched on one at a time</div></div>
  <div class="agents" style="margin-top:8px">${AGENTS.map(a=>`
    <div class="agent"><div class="head"><div class="ai">${svg(a.icon)}</div>
      <div style="flex:1"><div class="name">${a.name}</div><div class="role">${a.role}</div></div></div>
      <div class="desc">${a.desc}</div>
      <div><span class="badge ${a.cls}">${a.status}</span> <span style="font-size:11px;color:var(--txt3)">Agent ${a.n}</span></div>
    </div>`).join('')}</div>`;
}

/* ════════ MORE (phone) ════════ */
function screenMore(){
  const rows = [['team','users','Team','Staff and payslips'],['reminders','bell','Reminders',`${REM.length} item(s)`],
    ['agents','agents','AI Agents','Your background workforce'],['settings','gear','Settings','Sync, install, import and backup']];
  return `<div class="title"><h2>More</h2></div><div class="list" style="margin-top:8px">${rows.map(r=>`
    <div class="item" onclick="go('${r[0]}')"><div class="ava">${svg(r[1])}</div><div class="body"><div class="t">${r[2]}</div><div class="s">${r[3]}</div></div></div>`).join('')}</div>`;
}

/* ════════ SETTINGS ════════ */
function screenSettings(){
  const counts = `${DB.jobs.length} jobs · ${DB.leads.length} leads · ${DB.payments.length} payments · ${DB.expenses.length} spending · ${DB.staff.length} staff`;
  const signed = Sync.signedIn();
  return `
  <div class="title"><h2>Settings</h2><div class="sub">${counts}</div></div>

  <div class="sec"><h3>Phone and laptop sync</h3></div>
  ${signed ? `
    <div class="panel">Signed in as <b>${esc(Sync.email()||'')}</b>. Changes are saved to your Zafriq database and show up on your other devices within a minute.
      ${META.lastSync?`<br>Last synced ${new Date(META.lastSync).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}.`:''}
      <button class="btn" onclick="syncNow(true)">Sync now</button>
      <button class="btn ghost" onclick="signOut()">Sign out on this device</button></div>`
  : `
    <div class="panel">Right now your data is saved on <b>this device only</b>. Sign in to your Zafriq database to keep the iPhone and laptop the same. The setup steps are in the app's README.
      <div class="field" style="margin-top:12px"><label>Database address</label><input id="sy_url" placeholder="https://xxxx.supabase.co" value="${esc(Sync.url())}" autocapitalize="off" autocorrect="off"></div>
      <div class="field"><label>Public key (anon key)</label><input id="sy_key" value="${esc(Sync.key())}" autocapitalize="off" autocorrect="off"></div>
      <div class="field"><label>Email</label><input id="sy_email" type="email" autocomplete="username"></div>
      <div class="field"><label>Password</label><input id="sy_pass" type="password" autocomplete="current-password"></div>
      <button class="btn" id="sy_btn" onclick="signIn()">Sign in and sync</button></div>`}

  ${typeof settingsBooks==='function' ? settingsBooks() : ''}

  <div class="sec"><h3>Bring in your jobs</h3></div>
  <div class="list">
    <div class="item" onclick="pickFile('fileCsv')"><div class="ava">${svg('upload')}</div>
      <div class="body"><div class="t">Import the Job Tracker</div><div class="s">In Google Sheets: File → Download → CSV, then choose that file here</div></div></div>
    <div class="item" onclick="pickFile('fileJson')"><div class="ava">${svg('upload')}</div>
      <div class="body"><div class="t">Import a backup file</div><div class="s">A Zafriq backup (.json), from this app or the May 2026 version</div></div></div>
    <div class="item" onclick="exportData()"><div class="ava">${svg('download')}</div>
      <div class="body"><div class="t">Export a backup</div><div class="s">Save everything to a file you keep safe</div></div></div>
  </div>

  <div class="sec"><h3>Install the app</h3></div>
  <div class="panel">
    <b>iPhone:</b> open this page in Safari, tap Share, then Add to Home Screen.<br>
    <b>Windows laptop:</b> open it in Chrome or Edge and click the install icon at the right of the address bar.<br>
    <b>Android:</b> in Chrome, open the menu and tap Install app.
    ${deferredInstall?`<button class="btn" onclick="doInstall()">Install on this device</button>`:''}
    ${isStandalone()?'<br><span class="gold">This copy is installed.</span>':''}
  </div>

  <div class="sec"><h3>Calendar reminders</h3></div>
  <div class="panel">
    <div class="row2">
      <div class="field"><label>Usual reminder time</label><input type="time" value="${esc(DB.settings.calTime||'09:00')}" onchange="DB.settings.calTime=this.value||'09:00';save();toast('Saved')"></div>
      <div class="field"><label>Alert in calendar files</label><select onchange="DB.settings.calAlert=+this.value;save();toast('Saved')">${ALERTS.map(a=>`<option value="${a[0]}" ${a[0]==(DB.settings.calAlert??30)?'selected':''}>${a[1]}</option>`).join('')}</select></div>
    </div>
    Google Calendar rings with the alert time set in Google Calendar itself: on the laptop open Google Calendar → Settings → your calendar → <b>Event notifications</b>, and on the iPhone allow notifications with sound for the Google Calendar app.
  </div>

  <div class="sec"><h3>Payroll and name</h3></div>
  <div class="panel">
    <div class="row2">
      <div class="field"><label>Payroll day of the month</label><select onchange="DB.settings.payrollDay=+this.value;save();toast('Payroll day saved')">${[1,5,15,25,26,27,28,29,30].map(d=>`<option ${d==DB.settings.payrollDay?'selected':''}>${d}</option>`).join('')}</select></div>
      <div class="field"><label>Greeting name</label><input value="${esc(DB.settings.owner||'')}" onchange="DB.settings.owner=this.value.trim()||'Gabriel';save()"></div>
    </div>
  </div>

  <div class="sec"><h3>Danger zone</h3></div>
  <div class="list"><div class="item" onclick="wipeDevice()"><div class="ava" style="color:var(--red)">${svg('trash')}</div>
    <div class="body"><div class="t" style="color:var(--red)">Clear this device</div><div class="s">Removes the app's data from this device only</div></div></div></div>

  <div class="footer"><span class="gold">ZAFRIQ INTERIOR CABINETS</span><br>Version ${APP_VERSION} · A member of the African Loyalties Group of Companies</div>`;
}

function pickFile(id){ const el=document.getElementById(id); el.value=''; el.click(); }
document.getElementById('fileJson').addEventListener('change', e=>{
  const f = e.target.files[0]; if(!f) return;
  f.text().then(t=>{
    let data; try{ data = JSON.parse(t); }catch(err){ toast('That file is not a Zafriq backup'); return; }
    const incoming = data.version===2 ? normalise(data) : (data.leads || data.staff ? migrateV1(data) : null);
    if (!incoming){ toast('That file is not a Zafriq backup'); return; }
    if (!confirm(`Replace what's on this device with the backup?\n\n${incoming.jobs.length} jobs, ${incoming.leads.length} leads, ${incoming.payments.length} payments, ${incoming.staff.length} staff.`)) return;
    DB = incoming; save(); go('home'); toast('Backup loaded');
  });
});
document.getElementById('fileCarry').addEventListener('change', e=>{
  const f = e.target.files[0]; if(!f) return;
  f.text().then(t=>openCarryOver(t)).catch(()=>toast('Could not read that file'));
});
document.getElementById('fileCsv').addEventListener('change', e=>{
  const f = e.target.files[0]; if(!f) return;
  f.text().then(t=>importTrackerCsv(t)).catch(()=>toast('Could not read that file'));
});

function exportData(){
  const blob = new Blob([JSON.stringify(DB,null,2)],{type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `zafriq-backup-${isoToday()}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  toast('Backup saved');
}
function wipeDevice(){
  if (!confirm('Clear all Zafriq data from this device? If sync is on, your online copy stays and comes back when you sign in again.')) return;
  localStorage.removeItem(STORE_KEY); localStorage.removeItem(OLD_STORE_KEY); META = {}; saveMeta(); Sync.signOut();
  DB = emptyDB(); writeLocal(); go('home'); toast('This device is cleared');
}

/* ── Job Tracker CSV import ── */
function parseCsv(text){
  const rows = []; let row = [], cell = '', q = false;
  for (let i=0;i<text.length;i++){
    const c = text[i];
    if (q){ if (c==='"'){ if (text[i+1]==='"'){ cell+='"'; i++; } else q=false; } else cell+=c; }
    else if (c==='"') q = true;
    else if (c===','){ row.push(cell); cell=''; }
    else if (c==='\n'){ row.push(cell); rows.push(row); row=[]; cell=''; }
    else if (c!=='\r') cell+=c;
  }
  if (cell!=='' || row.length){ row.push(cell); rows.push(row); }
  return rows.filter(r=>r.some(x=>x.trim()!==''));
}
function trackerToJobs(text){
  const rows = parseCsv(text.replace(/^\uFEFF/,''));
  if (rows.length<2) return [];
  const head = rows[0].map(h=>h.trim().toLowerCase());
  const col = (...names)=>{ for(const n of names){ const i = head.findIndex(h=>h.startsWith(n)); if(i>=0) return i; } return -1; };
  const C = { pri:col('priority'), client:col('client'), rooms:col('job / rooms','job','rooms'), ref:col('job ref','ref'), stage:col('stage'),
    quote:col('quote value'), options:col('quote options'), paid:col('paid so far'), bal:col('balance due (k','balance due'), balDue:col('balance due date'),
    news:col('last news on record','last news'), newsDate:col('last news date'), next:col('next follow-up','next'), nextDate:col('suggested follow-up','follow-up date'),
    confirm:col('to confirm'), phone:col('phone','whatsapp') };
  if (C.client<0) return null;
  const g = (r,i)=> i>=0 && r[i]!==undefined ? r[i].trim() : '';
  return rows.slice(1).filter(r=>g(r,C.client)).map(r=>{
    let stage = g(r,C.stage); const match = STAGES.find(s=>s.toLowerCase()===stage.toLowerCase()); stage = match || (stage ? stage : 'Survey');
    if (!STAGES.includes(stage)) STAGES.splice(STAGES.length-2,0,stage);
    return newJob({ priority:num(g(r,C.pri))||3, client:g(r,C.client), rooms:g(r,C.rooms), ref:g(r,C.ref), stage,
      quoteValue:numOrBlank(g(r,C.quote)), options:g(r,C.options), paid:num(g(r,C.paid)), balance:numOrBlank(g(r,C.bal)),
      balanceDue:looseDate(g(r,C.balDue)), lastNews:g(r,C.news), lastNewsDate:looseDate(g(r,C.newsDate)),
      nextAction:g(r,C.next), nextDate:looseDate(g(r,C.nextDate)), toConfirm:g(r,C.confirm), phone:g(r,C.phone) });
  });
}
function importTrackerCsv(text){
  const jobs = trackerToJobs(text);
  if (!jobs){ toast('No Client column found. Is this the Job Tracker?'); return; }
  if (!jobs.length){ toast('No jobs found in that file'); return; }
  const same = jobs.filter(n=>DB.jobs.some(o=>o.client.toLowerCase()===n.client.toLowerCase())).length;
  const msg = `Found ${jobs.length} jobs in the file.\n\n${same?`${same} of them are already in the app and will be updated from the file (payments you recorded here are kept). `:''}${jobs.length-same} will be added.\n\nGo ahead?`;
  if (!confirm(msg)) return;
  jobs.forEach(n=>{
    const o = DB.jobs.find(x=>x.client.toLowerCase()===n.client.toLowerCase());
    if (o){ const keep = {id:o.id, phone:o.phone||n.phone, notes:o.notes, created:o.created}; Object.assign(o, n, keep); }
    else DB.jobs.push(n);
  });
  save(); go('jobs'); toast(`${jobs.length} jobs imported`);
}

/* ════════ SYNC ════════ */
let syncTimer = null, syncing = false, syncError = '';
function queueSync(){ if(!Sync.signedIn()) return; clearTimeout(syncTimer); syncTimer = setTimeout(()=>syncNow(false), 1500); updatePill(); }
function updatePill(){
  const p = document.getElementById('syncPill'); if(!p) return;
  if (!Sync.signedIn()){ p.className='sync-pill'; p.textContent='On this device'; return; }
  if (syncError){ p.className='sync-pill err'; p.textContent='Sync problem'; p.title=syncError; return; }
  if (!navigator.onLine){ p.className='sync-pill'; p.textContent='Offline · saved here'; return; }
  p.className='sync-pill on'; p.textContent = syncing ? 'Syncing…' : (META.dirty ? 'Saving…' : 'Synced');
}
async function syncNow(manual){
  if (!Sync.signedIn() || syncing || !navigator.onLine){ if(manual && !navigator.onLine) toast('No connection. Changes are saved on this device.'); return; }
  syncing = true; updatePill();
  try{
    const remote = await Sync.pull();
    const rT = remote ? (Date.parse(remote.updated_at)||0) : 0;
    const lT = Date.parse(DB.updatedAt||'')||0;
    const remoteMoved = remote && META.lastRemote && rT !== META.lastRemote;
    if (!remote){
      if (!lT){ DB.updatedAt = new Date().toISOString(); writeLocal(); }
      await Sync.push(DB, DB.updatedAt);
    } else if (remoteMoved && META.dirty){
      // Both devices changed since the last sync: keep everything from both.
      const r = normalise(remote.data); r.updatedAt = new Date(rT).toISOString();
      DB = mergeDB(DB, r); DB.updatedAt = new Date(Math.max(Date.now(), rT+1)).toISOString(); writeLocal();
      await Sync.push(DB, DB.updatedAt); render();
      toast('Joined your changes with the ones from your other device');
    } else if (rT > lT){
      // The other device saved more recently.
      if (META.dirty && META.lastRemote && rT !== META.lastRemote) toast('Took the newer copy from your other device');
      DB = normalise(remote.data); DB.updatedAt = new Date(rT).toISOString(); writeLocal(); render();
    } else if (lT > rT){
      await Sync.push(DB, DB.updatedAt);
    }
    META.dirty = false; META.lastRemote = Math.max(rT, Date.parse(DB.updatedAt||'')||0); META.lastSync = Date.now(); saveMeta();
    syncError = '';
    if (manual) toast('Synced');
    if (typeof Receipts !== 'undefined') Receipts.uploadPending(DB.expenses).then(ch=>{ if(ch) save(); });
  }catch(err){
    syncError = err.message || 'Could not sync';
    if (err.status===401 || /jwt|token/i.test(syncError)){ syncError='Please sign in again'; Sync.signOut(); }
    if (manual) toast(syncError);
  }finally{
    syncing = false; updatePill();
    if (current==='settings') render();
  }
}
async function signIn(){
  const url = val('sy_url'), key = val('sy_key'), email = val('sy_email'), pass = document.getElementById('sy_pass').value;
  if (!/^(https:\/\/|http:\/\/localhost)/.test(url) || !key || !email || !pass){ toast('Please fill in all four boxes'); return; }
  const btn = document.getElementById('sy_btn'); btn.disabled = true; btn.textContent = 'Signing in…';
  try{
    await Sync.signIn(url,key,email,pass);
    const remote = await Sync.pull();
    const hasLocal = DB.jobs.length || DB.leads.length || DB.staff.length;
    if (remote && remote.data){
      const r = normalise(remote.data);
      if (!hasLocal || confirm(`Your online copy has ${r.jobs.length} jobs and ${r.leads.length} leads.\n\nOK = use the online copy on this device.\nCancel = keep this device's data and send it online instead.`)){
        DB = r; DB.updatedAt = new Date(Date.parse(remote.updated_at)).toISOString(); writeLocal();
      } else {
        DB.updatedAt = new Date().toISOString(); writeLocal(); await Sync.push(DB, DB.updatedAt);
      }
    } else {
      DB.updatedAt = DB.updatedAt || new Date().toISOString(); writeLocal(); await Sync.push(DB, DB.updatedAt);
    }
    META.dirty = false; META.lastRemote = Date.parse(DB.updatedAt)||0; META.lastSync = Date.now(); saveMeta(); syncError='';
    toast('Signed in. This device now syncs.'); go('home'); edRefresh(false);
  }catch(err){
    Sync.signOut();
    toast(/invalid login/i.test(err.message) ? 'The email or password is wrong' : (err.message || 'Could not sign in'));
    btn.disabled = false; btn.textContent = 'Sign in and sync';
  }
}
function signOut(){ if(!confirm('Stop syncing on this device? Your data stays here and online.')) return; Sync.signOut(); Edward.clear(); syncError=''; render(); toast('Signed out'); }
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible'){ syncNow(false); render(); edRefresh(false); } });
window.addEventListener('online', ()=>syncNow(false));
window.addEventListener('offline', updatePill);
setInterval(()=>{ if(document.visibilityState==='visible'){ syncNow(false); edRefresh(false); } }, 60000);

/* ════════ CALENDAR ════════
   Two free ways to get a reminder onto a calendar that rings:
   - Google Calendar: opens Google's own "new event" page already filled in;
     tap Save. It alerts with your Google Calendar notification settings.
   - Calendar file (.ics): opens in Apple Calendar or Outlook, or imports into
     Google Calendar on a laptop. It carries its own alert. */
const ALERTS = [[0,'At the time'],[10,'10 minutes before'],[30,'30 minutes before'],[60,'1 hour before'],[1440,'1 day before']];
function calForJob(j){
  if(!j) return null;
  return { key:'job-'+j.id+'-next', date:j.nextDate||isoToday(), title:`Zafriq: ${j.nextAction||'Follow up'} · ${j.client}`,
    details:[j.rooms, j.stage, j.phone?'Phone '+j.phone:'', j.toConfirm?'To confirm: '+j.toConfirm:''].filter(Boolean).join('\n') };
}
function calForBalance(j){
  if(!j) return null;
  return { key:'job-'+j.id+'-balance', date:j.balanceDue||isoToday(), title:`Zafriq: collect ${money(balanceOf(j))} balance · ${j.client}`,
    details:[j.rooms, j.phone?'Phone '+j.phone:''].filter(Boolean).join('\n') };
}
function calForLead(l){
  if(!l) return null;
  return { key:'lead-'+l.id+'-next', date:l.nextDate||isoToday(), title:`Zafriq lead: ${l.next||'Follow up'} · ${l.name}`,
    details:[l.interest, l.source?'From '+l.source:'', l.phone?'Phone '+l.phone:''].filter(Boolean).join('\n') };
}
let CAL = null;
function openCalendar(item){
  if(!item) return;
  CAL = item;
  const date = item.date && item.date >= isoToday() ? item.date : isoToday();
  const late = item.date && item.date < isoToday();
  openSheet(`
    <h3>Add to my calendar</h3><div class="ssub">${esc(item.title)}</div>
    ${late?`<div class="block"><b>Note</b>This was due ${fmtDate(item.date)}, so it's set for today. Change the date if you like.</div>`:''}
    <div class="row2">
      <div class="field"><label>Date</label><input id="c_date" type="date" value="${date}"></div>
      <div class="field"><label>Time</label><input id="c_time" type="time" value="${esc(item.time||DB.settings.calTime||'09:00')}"></div>
    </div>
    <div class="field"><label>What to call it</label><input id="c_title" value="${esc(item.title)}"></div>
    <button class="btn" onclick="toGoogleCalendar()">Add to Google Calendar</button>
    <div class="ssub" style="margin:8px 2px 0">Google Calendar opens with the event filled in. Tap <b>Save</b>. It rings with your usual Google Calendar alert.</div>
    <div class="field" style="margin-top:14px"><label>Or a calendar file, with its own alert</label><select id="c_alert">${ALERTS.map(a=>`<option value="${a[0]}" ${a[0]==(DB.settings.calAlert??30)?'selected':''}>${a[1]}</option>`).join('')}</select></div>
    <button class="btn ghost" onclick="toIcsFile()">Download calendar file</button>
    <div class="ssub" style="margin:8px 2px 0">For the laptop, Apple Calendar or Outlook.</div>
    <button class="btn ghost" onclick="closeSheet()">Close</button>`);
}
function calStart(){
  const date = val('c_date') || isoToday(), time = val('c_time') || '09:00';
  const [y,m,d] = date.split('-').map(Number), [hh,mm] = time.split(':').map(Number);
  return new Date(y, m-1, d, hh, mm, 0);
}
function pad(n){ return String(n).padStart(2,'0'); }
function localStamp(dt){ return dt.getFullYear()+pad(dt.getMonth()+1)+pad(dt.getDate())+'T'+pad(dt.getHours())+pad(dt.getMinutes())+'00'; }
function utcStamp(dt){ return dt.getUTCFullYear()+pad(dt.getUTCMonth()+1)+pad(dt.getUTCDate())+'T'+pad(dt.getUTCHours())+pad(dt.getUTCMinutes())+pad(dt.getUTCSeconds())+'Z'; }
function googleCalUrl(title, details, start){
  const end = new Date(start.getTime()+30*60000);
  let tz = 'Africa/Lusaka'; try{ tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; }catch(e){}
  const q = new URLSearchParams({ action:'TEMPLATE', text:title, dates:localStamp(start)+'/'+localStamp(end), details:details||'', ctz:tz });
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}
function toGoogleCalendar(){
  if(!CAL) return;
  const url = googleCalUrl(val('c_title')||CAL.title, (CAL.details?CAL.details+'\n\n':'')+'From the Zafriq app', calStart());
  window.open(url, '_blank');
  toast('Opening Google Calendar. Tap Save there.');
}
function icsText(s){ return String(s||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n'); }
function icsFold(line){ const out=[]; let l=line; while(l.length>73){ out.push(l.slice(0,73)); l=' '+l.slice(73); } out.push(l); return out.join('\r\n'); }
function icsEvent(item, start, alertMin){
  const end = new Date(start.getTime()+30*60000);
  const lines = ['BEGIN:VEVENT', 'UID:'+item.key+'@zafriq-app', 'DTSTAMP:'+utcStamp(new Date()),
    'DTSTART:'+utcStamp(start), 'DTEND:'+utcStamp(end), 'SUMMARY:'+icsText(item.title),
    'DESCRIPTION:'+icsText((item.details?item.details+'\n\n':'')+'From the Zafriq app'),
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsText(item.title),'TRIGGER:-PT'+(alertMin||0)+'M','END:VALARM'];
  if (alertMin) lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsText(item.title),'TRIGGER:PT0M','END:VALARM');
  lines.push('END:VEVENT');
  return lines.map(icsFold).join('\r\n');
}
function icsCalendar(events){ return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Zafriq Interior Cabinets//Business app//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH', ...events, 'END:VCALENDAR'].join('\r\n')+'\r\n'; }
function saveIcs(text, name){
  const blob = new Blob([text], {type:'text/calendar;charset=utf-8'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
}
function toIcsFile(){
  if(!CAL) return;
  const item = Object.assign({}, CAL, {title: val('c_title')||CAL.title});
  saveIcs(icsCalendar([icsEvent(item, calStart(), +val('c_alert'))]), 'zafriq-reminder.ics');
  toast('Calendar file saved. Open it to add the reminder.');
}
/* Every dated follow-up from today on (overdue ones are put on today). */
function upcomingCalItems(){
  const items = [];
  const t = isoToday();
  DB.jobs.forEach(j=>{
    if (CLOSED_STAGES.includes(j.stage)) return;
    if (j.nextDate) items.push(calForJob(j));
    if (j.balanceDue && balanceOf(j)>0) items.push(calForBalance(j));
  });
  DB.leads.forEach(l=>{ if(!['Converted','Lost'].includes(l.status) && l.nextDate) items.push(calForLead(l)); });
  const out = items.map(i=> i.date < t ? Object.assign(i,{date:t, title:i.title+' (overdue)'}) : i);
  if (typeof edCalItems === 'function') out.push(...edCalItems());
  return out;
}
function downloadAllIcs(){
  const items = upcomingCalItems(); if(!items.length){ toast('No dated follow-ups'); return; }
  const time = DB.settings.calTime || '09:00', alert = DB.settings.calAlert ?? 30;
  const events = items.map(i=>{ const [y,m,d]=i.date.split('-').map(Number), [hh,mm]=(i.time||time).split(':').map(Number); return icsEvent(i, new Date(y,m-1,d,hh,mm), alert); });
  saveIcs(icsCalendar(events), `zafriq-reminders-${isoToday()}.ics`);
  toast(`${items.length} reminders saved to one calendar file`);
}

/* ════════ SHEET + TOAST ════════ */
function openSheet(html){
  document.getElementById('sheet').innerHTML = '<div class="grip"></div>'+html;
  document.getElementById('overlay').classList.add('open');
  document.getElementById('sheet').scrollTop = 0;
}
function closeSheet(){ document.getElementById('overlay').classList.remove('open'); }
function fabAction(){
  if (current==='leads') openLeadForm();
  else if (current==='money') (filters.money==='Invoices' ? openInvoiceForm() : openExpenseForm());
  else if (current==='team') openStaffForm();
  else openJobForm();
}
let toastTimer;
function toast(msg){
  const t = document.getElementById('toast');
  t.innerHTML = svg('check',2.2)+'<span>'+esc(msg)+'</span>';
  t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(()=>t.classList.remove('show'),2600);
}
document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeSheet(); });
window.addEventListener('resize', ()=>{ const dt=document.getElementById('desktopTitle'); if(dt) dt.textContent = window.innerWidth>=900 ? (TITLES[current]||'') : ''; });

/* Printing a payslip prints only the payslip. */
const ps = document.createElement('style');
ps.textContent = '@media print{body *{visibility:hidden}#payslip,#payslip *{visibility:visible;color:#000!important}#payslip{position:absolute;left:0;top:0;width:100%}#payslip input{border:none}'
  + 'body.print-report #payslip,body.print-report #payslip *{visibility:hidden}body.print-report #report,body.print-report #report *{visibility:visible;color:#000!important;background:#fff!important;border-color:#ccc!important}body.print-report #report{position:absolute;left:0;top:0;width:100%;margin:0}}';
document.head.appendChild(ps);

/* ── Start ── */
if (!localStorage.getItem(STORE_KEY) && (DB.jobs.length || DB.leads.length || DB.staff.length)){ writeLocal(); }
renderNav(); go('home');
syncNow(false);
edRefresh(false);

/* Service worker: lets the app open with no signal and picks up new versions on the next open. */
if ('serviceWorker' in navigator){
  navigator.serviceWorker.register('sw.js', { updateViaCache:'none' }).then(reg=>{ reg.update(); }).catch(()=>{});
  // A home-screen app on iPhone is often resumed, not reopened, so look for a new version each time it comes back.
  const checkForUpdate = ()=>{ navigator.serviceWorker.getRegistration().then(r=>{ if(r) r.update(); }).catch(()=>{}); };
  document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible') checkForUpdate(); });
  setInterval(()=>{ if(document.visibilityState==='visible') checkForUpdate(); }, 15*60000);
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', ()=>{
    if (reloaded || !META.seenSW){ META.seenSW = true; saveMeta(); return; }
    reloaded = true;
    if (!document.getElementById('overlay').classList.contains('open')) location.reload();
    else toast('A new version is ready. Close and reopen the app to use it.');
  });
}
