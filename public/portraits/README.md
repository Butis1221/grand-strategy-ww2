# Custom portraits

The game includes 162 original illustrations in public/art/portraits. Custom portraits override them. To use your own artwork for a commander:

1. Save the image as `<id>.webp` in this folder (e.g. `rommel.webp`, `zhukov.webp`). Ids are listed in `src/data/generals.ts`.
   A 4:5 portrait (e.g. 240×300 px) looks best.
2. Add the id to `manifest.json`, e.g. `["rommel", "zhukov"]`.

Only use images you have the right to use.
