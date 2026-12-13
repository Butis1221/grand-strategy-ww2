import {hexMap} from './hex';
import type { MapData, ProvinceDef } from './types';

export let MAP: MapData = { meta: { name: '', width: 1, height: 1, kmPerPx: 1, sources: [] }, provinces: [], neutral: [], edges: [] };
export const P: Record<string, ProvinceDef> = {};
export let LAND: string[] = [];
export let SEA: string[] = [];

export function setMap(data: MapData) {
  data=hexMap(data);
  MAP = data;
  for (const k of Object.keys(P)) delete P[k];
  for (const p of data.provinces) P[p.id] = p;
  LAND = data.provinces.filter(p => p.kind === 'land').map(p => p.id);
  SEA = data.provinces.filter(p => p.kind === 'sea').map(p => p.id);
  distCache.clear();
}

export async function loadMap(url = `${import.meta.env.BASE_URL}data/europe1939.json`) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`map load failed: ${res.status}`);
  setMap(await res.json());
}

export const isLand = (id: string) => P[id]?.kind === 'land';
export const isSea = (id: string) => P[id]?.kind === 'sea';

/** graph distance over all provinces (land + sea), cached per source */
const distCache = new Map<string, Map<string, number>>();
export function distFrom(src: string, max = 12): Map<string, number> {
  const key = `${src}|${max}`;
  const c = distCache.get(key);
  if (c) return c;
  const d = new Map<string, number>([[src, 0]]);
  let frontier = [src];
  for (let k = 1; k <= max && frontier.length; k++) {
    const next: string[] = [];
    for (const f of frontier) for (const n of P[f].adj) if (!d.has(n)) { d.set(n, k); next.push(n); }
    frontier = next;
  }
  distCache.set(key, d);
  return d;
}
export const dist = (a: string, b: string, max = 12) => distFrom(a, max).get(b) ?? Infinity;

export function pixelDist(a: string, b: string) {
  const pa = P[a], pb = P[b];
  return Math.hypot(pa.x - pb.x, pa.y - pb.y);
}
