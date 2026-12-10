# Art brief — "Grand Strategy: WWII" (web game, Europe 1939–1945)

You are the art producer for a turn-based WWII strategy game in the spirit of *World Conqueror 4*, played in the browser on a painted map of Europe. Right now every unit, city and commander is drawn by code as simple vector shapes. Your job is to replace them with **hand-painted, historically accurate illustrations** delivered as image files in one zip. A developer will drop the zip into the project. The game loads any file that follows the naming rules below and keeps the code-drawn art for anything missing, so you can deliver in batches.

**The source of truth is `ART_CHECKLIST.csv`** (same data in `checklist.json`), next to this brief. It lists all 664 files, one row each, with columns:

- `file`: exact path and name;
- `group`;
- `priority` (1 = must have, 2 = should, 3 = nice to have);
- `size`: canvas in pixels;
- `subject`: what to draw;
- `notes`: historical reference, the year, and the nation whose colours to use.

Do not rename, merge or skip rows silently. If you cannot make one, leave it out and list it in `MISSING.txt`.

---

## 1. Delivery format

```
art-pack-<batch>.zip
└── art/
    ├── units/<equipment_id>.png        vehicles, guns, aircraft, ships, nation-specific infantry
    ├── soldiers/<NATION>_<class>.png   infantry / mountain / airborne / cavalry for nations sharing a generic division
    ├── generic/<class>.png             neutral fallback for each of the 23 unit classes
    ├── portraits/<general_id>.png      commanders, admirals, air commanders, heroes
    ├── cities/<region>_<kind>.png      generic city clusters by architectural region
    ├── landmarks/<province_id>.png     unique landmark for capitals and famous cities
    ├── terrain/<P|F|H|M|D|S|U>.png
    ├── fx/<name>.png                   8-frame horizontal sprite sheets
    ├── icons/<name>.png
    ├── events/<event_id>.jpg           newspaper / war-correspondent illustrations
    ├── ui/menu_bg.jpg, ui/paper.jpg
    ├── MISSING.txt                     (optional) rows not delivered, with reason
    └── CREDITS.txt                     tools/models used; confirm all art is original
```

- **PNG, 32-bit RGBA, fully transparent background** for everything except `events/` and `ui/`, which are JPG at quality 85–90.
- File names are lowercase exactly as in the checklist. Nation codes stay uppercase, e.g. `soldiers/HUN_inf.png`.
- Canvas size must be **exactly** the `size` column. Do not trim transparent margins: the game relies on the fixed canvas and anchor points below.
- sRGB, no colour profile tricks, no embedded text or watermark.
- Batches are welcome; send priority 1 first. Later zips may overwrite earlier files.

## 2. Global style guide

The goal is a **premium painted-miniature look**: think high-end tabletop miniatures photographed under warm studio light, or the box art of 1970s–80s model kits, but clean and readable.

- **Camera.** Three-quarter view from about **30° above**, the subject **facing RIGHT**: the front of the tank, the nose of the plane and the bow of the ship point right. Same angle for every vehicle, gun and soldier. The game mirrors sprites when units move left.
- **Light.** Key light from the **top-left**, soft warm fill, a subtle rim light on the right edge to separate from the map.
- **Outline.** Do **not** paint an outline; the import script adds a thin dark outline automatically. Units render at only **48–90 px on screen**, so the silhouette must still read instantly. Slightly exaggerate key identifying features, such as a long gun barrel, turret shape, gull wings or funnel count, without becoming cartoonish.
- **Proportions.** Realistic, true to the real vehicle; no chibi/super-deformed style.
- **Colour.** Historically correct paint for the nation and year in `notes`, slightly richer saturation than real life, never neon. Add light weathering (dust, mud on tracks, exhaust staining) but keep it clean at small size.
- **No ground, no base, no cast shadow, no background.** The game adds its own base, shadow, flag and strength plate.
- **No text, numbers, logos or watermarks** anywhere in the picture. Small hull/tactical numbers on vehicles are fine.
- Everything must be **original artwork**. Using photographs only as reference is fine; do not trace, copy or recolour assets from *World Conqueror*, *Hearts of Iron*, *Company of Heroes* or any other game.

