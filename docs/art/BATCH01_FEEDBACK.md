# Review — art-pack-01a and art-pack-01k

All 20 files are **accepted** and imported:
- `units/`: 15 files, including 7 updated pilot files;
- `soldiers/`: 5 files.

The infantry height (heads at y = 120) and the brighter aircraft fixed the pilot notes. Thank you.

## 1. Archives not received

Your `MISSING.txt` reports 410 items remaining, but only **01a** and **01k** reached the developer. Please re-send every archive between them (01b … 01j). Re-sending any file is safe: the newest copy wins.

## 2. Generations that were blocked

Image generation was blocked for `ger_inf_42`, `ger_vgd_44`, `ger_mtn`, `ger_fj` and `CRO_inf`. Describe the uniform and equipment rather than the army or the regime, and keep "no insignia, no emblems" in every prompt. Suggested subjects:

- `ger_inf_42`: "three WWII infantrymen in field-grey wool tunics and trousers, coal-scuttle steel helmets with no decals, bolt-action carbines, Y-strap webbing, mess tins; painted miniature, no insignia, no emblems".
- `ger_vgd_44`: "late-war infantry trio in field-grey short jackets with mottled camouflage smocks, steel helmets with foliage, short assault rifles and a tube anti-tank launcher; no insignia".
- `ger_mtn`: "mountain troops in field-grey with soft peaked mountain caps (plain, no badge), climbing ropes, ice axe, rucksacks, nailed boots; no insignia".
- `ger_fj`: "paratroopers in rimless round steel helmets, splinter-pattern jump smocks, knee pads, a parachute canopy behind; no insignia".
- `CRO_inf`: "1941 Balkan home-guard infantry in olive-grey uniforms, Czech-style steel helmets, bolt-action rifles; no insignia".

## 3. Optional accuracy redraws (low priority)

- `units/pz1.png`: the Panzer I has a small turret offset to the right with **twin machine guns** (no cannon), plus a visible outer girder above the road wheels.
- `units/sov_rifle_39.png` vs `sov_rifle_42.png`: currently almost identical.
  - **1939:** SSh-36 or SSh-39 helmets, greatcoat roll over the shoulder, Mosin rifles.
  - **1942:** SSh-40 helmets, one PPSh-41 with a drum magazine.
- `soldiers/POL_para.png`: add the parachute canopy behind the group, as the brief asks for `para`.

## 4. What to produce next

These appear most often on the 1939 start map:

1. `soldiers/*_inf.png` for all minor nations (48 starting divisions use them).
2. Infantry: `pol_inf`, `fra_inf_39`, `ita_inf`, `eng_inf_39`, `fra_colonial`, `fin_inf`.
3. Aircraft: `i16`, `ju87b`, `he111`, `pzl11`, `gladiator`.
4. Ships: `scharnhorst`, `deutschland`, `u7`, `revenge`.
5. Cavalry: `pol_cav`.
6. Then portraits, cities and landmarks.
