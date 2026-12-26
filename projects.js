/* ============================================================================
   ZAFRIQ PROJECTS  —  THE ONLY FILE YOU EDIT TO ADD NEW WORK.

   TO ADD A PROJECT: copy one block below, change the fields, drop the photos
   in  images/<id>/  and re-deploy. Leave images:[] (and no rooms) to show a
   tasteful "Photos coming" card until you add them. Full steps: README.md /
   COWORK.md.

   FIELDS
     id        short slug, no spaces  (also the images/<id>/ folder name)
     title     project name shown on the card
     location  neighbourhood (feeds the Locations list)
     whole     true only for whole-home projects (adds it to "Whole homes")
     contains  WHAT THE PROJECT HAS — drives the type filter + the "Contains"
               line on the card. Use these exact words:
               "Kitchens","Bedroom Wardrobes","Walk-in Closets","Vanities",
               "Home Bars","Pantries","Media Walls"
     finishes  materials/colours, shown as small tags
     blurb     1–2 sentences, shown in the pop-up
     cover     the card image (e.g. images/<id>/<id>-cover.jpg) or null
     rooms     OPTIONAL. Group the gallery by room so each room shows under its
               own heading in the pop-up. Each = { type, images:[...] }.
               Use rooms for anything with more than one kind of unit
               (kitchen + closet, whole homes, etc.). If you only have one
               kind of unit, skip rooms and just fill images[].
               Each room may also have:  note  (one or two plain sentences on
               what was built — shown under the room heading and in the
               full-screen viewer)  and  cover  (the photo used for that room's
               tile; defaults to its first image).
     images    a flat gallery (use when you're NOT grouping by room)
     video / poster   OPTIONAL hero clip for the project
     tags      OPTIONAL little labels
     featured  OPTIONAL — the first couple of featured cards render larger
   ========================================================================= */
