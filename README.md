# Zafriq Interiors — website

A fast, self-contained portfolio site. Every project is one entry in
`projects.js`, so the site is **never frozen** — you add new work any time
without touching the design.

```
index.html      the site (design + engine — you rarely open this)
projects.js     ← YOUR EDIT FILE. One block per project.
images/         your photos, one folder per project (+ hero/ for the video)
admin/          optional visual editor (see "Option B" below)
README.md       this file
```

---

## Add a new project — the simple way (5 minutes)

**1. Make a folder for the photos.**
Inside `images/`, create a folder named with a short id (lowercase, dashes,
no spaces), e.g. `images/kabulonga/`.

**2. Drop your photos in and name them like this:**
```
images/kabulonga/kabulonga-cover.jpg   ← the photo shown on the card
images/kabulonga/kabulonga-1.jpg       ← gallery photos, in order
images/kabulonga/kabulonga-2.jpg
images/kabulonga/kabulonga-3.jpg
```
Keep photos about **1600px** on the long side (a normal phone photo is fine).
Landscape shots look best on the cards.

**3. Open `projects.js`, copy one block, and fill it in.**
Put your new block at the **top** of the list so it shows first.

Single kind of unit (e.g. just a kitchen) — use a flat `images` list:
```js
{ id:"kabulonga", title:"Kabulonga", location:"Kabulonga",
  contains:["Kitchens"],
  finishes:["Walnut grain","Black granite"],
  blurb:"One or two sentences describing the job.",
  cover:"images/kabulonga/kabulonga-cover.jpg",
  images:["images/kabulonga/kabulonga-1.jpg","images/kabulonga/kabulonga-2.jpg"],
  featured:true },
```

More than one kind of unit (kitchen + closet, a whole home) — use `rooms` so
each room shows under its own heading:
```js
{ id:"kabulonga", title:"Kabulonga", location:"Kabulonga",
  whole:true,                                   // only for whole-home jobs
  contains:["Kitchens","Walk-in Closets"],
  finishes:["Walnut grain","Black granite"],
  blurb:"One or two sentences describing the job.",
  cover:"images/kabulonga/kabulonga-cover.jpg",
  rooms:[
    { type:"Kitchen",        images:["images/kabulonga/kabulonga-kitchen-1.jpg"] },
    { type:"Walk-in closet", images:["images/kabulonga/kabulonga-closet-1.jpg"] }
  ] },
```
- **`contains`** drives the type filter + the "Contains:" line on the card.
  Use these exact words: `"Kitchens"`, `"Bedroom Wardrobes"`,
  `"Walk-in Closets"`, `"Vanities"`, `"Home Bars"`, `"Pantries"`,
  `"Media Walls"`. A filter chip appears automatically once any project uses it.
- **`whole:true`** adds the project to the **Whole homes** chip — set it only
  for whole-home jobs, and keep a whole home as ONE project.
- `featured:true` makes the first two cards big. Optional.
- Don't have photos yet? Leave `cover:null, images:[]` (and no `rooms`) — the
  site shows a tidy **"Photos coming"** card until you add them.
- To add a video: `video:"images/kabulonga/clip.mp4", poster:"images/kabulonga/clip-poster.jpg"`.

**4. Re-deploy** (drag the folder to Netlify again — see below). Done.

> Tip: to swap or add photos to a project that's already up, just drop more
> files in its folder and add their paths to that project's `images:[ ]` list.

---

## Publish it (Netlify — free, no code)

1. Go to **app.netlify.com** → **Add new site → Deploy manually**.
2. Drag this whole folder onto the page. It goes live on a
   `something.netlify.app` address in seconds.
3. Every time you add a project, drag the folder again to update.

## Point zafriq.com at it

Your domain is at **IONOS**. In Netlify: **Domain settings → Add domain →**
`zafriq.com`. Netlify shows you two records to set at IONOS:

- an **A record** for `zafriq.com` → the IP Netlify gives you
- a **CNAME** for `www` → your `something.netlify.app` address

In IONOS **DNS**, add exactly those two. **Leave your MX / email records
untouched** so email keeps working. DNS can take a few hours to switch.

Once `zafriq.com` loads the new site and email still works, you can cancel the
old Base44 site.

---

## Option B — a visual editor (no file editing)

`admin/` contains a starter for **Decap CMS**, a click-to-add editor with photo
upload. It needs a one-time setup: deploy the site from a **GitHub repo** (not
drag-and-drop), then turn on **Netlify Identity + Git Gateway**. Until you set
that up, use the simple `projects.js` method above — it works out of the box.
Full setup: https://decapcms.org/docs/

---

## Contact block

Phone, workshop address and links live near the bottom of `index.html` (search
for `id="contact"`). Update there if anything changes.
