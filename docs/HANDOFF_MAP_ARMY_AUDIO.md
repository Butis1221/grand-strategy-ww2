# Handoff: make the map, the army art and the sound much better

You are taking over **Grand Strategy: WWII**, a browser strategy game in the spirit of *World Conqueror 4* (Europe 1939–1945, Vietnamese + English UI). Gameplay, AI, events and the data are done and stable.

Your mission has three workstreams. In every one the bar is: **clearly better than World Conqueror 4**, not "slightly better than now".

| # | Workstream | Goal |
|---|---|---|
| A | **Map** | A painted, living map: relief, rivers, coastlines, seasons, front lines, readable labels |
| B | **Army** | Finish the painted art pack and bring units to life: facing, idle motion, attack, death and movement effects |
| C | **Audio** | Replace the thin synthesised sounds with a real, layered, spatial soundscape: gunfire, aircraft engines, vehicles and tanks, artillery, naval guns, ambience, UI and music |

Read this file fully before writing code. It explains how the project works, the hard rules, and what "done" means.

---

## 0. Getting started

```bash
git clone https://github.com/Butis1221/grand-strategy-ww2.git
cd grand-strategy-ww2
npm ci
npm run dev          # http://localhost:5173
npm run check        # data integrity (provinces, equipment, generals, events)
npm run sim          # headless 100-turn AI simulation (must stay green, ~3 s)
npm run build        # tsc --noEmit + vite build -> dist/
```

**Stack:**
- Vite + TypeScript, PixiJS 8 (WebGL) for the map, React 19 + Zustand for the UI;
- Tone.js for the current audio;
- Python 3 + Shapely for the map build (`npm run build:map`).

**Deploy:** `.github/workflows/deploy.yml` publishes `dist/` to GitHub Pages on every push to `main`. GitHub Pages must be enabled in the repo settings (Source: GitHub Actions).

**Debug handle:** `window.gs` is the Zustand store.
- `gs.getState().g`: game state.
- `gs.getState().view`: the `MapView`.
- `gs.getState().startGame('GER', 2)`: start a game.

**Visual check:**

```bash
npm run build && npx vite preview --port 4173 &
pip install playwright && playwright install chromium
python3 scripts/screenshot.py GER shots/    # 5 screenshots of the map
```

Look at the screenshots yourself after every visual change.

### Where things are

| Path | What |
|---|---|
| `src/render/MapView.ts` | **The map.** Static layers in `buildStatic()`, towns in `buildCities()`, units in `syncUnits()`, animation of game effects in `play(fx)` (move / combat / capture / destroy / spawn / capitulate), explosions in `explosion()`/`burst()`, zoom level-of-detail in `tick()` |
| `src/render/textures.ts` | Procedural textures: ocean, paper grain, occupation hatching, terrain glyphs |
| `src/render/art.ts` | `ArtFactory`: code-drawn fallback figures, plus lazy loading of painted art (`image()`, `unitImage()`, `cityImage()`), region styles, portrait medallions |
| `src/render/units.ts` | `UnitSprite`: base, figure, flag, strength plate, XP chevrons, general/hero medallions |
| `src/art/assets.ts` | Painted art manifest (`public/art/manifest.json`): `hasArt`, `artUrl` |
| `src/audio/audio.ts` | **All current audio.** Generative music and 16 synthesised sound effects (`Sfx` type) |
| `src/game/rules.ts` | Rules. `Fx` is the list of visual/audio events the engine emits |
| `src/game/*`, `src/data/*` | Engine and data. **Do not change gameplay** unless a bug blocks you |
| `scripts/build_map.py` | Builds `public/data/europe1939.json` from `data-src/` (1938 borders, Natural Earth). Lambert Conformal Conic projection; parameters are in `meta.projection` of the output |
| `docs/art/` | Art pack brief, checklist (664 files), review notes |
| `scripts/import_art.py` | Imports an art-pack zip into `public/art/` (validates, WebP, outline, manifest) |
| `scripts/art_status.py` | What is still missing from the art pack |

### Where sounds are triggered today

