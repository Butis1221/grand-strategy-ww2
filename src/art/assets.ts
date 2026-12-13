/**
 * Painted art pack (public/art/, see docs/art/ART_BRIEF.md).
 * manifest.json lists which files exist; anything missing falls back to the code-drawn art.
 */
export type ArtGroup = 'units' | 'soldiers' | 'generic' | 'cities' | 'landmarks' | 'portraits' | 'events' | 'terrain' | 'fx' | 'icons' | 'ui';

let manifest: Partial<Record<ArtGroup, Set<string>>> = {};

export async function loadArtManifest() {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}art/manifest.json?v=archive1`);
    if (!r.ok) return;
    const j = (await r.json()) as Record<string, string[]>;
    manifest = Object.fromEntries(Object.entries(j).map(([k, v]) => [k, new Set(v)]));
  } catch { manifest = {}; }
}
export const hasArt = (g: ArtGroup, id: string) => !!manifest[g]?.has(id);
export const artUrl = (g: ArtGroup, id: string) => `${import.meta.env.BASE_URL}art/${g}/${id}.webp` + (g === "portraits" ? "?v=archive1" : "");
export const artIds = (g: ArtGroup) => [...(manifest[g] ?? [])];
