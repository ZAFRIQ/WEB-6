/* ════════════════════════════════════════════════════════════
   Zafriq app: leads from Edward.
   Edward's Telegram alerts and buttons keep each lead in the lead_status
   table of the same Supabase database the app syncs with. This screen reads
   that table and writes back to it, so a lead marked in Telegram shows here
   and a lead marked here shows the same in Telegram reminders. Nothing about
   clients is stored in this file.
   ════════════════════════════════════════════════════════════ */
const Edward = (() => {
  const CACHE_KEY = 'zafriq_edward_v1';
  const COLS = 'phone_number,client_name,project,area,summary,next_action,category,channel,last_msg_at,alerted_at,' +
               'handled_status,handled_at,attempts,callback_at,appointment_at,app_note,last_client_msg';
  let st = read();
  let busy = false;

  function read(){ try{ return JSON.parse(localStorage.getItem(CACHE_KEY)) || { leads:[] }; }catch(e){ return { leads:[] }; } }
  function write(){ try{ localStorage.setItem(CACHE_KEY, JSON.stringify(st)); }catch(e){} }

  function friendly(err){
    const m = String((err && err.message) || err || '');
    if (err && (err.status === 401 || err.status === 403) || /permission denied|row-level security/i.test(m)) return 'not_on';
    if (/appointment_at|app_note|column/i.test(m)) return 'not_on';
    return m || 'Could not load the leads';
  }

  return {
    leads(){ return st.leads || []; },
    fetchedAt(){ return st.fetchedAt || 0; },
    error(){ return st.error || ''; },
    busy(){ return busy; },

    async refresh(){
      if (busy || typeof Sync === 'undefined' || !Sync.signedIn() || !navigator.onLine) return false;
      busy = true;
      try{
        const q = '/rest/v1/lead_status?select=' + COLS +
          '&or=(category.in.(PRIORITY,QUALIFIED,CALL),handled_status.not.is.null)' +
          '&archived_at=is.null' +
          '&order=last_msg_at.desc.nullslast&limit=500';
        const rows = await Sync.api(q);
        st = { leads: Array.isArray(rows) ? rows : [], fetchedAt: Date.now(), error: '' };
        write();
        return true;
      }catch(err){
        st.error = friendly(err); write();
        return false;
      }finally{ busy = false; }
    },

    /* Saves a change to one lead and keeps the copy on this device in step. */
    async update(phone, patch){
      if (!Sync.signedIn()) throw new Error('Please sign in to sync first (Settings)');
      if (!navigator.onLine) throw new Error('No connection. Try again when you have signal.');
      const now = new Date().toISOString();
      const body = Object.assign({ handled_at: now, app_updated_at: now }, patch);
      const rows = await Sync.api('/rest/v1/lead_status?phone_number=eq.' + encodeURIComponent(phone), {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body)
      });
      if (!Array.isArray(rows) || !rows.length) throw new Error('That lead could not be saved. Edward\'s leads may not be switched on yet.');
      const i = st.leads.findIndex(l => l.phone_number === phone);
      const merged = Object.assign({}, i > -1 ? st.leads[i] : {}, rows[0]);
      if (i > -1) st.leads[i] = merged; else st.leads.unshift(merged);
      write();
      return merged;
    },

    find(phone){ return (st.leads || []).find(l => l.phone_number === phone); },
    clear(){ st = { leads:[] }; write(); }
  };
})();

/* ── What each status is called, the same words as the Telegram buttons ── */
const ED_STATUS = {
  new:        { label:'To call',     cls:'b-blue'   },
  booked:     { label:'Booked',      cls:'b-green'  },
  no_answer:  { label:'No answer',   cls:'b-amber'  },
  call_later: { label:'Call back',   cls:'b-purple' },
  waiting:    { label:'Waiting to confirm', cls:'b-amber' },
  declined:   { label:'Denied',      cls:'b-red'    },
  no_response:{ label:'No response', cls:'b-red'    }
};
const ED_FILTERS = ['To call','Booked','No answer','Call back','Waiting','Denied','All'];
const ED_RECENT_DAYS = 14;   // "To call" shows leads from the last two weeks