const PROJECTS = [

  { id:"ibex-main-street", title:"Ibex Main Street", location:"Ibex Main Street",
    whole:true, contains:["Kitchens","Vanities","Media Walls","Walk-in Closets","Home Bars"],
    finishes:["Black high-gloss","Natural-board acoustic","Storm Gray matt","Quartz & granite"],
    blurb:"A full property fitted room by room — main house and guest house. Black high-gloss kitchens, a terrazzo-and-black bathroom, a natural-board acoustic media wall, a Storm Gray dressing room and an open-plan bar, all under one roof.",
    cover:"images/ibex-main-street/ibex-main-street-cover.jpg",
    video:"images/hero/ibex.mp4", poster:"images/hero/ibex-poster.jpg",
    rooms:[
      { type:"Kitchen", note:"Black high-gloss units with white quartz tops and natural-oak open shelving, built around a waterfall island with lighting set into it. Glass-fronted display cabinets above \u2014 plus a second black-gloss kitchen in the guest house.", images:["images/ibex-main-street/ibex-main-street-kitchen-1.jpg","images/ibex-main-street/ibex-main-street-kitchen-2.jpg","images/ibex-main-street/ibex-main-street-kitchen-3.jpg","images/ibex-main-street/ibex-main-street-kitchen-4.jpg","images/ibex-main-street/ibex-main-street-kitchen-5.jpg","images/ibex-main-street/ibex-main-street-kitchen-6.jpg","images/ibex-main-street/ibex-main-street-kitchen-7.jpg","images/ibex-main-street/ibex-main-street-kitchen-8.jpg"] },
      { type:"Vanities", note:"Wall-hung twin-basin vanities: white-gloss fronts under thick terrazzo-quartz tops, white vessel basins, matte-black taps and black-framed mirrors.", cover:"images/ibex-main-street/ibex-main-street-vanity-2.jpg", images:["images/ibex-main-street/ibex-main-street-vanity-1.jpg","images/ibex-main-street/ibex-main-street-vanity-2.jpg","images/ibex-main-street/ibex-main-street-vanity-3.jpg","images/ibex-main-street/ibex-main-street-vanity-4.jpg"] },
      { type:"Walk-in closet", note:"Storm Gray matt board with crisp white edges \u2014 open shelving, hanging rails, drawers and LED-lit shelves.", images:["images/ibex-main-street/ibex-main-street-closet-1.jpg","images/ibex-main-street/ibex-main-street-closet-2.jpg","images/ibex-main-street/ibex-main-street-closet-3.jpg","images/ibex-main-street/ibex-main-street-closet-4.jpg"] },
      { type:"Media wall", note:"An acoustic slat wall in natural board behind a floating TV console. The slats soften sound in the room, like a cinema wall.", images:["images/ibex-main-street/ibex-main-street-media-1.jpg","images/ibex-main-street/ibex-main-street-media-2.jpg"] },
      { type:"Home bar", note:"A natural-oak bar with a built-in glass-door drinks fridge, bronze-glass display cabinets, wine cubbies, a stemware rail and a warm backlit panel.", cover:"images/ibex-main-street/ibex-main-street-bar-2.jpg", images:["images/ibex-main-street/ibex-main-street-bar-1.jpg","images/ibex-main-street/ibex-main-street-bar-2.jpg"] }
    ],
    tags:["Whole home","On film"], featured:true },

  { id:"chamba-valley", title:"Chamba Valley", location:"Chamba Valley",
    whole:true, contains:["Kitchens","Bedroom Wardrobes","Walk-in Closets","Media Walls","Home Bars"],
    finishes:["Brookhill melamine","Acoustic slat panels","Oak"],
    blurb:"Our flagship whole-home: kitchen, wardrobes, a walk-in closet, two media walls and a bar. The living and master feature walls are wrapped in acoustic slat panelling — warm oak that softens a room the way a cinema wall does.",
    cover:"images/chamba-valley/chamba-valley-cover.jpg",
    rooms:[
      { type:"Kitchen", note:"Black gloss cabinetry with white quartz worktops and a double sink under the window.", images:["images/chamba-valley/chamba-valley-kitchen-1.jpg","images/chamba-valley/chamba-valley-kitchen-2.jpg","images/chamba-valley/chamba-valley-kitchen-3.jpg","images/chamba-valley/chamba-valley-kitchen-4.jpg"] },
      { type:"Bedroom wardrobe", note:"A storm-grey matt sliding-door wardrobe with aluminium door frames, fitted inside with shelving, drawers and hanging rails.", images:["images/chamba-valley/chamba-valley-wardrobe-1.jpg","images/chamba-valley/chamba-valley-wardrobe-2.jpg","images/chamba-valley/chamba-valley-wardrobe-3.jpg"] },
      { type:"Walk-in closet", note:"Storm-grey matt, floor-to-ceiling: open shelving, hanging rails and drawers.", images:["images/chamba-valley/chamba-valley-closet-1.jpg","images/chamba-valley/chamba-valley-closet-2.jpg"] },
      { type:"Media wall", note:"Living-room and master-bedroom TV walls in Brookhill melamine over full-height acoustic slat panelling.", images:["images/chamba-valley/chamba-valley-media-1.jpg","images/chamba-valley/chamba-valley-media-2.jpg","images/chamba-valley/chamba-valley-media-3.jpg"] },
      { type:"Home bar", note:"A natural-oak bar with wine-bottle cubbies, a stemware rail and a glass-fronted display cabinet beside a glass-door drinks fridge.", images:["images/chamba-valley/chamba-valley-bar-1.jpg"] }
    ], tags:["Whole home"], featured:true },

  { id:"bonanza", title:"Bonanza", location:"Bonanza",
    contains:["Bedroom Wardrobes"],
    finishes:["Grey woodgrain","White high-gloss","Black bar handles"],
    blurb:"A full-wall fitted bedroom wardrobe in light grey woodgrain paired with white high-gloss doors and drawers. Floor-to-ceiling hanging, open adjustable shelving and a central open niche, finished with matt-black bar handles over a marble-look floor.",
    cover:"images/bonanza/bonanza-cover.jpg",
    images:["images/bonanza/bonanza-1.jpg","images/bonanza/bonanza-2.jpg"] },

  { id:"roma", title:"Roma", location:"Roma",
    contains:["Kitchens"],
    finishes:["Warm matt fronts","Black granite","Black-framed lit glass","Oak-look niches"],
    blurb:"Our newest kitchen: warm matt fronts with black granite tops, lit black-framed glass cabinets and a waterfall breakfast bar for four under a timber-look bulkhead with pendant lights. Oak-look open niches hold the wine and the everyday bits.",
    cover:"images/roma/roma-cover.jpg",
    images:[
      {src:"images/roma/roma-1.jpg", cap:"The breakfast bar: a black waterfall end, seating for four and pendants hung from a timber-look bulkhead."},
      {src:"images/roma/roma-2.jpg", cap:"The kitchen from the living room, open plan."},
      {src:"images/roma/roma-3.jpg", cap:"A full-height lit glass tower beside lit glass wall cabinets."},
      {src:"images/roma/roma-4.jpg", cap:"Glassware on show behind black-framed glass, with warm strip lighting under the wall units."},
      {src:"images/roma/roma-5.jpg", cap:"The L-run: lit glass above, matt fronts and a black granite worktop below."},
      {src:"images/roma/roma-6.jpg", cap:"The peninsula with deep drawers and an oak-look wine rack."},
      {src:"images/roma/roma-7.jpg", cap:"Tall units built around the American fridge, with the cooker run beyond."},
      {src:"images/roma/roma-8.jpg", cap:"The sink and cooker run under the window."},
      {src:"images/roma/roma-9.jpg", cap:"The sink wall, with wall cabinets up to the ceiling."},
      {src:"images/roma/roma-10.jpg", cap:"A lit glass display cabinet looking through to the kitchen."}
    ], tags:["New"] },

  { id:"chalala", title:"Chalala", location:"Chalala",
    contains:["Kitchens"],
    finishes:["Cappuccino high-gloss","Concrete-effect island","White quartz"],
    blurb:"A big open-plan kitchen in cappuccino high-gloss, wrapped around a concrete-effect island with a white-quartz waterfall top. A walk-in pantry, a fluted apron sink and a full-height glass display tower finish it.",
    cover:"images/chalala/chalala-cover.jpg",
    images:["images/chalala/chalala-1.jpg","images/chalala/chalala-2.jpg","images/chalala/chalala-3.jpg","images/chalala/chalala-4.jpg","images/chalala/chalala-5.jpg","images/chalala/chalala-6.jpg"],
    featured:true },

  { id:"silverest", title:"Silverest", location:"Silverest",
    contains:["Kitchens"],
    finishes:["Sahara grain","Crystal quartz","Black granite","Stacked stone"],
    blurb:"Warm Sahara grain set against a stacked-stone island, topped with sparkling crystal quartz and black granite. Open display niches and a glass tower keep it light and easy.",
    cover:"images/silverest/silverest-cover.jpg",
    images:["images/silverest/silverest-1.jpg","images/silverest/silverest-2.jpg","images/silverest/silverest-3.jpg","images/silverest/silverest-4.jpg","images/silverest/silverest-5.jpg","images/silverest/silverest-6.jpg"],
    featured:true },

  { id:"meanwood-ndeke", title:"Meanwood Ndeke", location:"Meanwood Ndeke",
    contains:["Kitchens"],
    finishes:["Congo gloss","Monument oak matt","Black granite"],
    blurb:"Congo gloss paired with dark Monument-oak matt, built around a chunky black-granite waterfall island. A restrained, handsome contrast of warm wood and stone.",
    cover:"images/meanwood-ndeke/meanwood-ndeke-cover.jpg",
    images:["images/meanwood-ndeke/meanwood-ndeke-1.jpg","images/meanwood-ndeke/meanwood-ndeke-2.jpg","images/meanwood-ndeke/meanwood-ndeke-3.jpg","images/meanwood-ndeke/meanwood-ndeke-4.jpg","images/meanwood-ndeke/meanwood-ndeke-5.jpg"] },

  { id:"meanwood-ibex", title:"Meanwood Ibex", location:"Meanwood Ibex",
    contains:["Kitchens","Bedroom Wardrobes"],
    finishes:["Grey & white","Brook Hill sliding wardrobes"],
    blurb:"A grey-and-white kitchen with matching sliding wardrobes in Brook Hill board — clean, calm, and built to last.",
    cover:"images/meanwood-ibex/meanwood-ibex-cover.jpg",
    rooms:[
      { type:"Kitchen", note:"An L-shaped kitchen: gloss storm-grey base units, white gloss wall units, oak-lined open shelving and a wine rack.", images:["images/meanwood-ibex/meanwood-ibex-kitchen-1.jpg","images/meanwood-ibex/meanwood-ibex-kitchen-2.jpg","images/meanwood-ibex/meanwood-ibex-kitchen-3.jpg"] },
      { type:"Bedroom wardrobe", note:"Sliding-door wardrobes in Brook Hill woodgrain with gloss white, fitted with shelving and drawers.", images:["images/meanwood-ibex/meanwood-ibex-wardrobe-1.jpg","images/meanwood-ibex/meanwood-ibex-wardrobe-2.jpg","images/meanwood-ibex/meanwood-ibex-wardrobe-3.jpg"] }
    ] },

  { id:"chifwema", title:"Chifwema", location:"Chifwema",
    contains:["Kitchens"],
    finishes:["White high-gloss","Black granite"],
    blurb:"An earlier build that still holds up: white high-gloss with black granite, a glass display run and a patterned feature wall.",
    cover:"images/chifwema/chifwema-cover.jpg",
    images:["images/chifwema/chifwema-1.jpg","images/chifwema/chifwema-2.jpg","images/chifwema/chifwema-3.jpg","images/chifwema/chifwema-4.jpg","images/chifwema/chifwema-5.jpg"],
    tags:["Earlier work"] },

  { id:"avondale", title:"Avondale", location:"Avondale",
    contains:["Kitchens","Bedroom Wardrobes"],
    finishes:["White matt"],
    blurb:"A self-contained en-suite room fitted end to end — a white-matt kitchenette and a sliding-door wardrobe in one tidy footprint.",
    cover:"images/avondale/avondale-cover.jpg",
    images:["images/avondale/avondale-1.jpg","images/avondale/avondale-2.jpg"] },

  { id:"makeni", title:"Makeni", location:"Makeni",
    contains:["Bedroom Wardrobes"],
    finishes:["Congo matt","Farasan grain","LED mirror"],
    blurb:"A single master-bedroom wardrobe in Congo matt and Farasan grain, finished with a lit central mirror.",
    cover:"images/makeni/makeni-cover.jpg",
    images:["images/makeni/makeni-1.jpg","images/makeni/makeni-2.jpg","images/makeni/makeni-3.jpg"] },

  { id:"olympia", title:"Olympia", location:"Olympia",
    contains:["Walk-in Closets"],
    finishes:["White matt","Brushed bronze"],
    blurb:"A classic-glam walk-in closet: white-matt wardrobes with brushed-bronze handles, curved-end shoe display and a little chandelier.",
    cover:"images/olympia/olympia-cover.jpg",
    images:["images/olympia/olympia-1.jpg"] },

  { id:"rhodes-park", title:"Rhodes Park", location:"Rhodes Park",
    contains:["Kitchens","Walk-in Closets"],
    finishes:["White matt","Bronze handles","Quartz-look tops"],
    blurb:"A white-matt kitchen and matching walk-in closet, lifted by premium bronze handles throughout. A gas-hob peninsula with glass-fronted display cabinets in the kitchen, carried across to a floor-to-ceiling wardrobe wall with a built-in dressing table.",
    cover:"images/rhodes-park/rhodes-park-cover.jpg",
    rooms:[
      { type:"Kitchen", note:"White matt with bronze handles, a gas-hob peninsula, a glass-fronted display end cabinet and a double sink under the window.", images:[
        "images/rhodes-park/rhodes-park-kitchen-1.jpg",
        "images/rhodes-park/rhodes-park-kitchen-2.jpg",
        "images/rhodes-park/rhodes-park-kitchen-3.jpg" ] },
      { type:"Walk-in closet", note:"A floor-to-ceiling white-matt wardrobe wall with bronze handles and a built-in dressing table.", images:[
        "images/rhodes-park/rhodes-park-closet-1.jpg",
        "images/rhodes-park/rhodes-park-closet-2.jpg" ] }
    ] },

];