| Trigger | Code | Current sound |
|---|---|---|
| Player unit moves | `MapView.play` case `move` | `move` (brown noise) |
| Land combat | `combat`, kind `land` | random `gunfire` or `tank` |
| Artillery / naval bombardment | `combat`, kind `ranged` / `naval` | `artillery` / `cannon` |
| Air strike | `combat`, kind `air` / `bomb` | `plane`, then `bomb`; `mg` if intercepted |
| Unit destroyed | `destroy` | `explosion` |
| Nation capitulates | `capitulate` | `fanfare` |
| UI | `store.ts`, `ui/*` | `click`, `select`, `build`, `error`, `event`, `turn`, `fanfare` |

The `combat` fx carries attacker and defender unit ids. Look up `g.units[id]` to get `cls`, `equip` and `nation`. **That is how you pick the right sound**: Stuka vs Lancaster, Tiger vs T-34, MG 42 vs Bren.

---

## 1. Hard rules (non-negotiable)

1. **Licences.** The repo is **GPL-3.0 and public**, so every file in it is redistributed. Use only assets you can legally redistribute:
   - your own code, synthesis or generated output;
   - **CC0 / public domain**: Freesound filtered to "Creative Commons 0", Kenney, OpenGameArt CC0, Natural Earth, VSCO 2 Community Edition, VCSL;
   - CC-BY, with an attribution line.

   Not allowed: Sonniss GDC bundles (no raw redistribution), BBC Sound Effects (non-commercial licence), "royalty-free" packs that forbid redistribution, anything ripped from games or films. Every audio file gets a line in `public/audio/CREDITS.md`: file, source URL, author, licence. Add a check (in `npm run check`) that fails if a file has no credit line.
2. **No Nazi or fascist symbols** anywhere, in art or in sound. No swastikas, SS runes or Nazi eagles; no Horst-Wessel-Lied or other party songs, no recorded speeches of Hitler, Mussolini etc. Do not use real national anthems; write original stings instead.
3. **Do not break gameplay.** `npm run check`, `npm run sim` and `npm run build` must pass on every commit. Do not change balance or rules.
4. **Graceful fallback.** Every new asset is optional at runtime, like the painted art. If a sample or texture is missing, or fails to load, the game uses the current procedural version and keeps working.
5. **Performance budgets:**
   - 60 fps on a mid-range laptop with integrated graphics, and at least 30 fps on a recent phone;
   - first interactive load ≤ 3 s on broadband;
   - total download: ≤ 25 MB for map textures, ≤ 6 MB for sound effects + ambience, ≤ 15 MB for music. Music and ambience load lazily after the menu appears.
6. **Bilingual.** Any new UI text goes through `src/i18n.ts` (vi + en).
7. **Code and docs in English.** Small, focused commits with clear messages.

---

## 2. Workstream C: Audio (highest priority)

Today everything is a few synthesised blips. Make it sound like a war: weighty, varied, spatial and never repetitive.

### 2.1 Engine (`src/audio/`)

Build a small sample-based engine on the Web Audio API. Tone.js `Player`/`Sampler` is fine if you prefer it. It needs:

- **Buses:** `music`, `sfx`, `ambience`, `ui`, each with its own volume and a master compressor/limiter. Add a shared convolution reverb send with a short "open field" impulse and a longer "distant" one.
- **Sound banks:** `public/audio/manifest.json` lists each sound id with its variant files, base gain, pitch range, bus, priority and max voices. Each sound has **3–6 variants** and picks one at random, never the same one twice in a row. Each play gets a random pitch of ±4% and a random gain of ±1.5 dB.
- **Layering:** a sound id can be several layers played together with offsets. Example: a tank shot is a mechanical click, then the cannon crack (+0 ms), a low boom (+10 ms) and a distant echo tail (+120 ms).
- **Spatial:**
  - stereo pan from the event's screen x;
  - gain and low-pass by distance from the camera centre and by zoom, so far events sound muffled and quiet;
  - events off screen play quieter and filtered, or not at all if very far.