function edStatus(l){ return (l && l.handled_status && ED_STATUS[l.handled_status]) ? l.handled_status : 'new'; }
function edName(l){ return (l.client_name && l.client_name !== 'null') ? l.client_name : (edIsPhone(l) ? '+' + l.phone_number : 'Facebook contact'); }
function edIsPhone(l){ return l && l.channel !== 'messenger' && /^\d{9,15}$/.test(String(l.phone_number||'')); }
function edLeadTime(l){ return l.alerted_at || l.last_msg_at || l.handled_at || ''; }
function edRecent(l){ const t = Date.parse(edLeadTime(l)); return t && (Date.now() - t) < ED_RECENT_DAYS*86400000; }
function edWhenISO(l){
  const s = edStatus(l);
  if (s === 'booked') return l.appointment_at || '';
  if (s === 'no_answer' || s === 'call_later' || s === 'waiting') return l.callback_at || '';
  return '';
}
function edFmt(iso, withTime){
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(d)) return '';
  const t0 = today(), dd = new Date(d); dd.setHours(0,0,0,0);
  const diff = Math.round((dd - t0)/86400000);
  const day = diff===0 ? 'Today' : diff===1 ? 'Tomorrow' : diff===-1 ? 'Yesterday'
    : d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
  if (withTime === false) return day;
  return day + ' ' + d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
}
function edWhenText(l){
  const s = edStatus(l), w = edWhenISO(l);
  if (s === 'booked') return w ? 'Site visit ' + edFmt(w) : 'Booked, no time set';
  if (s === 'no_answer') return (w ? 'Try again ' + edFmt(w) : 'No answer') + (l.attempts > 1 ? ' · try ' + l.attempts : '');
  if (s === 'call_later') return w ? 'Call back ' + edFmt(w, false) : 'Call back when ready';
  if (s === 'waiting') return w ? 'Follow up ' + edFmt(w) + ' if not confirmed' : 'Waiting to confirm';
  if (s === 'declined') return 'Denied' + (l.handled_at ? ' ' + edFmt(l.handled_at, false) : '');
  if (s === 'no_response') return 'No response after 3 tries';
  return 'New ' + (edLeadTime(l) ? edFmt(edLeadTime(l), false) : '');
}
function edBadge(l){ const s = ED_STATUS[edStatus(l)]; return `<span class="badge ${s.cls}">${esc(s.label)}</span>`; }
function edMatches(l, f){
  const s = edStatus(l);
  if (f === 'All') return true;
  if (f === 'To call') return s === 'new' && edRecent(l);
  if (f === 'Booked') return s === 'booked';
  if (f === 'No answer') return s === 'no_answer';
  if (f === 'Call back') return s === 'call_later';
  if (f === 'Waiting') return s === 'waiting';
  if (f === 'Denied') return s === 'declined' || s === 'no_response';
  return true;
}
function edToCall(){ return Edward.leads().filter(l => edMatches(l,'To call')); }
function edSort(f){
  return (a,b)=>{
    if (['Booked','No answer','Call back','Waiting'].includes(f)){
      return (Date.parse(edWhenISO(a))||9e15) - (Date.parse(edWhenISO(b))||9e15);
    }
    return (Date.parse(edLeadTime(b))||0) - (Date.parse(edLeadTime(a))||0);
  };
}

