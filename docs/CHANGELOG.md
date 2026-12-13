## Hex movement and historical photographs · 2026-12-13

Start as Germany. Check the [opening newspaper](screens/hex-news.jpg) and follow the credit link. All 87 stories have local historical material. Some reuse context photos or maps. The [German roster](screens/hex-people.jpg) now uses 29 individual archival portraits. Image authors, sources, edits and licenses are listed in public/art/archive.html.

Select the infantry at Wien and hover over Nitra. The [route](screens/hex-path.jpg) passes through Bratislava for two points. Each edge costs one point. Contact can end a march early. The 3,583 hexes approximate coastlines and borders. Earlier saves redistribute stacks to available cells. Two or three adjacent enemies of the same domain reduce attack and defense by 20%. Four to six reduce them by 40%. Air units are exempt. Check the unit panel and the [attack sequence](screens/hex-fire.jpg) at normal speed. Infantry changes pose and other unit types use movement and effects specific to their class.

Rebuild cells with python3 scripts/hex_grid.py after changing the geographic map. Automated checks cover routes, occupancy, flanking, save migration and asset coverage. Chrome desktop was tested. Physical phones remain untested.

## Field recordings and score · 2026-12-13

The 78 sound families use original offline synthesis, with three variants per family. Run `npm run dev` and visit `/?audiolab`. The triangle auditions the mix. Numbered buttons isolate a variant. Listen for direction and pitch changes on the flyby, overlapping transients in the land battle and the low roll under winter wind. Use the square to stop playback. The score buttons solo each stem. The campaign mixes the four synchronized map parts using nearby battles and capital pressure.

Rebuild with `python3 scripts/render_audio.py /absolute/path/outside/checkout bank music` using NumPy, SciPy and FFmpeg. WAV masters stay outside Git. Rain is a periodic ambience cue. Engine and combat voices are stylised approximations. Chrome decoded all 234 Opus effects. Device speaker and headphone listening tests remain open. Integrity, 100 turns and production build passed.

## Atlas · 2026-12-13

Review `docs/screens/before` and `docs/screens/map` at the same five camera positions. The spherical LCC raster is 8800 × 6688 with a low-resolution overview, baked shallow water, twenty mipmapped WebP tiles and seven painted terrain marks. The atlas adds 206 river paths and 97 lake polygons. Political fills multiply at 69%. Look for dashed fronts, curved labels and the seasonal snow transition. The winter screenshot uses a January date in a disposable browser session. The rules still use December through February.

Local headless Chrome, 1280 × 760, panning from Moscow to Berlin, measured 59.7 fps and about 283 draw calls per frame before the final painted marks. The menu appeared in 0.86 s on localhost. The atlas retains up to six visible detail tiles plus an overview. Actual device performance, especially phone memory and broadband cold loads, still needs checking. Province, edge and neutral arrays matched the original. Data checks, 100 turns and the production build passed.

## Army · 2026-12-13

All seven outstanding priority-one unit files are painted and imported. Compare `docs/screens/army.png` with Poland before the changes. Follow an aircraft or ship, pan to a crowded front and watch the figure turn while the plate and command portraits stay fixed. Smoke, recoil, splashes, bomb runs and fading wrecks have procedural fallbacks and optional sheet support. Cached appearances and ownership avoid rebuilding unchanged graphics.

The local Chrome test exercised movement, all five combat kinds, a wreck and one speed-three AI turn. That turn averaged 58.9 fps with a 33.4 ms longest frame, about 250 draws per frame and an estimated 61.4 MiB of resident atlas texture data including mipmaps at that camera. This does not certify mobile or sustained performance. See [the art queue](art/QUEUE.md) for 396 unpainted files and 10 requested accuracy revisions. The campaign rules are unchanged.

## Playback and fallback verification · 2026-12-13

Use `python3 scripts/review_media.py` against the local dev server with Playwright and optional CHROME pointing to a Chromium binary. The test exercises the five lab scenarios, checks decoding, repeated variants and the voice limit, then blocks Opus, a fallback MP3 and optional map art to exercise recovery. It uses a disposable browser context. The menu track measures −19.8 LUFS integrated in the Opus file. The data check also enforces score presence and the relief budget.