- **Voice limiting:** at most about 32 voices in total, with per-sound caps. When over the cap, steal the quietest or oldest voice. A 10-unit battle must not clip.
- **Ducking:** big explosions and event stings briefly duck music and ambience by about 4 dB.
- **Loops:** engine loops and ambience beds with seamless loop points and crossfaded start and stop.
- **Aircraft flyby:** an engine loop whose pan follows the plane sprite across the screen. Add a slight Doppler effect by ramping `playbackRate` up on approach and down on departure, plus a volume swell.
- **Lifecycle:**
  - unlock on first user gesture (already done in `audio.start()`);
  - pause all buses when the tab is hidden;
  - preload the core sound effects after unlock, and lazy-load the rest.
- **Settings:** separate sliders for Music, Effects, Ambience and Interface, saved with the existing settings in `gsww2.settings`.
- **Fallback:** if a sample is missing, call the existing synthesised version in `audio.ts`.

Keep the public API simple, e.g.:

```ts
audio.play(id, { x?, y?, unit? })
audio.loop(id, opts)     // returns a handle with .stop()
audio.ambience(state)
```

Then update the call sites in `MapView.play()`, `store.ts` and `ui/*`.

### 2.2 Sound list

Pick the sound from the unit's class, equipment and nation. Minimum set:

**Small arms and machine guns:**
- Bolt-action rifle volley: Mauser, Lee-Enfield, Mosin and Carcano. One family is fine, with variation.
- Machine guns:
  - **MG 34/42** at about 1,200 rounds/min (the "ripping" sound);
  - Bren and Browning at about 500–600 rounds/min;
  - Maxim and DP at about 550 rounds/min.
- SMG bursts: MP 40, PPSh-41, Thompson.

Short battle bursts of 0.6–1.5 s, with an echo tail.

**Tanks and vehicles:**
- **Engine loops:**
  - light petrol engine (Panzer I/II, tankettes);
  - medium petrol engine (Panzer III/IV, Sherman);
  - heavy Maybach V12 (Tiger, Panther);
  - **diesel** (T-34, KV), with a distinct grumble;
  - truck, half-track and motorcycle.
- **Track clank and squeal** loop, layered on the engine while a unit moves.
- **Tank gun shots by calibre:**
  - 37–50 mm: sharp crack;
  - 75–76 mm;
  - 88 mm: very sharp supersonic crack plus a heavy boom;
  - 122 mm and up.
- **Hits:** armour hit (metallic clang), penetration (crack plus muffled internal blast), ricochet.

**Artillery:**
- Field gun and howitzer firing, and incoming whistle plus impact, both near and far.
- **Rocket salvo:**
  - Katyusha: rippling launch plus a whoosh;
  - Nebelwerfer: the characteristic **"moaning" screech**.
- Anti-aircraft: 20 mm flak bursts, 88 mm flak pops in the sky, Bofors "pom-pom".

**Aircraft:**
- **Engine loops by family:**
  - single-engine fighter (Merlin, DB 605, M-105);
  - radial fighter (Fw 190, I-16);
  - twin-engine bomber (desynchronised drone);
  - four-engine heavy bomber (deep throb);
  - jet (Me 262: turbine whine).
- Flyby and dive. The **Ju 87 dive siren** ("Jericho trumpet") plays when a Ju 87 attacks.
- Strafing guns, bomb whistle plus impact, bomb carpet (staggered explosions), dogfight bursts when intercepted.

**Naval:**
- Battleship main-battery salvo (huge, rolling), secondary guns, destroyer guns.
- Shell splash, torpedo launch plus underwater detonation.
- Submarine dive klaxon and sonar ping. Ship horn on spawn and move.

**Explosions:** small, medium, large and fuel/ammunition cook-off, each with a debris tail. Building collapse for city capture under fire.

**Ambience beds** (loops, crossfaded by camera position and game state):
- distant battle rumble, with intensity from the number of combats near the camera this turn;
- wind (stronger in winter in the north and east), sea and gulls near coasts, rain;
- quiet countryside in peacetime regions.

**Interface:**
- paper and map rustle, wooden or brass button clicks, typewriter for the chronicle;
- rubber stamp for event decisions, telegraph or Morse ping for news, radio static for events;
- coins for production, a "deploy" thump;
- short original fanfares for capture, capitulation, victory and defeat.

### 2.3 Music

Replace the generative synth music with **original orchestral music**. Two ways to make it:
- render it offline from MIDI with CC0 sample libraries (VSCO 2 CE, VCSL; e.g. with `sfizz` or `fluidsynth`); or
- compose it with a proper synthesis or sample setup.