### Content rules (strict)

1. **No national insignia on vehicles, aircraft or ships**: no Balkenkreuz, red stars, roundels, flags or fin flashes. The same model is used by several nations, and the game adds the nation's flag itself. Camouflage colours *should* follow the primary user named in `notes`.
2. **Never draw Nazi or fascist symbols** in any file: no swastika, SS runes, Nazi eagle (Hoheitsadler), Totenkopf or fasces. German uniforms are drawn without the breast eagle and with plain cap insignia. Do not make event images that centre on Nazi leaders or rallies; show soldiers, machines, places and civilians instead.
3. No gore or graphic injury. War damage, smoke and wrecks are fine.

## 3. Specs per group

### 3.1 Units — `units/`, `soldiers/`, `generic/` (512×512)

| Category | What to draw | Anchor |
|---|---|---|
| Land vehicles (`ltank`, `mtank`, `htank`, `td`, `mot`, `mech`) | One vehicle of the exact model named. `mot` = a truck carrying infantry; `mech` = the half-track or APC named | Ground contact (bottom of tracks or wheels) on the line **y = 448**, centred at x = 256. Max width 470 px |
| Guns (`art`, `rocket`, `aa`) | The named gun with 1–2 crew (crew optional for rockets/AA) | Same ground line y = 448 |
| Infantry-type (`inf`, `mtn`, `para`) | **3 soldiers** in a tight staggered group (back, middle, front). The front one is largest, advancing to the right with the period rifle or SMG. Uniform, helmet and webbing of the nation and year | Feet on y = 448; heads no higher than y = 120 |
| Cavalry (`cav`) | 1 rider at a trot (optionally a 2nd behind), facing right | Hooves on y = 448 |
| Aircraft (`fighter`, `tac`, `med`, `strat`) | The named aircraft in flight, three-quarter view **from above**, nose pointing right and slightly up (about 10°), propellers as motion blur discs | Centre of the aircraft at the canvas centre (256, 256). Wingspan max 470 px |
| Ships (`dd`, `ss`, `cl`, `ca`, `bb`, `cv`) | The named ship or class, three-quarter side view, bow to the right, a small bow wave. Submarines surfaced, deck awash. Carriers with 2–3 aircraft on deck | Waterline on **y = 400**; the hull may extend to x = 20–492 |

- Scale is **not** shared between categories. Every subject fills its canvas as described: a tankette is as large on canvas as a Tiger, and the game handles relative scale.
- `soldiers/<NATION>_<class>.png` are for nations that use a generic shared division. Paint that nation's own 1939–41 uniform; the helmet shape is the key identifier (e.g. Brodie, Adrian, M35, SSh-36, Hungarian M38).
- `generic/<class>.png`: neutral olive-grey, no national features.

### 3.2 Portraits — `portraits/` (512×640, 4:5)

- **Painted oil-portrait style**, head and upper chest, three-quarter face turned slightly towards the viewer. The same painter's hand across all 162 portraits.
- The likeness of the real person is based on public-domain photographs from roughly 1940–44. Use the correct uniform, rank insignia and medals for their nation, branch and rank, but follow content rule 2 for German uniforms.
- The **face must be centred horizontally, with the eyes at y ≈ 250**. Head and shoulders fill the frame. The game crops a **circle of radius about 200 px centred at (256, 270)** for the on-map medallion, and uses the full rectangle in the generals panel.
- Background: an opaque, softly blurred painted backdrop in a muted tone matching the nation (field grey, khaki, horizon blue, olive, navy for admirals, sky for air commanders).
- **Heroes** (`kind = hero` in the subject column) are often lesser-known soldiers, snipers or pilots. If no reliable likeness exists, paint a plausible individual with the correct uniform, gear and age. Never leave a blank silhouette.

