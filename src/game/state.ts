import type { Faction, GameState, NationId, ProvState, Unit, LText, LogEntry } from './types';
import { P, LAND, SEA, isLand, isSea, distFrom } from './map';
import { NATIONS, NATION_BY_ID } from '../data/nations';
import { EQUIP_BY_ID } from '../data/equipment';
import { CLASSES } from '../data/classes';
import { DEPLOYMENT, START_DATE, START_FACTIONS, START_WARS } from '../data/scenario1939';
import { GENERAL_BY_ID } from '../data/generals';

export const SAVE_VERSION = 3;

/** Nations whose government goes into exile instead of disappearing when they capitulate. */
export const EXILE_NATIONS = new Set(['POL', 'FRA', 'NOR', 'HOL', 'BEL', 'GRE', 'YUG', 'LUX']);

export const CAPITULATE_AT: Record<string, number> = { SOV: 0.75, ENG: 0.6, GER: 0.55, FRA: 0.35, ITA: 0.5, USA: 2 };

// ---------------------------------------------------------------- creation

export function createGame(player: NationId, difficulty = 2): GameState {
  const provinces: Record<string, ProvState> = {};
  for (const id of LAND) {
    const p = P[id];
    provinces[id] = { owner: p.owner ?? null, ctrl: p.owner ?? null, fort: p.fort ?? 0, dmg: 0 };
  }
  for (const id of SEA) provinces[id] = { owner: null, ctrl: null, fort: 0, dmg: 0 };

  const nations: GameState['nations'] = {};
  for (const n of NATIONS) {
    const hasLand = LAND.some(id => P[id].owner === n.id);
    nations[n.id] = {
      id: n.id, alive: hasLand || n.id === 'USA', exile: false,
      faction: START_FACTIONS[n.id] ?? n.faction,
      funds: n.startFunds, income: 0, capital: n.capital || null,
      ai: n.id !== player, generalsUsed: [], casualties: 0, kills: 0,
      capitulateAt: CAPITULATE_AT[n.id] ?? 0.5,
    };
  }
  // nations created later by events
  for (const id of ['VIC', 'CRO']) nations[id].alive = false;

  const g: GameState = {
    version: SAVE_VERSION, scenario: 'europe1939', turn: 1, date: START_DATE, player, historical: true, difficulty,
    provinces, units: {}, nextUnitId: 1, nations, wars: [], firedEvents: [], pendingEvents: [], log: [], stats: { battles: 0 },
  };
  for (const [a, b] of START_WARS) addWar(g, a, b);
  const priority=(id:string)=>['land','air','naval'].indexOf(CLASSES[EQUIP_BY_ID[id].cls].cat);
  for (const d of [...DEPLOYMENT].sort((a,b)=>priority(a[2])-priority(b[2]))) spawnUnit(g, d[0], d[1], d[2], d[3], d[4], d[5] ?? 100);
  for (const u of Object.values(g.units)) { u.moved = 0; u.acted = false; u.org = 100; }
  return g;
}

// ---------------------------------------------------------------- unit index

interface Idx { land: Map<string, number>; air: Map<string, number>; naval: Map<string, number[]> }
const idxCache = new WeakMap<GameState, Idx>();

export function idx(g: GameState): Idx {
  let i = idxCache.get(g);
  if (!i) { i = buildIdx(g); idxCache.set(g, i); }
  return i;
}
export function rebuildIdx(g: GameState) { idxCache.set(g, buildIdx(g)); }
function buildIdx(g: GameState): Idx {
  const i: Idx = { land: new Map(), air: new Map(), naval: new Map() };
  for (const u of Object.values(g.units)) addToIdx(i, u);
  return i;
}
function addToIdx(i: Idx, u: Unit) {
  const cat = CLASSES[u.cls].cat;
  if (cat === 'land') i.land.set(u.prov, u.id);
  else if (cat === 'air') i.air.set(u.prov, u.id);
  else { const a = i.naval.get(u.prov) ?? []; a.push(u.id); i.naval.set(u.prov, a); }
}
function removeFromIdx(i: Idx, u: Unit) {
  const cat = CLASSES[u.cls].cat;
  if (cat === 'land') { if (i.land.get(u.prov) === u.id) i.land.delete(u.prov); }
  else if (cat === 'air') { if (i.air.get(u.prov) === u.id) i.air.delete(u.prov); }
  else { const a = (i.naval.get(u.prov) ?? []).filter(x => x !== u.id); if (a.length) i.naval.set(u.prov, a); else i.naval.delete(u.prov); }
}

