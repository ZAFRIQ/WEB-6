# Zafriq business app

This folder is the Zafriq business app (jobs, leads, money, team, reminders,
AI agents). It is **not part of the public website**: the weekly website
refresh must not edit anything inside `app/`.

- Live address: https://alzafriq.netlify.app/ (its own free Netlify site,
  "alzafriq", built from this folder; settings in `app/netlify.toml`).
  The old address zafriq.netlify.app/app/ forwards here.
- Works on iPhone (Safari → Share → Add to Home Screen), Windows (Chrome or
  Edge → install icon in the address bar) and Android (Chrome → Install app).
- Opens with no signal. Changes made offline are sent when the signal returns.
- No client, staff or money details are kept in this folder. They live on
  your devices and, once sync is on, in your own Supabase database.

## Turning on phone and laptop sync (one time, free)

1. Sign in at supabase.com. You can use the project Edward already uses, or
   create a new free project called `zafriq-app`.
2. In the project, open **SQL Editor → New query**, paste everything from
   `supabase-setup.sql`, and press **Run**.
3. Open **Authentication → Users → Add user → Create new user**. Enter your
   email and a strong password, and tick **Auto confirm user**.
4. Open **Authentication → Sign In / Providers** and switch off
   **Allow new users to sign up**, so nobody else can make an account.
5. Open **Project Settings → API** (or **Data API**) and copy the
   **Project URL** and the **anon public** key.
6. In the app: **Settings → Phone and laptop sync**, paste the address and
   key, type your email and password, and press **Sign in and sync**.
   Do the same once on each device.

Supabase pauses free projects that nobody uses for a week; opening the app
regularly keeps it awake. If it pauses, press **Restore** in Supabase.

## Edward's leads in the app (one time, after sync is on)

Edward's Telegram lead alerts and buttons already save every lead in the
`lead_status` table of the same Supabase project. To let the app show them:

1. In Supabase open **SQL Editor → New query**, paste everything from
   `supabase-edward-leads.sql`, and press **Run**. It adds the site-visit time
   and note to each lead and lets only your login read and mark the leads.
2. In the app open **Leads → From Edward**.

Each lead can be marked **Booked** (with the site-visit date and time),
**No answer** (with when to try again), **Denied**, or **Call back when ready**
(with a date). The same choices are on the Telegram alert buttons, and both
save to the same place, so marking a lead in one shows in the other.
Booked visits and call-backs appear in Reminders and can be added to Google
Calendar so the phone rings.

## Bringing in the Job Tracker

In Google Sheets open the Zafriq Job Tracker → **File → Download →
Comma-separated values (.csv)**. In the app: **Settings → Import the Job
Tracker** and choose that file. Running it again later updates the same
clients and keeps payments recorded in the app.

## Money: spending, job costs, cash flow, profit and loss, savings

The books start on the date in **Settings → 2027 books** (1 January 2027
unless you change it), from the balances you type there for Bank, Cash,
Mobile money and Savings, and any VAT you owed ZRA that morning. Money dated
earlier stays out of the reports. Everything counts money when it actually
comes in or goes out (cash basis).

- **Money → Spending:** every kwacha out, with what it was for, the job it
  belongs to (or running the business), where it was paid from, and receipt
  photos. Items with no photo and no reason are flagged.
- **Money → Job costs:** each job's contract price, planned cost (typed from
  the quotation or BOQ), actual spending and profit before VAT.
- **Money → Cash flow:** an 8-week look ahead (balances due in, salaries,
  regular bills and debts out) with the lowest point, money you owe, regular
  monthly costs, and month by month.
- **Money → Profit & loss:** this month, last month or since the books
  started; printable.
- **Money → Savings:** the savings rule (a % of every client payment before
  VAT), the goal (months of fixed costs) and moves to the savings account.
- **Safe to spend** (Home and Money): cash, less VAT owed, money still needed
  to finish active jobs, the next 30 days of salaries, bills and debts, and
  savings due.
- **Team → Pay salaries** records each salary as spending.
- **Settings → Carry over unfinished jobs from a backup file** brings in only
  the jobs you tick, without old payments and without replacing anything.

## Receipt photos (one time, after sync is on)

Photos are shrunk on the phone (about 150 KB each) and kept on the device
first. To keep them online so the laptop sees them too:

1. In Supabase open **SQL Editor → New query**, paste everything from
   `supabase-receipts.sql`, and press **Run**. It makes a private `receipts`
   storage folder that only your login can read.
2. In the app open **Settings → Receipt photos → Send waiting photos now**.

Supabase's free plan includes 1 GB of file storage, roughly 6,000 receipt
photos. Settings shows how much is used.

## Files

| File | What it does |
|---|---|
| `index.html` | Screen layout and styles |
| `app.js` | Screens, reminders, imports and sync logic |
| `sync.js` | Talks to the Supabase database |
| `edward.js` | Leads from Edward (Leads → From Edward) |
| `money.js` | Spending, job costs, cash flow, profit and loss, savings |
| `receipts.js` | Receipt photos (on the device, then private Supabase storage) |
| `sw.js` | Offline support and updates (bump `VERSION` on every change) |
| `manifest.webmanifest`, `icons/` | What makes it installable |
| `supabase-setup.sql` | One-time database setup |
| `supabase-edward-leads.sql` | One-time setup for Edward's leads in the app |
| `supabase-receipts.sql` | One-time setup for receipt photo storage |