/* ── Leads screen: the "From Edward" list ── */
function edListHTML(){
  if (!Sync.signedIn()) return `
    <div class="panel"><b>See Edward's leads here.</b> Turn on phone and laptop sync in Settings first; Edward's leads come in through the same database.
      <button class="btn" onclick="go('settings')">Open Settings</button></div>`;
  const err = Edward.error();
  if (err === 'not_on' && !Edward.leads().length) return `
    <div class="panel"><b>Edward's leads aren't switched on yet.</b> Once they are, every lead from his Telegram alerts appears here by itself.
      <button class="btn ghost" onclick="edRefresh(true)">Check again</button></div>`;
  const f = filters.edward || 'To call';
  const all = Edward.leads();
  const counts = {}; ED_FILTERS.forEach(c=>counts[c] = all.filter(l=>edMatches(l,c)).length);
  const list = all.filter(l=>edMatches(l,f)).sort(edSort(f));
  const upd = Edward.fetchedAt() ? new Date(Edward.fetchedAt()).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}) : '';
  const now = Date.now();
  return `
  <div class="chips">${ED_FILTERS.map(c=>`<span class="chip ${c===f?'on':''}" onclick="filters.edward='${c}';render()">${c}${counts[c]&&c!=='All'?' '+counts[c]:''}</span>`).join('')}</div>
  ${err && err !== 'not_on' ? `<div class="note">${svg('sync')}<div><b>Couldn't refresh.</b> ${esc(err)}. Showing what was saved on this device.</div></div>` : ''}
  <div class="list">
    ${list.length ? list.map(l=>{
      const w = Date.parse(edWhenISO(l)), late = w && w < now && ['no_answer','call_later','waiting'].includes(edStatus(l));
      return `<div class="item" onclick="openEdLead('${esc(l.phone_number)}')">
        <div class="ava">${esc(initials(edName(l)))}</div>
        <div class="body"><div class="t">${esc(edName(l))}</div>
          <div class="s">${esc([l.project, l.area].filter(x=>x && x!=='null').join(' · ') || l.summary || '')}</div>
          <div class="s ${late?'warn':''}">${late?'⚠ ':''}${esc(edWhenText(l))}</div></div>
        <div class="right">${edBadge(l)}</div>
      </div>`; }).join('') : emptyState(f==='To call'?'Nobody waiting for a call':'No leads here', f==='To call'?`New leads from the last ${ED_RECENT_DAYS} days appear here`:'Change the filter to see others')}
  </div>
  <div class="footer">${upd?`Updated ${upd} · `:''}<a href="#" onclick="edRefresh(true);return false" style="color:var(--gold)">Refresh</a></div>`;
}
async function edRefresh(manual){
  const ok = await Edward.refresh();
  if (manual) toast(ok ? 'Leads updated' : (Edward.error()==='not_on' ? 'Edward\'s leads aren\'t switched on yet' : (Edward.error() || 'Could not refresh')));
  if (['leads','home','reminders'].includes(current)) render();
}

/* ── One lead ── */
function edPhoneArg(phone){ return String(phone).replace(/[^0-9a-zA-Z_]/g,''); }
function openEdLead(phone){
  const l = Edward.find(phone); if(!l) return;
  const p = edPhoneArg(phone);
  const s = edStatus(l);
  const intl = edIsPhone(l) ? '+' + l.phone_number : '';
  const said = l.last_client_msg && l.last_client_msg !== 'null' ? l.last_client_msg : '';
  openSheet(`
    <h3>${esc(edName(l))}</h3>
    <div class="ssub">${esc([l.project, l.area].filter(x=>x && x!=='null').join(' · ') || 'Lead from Edward')}${l.channel==='messenger'?' · Facebook Messenger':''}</div>
    <div class="drow"><span class="k">Status</span><span class="v">${edBadge(l)}<br>${esc(edWhenText(l))}</span></div>
    ${intl?`<div class="drow"><span class="k">Number</span><span class="v">${esc(intl)}</span></div>`:''}
    ${l.summary?`<div class="block"><b>Edward's summary</b>${esc(l.summary)}</div>`:''}
    ${said?`<div class="block"><b>Client said</b>${esc(said)}</div>`:''}
    ${l.app_note?`<div class="block"><b>Your note</b>${esc(l.app_note)}</div>`:''}
    ${intl?`<button class="btn" onclick="location.href='tel:${esc(intl)}'">Call ${esc(intl)}</button>
    <button class="btn ghost" onclick="window.open('https://wa.me/${esc(l.phone_number)}','_blank')">Message on WhatsApp</button>`:''}
    <div class="sec" style="padding:14px 0 4px"><h3>What happened?</h3></div>
    <div class="row2">
      <button class="btn ghost" style="margin-top:6px" onclick="edForm('${p}','booked')">✅ Booked</button>
      <button class="btn ghost" style="margin-top:6px" onclick="edForm('${p}','no_answer')">🔕 No answer</button>
    </div>
    <div class="row2">
      <button class="btn ghost" style="margin-top:6px" onclick="edForm('${p}','declined')">❌ Denied</button>
      <button class="btn ghost" style="margin-top:6px" onclick="edForm('${p}','call_later')">⏳ Call back when ready</button>
    </div>
    <button class="btn ghost" style="margin-top:6px" onclick="edForm('${p}','waiting')">🤝 Waiting to confirm</button>
    ${['booked','no_answer','call_later','waiting'].includes(s) && edWhenISO(l) ? `<button class="btn ghost" onclick="openCalendar(calForEdward(Edward.find('${p}')))">Add to my calendar</button>` : ''}
    ${s==='booked' ? `<button class="btn ghost" onclick="edToJob('${p}')">Turn into a job</button>` : ''}
    ${s!=='new' ? `<button class="btn ghost" onclick="edSave('${p}','new')">Set back to "To call"</button>` : ''}
    <button class="btn ghost" onclick="closeSheet()">Close</button>`);
}

/* Default times, in this device's time (Lusaka). */
function edAt(daysAhead, hh, mm){ const d = today(); d.setDate(d.getDate()+daysAhead); d.setHours(hh, mm||0, 0, 0); return d; }
function edInHours(h){ const d = new Date(Date.now() + h*3600000); d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0); return d; }
/* 24 hours from now, kept between 08:00 and 19:00 (the same rule as the Telegram button). */
function edIn24(){ const d = new Date(Date.now() + 24*3600000); d.setSeconds(0,0); d.setMinutes(d.getMinutes() < 30 ? 30 : 60); if (d.getHours() >= 19){ d.setDate(d.getDate()+1); d.setHours(8,0,0,0); } else if (d.getHours() < 8){ d.setHours(8,0,0,0); } return d; }
function edParts(d){ return { date: toISO(d), time: pad(d.getHours()) + ':' + pad(d.getMinutes()) }; }
function edQuick(label, d){ const p = edParts(d); return `<span class="chip" onclick="document.getElementById('e_date').value='${p.date}';document.getElementById('e_time').value='${p.time}'">${esc(label)}</span>`; }

function edForm(phone, kind){
  const l = Edward.find(phone); if(!l) return;
  const name = esc(edName(l));
  let html = '', def;
  if (kind === 'declined'){
    html = `<h3>Mark as denied</h3><div class="ssub">${name} said no</div>
      <div class="field"><label>Note (optional)</label><textarea id="e_note" placeholder="e.g. went with another company">${esc(l.app_note||'')}</textarea></div>
      <button class="btn" onclick="edSave('${phone}','declined')">Save as denied</button>`;
  } else {
    if (kind === 'booked'){
      def = l.appointment_at ? new Date(l.appointment_at) : edAt(1, 10);
      html = `<h3>Booked</h3><div class="ssub">When is the site visit with ${name}?</div>`;
    } else if (kind === 'no_answer'){
      def = edInHours(2);
      html = `<h3>No answer</h3><div class="ssub">When should you try ${name} again?</div>
        <div class="chips" style="padding:4px 0 8px">${edQuick('In 1 hour', edInHours(1))}${edQuick('In 3 hours', edInHours(3))}${edQuick('This evening', edAt(0,17))}${edQuick('Tomorrow 9:00', edAt(1,9))}${edQuick('Tomorrow 14:00', edAt(1,14))}</div>`;
    } else if (kind === 'waiting'){
      def = edIn24();
      html = `<h3>Waiting to confirm</h3><div class="ssub">If ${name} hasn't confirmed, when should you call to follow up? Pick the date they said they'd confirm by, or 24 hours from now.</div>
        <div class="chips" style="padding:4px 0 8px">${edQuick('In 24 hours', edIn24())}${edQuick('In 2 days', edAt(2,9))}${edQuick('In 3 days', edAt(3,9))}${edQuick('Next week', edAt(7,9))}${edQuick('In 2 weeks', edAt(14,9))}</div>`;
    } else {
      def = edAt(7, 9);
      html = `<h3>Call back when ready</h3><div class="ssub">When should you call ${name} again?</div>
        <div class="chips" style="padding:4px 0 8px">${edQuick('Tomorrow', edAt(1,9))}${edQuick('In 3 days', edAt(3,9))}${edQuick('Next week', edAt(7,9))}${edQuick('In 2 weeks', edAt(14,9))}${edQuick('Next month', edAt(30,9))}</div>`;
    }
    const p = edParts(def);
    html += `
      <div class="row2">
        <div class="field"><label>Date</label><input id="e_date" type="date" value="${p.date}"></div>
        <div class="field"><label>Time</label><input id="e_time" type="time" value="${p.time}"></div>
      </div>
      <div class="field"><label>${kind==='waiting'?'What you agreed (optional, comes with the reminder)':'Note (optional)'}</label><textarea id="e_note"${kind==='waiting'?' placeholder="e.g. will confirm after seeing the quote"':''}>${esc(l.app_note||'')}</textarea></div>
      <button class="btn" onclick="edSave('${phone}','${kind}')">Save</button>`;
  }
  html += `<button class="btn ghost" onclick="openEdLead('${phone}')">Back</button>`;
  openSheet(html);
}

function edPickedISO(){
  const date = val('e_date'), time = val('e_time') || '09:00';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
  const [y,m,d] = date.split('-').map(Number), [hh,mm] = time.split(':').map(Number);
  const dt = new Date(y, m-1, d, hh||0, mm||0, 0);
  return isNaN(dt) ? '' : dt.toISOString();
}
async function edSave(phone, kind){
  const l = Edward.find(phone); if(!l) return;
  const noteEl = document.getElementById('e_note');
  const note = noteEl ? noteEl.value.trim() : (l.app_note || '');
  let patch;
  if (kind === 'new') patch = { handled_status:null, callback_at:null, appointment_at:null };
  else if (kind === 'declined') patch = { handled_status:'declined', callback_at:null, app_note: note || null };
  else {
    const when = edPickedISO(); if(!when){ toast('Please pick a date'); return; }
    if (kind === 'booked') patch = { handled_status:'booked', appointment_at:when, callback_at:null, app_note: note || null };
    else if (kind === 'no_answer') patch = { handled_status:'no_answer', callback_at:when, attempts:(+l.attempts||0)+1, app_note: note || null };
    else if (kind === 'waiting') patch = { handled_status:'waiting', callback_at:when, app_note: note || null };
    else patch = { handled_status:'call_later', callback_at:when, app_note: note || null };
  }
  try{
    await Edward.update(phone, patch);
    toast({booked:'Booked', no_answer:'Reminder set', call_later:'Call-back date set', waiting:'Follow-up set', declined:'Marked as denied', new:'Back in "To call"'}[kind] || 'Saved');
    render(); openEdLead(phone);
  }catch(err){ toast(err.message || 'Could not save'); }
}

function edToJob(phone){
  const l = Edward.find(phone); if(!l) return;
  const intl = edIsPhone(l) ? '+' + l.phone_number : '';
  const ex = DB.jobs.find(j => intl && waNumber(j.phone) === l.phone_number);
  if (ex){ toast('Already in Jobs'); closeSheet(); current='jobs'; renderNav(); render(); openJob(ex.id); return; }
  const visit = l.appointment_at ? new Date(l.appointment_at) : null;
  const j = newJob({ client: edName(l), phone: intl, rooms: (l.project && l.project!=='null') ? l.project : '', stage:'Survey',
    nextAction: visit ? 'Site visit at ' + visit.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}) : 'Book the site visit',
    nextDate: visit ? toISO(visit) : isoToday(),
    notes: [l.area && l.area!=='null' ? 'Area: ' + l.area : '', l.summary ? 'Edward: ' + l.summary : '', l.app_note || ''].filter(Boolean).join('\n') });
  DB.jobs.push(j); save(); toast('Added to Jobs'); closeSheet(); current='jobs'; renderNav(); render(); openJob(j.id);
}

/* ── Calendar and reminders ── */
function calForEdward(l){
  if(!l) return null;
  const s = edStatus(l), iso = edWhenISO(l); if(!iso) return null;
  const d = new Date(iso);
  const what = s === 'booked' ? 'Site visit' : (s === 'no_answer' ? 'Try calling again' : (s === 'waiting' ? 'Follow up, not confirmed yet' : 'Call back'));
  return { key:'edward-' + edPhoneArg(l.phone_number) + '-' + s, date: toISO(d), time: pad(d.getHours()) + ':' + pad(d.getMinutes()),
    title: `Zafriq: ${what} · ${edName(l)}`,
    details: [l.project && l.project!=='null' ? l.project : '', l.area && l.area!=='null' ? 'Area: ' + l.area : '',
              edIsPhone(l) ? 'Phone +' + l.phone_number : '', l.app_note || ''].filter(Boolean).join('\n') };
}
function edReminders(){
  const R = [], now = Date.now(), endToday = edAt(1,0).getTime(), endTomorrow = edAt(2,0).getTime();
  if (!Sync.signedIn()) return R;
  Edward.leads().forEach(l=>{
    const s = edStatus(l), w = Date.parse(edWhenISO(l));
    if (!w) return;
    const name = edName(l), open = ()=>{ filters.leadsTab='edward'; go('leads'); openEdLead(l.phone_number); };
    if (s === 'booked' && w >= now - 3*3600000 && w < endTomorrow){
      R.push({type:'soon',icon:'calendar',title:`Site visit: ${name}`,sub:[l.project,l.area].filter(x=>x && x!=='null').join(' · ')||'From Edward',time:edFmt(l.appointment_at),sort:(w-now)/86400000,open,cal:calForEdward(l)});
    }
    if ((s === 'no_answer' || s === 'call_later' || s === 'waiting') && w < endToday && w > now - 7*86400000){
      const late = w < now;
      R.push({type:late?'urgent':'soon',icon:'phone',title:`${s==='no_answer'?'Try again':(s==='waiting'?'No confirmation yet, call':'Call back')}: ${name}`,sub:(l.app_note ? String(l.app_note).split('\n').pop().slice(0,120) : '')||[l.project,l.area].filter(x=>x && x!=='null').join(' · ')||'From Edward',time:(late?'Was due ':'Due ')+edFmt(edWhenISO(l)),sort:late?-1:0,open,cal:calForEdward(l)});
    }
  });
  const waiting = edToCall().filter(l=>Date.parse(edLeadTime(l)) > now - 3*86400000);
  if (waiting.length) R.push({type:'urgent',icon:'leads',title:`${waiting.length} new lead${waiting.length>1?'s':''} from Edward to call`,sub:waiting.slice(0,3).map(edName).join(', ')+(waiting.length>3?'…':''),time:'Not marked yet',sort:-2,open:()=>{ filters.leadsTab='edward'; filters.edward='To call'; go('leads'); }});
  return R;
}
function edCalItems(){
  if (!Sync.signedIn()) return [];
  const now = Date.now();
  return Edward.leads().filter(l=>['booked','no_answer','call_later','waiting'].includes(edStatus(l)) && Date.parse(edWhenISO(l)) >= now).map(calForEdward).filter(Boolean);
}