export const landAt = (g: GameState, p: string): Unit | undefined => { const id = idx(g).land.get(p); return id ? g.units[id] : undefined; };
export const airAt = (g: GameState, p: string): Unit | undefined => { const id = idx(g).air.get(p); return id ? g.units[id] : undefined; };
export const navalAt = (g: GameState, p: string): Unit[] => (idx(g).naval.get(p) ?? []).map(id => g.units[id]).filter(Boolean);
export const unitsAt = (g: GameState, p: string): Unit[] => {
  const out: Unit[] = []; const l = landAt(g, p); if (l) out.push(l); const a = airAt(g, p); if (a) out.push(a); out.push(...navalAt(g, p)); return out;
};

export function occupied(g:GameState,id:string) {
  const i=idx(g);
  return i.land.has(id)||i.air.has(id)||i.naval.has(id);
}

// Old campaigns and scripted reinforcements can contain stacked counters.
export function openCell(g:GameState,p:string,n:string,kind:'land'|'air'|'naval'){
  if(!occupied(g,p))return p;
  for(const q of distFrom(p,8).keys()){
    if(occupied(g,q))continue;
    if(kind==='naval'?isSea(q):isLand(q)&&friendly(g,n,ctrl(g,q)))return q;
  }
}
export function migrateHexes(g:GameState){
  for(const p of Object.values(P))if(!g.provinces[p.id]){
    const parent=g.provinces[p.region!];
    g.provinces[p.id]={...parent,fort:0,dmg:0};
  }
  const units=Object.values(g.units).sort((a,b)=>Number(CLASSES[a.cls].cat!=='land')-Number(CLASSES[b.cls].cat!=='land'));
  g.units={}; rebuildIdx(g);
  for(const u of units){
    const dest=openCell(g,u.prov,u.nation,CLASSES[u.cls].cat);
    if(!dest)throw Error('No free cell '+u.prov);
    u.prov=dest; g.units[u.id]=u; addToIdx(idx(g),u);
  }
}
export function placeUnit(g: GameState, u: Unit, prov: string) {
  const i = idx(g);
  removeFromIdx(i, u);
  u.prov = prov;
  addToIdx(i, u);
}

export function removeUnit(g: GameState, u: Unit) {
  removeFromIdx(idx(g), u);
  delete g.units[u.id];
  if (u.general) { const n = g.nations[u.nation]; n.generalsUsed = n.generalsUsed.filter(x => x !== u.general); }
  if (u.hero) { const n = g.nations[u.nation]; n.generalsUsed = n.generalsUsed.filter(x => x !== u.hero); }
}

export function spawnUnit(g: GameState, nation: NationId, prov: string, equip: string, name: string, general?: string, str = 100): Unit | null {
  const e = EQUIP_BY_ID[equip];
  if (!e || !P[prov]) { console.warn('bad spawn', nation, prov, equip); return null; }
  const cell=openCell(g,prov,nation,CLASSES[e.cls].cat);
  if(!cell)return null;
  prov=cell;
  const u: Unit = {
    id: g.nextUnitId++, nation, equip, cls: e.cls, name, prov, str, org: 70, xp: 0,
    moved: 99, acted: true, entrench: 0,
  };
  g.units[u.id] = u;
  addToIdx(idx(g), u);
  if (general && GENERAL_BY_ID[general]) assignLeader(g, u, general);
  return u;
}

export function assignLeader(g: GameState, u: Unit, gid: string) {
  const gd = GENERAL_BY_ID[gid];
  if (!gd) return;
  const n = g.nations[u.nation];
  // free the leader from any other unit
  for (const o of Object.values(g.units)) {
    if (o.general === gid) o.general = undefined;
    if (o.hero === gid) o.hero = undefined;
  }
  if (gd.kind === 'hero') {
    if (u.hero) n.generalsUsed = n.generalsUsed.filter(x => x !== u.hero);
    u.hero = gid;
  } else {
    if (u.general) n.generalsUsed = n.generalsUsed.filter(x => x !== u.general);
    u.general = gid;
  }
  if (!n.generalsUsed.includes(gid)) n.generalsUsed.push(gid);
}