### 3.3 Cities — `cities/<region>_<kind>.png` (512×384)

There are 9 architectural regions × 4 kinds = 36 files. The `notes` column gives the style of each region and kind.

- Miniature diorama of a cluster of buildings, the same 30° three-quarter view, light from the top-left.
- Ground line at **y = 352**, cluster centred, at most 440 px wide and 300 px tall. Include a small patch of cobbles or ground under the buildings, but **no square base and no background**.
- `port` has a strip of water along the bottom edge with a quay.
- These render at about 60–110 px wide on screen, so emphasise roof lines and towers.

### 3.4 Landmarks — `landmarks/<province_id>.png` (512×384)

- Same rules as cities. The named landmark is the hero of the composition, with 2–4 surrounding buildings, **as it looked around 1939** (e.g. the Sagrada Família unfinished).
- These replace the generic capital or city sprite for that province, so they must be just as readable at 100 px.

### 3.5 Terrain glyphs — `terrain/` (256×256)

Small decorative marks scattered over the map: plains, forest, hills, mountains, desert, marsh, urban outskirts. Muted, low-contrast, painterly, same top-left light. They sit under the units, so they must stay quiet.

### 3.6 Effects — `fx/` (2048×256)

Horizontal sprite sheets of **8 frames, 256×256 each**, played at 16–20 fps: explosion, muzzle flash, smoke, naval splash, bomb impact, flak burst. Use a transparent background; additive-looking fire is fine.

### 3.7 Icons — `icons/` (128×128)

Painted brass or gold icons on a transparent background, readable at 24 px, consistent stroke weight. No text.

### 3.8 Events — `events/<event_id>.jpg` (1200×675)

- One illustration per historical event, in the style of a **1940s war-correspondent painting** or a newspaper photogravure: sepia or desaturated colour with a slight halftone or grain.
- Use the date, place and description in `notes`. Depict the moment: troops crossing a border, ships, aircraft, a city skyline, people signing at a table seen from a distance, civilians.
- Recognisable leaders may appear small in a crowd or at a table, but are never the focal close-up. Content rules apply.

### 3.9 UI — `ui/`

- `menu_bg.jpg` is a cinematic painted panorama. Keep the **left third calm and darker**, because the menu sits there.
- `paper.jpg` is a seamless aged-paper tile.

## 4. Workflow

1. **Style test first.** Before producing everything, deliver this pilot batch of 12 files as `art-pack-00-pilot.zip` and wait for approval. The style is locked after approval.
   - Units: `units/pz4h.png`, `units/t34_76.png`, `units/m4.png`, `units/ger_inf_39.png`, `units/bf109e.png`, `units/spitfire1.png`, `units/bismarck.png`.
   - Portraits: `portraits/guderian.png`, `portraits/zhukov.png`.
   - Cities and landmarks: `cities/germanic_capital.png`, `cities/russian_industry.png`, `landmarks/paris.png`.
2. Then deliver in this order, each batch ≤ 300 MB:
   - priority 1 units;
   - priority 1 portraits;
   - priority 1 cities and landmarks;
   - priority 2;
   - priority 3.
3. Generate the files in a consistent pipeline (same model, seed family, prompt template and post-processing) so they match.

## 5. Quality checklist (check every file)

- [ ] Exact file name and canvas size as in the checklist; transparent PNG where required.
- [ ] Faces right, 30° three-quarter view, light from the top-left, no painted outline.
- [ ] Anchor respected: ground line y = 448 for land units, waterline y = 400 for ships, centre for aircraft, ground line y = 352 for cities, eyes at y ≈ 250 for portraits.
- [ ] The model, uniform and camouflage match the subject and year; nothing anachronistic (e.g. no Tiger in 1939 colours, no StG 44 in 1940).
- [ ] No national insignia on vehicles, aircraft or ships; no Nazi or fascist symbols anywhere; no text or watermark.
- [ ] Shrink the image to 64 px and check that you can still tell what it is.
