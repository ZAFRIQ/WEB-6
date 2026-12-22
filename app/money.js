/* ════════════════════════════════════════════════════════════
   Zafriq app: money (version 2.3).
   Spending with receipt photos, profit and loss, cash flow with an 8-week
   look ahead, job costing (planned against actual), money you owe, regular
   bills, and a savings rule with a "safe to spend" figure.
   The books start on the date in Settings (1 January 2027 unless changed),
   from the opening balances typed there. Reports count money when it
   actually comes in or goes out (cash basis).
   No business figures are stored in this file.
   ════════════════════════════════════════════════════════════ */
const ACCOUNTS = ['Bank', 'Cash', 'Mobile money', 'Savings'];
const SPEND_ACCOUNTS = ['Bank', 'Cash', 'Mobile money'];
/* [name, type]  job = cost of making jobs · run = running the business ·
   owner / debt / vat = money out that is not a business cost. */
const EXP_CATS = [
  ['Boards & materials', 'job'], ['Hardware & fittings', 'job'], ['Edging, glue & consumables', 'job'],
  ['Worktops, glass & aluminium', 'job'], ['Casual labour & fitters', 'job'], ['Transport & fuel', 'job'],
  ['Salaries', 'run'], ['Rent', 'run'], ['Power & water', 'run'], ['Airtime & data', 'run'], ['Tools & equipment', 'run'],
  ['Marketing & ads', 'run'], ['Bank & mobile money charges', 'run'], ['Licences, levies & other taxes', 'run'], ['Other running cost', 'run'],
  ["Owner's pay (drawings)", 'owner'], ['Loan or debt repayment', 'debt'], ['VAT paid to ZRA', 'vat'],
  ['Machines, vehicles & investments', 'big'], ['Truck servicing (AL Logistics)', 'truck']
];
const NOT_JOB_TYPES = ['owner', 'vat', 'debt', 'big', 'truck'];
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const PLAN_CATS = ['Boards & materials', 'Hardware & fittings', 'Edging, glue & consumables', 'Worktops, glass & aluminium', 'Casual labour & fitters', 'Transport & fuel', 'Other'];
const ACTIVE_JOB_STAGES = ['Contract agreed', 'Deposit paid', 'In production', 'Installed'];