// ---------------------------------------------------------------- diplomacy

export const warKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const atWar = (g: GameState, a: string, b: string) => a !== b && g.wars.includes(warKey(a, b));
export const faction = (g: GameState, n: string): Faction => g.nations[n]?.faction ?? 'neutral';
export function allied(g: GameState, a: string | null, b: string | null) {
  if (!a || !b) return false;
  if (a === b) return true;
  const fa = faction(g, a);
  return fa !== 'neutral' && fa === faction(g, b) && !atWar(g, a, b);
}
export const friendly = (g: GameState, a: string, b: string | null) => !!b && (a === b || allied(g, a, b));
export const hostile = (g: GameState, a: string, b: string | null) => !!b && atWar(g, a, b);

export function addWar(g: GameState, a: string, b: string) {
  const k = warKey(a, b);
  if (a !== b && !g.wars.includes(k)) g.wars.push(k);
}
export function removeWar(g: GameState, a: string, b: string) {
  const k = warKey(a, b);
  g.wars = g.wars.filter(w => w !== k);
}

/**
 * a declares war on b. Only the declaring nation goes to war, but every member of b's
 * (non-neutral) faction is drawn in on the defender's side.
 */
export function declareWar(g: GameState, a: string, b: string): string[] {
  if (a === b || !g.nations[a]?.alive || !g.nations[b]?.alive) return [];
  const added: string[] = [];
  for (const y of side(g, b)) {
    if (y === a || allied(g, a, y) && y !== b) continue;
    if (!atWar(g, a, y)) { addWar(g, a, y); added.push(warKey(a, y)); }
  }
  return added;
}
function side(g: GameState, n: string): string[] {
  const f = faction(g, n);
  if (f === 'neutral') return [n];
  const out = Object.values(g.nations).filter(x => x.alive && x.faction === f).map(x => x.id);
  return out.includes(n) ? out : [n, ...out];
}

/** Change alignment. Joining a faction makes you its friend, but wars are only started by declarations. */
export function setFaction(g: GameState, n: string, f: Faction) {
  const ns = g.nations[n];
  if (!ns) return;
  ns.faction = f;
  if (f === 'neutral') return;
  for (const other of Object.values(g.nations)) if (other.faction === f) removeWar(g, n, other.id);
}

export const enemiesOf = (g: GameState, n: string) => g.wars.map(w => w.split('|')).filter(([x, y]) => x === n || y === n).map(([x, y]) => (x === n ? y : x));

// ---------------------------------------------------------------- queries

export const ctrl = (g: GameState, p: string) => g.provinces[p]?.ctrl ?? null;
export const owner = (g: GameState, p: string) => g.provinces[p]?.owner ?? null;
export const controlledBy = (g: GameState, n: string) => LAND.filter(id => g.provinces[id].ctrl === n);
export const coresOf = (g: GameState, n: string) => LAND.filter(id => g.provinces[id].owner === n);
export const unitsOf = (g: GameState, n: string) => Object.values(g.units).filter(u => u.nation === n);

export function capitalOf(g: GameState, n: string): string | null {
  const c = g.nations[n]?.capital;
  return c && P[c] ? c : null;
}

export const isAI = (g: GameState, n: string) => n !== g.player;

// ---------------------------------------------------------------- dates

export function addDays(iso: string, days: number) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export const month = (iso: string) => +iso.slice(5, 7);
export const year = (iso: string) => +iso.slice(0, 4);
export const ym = (iso: string) => iso.slice(0, 7);

export function isWinter(g: GameState) { const m = month(g.date); return m === 12 || m <= 2; }
export function isMud(g: GameState) { const m = month(g.date); return m === 10 || m === 11 || m === 3 || m === 4; }
/** the harsh continental climate zone (Russia, Finland, eastern Poland, Balkans north) */
export function inWinterZone(p: string) { const d = P[p]; return !!d && isLand(p) && d.lon > 22 && d.lat > 46; }

// ---------------------------------------------------------------- log

export function log(g: GameState, text: LText, kind: LogEntry['kind'] = 'info') {
  g.log.push({ turn: g.turn, date: g.date, text, kind });
  if (g.log.length > 400) g.log.splice(0, g.log.length - 400);
}

export function nationLabel(n: string, lang: 'vi' | 'en') { return NATION_BY_ID[n]?.name[lang] ?? n; }