## Audio lab and timing · 2026-12-13

The lab now solos each stem independently of campaign intensity, filters IDs and releases the previous solo promptly. The mixer schedules related layers against a single playback clock after decoding and warms movement loops. Browser tests metered all five solos, found a maximum sampled amplitude of 0.67 during the battle scenario and checked 234 decoded variants. The integrity check, simulation and build passed. A separate encoded-file scan identified overshoots on 28 effects for remastering.

## Encoded loudness · 2026-12-13

All 234 mono variants were mastered by category with a decoded true-peak check. Run `python3 scripts/render_audio.py /path/to/wav-masters remaster` to re-encode effects without changing the score. The scan of 478 files including both codecs found a highest peak of −1.1 dBTP. The ten music encodings measured −20.5 through −19.8 LUFS integrated. The browser scenarios, fallback checks, simulation and production build passed.

## Effect strips · 2026-12-13

Six original eight-frame animations now cover ground explosions, smoke, muzzle flashes, flak, bomb impacts and water columns. Rebuild with `CHROME=/path/to/chrome node scripts/render_fx.mjs /tmp/fx.zip` then import as an art archive. The renderer reuses frame textures and mirrors the muzzle strip. [The test scene](screens/effects.png) deliberately displays all six effects together for inspection. The pack now has 274 entries with 390 missing illustrations and 10 redraws in the updated queue.

Run `python3 scripts/benchmark_map.py` against the production preview, with CHROME set if needed. The test uses two viewport sizes on the same computer. On Apple M1 the 1280 × 760 run reached 60 fps during continuous panning and 58.6 fps on the first speed-three turn, with some 33 ms frames. The 25 Mbps, 40 ms latency profile reached the cold menu in 1.24 seconds. The narrow 844 × 390 layout ran at 60.1 fps during panning and 58.8 during the turn. Real phone performance is unverified.

## Turn rendering · 2026-12-13

Asset callbacks now refresh the affected art groups. Label collision checks use a spatial grid. The renderer batches changes from consecutive instant AI replays and yields between nations when it has used the frame budget. Rules, AI decisions and nation order are unchanged.

The benchmark now includes two frames after the last AI action and verifies the final sprite count. On M1 at 1280 × 760, the menu appeared in 1.25 seconds under the 25 Mbps profile. Panning averaged 60.2 fps, with 206 draws per frame and an estimated 61.4 MiB for the atlas. The speed-three turn averaged 59.7 fps with 296 draws per frame. The 844 × 390 high-DPI viewport averaged 60.1 and 59.7 fps respectively. Both turns still had a 33 ms outlier. The 100-turn simulation, integrity check and production build passed.

## Reproducible visual map refresh · 2026-12-13

`npm run build:water` regenerated 206 river paths and 97 lake polygons without changing the checked-in JSON on the tested Python 3.9 environment. The release check verifies all 13 named rivers, water coordinates, the overview and all 20 WebP tile dimensions including edge tiles.

In isolated copies the upstream full Voronoi builder produced 20 adjacency lists different from the published map. The same 20 differed after adding the visual pipeline with GEOS 3.11.4 and 3.13.1. None of those regenerated province changes are included. The release keeps the original province, neutral and edge arrays.

## Command and recruitment · 2026-12-13

Select a unit by its figure or portrait. See [the roster](screens/command.jpg) and [production](screens/recruitment.jpg). Test a German campaign by clicking Guderian's formation and a highlighted target. Listen for a short German order, then check the XP counter after reloading. The music note on each roster card previews the synthesized voice. The 162 portraits include 40 vector studies in a distinct style. Historical resemblance and native speaker review remain open.

Hover over enemy units to review class and leader effects. The same damage preview and recruitment rules serve the player and AI. Recruitment now requires cities, sufficient operational industry and ports for ships. Verify unavailable slots by moving a unit out of a city. Equipment illustrations appear on unit cards and in the expanded production list. Shared imported models use national colours.

Data checks, 100 simulated turns and the production build passed. Desktop Chrome selected the intended figure on 36 of 36 clicks at three zoom levels. A live Pages battle played a German order and preserved both leaders' XP after reload. Touch targeting on a physical phone remains unverified.
