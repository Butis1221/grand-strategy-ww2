# Đại Chiến Lược: Thế Chiến II · Grand Strategy: World War II

Turn-based WWII grand strategy for the browser, inspired by mobile games like *World Conqueror 4*: Europe, North Africa and the Middle East from **1 September 1939** to **1945**, one week per turn.

*Trò chơi chiến thuật theo lượt về Thế chiến II trên trình duyệt: châu Âu, Bắc Phi và Trung Đông từ 1/9/1939, mỗi lượt một tuần. Giao diện tiếng Việt và tiếng Anh.*

## Features

- **Historical map**: 554 land provinces and 43 sea zones represented by 3,583 hexes. Borders follow the 1938–39 frontiers (Polish Corridor, East Prussia, Slovakia, Carpatho-Ukraine under Hungary, Memel, Italian Albania…) with Natural Earth coastlines. Each province is a real city with its period name and today's name.
- **Historical events (87)** on their real dates: the Molotov–Ribbentrop pact, Fall Weiss, the Soviet invasion and partition of Poland, the Winter War, Weserübung, Fall Gelb and Sedan, Dunkirk, the fall of France and Vichy, Mers-el-Kébir, the Baltic annexations, Bessarabia, the Vienna Award, Taranto, Compass, the Afrika Korps, Yugoslavia and Greece, Iraq and Syria, Barbarossa, Moscow, Pearl Harbor, Torch and Case Anton, Stalingrad, Kursk, Husky and the Italian armistice, D-Day, Bagration, Warsaw, Dragoon, Romania and Bulgaria changing sides, the Bulge, Berlin… When an event is your nation's decision (declare war, sign an armistice) you choose.
- **Equipment (200+ types)** with real specifications: crew, weight, armour, gun, speed and production numbers. Combat uses armour thickness against gun penetration, so a Matilda II shrugs off 37 mm guns in 1940 and a Tiger outguns a T-34 in 1943.
- **Commanders and heroes (160)**: Guderian, Rommel, Manstein, Zhukov, Rokossovsky, Montgomery, Patton, de Gaulle, Mannerheim, Anders, Maczek… plus aces, snipers and tank aces (Hartmann, Pokryshkin, Häyhä, Pavlichenko, Kolobanov, Carius, Bader). Each has ratings, traits and a short biography, and serves only during their real career.
- **Rules**: land, air and naval units; terrain and fortifications (Maginot, Westwall, Mannerheim Line, Atlantic Wall, Gustav Line); supply and encirclement; Russian winter; sea transport; fighter interception and flak; strategic bombing; governments in exile; liberation.
- **AI** for all 30+ nations.
- **Presentation**: WebGL map with terrain glyphs, coastal glow, occupation hatching and nation labels; animated combat; newspaper-style event screens; archival photos, illustrated portraits and generated flags; synthesised music and sound effects.

## Play

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
```

Select a unit and hover over a **green** hex to preview the route. Each step costs one point. Click to march, choose **blue** for sea transport or **red** to attack. Use **Production** to buy units and **Commanders** to assign leaders. Drag to pan, scroll to zoom, right-click to deselect.

## Tech stack

- **TypeScript + Vite**
- **PixiJS 8** (WebGL) for the map, units and effects
- **React 19 + Zustand** for the interface
- **Web Audio** for spatial samples and adaptive music with Tone.js fallback
- **Python + Shapely** (`scripts/build_map.py`) to build the province map from geographic data

## Project layout

```
data-src/            source geodata + province seed list (provinces.txt)
scripts/build_map.py builds public/data/europe1939.json
scripts/check-data.ts  validates every id referenced by the data
scripts/simulate.ts  headless all-AI campaign for balancing
src/data/            nations, equipment, commanders, events, 1939 order of battle
src/game/            rules, combat, AI, events engine, turns, save/load
src/render/          PixiJS map renderer
src/ui/              React interface
src/art/             generated flags and portraits
src/audio/           synthesised audio
```

Add or change provinces in `data-src/provinces.txt` and run `npm run build:map` (needs `pip install shapely numpy rasterio scipy Pillow pyshp`), then `python3 scripts/hex_grid.py` and `npm run check`.

## Deploying

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`. Turn it on once under **Settings → Pages → Source: GitHub Actions**.

## Notes on accuracy and content

- Combat ratings are game abstractions derived from real specifications; dates, specifications, biographies and event texts follow standard historical references.
- Germany is shown with the Balkenkreuz military insignia; the game does not display Nazi symbols. Waffen-SS personnel are not included as heroes.
- German commanders and heroes use archival photos. See [individual image credits](public/art/archive.html). You can add your own artwork – see `public/portraits/README.md`.

## Licence and data

- Code: GPL-3.0-or-later (see `LICENSE`).
- 1938 borders: [historical-basemaps](https://github.com/aourednik/historical-basemaps) by A. Ourednik (GPL-3.0).
- Coastlines: [Natural Earth](https://www.naturalearthdata.com/) 1:50m (public domain).

## Map and audio review

Run `npm run dev` and visit `/?audiolab` for isolated sounds and scenarios. See [the changelog](docs/CHANGELOG.md) for the review notes and [audio credits](public/audio/CREDITS.md) for the original score and effects.

For a visual refresh, run `npm run build:water` to rebuild river and lake geometry in the existing map. The relief pipeline also uses the existing province geometry. Reserve `npm run build:map` for province edits. A full rebuild of the original Voronoi map can produce different adjacency lists across environments. Review changes to the province data before accepting a full rebuild.

The rivers and lakes are from [Natural Earth physical vectors](https://www.naturalearthdata.com/downloads/10m-physical-vectors/). Both ZIPs are checked in for offline map builds. For relief, extract [HYP_HR_SR_OB_DR](https://naturalearth.s3.amazonaws.com/10m_raster/HYP_HR_SR_OB_DR.zip) into a temporary directory alongside copies of both ne_10m ZIPs. Run `NE_DATA=/path/to/directory python3 scripts/build_relief.py` with the map packages listed above. Rasterio uses GDAL to project the 1:10m relief. Natural Earth data are [public domain](https://www.naturalearthdata.com/about/terms-of-use/).

## Command and recruitment

Click a figure, its portrait or the unit card to select it. Each hex holds one unit. Two or three adjacent hostile forces reduce attack and defense by 20%, four or more by 40%. This applies separately on land and at sea. Hover over a target to see estimated losses and active combat bonuses. Click a trait in the roster for its trigger, or use the music note to preview a spoken command.

Generals and heroes earn 5 XP per attack, 4 on defence and 8 extra on a kill. Progress is saved by leader ID. Every 30 XP adds a level up to 10. Every 60 XP adds a star up to 5. Each star adds 3 percentage points to attack and defence, each additional level adds 2, and each relevant rating adds 4. Mobile attackers also get 2 points per manoeuvre rating after moving. Logistics adds to organisation recovery. Class and situational bonuses apply before the damage curve and random variation.

Only cities and capitals can recruit. Ships need a port city. Industry is reduced by infrastructure damage, and the production list shows each requirement and number of eligible sites. Recruitment requires an empty deployment hex. Allied hosting for exiles and the US follows the same requirements.

The roster includes 29 German photographic portraits and 133 illustrations. The 162 short voice lines use original text synthesized with eSpeak NG, with variations in language, voice, pitch and speed. No historical recordings or voice cloning were used.