Tracks:
- **Main menu** (2–3 min loop): solemn, brass and strings, snare.
- **Strategic map, calm** (peace or phoney war): low strings, piano, light percussion.
- **Strategic map, war**, as adaptive stems: base, tension and battle layers, crossfaded by war intensity (combats per turn, fronts near the capital).
- **Faction flavour** variations (optional): Axis (martial, low brass), Western Allies (heroic horns), Soviet (choir-like pads, deep low strings; **no real anthems**).
- **Stings:** victory, defeat, capital captured, nation capitulates, major event.

Formats and loudness:
- music around **−20 LUFS integrated**, sound effects normalised by category, true peak −1 dBTP;
- keep 48 kHz WAV masters **outside the repo**, or in Git LFS;
- encode **Opus `.ogg`** and **`.mp3` as a fallback**. Pick the format at runtime with `canPlayType('audio/ogg; codecs=opus')`;
- sound effects in mono at 64–96 kbps; music in stereo at about 112 kbps Opus or 160 kbps MP3.

### 2.4 Audio lab (required for review)

Add a dev-only page or panel (e.g. `?audiolab`) that lists every sound id with play buttons, variant cycling, and its bus and gain. It also needs scenario buttons:
- "10-unit land battle";
- "Stuka attack";
- "battleship duel";
- "flyby left→right";
- "winter front ambience".

The repo owner will review the audio there, so it must make every sound easy to hear in isolation and in context.

### 2.5 Done when

- Every row of the table in §0 "Where sounds are triggered" plays a layered, varied sample, chosen by unit class, equipment and nation.
- Ten repeated attacks do not sound identical. A large AI turn neither clips nor becomes mush.
- Engine loops play while units move, and aircraft pan across the screen.
- Ambience follows the camera and the season; music adapts to war intensity.
- Every file is in `CREDITS.md` with a valid licence, the check passes, and the size budgets hold.

---

## 3. Workstream A: Map

The current map consists of:
- Voronoi provinces inside the 1938 borders;
- a procedural ocean, paper grain and hatching for occupied land;
- scattered terrain glyphs.

It is clean but flat. Make it look like a hand-painted 1940s staff map come alive.

### 3.1 Base terrain

Generate a **shaded-relief and hypsometric base texture** in the game's projection:
- Source: Natural Earth raster (public domain), e.g. *Cross-Blended Hypsometric Tints with Shaded Relief*, 1:10m, or a DEM such as GEBCO or SRTM, rendered with `gdaldem hillshade`.
- Reproject with GDAL using the LCC parameters in `meta.projection`; check `scripts/build_map.py` for the exact formula.
- Output at 2× map size (8800×6688), cut into 2048² WebP **tiles** with mipmaps.
- Add the pipeline as `scripts/build_relief.py`.

In the renderer, draw the relief under the province fills and **multiply** the nation colours over it at about 55–70% opacity, so mountains (the Alps, Carpathians, Caucasus, Scandinavia) read through the political colours. Keep the paper grain on top, subtle.

### 3.2 Water

- **Shallow-water gradient** along coasts from a distance field. Compute it in the build script and bake it into the ocean texture.
- Soft shoreline glow and foam lines; slow animated wave or caustic shimmer (shader or tiling offset). Keep it cheap.
- **Rivers and lakes** from Natural Earth `rivers_lake_centerlines` and `lakes` (10m). Draw them with width by scale rank. Major rivers are mandatory: Rhine, Meuse, Seine, Loire, Elbe, Oder, Vistula, Danube, Dnieper, Don, Volga, Neva, Po. Add them to the map JSON in `build_map.py`.

### 3.3 Terrain, cities, borders

- Replace the glyph scatter with **painted terrain sprites** (`public/art/terrain/*.webp` when delivered; generate your own until then):
  - forest clusters, mountain peaks, marsh reeds (the Pripet Marshes!), desert dunes;
  - placed with Poisson-disk sampling inside provinces of that terrain;
  - never under city or unit anchors.
- **Borders:**
  - national borders as a crisp double line with a soft inner glow in the nation colour;
  - province borders thin and subtle;
  - coastlines with a darker ink line.