function catType(c){ const x = EXP_CATS.find(e => e[0] === c); return x ? x[1] : 'run'; }
function S(){ return DB.settings; }
function booksStart(){ return S().booksStart || '2027-01-01'; }
function inBooks(d){ return !!d && d >= booksStart(); }
function vatOn(){ return S().vatOn !== false; }
function vatRate(){ return num(S().vatRate || 16); }
function exVat(amount, hasVat){ return (vatOn() && hasVat) ? num(amount) * 100 / (100 + vatRate()) : num(amount); }
function vatPart(amount, hasVat){ return num(amount) - exVat(amount, hasVat); }
function r2(n){ return Math.round(n * 100) / 100; }
function pct(a, b){ return b ? Math.round(a / b * 100) : 0; }
function monthKey(d){ return String(d || '').slice(0, 7); }
function monthName(k){ const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }); }
function addDays(d, n){ const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function isPL(e){ return ['job', 'run'].includes(catType(e.category)); }
function isJobCost(e){ return isPL(e) && (!!e.jobId || catType(e.category) === 'job'); }
function needsReceipt(e){ return !(e.receipts && e.receipts.length) && !e.noReceipt; }
function payAccount(p){ return ACCOUNTS.includes(p.account) ? p.account : 'Bank'; }

/* ── Figures ── */
function booksPayments(){ return DB.payments.filter(p => inBooks(p.date)); }
function booksExpenses(){ return DB.expenses.filter(e => inBooks(e.date)); }
function booksTransfers(){ return DB.transfers.filter(t => inBooks(t.date)); }

function accountBalance(a, upto){
  const ok = d => inBooks(d) && (!upto || d <= upto);
  let b = num((S().opening || {})[a]);
  DB.payments.forEach(p => { if (ok(p.date) && payAccount(p) === a) b += num(p.amount); });
  DB.expenses.forEach(e => { if (ok(e.date) && (e.account || 'Bank') === a) b -= num(e.amount); });
  DB.transfers.forEach(t => { if (!ok(t.date)) return; if (t.to === a) b += num(t.amount); if (t.from === a) b -= num(t.amount); });
  return r2(b);
}
function cashOnHand(upto){ return r2(SPEND_ACCOUNTS.reduce((s, a) => s + accountBalance(a, upto), 0)); }

function vatOwed(){
  if (!vatOn()) return 0;
  const out = booksPayments().reduce((s, p) => s + vatPart(p.amount, true), 0);
  const inp = booksExpenses().filter(e => isPL(e) && e.vat).reduce((s, e) => s + vatPart(e.amount, true), 0);
  const paid = booksExpenses().filter(e => catType(e.category) === 'vat').reduce((s, e) => s + num(e.amount), 0);
  return r2(num(S().vatOpen) + out - inp - paid);
}

function jobPlanTotal(j){ return PLAN_CATS.reduce((s, c) => s + num((j.plan || {})[c]), 0); }
function jobExpenses(j){ return DB.expenses.filter(e => e.jobId === j.id && isPL(e)); }
function jobSpent(j){ return r2(jobExpenses(j).reduce((s, e) => s + num(e.amount), 0)); }
function jobSpentEx(j){ return r2(jobExpenses(j).reduce((s, e) => s + exVat(e.amount, e.vat), 0)); }
function jobStillNeeded(j){ return Math.max(0, r2(jobPlanTotal(j) - jobSpent(j))); }
function jobMoneyNeeded(){ return r2(DB.jobs.filter(j => ACTIVE_JOB_STAGES.includes(j.stage)).reduce((s, j) => s + jobStillNeeded(j), 0)); }
function planGroup(e){ return PLAN_CATS.includes(e.category) ? e.category : 'Other'; }

function staffMonthly(){ return DB.staff.reduce((s, x) => s + num(x.basic), 0); }
function billsMonthly(){ return DB.bills.reduce((s, b) => s + num(b.amount), 0); }
function fixedMonthly(){ return staffMonthly() + billsMonthly() + debtMonthlyNow() + num(S().truckCap); }
function debtPaid(d){ return DB.expenses.filter(e => e.debtId === d.id).reduce((s, e) => s + num(e.amount), 0); }
function debtLeft(d){ return Math.max(0, r2(num(d.amount) - debtPaid(d))); }
function openDebts(){ return DB.debts.filter(d => debtLeft(d) > 0); }
/* What is still to pay on a debt, payment by payment. Money already paid covers the earliest
   instalments first; an unpaid instalment whose date has passed is late. */
function debtSchedule(d){
  const left = debtLeft(d); if (!(left > 0)) return [];
  const m = num(d.monthly);
  if (!m || !d.start) return d.due ? [{ date: d.due, amount: left, late: d.due < isoToday() }] : [];
  const [y, mo] = String(d.start).split('-').map(Number); const day = +d.day || 1;
  const total = num(d.amount) || m * (+d.months || 1);
  const n = +d.months || Math.ceil(total / m);
  let paid = debtPaid(d); const out = [];
  for (let i = 0; i < n; i++){
    const last = new Date(y, mo - 1 + i + 1, 0).getDate();
    const date = toISO(new Date(y, mo - 1 + i, Math.min(day, last)));
    let amt = i === n - 1 ? Math.max(0, r2(total - m * (n - 1))) : m;
    const cover = Math.min(paid, amt); paid = r2(paid - cover); amt = r2(amt - cover);
    if (amt > 0.005) out.push({ date, amount: amt, late: date < isoToday() });
  }
  return out;
}
function debtNext(d){ return debtSchedule(d)[0] || null; }
function debtMonthlyNow(){ return r2(openDebts().reduce((s, d) => s + (num(d.monthly) || 0), 0)); }
function truckSpent(monthK){ return DB.expenses.filter(e => catType(e.category) === 'truck' && monthKey(e.date) === monthK).reduce((s, e) => s + num(e.amount), 0); }
function bigMonths(){ return (S().bigMonths || [6, 12]).map(Number); }
function inBigWindow(d){ const p = parseDate(d); return !!p && bigMonths().includes(p.getMonth() + 1); }

/* Dates a monthly cost falls on between two days (inclusive). */
function monthlyDates(day, from, to){
  const out = []; let y = from.getFullYear(), m = from.getMonth();
  for (let i = 0; i < 14; i++){
    const last = new Date(y, m + 1, 0).getDate();
    const d = new Date(y, m, Math.min(+day || 1, last));
    if (d > to) break;
    if (d >= from) out.push(d);
    m++; if (m > 11){ m = 0; y++; }
  }
  return out;
}
/* Money that has to go out in the next n days: salaries, bills, debts. */
function fixedOutNext(days){
  const from = today(), to = addDays(from, days - 1), items = [];
  if (DB.staff.length) monthlyDates(S().payrollDay || 25, from, to).forEach(d => items.push({ date: toISO(d), what: 'Salaries', amount: staffMonthly() }));
  DB.bills.forEach(b => monthlyDates(b.day, from, to).forEach(d => items.push({ date: toISO(d), what: b.name, amount: num(b.amount) })));
  openDebts().forEach(d => debtSchedule(d).forEach(x => { if (x.date <= toISO(to)) items.push({ date: x.late ? toISO(from) : x.date, what: (num(d.monthly) ? 'Repay ' : 'Owed to ') + d.who, amount: x.amount, late: x.late }); }));
  truckReserve(from, to).forEach(x => items.push(x));
  return items;
}
/* The monthly truck servicing limit, kept back for each month (less what this month has used). */
function truckReserve(from, to){
  const cap = num(S().truckCap), out = []; if (!cap) return out;
  let y = from.getFullYear(), m = from.getMonth();
  for (let i = 0; i < 14; i++){
    const first = new Date(y, m, 1); if (first > to) break;
    const k = `${y}-${String(m + 1).padStart(2, '0')}`;
    const left = Math.max(0, cap - truckSpent(k));
    if (left > 0) out.push({ date: toISO(first < from ? from : first), what: 'Truck servicing limit', amount: r2(left) });
    m++; if (m > 11){ m = 0; y++; }
  }
  return out;
}

/* The savings rule: a share of every client payment (before VAT) goes to Savings. */
function saveRest(){ return S().saveMode === 'rest'; }
function savingsTarget(){ return r2(booksPayments().reduce((s, p) => s + exVat(p.amount, true), 0) * num(S().savePct) / 100); }
function savingsMoved(){ return r2(booksTransfers().reduce((s, t) => s + (t.to === 'Savings' ? num(t.amount) : 0) - (t.from === 'Savings' ? num(t.amount) : 0), 0)); }
/* Two savings rules: a % of every client payment, or everything left once VAT, money to finish
   jobs, the next 30 days of salaries, bills, debts and truck servicing, and a working float are held back. */
function savingsDue(){
  if (saveRest()){
    const cash = cashOnHand(), vat = Math.max(0, vatOwed()), jobs = jobMoneyNeeded();
    const fixed = fixedOutNext(30).reduce((s, x) => s + x.amount, 0);
    return Math.max(0, r2(cash - vat - jobs - fixed - num(S().floatAmount)));
  }
  return Math.max(0, r2(savingsTarget() - savingsMoved()));
}
function bufferGoal(){ return r2(fixedMonthly() * num(S().bufferMonths || 3)); }
/* The savings goal in steps: a safety reserve of months of fixed costs, then a middle step, then the final goal. */
function savingsSteps(){
  const steps = [{ name: 'Safety reserve', amount: bufferGoal() }, { name: 'Next step', amount: num(S().goalStep) }, { name: 'Final goal', amount: num(S().goalAmount) }]
    .filter(s => s.amount > 0).sort((a, b) => a.amount - b.amount);
  return steps.length ? steps : [{ name: 'Safety reserve', amount: bufferGoal() }];
}
function savingsGoalFinal(){ const s = savingsSteps(); return s[s.length - 1].amount; }

function safeToSpend(){
  const cash = cashOnHand(), vat = Math.max(0, vatOwed()), jobs = jobMoneyNeeded();
  const fixed = fixedOutNext(30).reduce((s, x) => s + x.amount, 0), sav = savingsDue();
  return { cash, vat, jobs, fixed: r2(fixed), sav, safe: r2(cash - vat - jobs - fixed - sav) };
}
function plannedBig(){ return (DB.plans || []).slice().sort((a, b) => String(a.month).localeCompare(String(b.month))); }

/* Profit and loss for a date range (cash basis). */
function profitLoss(from, to){
  const inR = d => d >= from && d <= to && inBooks(d);
  const pays = DB.payments.filter(p => inR(p.date));
  const exps = DB.expenses.filter(e => inR(e.date));
  const sales = pays.reduce((s, p) => s + exVat(p.amount, true), 0);
  const jobCosts = {}, run = {}, notCost = {};
  exps.forEach(e => {
    const v = exVat(e.amount, e.vat);
    if (!isPL(e)) notCost[e.category] = (notCost[e.category] || 0) + num(e.amount);
    else if (isJobCost(e)) jobCosts[e.category] = (jobCosts[e.category] || 0) + v;
    else run[e.category] = (run[e.category] || 0) + v;
  });
  const sum = o => Object.values(o).reduce((s, v) => s + v, 0);
  const jc = sum(jobCosts), rc = sum(run);
  const moved = DB.transfers.filter(t => inR(t.date)).reduce((s, t) => s + (t.to === 'Savings' ? num(t.amount) : 0) - (t.from === 'Savings' ? num(t.amount) : 0), 0);
  return { from, to, sales: r2(sales), jobCosts, run, notCost, jc: r2(jc), rc: r2(rc), gross: r2(sales - jc), net: r2(sales - jc - rc), moved: r2(moved),
           collected: r2(pays.reduce((s, p) => s + num(p.amount), 0)), missing: exps.filter(needsReceipt).length, count: exps.length };
}

/* Month by month, from the books start to this month. */
function monthsSoFar(){
  const out = []; const s = parseDate(booksStart()); if (!s) return out;
  const end = today(); let y = s.getFullYear(), m = s.getMonth();
  while (new Date(y, m, 1) <= end && out.length < 36){ out.push(`${y}-${String(m + 1).padStart(2, '0')}`); m++; if (m > 11){ m = 0; y++; } }
  return out;
}
function monthRange(k){ const [y, m] = k.split('-').map(Number); return [toISO(new Date(y, m - 1, 1)), toISO(new Date(y, m, 0))]; }

/* 8 weeks ahead: what should come in, what has to go out, and the lowest point. */
function forecast(){
  const start = today(), weeks = [];
  const free = r2(cashOnHand() - Math.max(0, vatOwed()) - jobMoneyNeeded() - (saveRest() ? 0 : savingsDue()));
  let run = free;
  for (let w = 0; w < 8; w++){
    const a = addDays(start, w * 7), b = addDays(start, w * 7 + 6), A = toISO(a), B = toISO(b);
    const ins = [], outs = [];
    DB.jobs.forEach(j => {
      if (CLOSED_STAGES.includes(j.stage)) return;
      const bal = balanceOf(j); if (!(bal > 0) || !j.balanceDue) return;
      const d = j.balanceDue < toISO(start) ? toISO(start) : j.balanceDue;
      if (d >= A && d <= B) ins.push({ what: j.client + (j.balanceDue < toISO(start) ? ' (overdue)' : ''), amount: bal });
    });
    if (DB.staff.length) monthlyDates(S().payrollDay || 25, a, b).forEach(() => outs.push({ what: 'Salaries', amount: staffMonthly() }));
    DB.bills.forEach(x => monthlyDates(x.day, a, b).forEach(() => outs.push({ what: x.name, amount: num(x.amount) })));
    openDebts().forEach(d => debtSchedule(d).forEach(x => {
      const dd = x.late ? toISO(start) : x.date;
      if (dd >= A && dd <= B) outs.push({ what: (num(d.monthly) ? 'Repay ' : 'Owed to ') + d.who + (x.late ? ' (late)' : ''), amount: x.amount });
    }));
    truckReserve(a, b).forEach(x => outs.push({ what: x.what, amount: x.amount }));
    const tin = ins.reduce((s, x) => s + x.amount, 0), tout = outs.reduce((s, x) => s + x.amount, 0);
    run = r2(run + tin - tout);
    weeks.push({ A, B, ins, outs, tin: r2(tin), tout: r2(tout), close: run });
  }
  const low = weeks.reduce((m, w) => w.close < m.close ? w : m, weeks[0]);
  return { free, weeks, low };
}

/* Reminders added to the bell. */
function moneyReminders(){
  const R = [];
  if (!inBooks(isoToday())) return R;
  const sd = savingsDue();
  if (sd >= 1) R.push({ type: 'soon', icon: 'cash', title: `Move ${money(sd)} to savings`, sub: saveRest() ? 'Your rule: save what is left after costs, debts and VAT' : `Your rule: ${num(S().savePct)}% of every client payment`, time: saveRest() ? 'Money left over' : 'From payments received', sort: 4, open: () => { filters.money = 'Savings'; go('money'); } });
  const miss = booksExpenses().filter(needsReceipt).length;
  if (miss) R.push({ type: 'soon', icon: 'file', title: `${miss} expense(s) with no receipt`, sub: 'Add a photo, or say why there is none', time: 'Spending', sort: 7, open: () => { filters.money = 'Spending'; filters.spend = 'No receipt'; go('money'); } });
  openDebts().forEach(d => {
    const x = debtNext(d); if (!x) return; const n = daysUntil(x.date);
    if (n <= 5) R.push({ type: n < 0 ? 'urgent' : 'soon', icon: 'cash', title: `Pay ${d.who}`, sub: money(x.amount) + ` · ${money(debtLeft(d))} still owed`, time: n < 0 ? `Was due ${fmtDate(x.date)}` : n === 0 ? 'Due today' : `Due in ${n} day(s)`, sort: n, open: () => openDebt(d.id) });
  });
  const tc = num(S().truckCap), ts = truckSpent(monthKey(isoToday()));
  if (tc && ts > tc) R.push({ type: 'soon', icon: 'cash', title: 'Truck servicing over the monthly limit', sub: `${money(ts)} spent of ${money(tc)} this month`, time: 'Truck servicing', sort: 6, open: () => { filters.money = 'Spending'; go('money'); } });
  DB.bills.forEach(b => {
    const d = monthlyDates(b.day, today(), addDays(today(), 3))[0];
    if (d) R.push({ type: 'info', icon: 'cash', title: `Bill: ${b.name}`, sub: money(b.amount), time: toISO(d) === isoToday() ? 'Due today' : `Due ${fmtDate(toISO(d))}`, sort: 5, open: () => openBill(b.id) });
  });
  const f = forecast();
  if (f.low && f.low.close < 0) R.push({ type: 'urgent', icon: 'cash', title: 'Cash runs short soon', sub: `About ${money(-f.low.close)} short in the week of ${fmtDate(f.low.A)}`, time: 'Cash flow look ahead', sort: 1, open: () => { filters.money = 'Cash flow'; go('money'); } });
  return R;
}

/* ════════ MONEY SCREEN ════════ */
const MONEY_TABS = ['Overview', 'Spending', 'Job costs', 'Cash flow', 'Profit & loss', 'Savings', 'Invoices'];
function screenMoney(){
  const tab = MONEY_TABS.includes(filters.money) ? filters.money : 'Overview';
  const fn = { Overview: moneyOverview, Spending: moneySpending, 'Job costs': moneyJobs, 'Cash flow': moneyCash, 'Profit & loss': moneyPL, Savings: moneySavings, Invoices: moneyInvoices }[tab];
  const before = !inBooks(isoToday());
  return `
  <div class="title"><h2>Money</h2><div class="sub">Books from ${fmtDate(booksStart())} · cash basis</div></div>
  <div class="chips">${MONEY_TABS.map(t => `<span class="chip ${t === tab ? 'on' : ''}" onclick="filters.money='${t}';render()">${t}</span>`).join('')}</div>
  ${before ? `<div class="note">${svg('calendar')}<div><b>Your books start on ${fmtDate(booksStart())}.</b> Money dated before then stays out of these reports. Set the opening balances in Settings → 2027 books.</div></div>` : ''}
  ${fn()}`;
}
function kpi(label, value, meta, cls, onclick){ return `<div class="kpi ${cls || ''}" ${onclick ? `onclick="${onclick}"` : ''}><div class="label">${label}</div><div class="value">${value}</div><div class="meta">${meta || ''}</div></div>`; }
function line(k, v, opt){ opt = opt || {}; return `<div class="drow"${opt.click ? ` style="cursor:pointer" onclick="${opt.click}"` : ''}><span class="k">${opt.b ? '<b>' + k + '</b>' : k}</span><span class="v" style="${opt.style || ''}">${v}</span></div>`; }

function moneyOverview(){
  const s = safeToSpend(), t = today();
  const mStart = toISO(new Date(t.getFullYear(), t.getMonth(), 1));
  const pl = profitLoss(mStart, isoToday());
  const owing = DB.jobs.filter(j => !CLOSED_STAGES.includes(j.stage) && balanceOf(j) > 0).sort((a, b) => (a.balanceDue || '9').localeCompare(b.balanceDue || '9'));
  const owed = owing.reduce((x, j) => x + balanceOf(j), 0);
  const pays = [...booksPayments()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const exps = [...booksExpenses()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return `
  ${safeCard(s)}
  <div class="kpi-grid" style="margin-top:10px">
    ${kpi('Cash you have', money(s.cash), SPEND_ACCOUNTS.map(a => a + ' ' + money(accountBalance(a))).join(' · '), 'green', "openAccounts()")}
    ${kpi('Clients owe you', money(owed), owing.length + ' job(s)', 'amber')}
    ${kpi('Profit this month', money(pl.net), `Money in ${money(pl.collected)}`, pl.net < 0 ? 'red' : 'blue', "filters.money='Profit & loss';render()")}
    ${kpi('Savings', money(accountBalance('Savings')), `Goal ${money(savingsGoalFinal())}`, '', "filters.money='Savings';render()")}
  </div>
  <div class="two-col">
  <div>
    <div class="sec"><h3>Clients who owe you</h3></div>
    <div class="list">${owing.length ? owing.map(j => {
      const d = daysUntil(j.balanceDue), late = d !== null && d < 0;
      return `<div class="item" onclick="openJob('${j.id}')"><div class="ava">${svg('cash')}</div>
        <div class="body"><div class="t">${esc(j.client)}</div><div class="s ${late ? 'warn' : ''}">${j.balanceDue ? (late ? '⚠ was due ' : 'due ') + fmtDate(j.balanceDue) : 'no due date set'}</div></div>
        <div class="right"><div class="amt">${money(balanceOf(j))}</div>${stageBadge(j.stage)}</div></div>`; }).join('') : emptyState('Nothing owed', 'No balances on contracted jobs')}</div>
    <div class="sec"><h3>Money in</h3></div>
    <div class="list">${pays.length ? pays.map(p => `<div class="item" onclick="openPaymentDetail('${p.id}')"><div class="ava">${svg('check')}</div>
        <div class="body"><div class="t">${esc(p.client)}</div><div class="s">${fmtDate(p.date)} · ${esc(payAccount(p))}${p.note ? ' · ' + esc(p.note) : ''}</div></div>
        <div class="right"><div class="amt" style="color:var(--green)">${money(p.amount)}</div></div></div>`).join('') : emptyState('No money in yet', 'Open a job and tap Record a payment')}</div>
  </div>
  <div>
    <div class="sec"><h3>Money out</h3><button class="act" onclick="openExpenseForm()">Add spending</button></div>
    <div class="list">${exps.length ? exps.map(expenseRow).join('') : emptyState('No spending yet', 'Tap + to add spending with its receipt')}</div>
  </div></div>`;
}
function safeCard(s){
  const bad = s.safe < 0;
  return `<div class="pipe" style="margin-top:6px;cursor:pointer" onclick="openSafeDetail()">
    <div class="l" style="margin:0 0 6px">${bad ? 'You are short by' : 'Safe to spend'}</div>
    <div class="v" style="color:${bad ? 'var(--red)' : 'var(--gold)'}">${money(Math.abs(s.safe))}</div>
    <div class="l">Cash ${money(s.cash)}, less VAT owed ${money(s.vat)}, money to finish jobs ${money(s.jobs)}, the next 30 days' salaries, bills and debts ${money(s.fixed)}, and savings due ${money(s.sav)}.</div>
  </div>`;
}
function openSafeDetail(){
  const s = safeToSpend(), f = fixedOutNext(30).sort((a, b) => a.date.localeCompare(b.date));
  openSheet(`<h3>${s.safe < 0 ? 'Short by ' + money(-s.safe) : 'Safe to spend ' + money(s.safe)}</h3>
    <div class="ssub">This is the money that is really yours to use today. Anything you spend above it is money that belongs to a job, to ZRA, to your staff or to savings.</div>
    ${line('Cash you have', money(s.cash), { b: 1 })}
    ${SPEND_ACCOUNTS.map(a => line('&nbsp;&nbsp;' + a, money(accountBalance(a)))).join('')}
    ${line('VAT you owe ZRA', '− ' + money(s.vat))}
    ${line('Money still needed to finish active jobs', '− ' + money(s.jobs))}
    ${line('Salaries, bills and debts in the next 30 days', '− ' + money(s.fixed))}
    ${f.map(x => line('&nbsp;&nbsp;' + fmtDate(x.date) + ' · ' + esc(x.what), money(x.amount), { style: x.late ? 'color:var(--red)' : '' })).join('')}
    ${line('Savings you should move', '− ' + money(s.sav))}
    ${line(s.safe < 0 ? 'Short by' : 'Safe to spend', money(Math.abs(s.safe)), { b: 1, style: `color:${s.safe < 0 ? 'var(--red)' : 'var(--gold)'};font-size:17px` })}
    <div class="block"><b>Money to finish jobs</b>Comes from the planned costs you type on each job. A job with no planned cost counts as needing nothing, so this figure is only as good as those plans.</div>
    <button class="btn ghost" onclick="closeSheet()">Close</button>`);
}
function openAccounts(){
  openSheet(`<h3>Where your money is</h3><div class="ssub">Opening balance on ${fmtDate(booksStart())}, plus money in, less money out and moves</div>
    ${ACCOUNTS.map(a => line(a, money(accountBalance(a)))).join('')}
    <div class="block"><b>Check against the bank</b>If the bank app shows a different figure, something is missing here: a payment, a charge or spending with no record.</div>
    <button class="btn" onclick="openTransferForm()">Move money between accounts</button>
    <button class="btn ghost" onclick="closeSheet()">Close</button>`);
}

/* ── Spending ── */
function expenseRow(e){
  const j = e.jobId ? byId(DB.jobs, e.jobId) : null;
  const rc = (e.receipts || []).length;
  return `<div class="item" onclick="openExpense('${e.id}')"><div class="ava" style="${needsReceipt(e) ? 'color:var(--amber)' : ''}">${svg(rc ? 'file' : 'cash')}</div>
    <div class="body"><div class="t">${esc(e.payee || e.category)}</div><div class="s ${needsReceipt(e) ? 'warn' : ''}">${fmtDate(e.date)} · ${esc(j ? j.client : e.category)}${needsReceipt(e) ? ' · no receipt' : rc ? ` · ${rc} photo${rc > 1 ? 's' : ''}` : ''}</div></div>
    <div class="right"><div class="amt" style="color:var(--txt)">${money(e.amount)}</div><div style="font-size:11px;color:var(--txt3)">${esc(e.account || 'Bank')}</div></div></div>`;
}
function moneySpending(){
  const f = filters.spend || 'This month', q = (filters.sq || '').toLowerCase();
  const t = today(), mStart = toISO(new Date(t.getFullYear(), t.getMonth(), 1));
  const lmS = toISO(new Date(t.getFullYear(), t.getMonth() - 1, 1)), lmE = toISO(new Date(t.getFullYear(), t.getMonth(), 0));
  let list = DB.expenses.filter(e => {
    if (f === 'This month' && e.date < mStart) return false;
    if (f === 'Last month' && (e.date < lmS || e.date > lmE)) return false;
    if (f === 'No receipt' && !needsReceipt(e)) return false;
    if (f === 'Job costs' && !e.jobId) return false;
    if (f === 'Running costs' && (e.jobId || catType(e.category) !== 'run')) return false;
    if (q && !`${e.payee} ${e.category} ${e.note} ${(byId(DB.jobs, e.jobId) || {}).client || ''}`.toLowerCase().includes(q)) return false;
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date) || (b.created || '').localeCompare(a.created || ''));
  const total = list.reduce((s, e) => s + num(e.amount), 0);
  const miss = DB.expenses.filter(e => inBooks(e.date) && needsReceipt(e)).length;
  return `
  <div class="chips">${['This month', 'Last month', 'No receipt', 'Job costs', 'Running costs', 'All'].map(c => `<span class="chip ${c === f ? 'on' : ''}" onclick="filters.spend='${c}';render()">${c}${c === 'No receipt' && miss ? ' · ' + miss : ''}</span>`).join('')}</div>
  <input class="search" placeholder="Search supplier, job or note" value="${esc(filters.sq || '')}" oninput="filters.sq=this.value;clearTimeout(window._sq);window._sq=setTimeout(()=>{render();const s=document.querySelector('.search');s.focus();s.setSelectionRange(s.value.length,s.value.length)},250)">
  <div class="panel" style="margin-bottom:10px">${list.length} item(s) · <b>${money(total)}</b>${Receipts.error() === 'not_on' ? '<br>Receipt photos are kept on this device until receipt storage is switched on (Settings).' : ''}</div>
  <div class="list">${list.length ? list.map(expenseRow).join('') : emptyState('Nothing here', 'Tap + to add spending with its receipt')}</div>`;
}

let EXP_PHOTOS = [];   // photos picked in the open form
function openExpenseForm(id, preset){
  const e = id ? byId(DB.expenses, id) : Object.assign({ date: isoToday(), account: 'Bank', category: 'Boards & materials', jobId: '', payee: '', amount: '', note: '', vat: false, receipts: [], noReceipt: '', debtId: '' }, preset || {});
  EXP_PHOTOS = (e.receipts || []).slice();
  const jobs = DB.jobs.filter(j => !CLOSED_STAGES.includes(j.stage) || j.id === e.jobId);
  openSheet(`
    <h3>${id ? 'Edit spending' : 'Add spending'}</h3><div class="ssub">Every kwacha out, with its receipt</div>
    <div class="row2">
      <div class="field"><label>Amount paid (${CUR})</label><input id="e_amount" type="number" inputmode="decimal" step="0.01" value="${esc(e.amount)}"></div>
      <div class="field"><label>Date paid</label><input id="e_date" type="date" value="${esc(e.date)}"></div>
    </div>
    <div class="field"><label>What for</label><select id="e_cat" onchange="expCatChanged()">${EXP_CATS.map(c => `<option ${c[0] === e.category ? 'selected' : ''}>${esc(c[0])}</option>`).join('')}</select></div>
    <div class="field" id="e_jobwrap"><label>Which job</label><select id="e_job"><option value="">Not for one job (running the business)</option>${jobs.map(j => `<option value="${j.id}" ${j.id === e.jobId ? 'selected' : ''}>${esc(j.client)}${j.rooms ? ' · ' + esc(j.rooms) : ''}</option>`).join('')}</select></div>
    <div class="row2">
      <div class="field"><label>Paid to (supplier or person)</label><input id="e_payee" value="${esc(e.payee)}" placeholder="e.g. WHY Furniture"></div>
      <div class="field"><label>Paid from</label><select id="e_account">${ACCOUNTS.map(a => `<option ${a === (e.account || 'Bank') ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
    </div>
    ${openDebts().length || e.debtId ? `<div class="field"><label>This pays off money I owe</label><select id="e_debt"><option value="">No</option>${DB.debts.filter(d => debtLeft(d) > 0 || d.id === e.debtId).map(d => `<option value="${d.id}" ${d.id === e.debtId ? 'selected' : ''}>${esc(d.who)} · ${money(debtLeft(d))} left</option>`).join('')}</select></div>` : ''}
    ${vatOn() ? `<label style="display:flex;gap:10px;align-items:center;font-size:13.5px;color:var(--txt2);margin:2px 0 14px"><input id="e_vat" type="checkbox" ${e.vat ? 'checked' : ''} style="width:20px;height:20px"> The receipt is a VAT tax invoice (${vatRate()}% VAT included)</label>` : ''}
    <div class="field"><label>Receipt photos</label>
      <div id="e_photos" style="display:flex;gap:8px;flex-wrap:wrap"></div>
      <button class="btn ghost" type="button" onclick="document.getElementById('e_file').click()">${svg('upload').replace('<svg', '<svg style="width:16px;height:16px;vertical-align:-3px"')} Take or choose a receipt photo</button>
      <input type="file" id="e_file" accept="image/*,application/pdf" multiple style="display:none" onchange="expAddPhotos(this.files)">
    </div>
    <div class="field" id="e_nrwrap"><label>No receipt? Say why</label><input id="e_noreceipt" value="${esc(e.noReceipt)}" placeholder="e.g. Casual labour paid cash, signed note lost"></div>
    <div class="field"><label>Note</label><input id="e_note" value="${esc(e.note)}" placeholder="e.g. 6 sheets white gloss 18 mm"></div>
    <button class="btn" id="e_save" onclick="saveExpense('${id || ''}')">Save spending</button>
    <button class="btn ghost" onclick="${id ? `openExpense('${id}')` : 'closeSheet()'}">Cancel</button>`);
  expCatChanged(); expDrawPhotos();
}
function expCatChanged(){
  const t = catType(val('e_cat')), w = document.getElementById('e_jobwrap');
  if (w) w.style.display = NOT_JOB_TYPES.includes(t) ? 'none' : '';
}
async function expAddPhotos(files){
  for (const f of Array.from(files || [])){
    try{ EXP_PHOTOS.push(await Receipts.add(f)); }catch(err){ toast(err.message || 'Could not add that photo'); }
  }
  expDrawPhotos();
}
async function expDrawPhotos(){
  const box = document.getElementById('e_photos'); if (!box) return;
  box.innerHTML = EXP_PHOTOS.map((r, i) => `<div style="position:relative;width:74px;height:74px;border-radius:10px;overflow:hidden;border:1px solid var(--line);background:var(--card2);display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--txt3)" id="ph_${r.id}">${r.type === 'application/pdf' ? 'PDF' : '…'}
    <button onclick="EXP_PHOTOS.splice(${i},1);expDrawPhotos()" style="position:absolute;top:2px;right:2px;width:22px;height:22px;border-radius:50%;border:none;background:rgba(0,0,0,.7);color:#fff;cursor:pointer">&times;</button></div>`).join('');
  const nr = document.getElementById('e_nrwrap'); if (nr) nr.style.display = EXP_PHOTOS.length ? 'none' : '';
  for (const r of EXP_PHOTOS){
    if (r.type === 'application/pdf') continue;
    const u = await Receipts.url(r).catch(() => '');
    const el = document.getElementById('ph_' + r.id);
    if (el && u){ const img = document.createElement('img'); img.src = u; img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover'; el.prepend(img); }
  }
}
function saveExpense(id){
  const amount = num(val('e_amount')); if (!(amount > 0)){ toast('Please enter the amount'); return; }
  const category = val('e_cat'), t = catType(category);
  const date0 = val('e_date') || isoToday();
  if (t === 'big' && !inBigWindow(date0) && !confirm(`Your rule: big purchases only in ${bigMonths().map(m => MONTH_NAMES[m - 1]).join(' and ')}.\n\nRecord this ${money(amount)} purchase anyway?`)) return;
  const noReceipt = EXP_PHOTOS.length ? '' : val('e_noreceipt');
  const e = id ? byId(DB.expenses, id) : { id: uid(), created: new Date().toISOString() };
  const removed = (e.receipts || []).filter(r => !EXP_PHOTOS.some(x => x.id === r.id));
  Object.assign(e, { amount, date: date0, category, jobId: NOT_JOB_TYPES.includes(t) ? '' : val('e_job'),
    payee: val('e_payee'), account: val('e_account') || 'Bank', debtId: document.getElementById('e_debt') ? val('e_debt') : (e.debtId || ''),
    vat: !!(document.getElementById('e_vat') && document.getElementById('e_vat').checked), receipts: EXP_PHOTOS.slice(), noReceipt, note: val('e_note') });
  if (!id) DB.expenses.push(e);
  removed.forEach(r => Receipts.remove(r));
  save(); render();
  const tc = num(S().truckCap), ts = t === 'truck' ? truckSpent(monthKey(e.date)) : 0;
  if (t === 'truck' && tc && ts > tc) toast(`Saved. Truck servicing is ${money(r2(ts - tc))} over this month's limit.`);
  else if (!EXP_PHOTOS.length && !noReceipt) toast('Saved. Add the receipt photo when you can.');
  else toast('Spending saved');
  if (e.jobId && current === 'jobs') openJobCosts(e.jobId); else openExpense(e.id);
  uploadReceiptsSoon();
}
async function openExpense(id){
  const e = byId(DB.expenses, id); if (!e) return;
  const j = e.jobId ? byId(DB.jobs, e.jobId) : null, d = e.debtId ? byId(DB.debts, e.debtId) : null;
  openSheet(`<h3>${money(e.amount)}</h3><div class="ssub">${esc(e.payee || e.category)} · ${fmtDate(e.date)}</div>
    ${line('What for', esc(e.category))}
    ${line('Job', j ? `<span class="gold" style="cursor:pointer" onclick="openJobCosts('${j.id}')">${esc(j.client)}</span>` : 'Running the business')}
    ${line('Paid from', esc(e.account || 'Bank'))}
    ${vatOn() ? line('VAT tax invoice', e.vat ? 'Yes · VAT ' + money(r2(vatPart(e.amount, true))) : 'No') : ''}
    ${d ? line('Pays off', esc(d.who)) : ''}
    ${e.note ? `<div class="block"><b>Note</b>${esc(e.note)}</div>` : ''}
    ${(e.receipts || []).length ? `<div class="block"><b>Receipt</b><div id="x_photos" style="display:flex;flex-direction:column;gap:8px;margin-top:6px"></div></div>`
      : e.noReceipt ? `<div class="block"><b>No receipt</b>${esc(e.noReceipt)}</div>` : `<div class="block" style="border-color:var(--amber)"><b style="color:var(--amber)">No receipt yet</b>Tap Edit to add a photo.</div>`}
    <button class="btn" onclick="openExpenseForm('${id}')">Edit</button>
    <button class="btn danger" onclick="deleteExpense('${id}')">Delete this spending</button>`);
  const box = document.getElementById('x_photos'); if (!box) return;
  for (const r of e.receipts){
    const u = await Receipts.url(r).catch(() => '');
    const el = document.createElement('div');
    if (!u) el.innerHTML = `<div style="font-size:12.5px;color:var(--txt3)">${r.path ? 'Connect to the internet and sign in to see this photo.' : 'This photo is still on the device that took it. It goes online when that device next syncs.'}</div>`;
    else if (r.type === 'application/pdf') el.innerHTML = `<a href="${u}" target="_blank" rel="noopener" class="gold">Open the PDF receipt</a>`;
    else el.innerHTML = `<a href="${u}" target="_blank" rel="noopener"><img src="${u}" style="width:100%;border-radius:10px;border:1px solid var(--line)"></a>`;
    box.appendChild(el);
  }
}
function deleteExpense(id){
  const e = byId(DB.expenses, id); if (!e || !confirm(`Delete this ${money(e.amount)} spending and its receipt photos?`)) return;
  (e.receipts || []).forEach(r => Receipts.remove(r));
  DB.expenses = DB.expenses.filter(x => x.id !== id); forget(id); save(); closeSheet(); render(); toast('Deleted');
}
let _upT = null;
function uploadReceiptsSoon(){ clearTimeout(_upT); _upT = setTimeout(async () => { if (await Receipts.uploadPending(DB.expenses)){ save(); } }, 2500); }

/* ── Moving money between accounts (for example to Savings) ── */
function openTransferForm(preset){
  preset = preset || {};
  openSheet(`<h3>Move money</h3><div class="ssub">Between your own accounts. It is not spending.</div>
    <div class="row2">
      <div class="field"><label>From</label><select id="t_from">${ACCOUNTS.map(a => `<option ${a === (preset.from || 'Bank') ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
      <div class="field"><label>To</label><select id="t_to">${ACCOUNTS.map(a => `<option ${a === (preset.to || 'Savings') ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
    </div>
    <div class="row2">
      <div class="field"><label>Amount (${CUR})</label><input id="t_amount" type="number" inputmode="decimal" step="0.01" value="${preset.amount ? r2(preset.amount) : ''}"></div>
      <div class="field"><label>Date</label><input id="t_date" type="date" value="${isoToday()}"></div>
    </div>
    <div class="field"><label>Note</label><input id="t_note" placeholder="e.g. Banked the cash"></div>
    <button class="btn" onclick="saveTransfer()">Save</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>`);
}
function saveTransfer(){
  const amount = num(val('t_amount')), from = val('t_from'), to = val('t_to');
  if (!(amount > 0)){ toast('Please enter the amount'); return; }
  if (from === to){ toast('Choose two different accounts'); return; }
  DB.transfers.push({ id: uid(), from, to, amount, date: val('t_date') || isoToday(), note: val('t_note') });
  save(); closeSheet(); render(); toast(to === 'Savings' ? 'Moved to savings. Well done.' : 'Saved');
}

/* ── Job costs ── */
function jobCostRow(j){
  const plan = jobPlanTotal(j), spent = jobSpent(j), price = num(j.quoteValue);
  const profit = price ? r2(exVat(price, true) - jobSpentEx(j)) : null;
  const over = plan && spent > plan;
  return `<div class="item" onclick="openJobCosts('${j.id}')"><div class="ava">${esc(initials(j.client))}</div>
    <div class="body"><div class="t">${esc(j.client)}</div><div class="s ${over ? 'warn' : ''}">Spent ${money(spent)}${plan ? ' of ' + money(plan) + ' planned' : ' · no plan yet'}${over ? ' · over plan' : ''}</div></div>
    <div class="right">${profit !== null ? `<div class="amt" style="color:${profit < 0 ? 'var(--red)' : 'var(--green)'}">${money(profit)}</div><div style="font-size:11px;color:var(--txt3)">profit so far</div>` : stageBadge(j.stage)}</div></div>`;
}
function moneyJobs(){
  const jobs = DB.jobs.filter(j => ACTIVE_JOB_STAGES.includes(j.stage) || j.stage === 'Balance paid' || jobExpenses(j).length);
  const active = jobs.filter(j => !CLOSED_STAGES.includes(j.stage)), done = jobs.filter(j => CLOSED_STAGES.includes(j.stage));
  return `<div class="panel" style="margin-bottom:6px">Each job compares what the client pays with what you planned to spend (from your quotation or BOQ) and what you actually spent, receipt by receipt. Profit is worked out before VAT.</div>
    <div class="sec"><h3>Jobs in progress</h3></div>
    <div class="list">${active.length ? active.map(jobCostRow).join('') : emptyState('No jobs in progress', 'Jobs show here from Contract agreed onwards')}</div>
    ${done.length ? `<div class="sec"><h3>Finished jobs</h3></div><div class="list">${done.map(jobCostRow).join('')}</div>` : ''}`;
}
function openJobCosts(id){
  const j = byId(DB.jobs, id); if (!j) return;
  const exps = jobExpenses(j).sort((a, b) => b.date.localeCompare(a.date));
  const plan = jobPlanTotal(j), spent = jobSpent(j), price = num(j.quoteValue);
  const priceEx = exVat(price, true), spentEx = jobSpentEx(j);
  const planProfit = price && plan ? r2(priceEx - exVat(plan, true)) : null;
  const profit = price ? r2(priceEx - spentEx) : null;
  const rc = exps.filter(e => (e.receipts || []).length).length;
  const byCat = {}; exps.forEach(e => { const g = planGroup(e); byCat[g] = (byCat[g] || 0) + num(e.amount); });
  const cats = PLAN_CATS.filter(c => num((j.plan || {})[c]) || byCat[c]);
  openSheet(`<h3>${esc(j.client)}</h3><div class="ssub">Job costing · ${esc(j.rooms || '')}${j.ref ? ' · ' + esc(j.ref) : ''}</div>
    ${line('Contract price (what the client pays)', price ? money(price) : '—', { style: 'color:var(--gold)' })}
    ${vatOn() && price ? line('&nbsp;&nbsp;before VAT', money(r2(priceEx))) : ''}
    ${line('Paid by the client so far', money(j.paid))}
    ${line('Planned cost', plan ? money(plan) : 'Not set')}
    ${line('Actually spent', money(spent), { style: plan && spent > plan ? 'color:var(--red)' : '' })}
    ${plan ? line('Still to spend (plan − spent)', money(jobStillNeeded(j))) : ''}
    ${planProfit !== null ? line('Planned profit', money(planProfit) + (priceEx ? ` · ${pct(planProfit, priceEx)}%` : '')) : ''}
    ${profit !== null ? line('Profit so far', money(profit) + (priceEx ? ` · ${pct(profit, priceEx)}%` : ''), { b: 1, style: `color:${profit < 0 ? 'var(--red)' : 'var(--green)'};font-size:16px` }) : ''}
    ${line('Receipts', exps.length ? `${rc} of ${exps.length} have a photo` : '—', { style: exps.length && rc < exps.length ? 'color:var(--amber)' : '' })}
    ${cats.length ? `<div class="block"><b>Planned against spent</b>${cats.map(c => { const p = num((j.plan || {})[c]), s = byCat[c] || 0; return `${c}: ${money(s)} of ${p ? money(p) : '—'}${p && s > p ? '  ⚠ over by ' + money(r2(s - p)) : ''}`; }).join('\n')}</div>` : ''}
    <button class="btn" onclick="openExpenseForm('', {jobId:'${id}'})">Add spending for this job</button>
    <button class="btn ghost" onclick="openPlanForm('${id}')">${plan ? 'Change the planned costs' : 'Type the planned costs from the quote'}</button>
    ${exps.length ? `<div class="sec" style="padding:16px 0 8px"><h3>Spending on this job</h3></div><div class="list" style="padding:0">${exps.map(expenseRow).join('')}</div>` : ''}
    <button class="btn ghost" onclick="openJob('${id}')">Back to the job</button>`);
}
function openPlanForm(id){
  const j = byId(DB.jobs, id); if (!j) return;
  const p = j.plan || {};
  openSheet(`<h3>Planned costs</h3><div class="ssub">${esc(j.client)} · what you expect to pay, from your quotation or BOQ</div>
    ${PLAN_CATS.map((c, i) => `<div class="field"><label>${esc(c)} (${CUR})</label><input id="pl_${i}" type="number" inputmode="decimal" step="0.01" value="${esc(p[c] || '')}" oninput="planTotal()"></div>`).join('')}
    <div class="drow"><span class="k"><b>Total planned cost</b></span><span class="v gold" id="pl_total">${money(jobPlanTotal(j))}</span></div>
    ${num(j.quoteValue) ? `<div class="ssub" style="margin-top:6px">Contract price ${money(j.quoteValue)}</div>` : ''}
    <button class="btn" onclick="savePlan('${id}')">Save</button><button class="btn ghost" onclick="openJobCosts('${id}')">Cancel</button>`);
}
function planTotal(){ const t = PLAN_CATS.reduce((s, c, i) => s + num(val('pl_' + i)), 0); const el = document.getElementById('pl_total'); if (el) el.textContent = money(t); }
function savePlan(id){
  const j = byId(DB.jobs, id); if (!j) return;
  j.plan = {}; PLAN_CATS.forEach((c, i) => { const v = num(val('pl_' + i)); if (v) j.plan[c] = v; });
  save(); openJobCosts(id); render(); toast('Planned costs saved');
}

/* ── Cash flow ── */
function moneyCash(){
  const f = forecast(), months = monthsSoFar();
  let closing = num(SPEND_ACCOUNTS.reduce((s, a) => s + num((S().opening || {})[a]), 0));
  const rows = months.map(k => {
    const [a, b] = monthRange(k);
    const ins = DB.payments.filter(p => p.date >= a && p.date <= b && inBooks(p.date)).reduce((s, p) => s + num(p.amount), 0);
    const outs = DB.expenses.filter(e => e.date >= a && e.date <= b && inBooks(e.date)).reduce((s, e) => s + num(e.amount), 0);
    const sav = DB.transfers.filter(t => t.date >= a && t.date <= b && inBooks(t.date)).reduce((s, t) => s + (t.to === 'Savings' ? num(t.amount) : 0) - (t.from === 'Savings' ? num(t.amount) : 0), 0);
    closing = r2(closing + ins - outs - sav);
    return { k, ins, outs, sav, closing };
  });
  const lowBad = f.low && f.low.close < 0;
  return `
  <div class="pipe" style="margin-top:6px">
    <div class="l" style="margin:0 0 6px">Lowest point in the next 8 weeks</div>
    <div class="v" style="color:${lowBad ? 'var(--red)' : 'var(--gold)'}">${lowBad ? '− ' : ''}${money(Math.abs(f.low.close))}</div>
    <div class="l">${lowBad ? `In the week of ${fmtDate(f.low.A)} you would be short, unless more money comes in or spending moves.` : `In the week of ${fmtDate(f.low.A)}. You stay above zero if the expected money comes in.`}
    Starts from your free cash of ${money(f.free)} (cash less VAT owed, money to finish jobs and savings due).</div>
  </div>
  <div class="sec"><h3>Next 8 weeks</h3></div>
  <div class="list">${f.weeks.map((w, i) => `<div class="item" onclick="openWeek(${i})"><div class="ava" style="font-size:13px">W${i + 1}</div>
    <div class="body"><div class="t">${fmtDate(w.A)} to ${fmtDate(w.B)}</div><div class="s">In ${money(w.tin)} · out ${money(w.tout)}</div></div>
    <div class="right"><div class="amt" style="color:${w.close < 0 ? 'var(--red)' : 'var(--txt)'}">${money(w.close)}</div><div style="font-size:11px;color:var(--txt3)">left at week end</div></div></div>`).join('')}</div>
  <div class="two-col">
  <div>
    <div class="sec"><h3>Money you owe</h3><button class="act" onclick="openDebtForm()">Add</button></div>
    <div class="list">${DB.debts.length ? DB.debts.map(d => { const left = debtLeft(d), x = debtNext(d); return `<div class="item" onclick="openDebt('${d.id}')"><div class="ava">${svg('cash')}</div>
      <div class="body"><div class="t">${esc(d.who)}</div><div class="s ${x && x.late ? 'warn' : ''}">${left > 0 ? (x ? (x.late ? '⚠ ' + money(x.amount) + ' was due ' : 'next ' + money(x.amount) + ' on ') + fmtDate(x.date) : 'no due date') : 'paid off'}${num(d.monthly) ? ' · ' + money(d.monthly) + ' a month' : ''}</div></div>
      <div class="right"><div class="amt" style="color:${left > 0 ? 'var(--red)' : 'var(--green)'}">${money(left)}</div></div></div>`; }).join('') : emptyState('You owe nothing here', 'Add supplier credit, loans or money borrowed')}</div>
  </div>
  <div>
    <div class="sec"><h3>Regular monthly costs</h3><button class="act" onclick="openBillForm()">Add</button></div>
    <div class="list">
      ${DB.staff.length ? `<div class="item" onclick="go('team')"><div class="ava">${svg('users')}</div><div class="body"><div class="t">Salaries</div><div class="s">${DB.staff.length} staff · on the ${S().payrollDay || 25}th</div></div><div class="right"><div class="amt" style="color:var(--txt)">${money(staffMonthly())}</div></div></div>` : ''}
      ${DB.bills.map(b => `<div class="item" onclick="openBill('${b.id}')"><div class="ava">${svg('file')}</div><div class="body"><div class="t">${esc(b.name)}</div><div class="s">day ${esc(b.day)} of the month · ${esc(b.account || 'Bank')}</div></div><div class="right"><div class="amt" style="color:var(--txt)">${money(b.amount)}</div></div></div>`).join('')}
      ${!DB.staff.length && !DB.bills.length ? emptyState('None yet', 'Add rent, power, data and other monthly costs') : ''}
      ${debtMonthlyNow() ? `<div class="item" onclick="filters.money='Cash flow';render()"><div class="ava">${svg('cash')}</div><div class="body"><div class="t">Debt repayments</div><div class="s">${openDebts().filter(d => num(d.monthly)).length} debt(s) paid monthly</div></div><div class="right"><div class="amt" style="color:var(--txt)">${money(debtMonthlyNow())}</div></div></div>` : ''}
      ${num(S().truckCap) ? `<div class="item" onclick="go('settings')"><div class="ava">${svg('cash')}</div><div class="body"><div class="t">Truck servicing limit</div><div class="s">${money(truckSpent(monthKey(isoToday())))} used this month</div></div><div class="right"><div class="amt" style="color:var(--txt)">${money(S().truckCap)}</div></div></div>` : ''}
      <div class="panel">Fixed costs each month: <b>${money(fixedMonthly())}</b></div>
    </div>
  </div></div>
  ${rows.length ? `<div class="sec"><h3>Month by month</h3></div>
  <div class="list">${rows.slice().reverse().map(r => `<div class="item" style="cursor:default"><div class="body"><div class="t">${monthName(r.k)}</div><div class="s">In ${money(r.ins)} · out ${money(r.outs)}${r.sav ? ' · to savings ' + money(r.sav) : ''}</div></div>
    <div class="right"><div class="amt" style="color:${r.ins - r.outs < 0 ? 'var(--red)' : 'var(--green)'}">${r.ins - r.outs < 0 ? '− ' : '+ '}${money(Math.abs(r2(r.ins - r.outs)))}</div><div style="font-size:11px;color:var(--txt3)">cash ${money(r.closing)}</div></div></div>`).join('')}</div>` : ''}`;
}
function openWeek(i){
  const w = forecast().weeks[i]; if (!w) return;
  openSheet(`<h3>${fmtDate(w.A)} to ${fmtDate(w.B)}</h3><div class="ssub">Week ${i + 1} of the look ahead</div>
    <div class="block"><b>Expected in</b>${w.ins.length ? w.ins.map(x => `${esc(x.what)} · ${money(x.amount)}`).join('\n') : 'Nothing with a due date this week'}</div>
    <div class="block"><b>Has to go out</b>${w.outs.length ? w.outs.map(x => `${esc(x.what)} · ${money(x.amount)}`).join('\n') : 'Nothing fixed this week'}</div>
    ${line('Left at the end of the week', money(w.close), { b: 1, style: w.close < 0 ? 'color:var(--red)' : '' })}
    <div class="ssub" style="margin-top:8px">Money in only counts when a job has a balance due date. Set due dates on jobs so this look ahead is right.</div>
    <button class="btn ghost" onclick="closeSheet()">Close</button>`);
}

/* ── Money you owe ── */
function openDebtForm(id){
  const d = id ? byId(DB.debts, id) : { who: '', what: '', amount: '', due: '', monthly: '', start: booksStart().slice(0, 7), months: '', day: 1 };
  openSheet(`<h3>${id ? 'Edit' : 'Money you owe'}</h3><div class="ssub">Supplier credit, a loan, money borrowed</div>
    <div class="field"><label>Who you owe</label><input id="d_who" value="${esc(d.who)}" placeholder="e.g. Board supplier"></div>
    <div class="field"><label>What for</label><input id="d_what" value="${esc(d.what)}"></div>
    <div class="block"><b>Paid monthly</b>Fill these for a debt paid in equal monthly amounts. Leave them empty for one payment on a due date.</div>
    <div class="row2">
      <div class="field"><label>Each month (${CUR})</label><input id="d_monthly" type="number" inputmode="decimal" step="0.01" value="${esc(d.monthly || '')}" oninput="debtTotal()"></div>
      <div class="field"><label>For how many months</label><input id="d_months" type="number" inputmode="numeric" value="${esc(d.months || '')}" oninput="debtTotal()"></div>
    </div>
    <div class="row2">
      <div class="field"><label>First payment month</label><input id="d_start" type="month" value="${esc(d.start || '')}"></div>
      <div class="field"><label>Day of the month</label><input id="d_day" type="number" min="1" max="31" value="${esc(d.day || 1)}"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Total owed (${CUR})</label><input id="d_amount" type="number" inputmode="decimal" step="0.01" value="${esc(d.amount)}"></div>
      <div class="field"><label>Or one due date</label><input id="d_due" type="date" value="${esc(d.due || '')}"></div>
    </div>
    <button class="btn" onclick="saveDebt('${id || ''}')">Save</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>`);
}
function debtTotal(){ const m = num(val('d_monthly')), n = num(val('d_months')); if (m && n) document.getElementById('d_amount').value = r2(m * n); }
function saveDebt(id){
  const who = val('d_who'), monthly = num(val('d_monthly')), months = Math.round(num(val('d_months')));
  let amount = num(val('d_amount')); if (!amount && monthly && months) amount = r2(monthly * months);
  if (!who || !(amount > 0)){ toast('Please enter who and how much'); return; }
  if (monthly && !val('d_start')){ toast('Please choose the first payment month'); return; }
  const d = id ? byId(DB.debts, id) : { id: uid(), created: isoToday() };
  Object.assign(d, { who, what: val('d_what'), amount, due: monthly ? '' : val('d_due'), monthly: monthly || '', months: monthly ? (months || Math.ceil(amount / monthly)) : '',
    start: monthly ? val('d_start') : '', day: Math.min(31, Math.max(1, +val('d_day') || 1)) });
  if (!id) DB.debts.push(d);
  save(); openDebt(d.id); render(); toast('Saved');
}
function openDebt(id){
  const d = byId(DB.debts, id); if (!d) return;
  const pays = DB.expenses.filter(e => e.debtId === id).sort((a, b) => b.date.localeCompare(a.date));
  openSheet(`<h3>${esc(d.who)}</h3><div class="ssub">${esc(d.what || 'Money you owe')}</div>
    ${line('Owed', money(d.amount))}${line('Paid off', money(debtPaid(d)))}${line('Still owed', money(debtLeft(d)), { b: 1, style: debtLeft(d) > 0 ? 'color:var(--red)' : 'color:var(--green)' })}
    ${num(d.monthly) ? line('Each month', `${money(d.monthly)} on day ${esc(d.day || 1)}, ${esc(d.months)} months from ${esc(monthName(d.start))}`) : line('Due', d.due ? fmtDate(d.due) : '—')}
    ${(() => { const x = debtNext(d); return x ? line('Next payment', `${money(x.amount)} · ${x.late ? 'was due ' : ''}${fmtDate(x.date)}`, { style: x.late ? 'color:var(--red)' : '' }) : ''; })()}
    ${pays.length ? `<div class="block"><b>Payments</b>${pays.map(e => `${fmtDate(e.date)} · ${money(e.amount)}`).join('\n')}</div>` : ''}
    ${debtLeft(d) > 0 ? `<button class="btn" onclick="openExpenseForm('', {category:'Loan or debt repayment', payee:${esc(JSON.stringify(d.who))}, debtId:'${id}', amount:${(debtNext(d) || { amount: debtLeft(d) }).amount}})">Record a payment to ${esc(d.who)}</button>` : ''}
    <button class="btn ghost" onclick="openDebtForm('${id}')">Edit</button>
    <button class="btn danger" onclick="deleteDebt('${id}')">Delete</button>`);
}
function deleteDebt(id){ if (!confirm('Delete this record of money you owe? Payments you recorded stay in Spending.')) return; DB.debts = DB.debts.filter(x => x.id !== id); forget(id); save(); closeSheet(); render(); }

/* ── Regular monthly costs ── */
function openBillForm(id){
  const b = id ? byId(DB.bills, id) : { name: '', amount: '', day: 1, account: 'Bank', category: 'Rent' };
  const runCats = EXP_CATS.filter(c => c[1] === 'run' && c[0] !== 'Salaries');
  openSheet(`<h3>${id ? 'Edit monthly cost' : 'Regular monthly cost'}</h3><div class="ssub">Counted in the look ahead and in safe to spend</div>
    <div class="field"><label>Name</label><input id="b_name" value="${esc(b.name)}" placeholder="e.g. Workshop rent"></div>
    <div class="row2">
      <div class="field"><label>Amount each month (${CUR})</label><input id="b_amount" type="number" inputmode="decimal" step="0.01" value="${esc(b.amount)}"></div>
      <div class="field"><label>Day of the month</label><input id="b_day" type="number" min="1" max="31" value="${esc(b.day)}"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Type</label><select id="b_cat">${runCats.map(c => `<option ${c[0] === b.category ? 'selected' : ''}>${esc(c[0])}</option>`).join('')}<option ${b.category === 'Loan or debt repayment' ? 'selected' : ''}>Loan or debt repayment</option></select></div>
      <div class="field"><label>Paid from</label><select id="b_account">${SPEND_ACCOUNTS.map(a => `<option ${a === b.account ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
    </div>
    <button class="btn" onclick="saveBill('${id || ''}')">Save</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>`);
}
function saveBill(id){
  const name = val('b_name'), amount = num(val('b_amount'));
  if (!name || !(amount > 0)){ toast('Please enter the name and amount'); return; }
  const b = id ? byId(DB.bills, id) : { id: uid() };
  Object.assign(b, { name, amount, day: Math.min(31, Math.max(1, +val('b_day') || 1)), category: val('b_cat'), account: val('b_account') });
  if (!id) DB.bills.push(b);
  save(); closeSheet(); render(); toast('Saved');
}
function openBill(id){
  const b = byId(DB.bills, id); if (!b) return;
  openSheet(`<h3>${esc(b.name)}</h3><div class="ssub">${money(b.amount)} on day ${esc(b.day)} of each month</div>
    <button class="btn" onclick="openExpenseForm('', {category:${esc(JSON.stringify(b.category || 'Other running cost'))}, payee:${esc(JSON.stringify(b.name))}, amount:${num(b.amount)}, account:'${esc(b.account || 'Bank')}'})">Record that I paid it</button>
    <button class="btn ghost" onclick="openBillForm('${id}')">Edit</button>
    <button class="btn danger" onclick="if(confirm('Remove this monthly cost?')){DB.bills=DB.bills.filter(x=>x.id!=='${id}');forget('${id}');save();closeSheet();render();}">Remove</button>`);
}

/* ── Profit and loss ── */
function moneyPL(){
  const t = today(), p = filters.plp || 'This month';
  let from, to = isoToday();
  if (p === 'This month') from = toISO(new Date(t.getFullYear(), t.getMonth(), 1));
  else if (p === 'Last month'){ from = toISO(new Date(t.getFullYear(), t.getMonth() - 1, 1)); to = toISO(new Date(t.getFullYear(), t.getMonth(), 0)); }
  else from = booksStart();
  if (from < booksStart()) from = booksStart();
  const r = profitLoss(from, to);
  const months = monthsSoFar();
  const rowsCat = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => line('&nbsp;&nbsp;' + esc(k), money(r2(v)))).join('');
  return `
  <div class="chips">${['This month', 'Last month', 'Since the books started'].map(c => `<span class="chip ${c === p ? 'on' : ''}" onclick="filters.plp='${c}';render()">${c}</span>`).join('')}</div>
  <div class="panel" id="report">
    <div style="text-align:center;font-size:10px;letter-spacing:1.4px;color:var(--txt3)">AFRICAN LOYALTIES · ZAFRIQ INTERIOR CABINETS</div>
    <h3 style="font-family:var(--serif);font-size:21px;text-align:center;color:var(--txt);margin-top:4px">Profit and loss</h3>
    <div style="text-align:center;font-size:12.5px;margin-bottom:8px">${fmtDate(from)} to ${fmtDate(to)} · money in and out (cash basis)${vatOn() ? ' · before VAT' : ''}</div>
    ${line('Sales (money received from clients)', money(r.sales), { b: 1 })}
    ${line('Less job costs', '− ' + money(r.jc), { b: 1 })}${rowsCat(r.jobCosts)}
    ${line('Gross profit', money(r.gross) + (r.sales ? ` · ${pct(r.gross, r.sales)}%` : ''), { b: 1, style: 'color:var(--gold)' })}
    ${line('Less running costs', '− ' + money(r.rc), { b: 1 })}${rowsCat(r.run)}
    ${line('Net profit', money(r.net) + (r.sales ? ` · ${pct(r.net, r.sales)}%` : ''), { b: 1, style: `color:${r.net < 0 ? 'var(--red)' : 'var(--green)'};font-size:17px` })}
    <div style="margin-top:14px;font-size:11.5px;letter-spacing:.8px;text-transform:uppercase;color:var(--txt3)">Money out that is not a cost</div>
    ${Object.keys(r.notCost).length ? rowsCat(r.notCost) : line('&nbsp;&nbsp;None', '—')}
    ${line('&nbsp;&nbsp;Moved to savings', money(r.moved))}
    ${r.missing ? `<div style="margin-top:10px;color:var(--amber);font-size:12.5px">${r.missing} of ${r.count} spending item(s) in this period have no receipt.</div>` : ''}
  </div>
  <button class="btn ghost" style="margin:10px 18px 0;width:calc(100% - 36px)" onclick="printReport()">Print or save as PDF</button>
  ${months.length > 1 ? `<div class="sec"><h3>Profit month by month</h3></div>
  <div class="list">${months.slice().reverse().map(k => { const [a, b] = monthRange(k), m = profitLoss(a, b); return `<div class="item" style="cursor:default"><div class="body"><div class="t">${monthName(k)}</div><div class="s">Sales ${money(m.sales)} · costs ${money(r2(m.jc + m.rc))}</div></div>
    <div class="right"><div class="amt" style="color:${m.net < 0 ? 'var(--red)' : 'var(--green)'}">${money(m.net)}</div></div></div>`; }).join('')}</div>` : ''}
  <div class="footer">Sales count when the client's money arrives, and costs when you pay them. A big deposit can make one month look rich and the next poor; the job costs tab shows each job's true profit.</div>`;
}
function printReport(){ document.body.classList.add('print-report'); window.print(); setTimeout(() => document.body.classList.remove('print-report'), 500); }

/* ── Savings ── */
function moneySavings(){
  const sav = accountBalance('Savings'), due = savingsDue(), steps = savingsSteps();
  const cur = steps.find(x => x.amount > sav) || steps[steps.length - 1];
  const final = savingsGoalFinal(), wCur = cur.amount ? Math.min(100, pct(sav, cur.amount)) : 0, wAll = final ? Math.min(100, pct(sav, final)) : 0;
  const plans = plannedBig(), win = bigMonths().map(m => MONTH_NAMES[m - 1]).join(' and ');
  const t = today(), nextWin = (() => { for (let i = 0; i < 13; i++){ const d = new Date(t.getFullYear(), t.getMonth() + i, 1); if (bigMonths().includes(d.getMonth() + 1)) return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; } return ''; })();
  const nextPlans = plans.filter(p => p.month === nextWin), nextTotal = nextPlans.reduce((x, p) => x + num(p.amount), 0);
  return `
  <div class="pipe" style="margin-top:6px">
    <div class="l" style="margin:0 0 6px">Savings</div>
    <div class="v">${money(sav)}</div>
    <div class="l">${sav >= final ? 'Final goal reached.' : `Now working on: <b style="color:var(--txt)">${esc(cur.name)}</b>, ${money(cur.amount)}`}</div>
    <div class="bar"><div style="width:${wCur}%;background:var(--green)"></div></div>
    <div class="legend">${steps.map(x => `<span><i style="background:${sav >= x.amount ? 'var(--green)' : 'var(--line2)'}"></i>${esc(x.name)} · ${money(x.amount)}</span>`).join('')}</div>
    <div class="l" style="margin-top:8px">${wAll}% of the final goal of ${money(final)}</div>
  </div>
  ${due >= 1 ? `<div class="note" style="margin-top:10px">${svg('cash')}<div><b>Move ${money(due)} to savings.</b> ${saveRest() ? `That is what's left after VAT, money to finish jobs, the next 30 days of salaries, bills, debt payments and truck servicing${num(S().floatAmount) ? `, and ${money(S().floatAmount)} kept as working cash` : ''}.` : `Your rule is ${num(S().savePct)}% of every client payment before VAT.`} Move it in the bank first, then record it here.
    <button class="btn" style="margin-top:10px" onclick="openTransferForm({from:'Bank',to:'Savings',amount:${due}})">I moved it</button></div></div>` : `<div class="panel" style="margin-top:10px">${saveRest() ? 'Nothing is left over to save right now: every kwacha is needed for costs, debts, VAT or jobs.' : 'Savings are up to date with your rule.'}</div>`}
  <div class="sec"><h3>Big purchases: ${esc(win)} only</h3><button class="act" onclick="openPlanBigForm()">Add</button></div>
  <div class="list">${plans.length ? plans.map(p => `<div class="item" onclick="openPlanBigForm('${p.id}')"><div class="ava">${svg('calendar')}</div>
      <div class="body"><div class="t">${esc(p.name)}</div><div class="s">${esc(monthName(p.month))}</div></div><div class="right"><div class="amt">${money(p.amount)}</div></div></div>`).join('')
    : emptyState('No big purchases planned', 'Machines, vehicles and investments wait for the window')}
    ${nextPlans.length ? `<div class="panel">${esc(monthName(nextWin))}: ${money(nextTotal)} planned, ${sav >= nextTotal ? 'covered by your savings.' : `${money(r2(nextTotal - sav))} more than your savings now.`}</div>` : ''}
  </div>
  <div class="sec"><h3>Your cash rules</h3></div>
  <div class="panel">
    <b>1. The job's money stays with the job.</b> When a deposit comes in, the planned cost of that job is not yours to spend. Safe to spend already holds it back.<br><br>
    <b>2. VAT is ZRA's money.</b> ${vatOn() ? `${vatRate()}% VAT is inside every payment. VAT you owe now: <b>${money(Math.max(0, vatOwed()))}</b>.` : 'VAT is switched off in Settings.'}<br><br>
    <b>3. Costs and debts come before savings.</b> Salaries, bills and debt payments for the next 30 days are held back first${debtMonthlyNow() ? `: debt payments are ${money(debtMonthlyNow())} a month now` : ''}.<br><br>
    <b>4. Save ${saveRest() ? "everything that's left" : num(S().savePct) + '% of every client payment'}.</b> Move it the day it shows here, until you reach ${money(final)}.<br><br>
    <b>5. Big spending waits for ${esc(win)}.</b> Machines, vehicles and investments are paid from savings in the window, never from job money.${num(S().truckCap) ? `<br><br><b>6. Truck servicing has a limit.</b> ${money(S().truckCap)} a month; ${money(truckSpent(monthKey(isoToday())))} used this month.` : ''}
    <button class="btn ghost" onclick="go('settings')">Change the rules in Settings</button>
  </div>
  <div class="sec"><h3>Moves</h3></div>
  <div class="list">${booksTransfers().length ? booksTransfers().slice().sort((a, b) => b.date.localeCompare(a.date)).map(t => `<div class="item" onclick="if(confirm('Delete this move?')){DB.transfers=DB.transfers.filter(x=>x.id!=='${t.id}');forget('${t.id}');save();render();}"><div class="ava">${svg('sync')}</div>
    <div class="body"><div class="t">${esc(t.from)} → ${esc(t.to)}</div><div class="s">${fmtDate(t.date)}${t.note ? ' · ' + esc(t.note) : ''}</div></div><div class="right"><div class="amt">${money(t.amount)}</div></div></div>`).join('') : emptyState('No moves yet', 'Money moved to savings shows here')}</div>`;
}
function openPlanBigForm(id){
  const p = id ? byId(DB.plans, id) : { name: '', amount: '', month: '' };
  const t = today(), months = [];
  for (let i = 0; i < 24 && months.length < 6; i++){ const d = new Date(t.getFullYear(), t.getMonth() + i, 1); if (bigMonths().includes(d.getMonth() + 1)) months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); }
  if (p.month && !months.includes(p.month)) months.unshift(p.month);
  openSheet(`<h3>${id ? 'Edit big purchase' : 'Plan a big purchase'}</h3><div class="ssub">A machine, vehicle or investment, paid from savings in ${bigMonths().map(m => MONTH_NAMES[m - 1]).join(' or ')}</div>
    <div class="field"><label>What</label><input id="bp_name" value="${esc(p.name)}" placeholder="e.g. Edge bander"></div>
    <div class="row2">
      <div class="field"><label>Amount (${CUR})</label><input id="bp_amount" type="number" inputmode="decimal" step="0.01" value="${esc(p.amount)}"></div>
      <div class="field"><label>When</label><select id="bp_month">${months.map(m => `<option value="${m}" ${m === p.month ? 'selected' : ''}>${monthName(m)}</option>`).join('')}</select></div>
    </div>
    <button class="btn" onclick="savePlanBig('${id || ''}')">Save</button>
    ${id ? `<button class="btn danger" onclick="if(confirm('Remove this plan?')){DB.plans=DB.plans.filter(x=>x.id!=='${id}');forget('${id}');save();closeSheet();render();}">Remove</button>` : ''}
    <button class="btn ghost" onclick="closeSheet()">Cancel</button>`);
}
function savePlanBig(id){
  const name = val('bp_name'), amount = num(val('bp_amount')); if (!name || !(amount > 0)){ toast('Please enter what and how much'); return; }
  const p = id ? byId(DB.plans, id) : { id: uid() };
  Object.assign(p, { name, amount, month: val('bp_month') });
  if (!id) DB.plans.push(p);
  save(); closeSheet(); render(); toast('Planned');
}

/* ── Invoices (as before) ── */
function moneyInvoices(){
  return `<div class="sec"><h3>Invoices</h3><button class="act" onclick="openInvoiceForm()">New invoice</button></div>
    <div class="list">${DB.invoices.length ? DB.invoices.map(i => `<div class="item" onclick="openInvoice('${i.id}')"><div class="ava">${svg('file')}</div>
        <div class="body"><div class="t">${esc(i.client)}</div><div class="s">${esc(i.ref)} · ${esc(i.type)}</div></div>
        <div class="right"><div class="amt">${money(i.amount)}</div><span class="badge ${i.status === 'Paid' ? 'b-green' : i.status === 'Overdue' ? 'b-red' : 'b-amber'}">${esc(i.status)}</span></div></div>`).join('') : emptyState('No invoices', 'Raise one with New invoice')}</div>`;
}

/* ── Salaries paid from the Team screen ── */
function openPaySalaries(){
  if (!DB.staff.length){ toast('Add your team first'); return; }
  const t = today(), monthLabel = t.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), mk = monthKey(isoToday());
  openSheet(`<h3>Pay salaries</h3><div class="ssub">${monthLabel} · each one is recorded as spending</div>
    ${DB.staff.map((p, i) => { const done = DB.expenses.some(e => e.staffId === p.id && e.salaryMonth === mk); return `<div class="row2">
      <div class="field"><label>${esc(p.name)}${done ? ' · already paid this month' : ''}</label><input id="sal_${i}" type="number" inputmode="decimal" step="0.01" value="${done ? 0 : num(p.basic)}"></div>
      <div class="field"><label>Paid from</label><select id="salacc_${i}">${SPEND_ACCOUNTS.map(a => `<option ${a === (p.method === 'Cash' ? 'Cash' : p.method === 'Mobile money' ? 'Mobile money' : 'Bank') ? 'selected' : ''}>${a}</option>`).join('')}</select></div></div>`; }).join('')}
    <div class="field"><label>Date paid</label><input id="sal_date" type="date" value="${isoToday()}"></div>
    <div class="ssub">Put 0 for anyone not paid now. You can add a photo of the signed payslip to each one later in Spending.</div>
    <button class="btn" onclick="savePaySalaries()">Record salaries</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>`);
}
function savePaySalaries(){
  const date = val('sal_date') || isoToday(), mk = monthKey(date); let n = 0, tot = 0;
  DB.staff.forEach((p, i) => {
    const a = num(val('sal_' + i)); if (!(a > 0)) return;
    DB.expenses.push({ id: uid(), created: new Date().toISOString(), date, amount: a, category: 'Salaries', jobId: '', payee: p.name, account: val('salacc_' + i) || 'Bank',
      vat: false, receipts: [], noReceipt: '', note: 'Salary ' + monthName(mk), staffId: p.id, salaryMonth: mk });
    n++; tot += a;
  });
  if (!n){ toast('Nothing to record'); return; }
  save(); closeSheet(); render(); toast(`${n} salar${n > 1 ? 'ies' : 'y'} recorded · ${money(tot)}`);
}

/* ── Settings: 2027 books ── */
function settingsBooks(){
  const o = S().opening || {};
  return `
  <div class="sec"><h3>${esc(booksStart().slice(0, 4))} books</h3></div>
  <div class="panel">The money reports start on this date, from the balances you had that morning. Money dated earlier stays out.
    <div class="row2" style="margin-top:12px">
      <div class="field"><label>Books start on</label><input id="bk_start" type="date" value="${esc(booksStart())}"></div>
      <div class="field"><label>VAT you owed ZRA that day (${CUR})</label><input id="bk_vat" type="number" inputmode="decimal" step="0.01" value="${esc(S().vatOpen || '')}"></div>
    </div>
    <div class="row2">${ACCOUNTS.map((a, i) => `<div class="field"><label>${a} that day (${CUR})</label><input id="bk_acc_${i}" type="number" inputmode="decimal" step="0.01" value="${esc(o[a] ?? '')}"></div>`).join('')}</div>
    <label style="display:flex;gap:10px;align-items:center;margin:4px 0 12px"><input id="bk_vaton" type="checkbox" ${vatOn() ? 'checked' : ''} style="width:20px;height:20px"> My prices include VAT (I charge clients VAT)</label>
    <div class="row2">
      <div class="field"><label>VAT rate (%)</label><input id="bk_rate" type="number" inputmode="decimal" value="${esc(vatRate())}"></div>
      <div class="field"><label>Savings rule</label><select id="bk_mode"><option value="rest" ${saveRest() ? 'selected' : ''}>Save what's left after costs</option><option value="percent" ${saveRest() ? '' : 'selected'}>Save a % of each payment</option></select></div>
    </div>
    <div class="row2">
      <div class="field"><label>The % (if saving a %)</label><input id="bk_save" type="number" inputmode="decimal" value="${esc(num(S().savePct))}"></div>
      <div class="field"><label>Keep as working cash (${CUR})</label><input id="bk_float" type="number" inputmode="decimal" value="${esc(num(S().floatAmount))}"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Safety reserve: months of fixed costs</label><input id="bk_buf" type="number" inputmode="decimal" value="${esc(num(S().bufferMonths || 3))}"></div>
      <div class="field"><label>Next savings step (${CUR})</label><input id="bk_step" type="number" inputmode="decimal" value="${esc(num(S().goalStep))}"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Final savings goal (${CUR})</label><input id="bk_goal" type="number" inputmode="decimal" value="${esc(num(S().goalAmount))}"></div>
      <div class="field"><label>Truck servicing limit a month (${CUR})</label><input id="bk_truck" type="number" inputmode="decimal" value="${esc(num(S().truckCap) || '')}"></div>
    </div>
    <div class="field"><label>Big purchases only in</label><select id="bk_big"><option value="6,12" ${bigMonths().join(',') === '6,12' ? 'selected' : ''}>June and December</option><option value="12" ${bigMonths().join(',') === '12' ? 'selected' : ''}>December only</option></select></div>
    <button class="btn" onclick="saveBooks()">Save the books settings</button>
    <button class="btn ghost" onclick="pickFile('fileCarry')">Carry over unfinished jobs from a backup file</button>
  </div>
  ${receiptsPanel()}`;
}
function saveBooks(){
  const start = val('bk_start'); if (!start){ toast('Please choose the start date'); return; }
  const opening = {}; ACCOUNTS.forEach((a, i) => { opening[a] = num(val('bk_acc_' + i)); });
  Object.assign(DB.settings, { booksStart: start, opening, vatOpen: num(val('bk_vat')), vatOn: document.getElementById('bk_vaton').checked,
    vatRate: num(val('bk_rate')) || 16, savePct: Math.max(0, Math.min(100, num(val('bk_save')))), bufferMonths: Math.max(0, num(val('bk_buf'))),
    saveMode: val('bk_mode') === 'rest' ? 'rest' : 'percent', floatAmount: Math.max(0, num(val('bk_float'))), goalStep: Math.max(0, num(val('bk_step'))),
    goalAmount: Math.max(0, num(val('bk_goal'))), truckCap: Math.max(0, num(val('bk_truck'))), bigMonths: val('bk_big').split(',').map(Number) });
  save(); render(); toast('Books settings saved');
}
function receiptsPanel(){
  const bytes = DB.expenses.reduce((s, e) => s + (e.receipts || []).filter(r => r.path).reduce((x, r) => x + num(r.size), 0), 0);
  const waiting = DB.expenses.reduce((s, e) => s + (e.receipts || []).filter(r => !r.path).length, 0);
  const err = Receipts.error();
  return `<div class="sec"><h3>Receipt photos</h3></div>
  <div class="panel">${err === 'not_on' ? `<b>Receipt storage is not switched on yet.</b> Photos stay on the device that took them. Run <b>supabase-receipts.sql</b> once in Supabase (see the README) to send them online.<br>` : ''}
    Online: <b>${(bytes / 1048576).toFixed(1)} MB</b> of the free ${Math.round(Receipts.FREE_BYTES / 1073741824)} GB (${(bytes / Receipts.FREE_BYTES * 100).toFixed(1)}%).${waiting ? ` ${waiting} photo(s) waiting to go online.` : ''}
    ${Sync.signedIn() ? `<button class="btn ghost" onclick="uploadReceiptsNow()">Send waiting photos now</button>` : '<br>Sign in to sync to keep photos online.'}</div>`;
}
async function uploadReceiptsNow(){ const ch = await Receipts.uploadPending(DB.expenses); if (ch) save(); render(); toast(Receipts.error() ? (Receipts.error() === 'not_on' ? 'Receipt storage is not switched on yet' : Receipts.error()) : 'Photos are online'); }

/* Carry over: bring chosen unfinished jobs from a backup file, without replacing anything. */
let CARRY = [];
function openCarryOver(text){
  let data; try{ data = JSON.parse(text); }catch(e){ toast('That file is not a Zafriq backup'); return; }
  const inc = data.version === 2 ? normalise(data) : (data.leads || data.staff ? migrateV1(data) : null);
  if (!inc){ toast('That file is not a Zafriq backup'); return; }
  CARRY = inc.jobs.filter(j => !DB.jobs.some(o => o.client.toLowerCase() === String(j.client).toLowerCase()));
  if (!CARRY.length){ toast('No new jobs in that file'); return; }
  const pre = j => balanceOf(j) > 0 || ACTIVE_JOB_STAGES.includes(j.stage);
  openSheet(`<h3>Carry over jobs</h3><div class="ssub">Tick the jobs that continue into ${esc(booksStart().slice(0, 4))}. Old payments stay behind; each job keeps its paid and balance figures.</div>
    <div class="list" style="padding:0">${CARRY.map((j, i) => `<label class="item" style="cursor:pointer"><input type="checkbox" id="co_${i}" ${pre(j) ? 'checked' : ''} style="width:20px;height:20px">
      <div class="body"><div class="t">${esc(j.client)}</div><div class="s">${esc(j.stage)}${balanceOf(j) > 0 ? ' · owes ' + money(balanceOf(j)) : num(j.quoteValue) ? ' · ' + money(j.quoteValue) : ''}</div></div></label>`).join('')}</div>
    <button class="btn" onclick="saveCarryOver()">Bring in the ticked jobs</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>`);
}
function saveCarryOver(){
  let n = 0;
  CARRY.forEach((j, i) => { const c = document.getElementById('co_' + i); if (c && c.checked){ j.carried = true; j.id = uid(); DB.jobs.push(j); n++; } });
  if (!n){ toast('Nothing ticked'); return; }
  save(); closeSheet(); go('jobs'); toast(`${n} job(s) carried over. Check each balance.`);
}
