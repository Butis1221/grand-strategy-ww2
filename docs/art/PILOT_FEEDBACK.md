# Pilot review — art-pack-00 (approved)

The 12 pilot files are **approved** and the style is now locked. They were imported into the game and checked on the live map at several zoom levels. Names, canvas sizes, transparency and anchors were all correct.

Please continue with the full production in the order given in `ART_BRIEF.md` §4, applying these small adjustments:

1. **No outline.** Keep painting without an outline, as in the pilot. The importer now adds the outline, and the brief has been updated to match.
2. **Infantry height.** The `ger_inf_39` trio fills almost the full canvas height (heads at y ≈ 16), so it looks much taller than the tanks on the map. For all `inf` / `mtn` / `para` sprites, keep the heads **no higher than y = 120**, feet still on y = 448. A slightly wider stagger is fine.
3. **Aircraft contrast.** Green and brown camouflage aircraft (`bf109e`, `spitfire1`) blend into the green map at 60 px. Keep the historical colours, but push the value contrast a little: brighter sunlit upper surfaces, a clearly visible canopy, and propeller discs that read as light.
4. **Keep everything else exactly as in the pilot:**
   - the painterly tanks with grounded weathering;
   - the ship rendering;
   - the oil-portrait backgrounds and framing (eyes at y ≈ 250);
   - the city dioramas with a small cobble patch and no base.

You may deliver several zips. Each must keep the `art/<group>/<file>` layout, and any file can be re-sent later to replace an earlier version.