- **Front lines:** where two nations at war touch, draw an animated front ribbon (red/black dashes with a slight shimmer) so the war's shape is readable at a glance.
- **Seasons:** from November to March, fade in a **snow overlay** over the north and east, with the latitude cut-off moving with the month. Optionally add mud tint in spring and autumn in the east. The game already has a winter mechanic, so match its dates (check `rules.ts` for `winter`).
- **Labels:**
  - nation names curved along the country's main axis, letter-spaced, in Oswald;
  - province and city labels with collision avoidance;
  - sea names in italic serif, already present;
  - fade labels by zoom so the overview is never cluttered.
- **Optional, if time allows:** railway lines (the game has rail movement), drifting cloud shadows, fog of war beyond the front for the player.

### 3.4 Done when

- Relief, rivers and coast effects are visible at every zoom; the political colours stay clearly readable.
- Fronts and seasons are visible.
- 60 fps holds when panning on integrated graphics. Measure draw calls and texture memory and keep the static layers cached (render textures or tiles).
- Compare before/after screenshots from `scripts/screenshot.py` and commit them under `docs/screens/`.

---

## 4. Workstream B: Army

### 4.1 Finish the art pack

The painted art pipeline is complete:
- the brief is `docs/art/ART_BRIEF.md`;
- the source of truth is `docs/art/ART_CHECKLIST.csv`;
- review notes are in `docs/art/*FEEDBACK.md`;
- zips go through `python3 scripts/import_art.py art-pack.zip`.

254 of 664 files are delivered; `python3 scripts/art_status.py` shows what is missing:
- **portraits** (160);
- **cities** (34) and **landmarks** (62);
- 7 priority-1 sprites;
- the accuracy redraws listed in `docs/art/BATCH02_FEEDBACK.md`;
- generic fallbacks, terrain, effects, icons and event illustrations.

If you can generate images, produce them exactly to the brief: same style, canvas, anchors and content rules. Otherwise, prepare the batches and prompts for the repo owner's art agent.

### 4.2 Bring the units to life (in `units.ts` / `MapView.ts`)

- **Facing:** sprites face right. Mirror a unit to face its movement or attack direction, and default to facing the nearest enemy.
- **Idle motion:**
  - aircraft bob slightly and the propeller disc shimmers;
  - ships have a gentle sway and an animated bow wave and wake;
  - tanks get a subtle exhaust puff now and then.
- **Movement:** dust trail behind land vehicles (snow spray in winter), a short tilt, and a wake for ships. Sync with the engine-loop sound from §2.
- **Attack:**
  - recoil plus a **muzzle flash** (use `fx/muzzle.png` when delivered);
  - tracer lines for machine guns;
  - shell arc plus impact for artillery;
  - bomb drop plus a carpet of explosions for bombers;
  - splash columns for naval fire.
- **Death:** explosion sprite sheet (`fx/explosion.png`), smoke column, burnt wreck decal that fades over a few turns.
- **Readability:**
  - strength plate and flag stay crisp at every zoom;
  - commander medallions remain visible, which the owner explicitly asked for;
  - when several units are close together, reduce overlap with a small offset fan.
- Use the `fx/` sprite sheets when they exist and keep procedural particles as the fallback.

### 4.3 Done when

- All priority-1 art is in, or prepared for the owner's art agent.
- Units turn, move, fire and die with readable, satisfying animation that matches the sound.
- No frame drops during a big AI turn at speed 3.

---

## 5. Suggested order and reporting

1. **Audio engine, audio lab, and the core sound set:** small arms, machine guns, tank guns and engines, artillery, explosions, aircraft engines, UI.
2. Ambience and music (adaptive stems).
3. Map relief, water and rivers; then borders, fronts, seasons and labels.
4. Unit animation and effects, synced with the sounds.
5. Finish or prepare the art pack.

After each milestone:
- run check, sim and build;
- take screenshots, and for audio a short note on what to listen to in the audio lab;
- push to `main`;
- add a short entry to `docs/CHANGELOG.md` describing what changed, how to review it, and any open issues.

Ask the repo owner before:
- adding a paid service;
- changing gameplay;
- adding any asset whose licence you are not certain about.
