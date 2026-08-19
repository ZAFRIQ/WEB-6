# Auto-publish setup — GitHub + Netlify (one-time)

After this, updating the site = **save and push**, and it goes live on its own.
No more zipping or dragging. This is the smooth loop for Cowork.

## What you need
- A **GitHub** account (free) — github.com
- A **Netlify** account (free) — app.netlify.com. **Sign in with GitHub** so the
  two link automatically.
- The `zafriq-website` folder on your computer (unzipped).

---

## Step 1 — Put the site in a GitHub repo (no command line)
Install **GitHub Desktop** (desktop.github.com) — it's the click-only way.

1. GitHub Desktop → **File → New repository**. Name it `zafriq-website`, pick a
   local folder, create it.
2. Copy the site files **into** that repository folder so that **`index.html`
   sits at the top level** — `index.html`, `projects.js`, `images/`, `admin/`,
   `README.md`, `COWORK.md` all at the root, not nested inside another folder.
3. Back in GitHub Desktop you'll see the files. Type a summary ("initial site")
   → **Commit to main** → **Publish repository**. Private is fine.

Your site now lives on GitHub.

## Step 2 — Link the repo to Netlify
1. app.netlify.com → **Add new site → Import an existing project → Deploy with
   GitHub**.
2. **Authorize / Install** Netlify for your GitHub when asked, then pick the
   `zafriq-website` repo.
3. Build settings:
   - **Branch:** `main`
   - **Build command:** *leave blank* (this is a plain static site)
   - **Publish directory:** `.` (a single dot = the repo root, where
     `index.html` lives)
4. **Deploy.** In 1–2 minutes it's live on a `something.netlify.app` URL.

The switch is now flipped: **any push to the repo republishes automatically.**

## Step 3 — Point zafriq.com at it
In Netlify: **Domain settings → Add a domain →** `zafriq.com`. Netlify shows:
- an **A record** for `zafriq.com` → the IP it gives you
- a **CNAME** for `www` → your `something.netlify.app`

Add exactly those two in **IONOS DNS**. **Leave the MX / email records alone.**
Give it a few hours. Once `zafriq.com` loads the new site and email still works,
**cancel Base44**.

> Already made a drag-and-drop Netlify site? Just attach the domain to this new
> Git-linked one instead — or in the old site: **Site configuration → Build &
> deploy → link repository**.

---

## Day-to-day: publishing after setup
In Cowork, once Claude has added a project (photos in `images/`, entry in
`projects.js`):
- Ask Claude to **"commit and push"** — it pushes to GitHub and Netlify
  publishes within a minute.
- Or open **GitHub Desktop**: you'll see the changes → **Commit to main → Push**.
  Same result.

Add works → push → done.

## Notes
- The 17MB Ibex video is fine on GitHub (100MB per-file limit).
- Keep the file/folder layout as-is; Netlify serves `index.html` from the root.
