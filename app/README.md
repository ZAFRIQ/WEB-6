# Zafriq business app

This folder is the Zafriq business app (jobs, leads, money, team, reminders,
AI agents). It is **not part of the public website**: the weekly website
refresh must not edit anything inside `app/`.

- Live address once published: https://zafriq.netlify.app/app/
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

## Bringing in the Job Tracker

In Google Sheets open the Zafriq Job Tracker → **File → Download →
Comma-separated values (.csv)**. In the app: **Settings → Import the Job
Tracker** and choose that file. Running it again later updates the same
clients and keeps payments recorded in the app.

## Files

| File | What it does |
|---|---|
| `index.html` | Screen layout and styles |
| `app.js` | Screens, reminders, imports and sync logic |
| `sync.js` | Talks to the Supabase database |
| `sw.js` | Offline support and updates (bump `VERSION` on every change) |
| `manifest.webmanifest`, `icons/` | What makes it installable |
| `supabase-setup.sql` | One-time database setup |
