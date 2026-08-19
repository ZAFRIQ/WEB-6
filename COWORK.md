# Maintaining this site in Cowork

This is a note for Claude (in Cowork) when Gabriel adds new work. Follow it so
every addition matches the quality of the first build.

## The loop
1. Gabriel drops in photos of a new project and says the **location** and the
   **finish** (e.g. "Kabulonga kitchen, congo gloss + black granite").
2. Curate the photos (rules below), drop the keepers into `images/<id>/`.
   - Single kind of unit (just a kitchen): `<id>-cover.jpg`, `<id>-1.jpg`, `<id>-2.jpg`…
   - More than one kind (kitchen + closet, a whole home): name by room —
     `<id>-cover.jpg`, `<id>-kitchen-1.jpg`, `<id>-closet-1.jpg`, `<id>-bar-1.jpg`…
3. Write a short description and add one block to `projects.js` (format in
   `README.md`). **Tag what it contains and group by room** — see next section.
   New projects go at the **top** of the list.
4. Show Gabriel the result for review, then deploy.

## Curating photos
- **Use originals as-is — no colour editing or filters.** Resizing to ~1600px
  on the long side for web is fine; changing the look is not.
  (The one exception already in the site is the Chifwema set, which Gabriel
  approved as enhanced.)
- Keep only the **best shots per space**; drop near-duplicates and same-angle
  repeats so galleries don't feel repetitive.
- Drop **construction shots** — workers, tools, cables, cardboard, bare bulbs.
  Show the finished result.
- The cover should be the strongest wide shot of the space.

## Writing descriptions
- Short and specific: one or two sentences. Name the finishes and one standout
  feature (an island, a waterfall edge, a display tower, an acoustic wall).
- Plain and confident. No sales fluff, no exclamation marks.
- Match the voice of the entries already in `projects.js`.

## Tagging for the type filter, and grouping by room
The Work section has a **type filter** (Kitchens, Bedroom Wardrobes, Walk-in
Closets, Vanities, Home Bars, Pantries, Media Walls). It's driven entirely by
each project's `contains` list — a chip only appears when at least one project
has that type, so new types light up automatically.

- **`contains`** — list every kind of unit the project has, using these exact
  words: `"Kitchens"`, `"Bedroom Wardrobes"`, `"Walk-in Closets"`, `"Vanities"`,
  `"Home Bars"`, `"Pantries"`, `"Media Walls"`. This also prints a "Contains:"
  line on the card and lets a client say "I want something like *this* project."
- **`whole:true`** — set this only for whole-home jobs; it adds the project to
  the **Whole homes** chip (our strongest selling point — keep whole homes as
  ONE project, not split into pieces).
- **`rooms`** — for anything with more than one kind of unit, group the gallery
  so each room shows under its own heading in the pop-up:
  ```js
  rooms:[
    { type:"Kitchen",        images:["images/<id>/<id>-kitchen-1.jpg", ...] },
    { type:"Walk-in closet", images:["images/<id>/<id>-closet-1.jpg", ...] }
  ]
  ```
  Only one kind of unit? Skip `rooms` and just use a flat `images:[ ]`.

## Standing rules (caption traps to avoid)
- **"Meanwood" is a developer with ~6 separate estates** (Ibex, Ndeke + others).
  Meanwood Ibex and Meanwood Ndeke are **different areas** — keep them separate.
- **Ibex Main Street has two kitchens** (main house + guest house). Keep them
  as separate spaces if both appear.
- **Acoustic slat walls differ by house:** Chamba Valley = Brookhill melamine;
  Ibex Main Street TV wall = Natural board (lighter oak). Don't mix these up.
- **Zafriq does not do glass showers** for now — don't feature or offer them.
- Zafriq usually fits **whole homes**, so group a home's kitchen + wardrobes +
  closets + media walls under one project when they're the same house.

## Projects still needing photos (drop them in when available)
Ibex Main Street stills · Chamba Valley · Meanwood Ibex · Makeni · Olympia.
(Rhodes Park is now done — kitchen + walk-in closet.) Also outstanding: the
second Chalala video (add or drop). For whole homes, add each room's photos
into the project's `rooms` groups so they show under the right type.

## Deploy
Simplest: drag this folder onto Netlify again. Smoothest (no dragging): connect
the folder to a GitHub repo linked to Netlify, so saving publishes automatically.
Keep the IONOS MX/email records untouched when the domain is pointed.
