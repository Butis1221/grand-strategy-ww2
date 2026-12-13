import {career, award, roles, industry, advantage} from './command';
import type { GameState, Unit, NationId, Equipment, UnitClass, TraitId, GeneralDef } from './types';
import { P, isLand, isSea, dist, distFrom, LAND } from './map';
import { EQUIP_BY_ID, EQUIPMENT } from '../data/equipment';
import { CLASSES } from '../data/classes';
import { GENERALS, GENERAL_BY_ID } from '../data/generals';
import { NATION_BY_ID } from '../data/nations';
import {
  landAt, airAt, navalAt, placeUnit, removeUnit, spawnUnit, friendly, hostile, atWar, allied, ctrl, coresOf,
  controlledBy, unitsOf, capitalOf, isWinter, isMud, inWinterZone, log, ym, removeWar, EXILE_NATIONS, nationLabel,
} from './state';

// ============================================================ effects for the renderer
export type Fx =
  | { type: 'move'; unit: number; path: string[]; nation: string }
  | { type: 'combat'; att: number; def: number; from: string; to: string; kind: 'land' | 'air' | 'naval' | 'ranged' | 'bomb'; dmgAtt: number; dmgDef: number; killedAtt: boolean; killedDef: boolean; intercept?: { by: number; from: string; dmg: number } }
  | { type: 'capture'; prov: string; by: string }
  | { type: 'destroy'; unit: number; prov: string }
  | { type: 'spawn'; unit: number; prov: string }
  | { type: 'capitulate'; nation: string }
  | { type: 'sync' };

export const eq = (u: Unit): Equipment => EQUIP_BY_ID[u.equip];
export const cat = (u: Unit) => CLASSES[u.cls].cat;
export const isRangedUnit = (u: Unit) => u.cls === 'art' || u.cls === 'rocket';
const gen = (u: Unit): GeneralDef | undefined => (u.general ? GENERAL_BY_ID[u.general] : undefined);
const hero = (u: Unit): GeneralDef | undefined => (u.hero ? GENERAL_BY_ID[u.hero] : undefined);
export function hasTrait(u: Unit, t: string) {
  if (gen(u)?.traits.includes(t as never)) return true;
  const h = hero(u);
  return !!h && h.traits.includes(t as never) && (!h.forClasses || h.forClasses.includes(u.cls));
}
const nationTrait = (n: string, t: string) => !!NATION_BY_ID[n]?.traits.some(x => x.id === t);

// ============================================================ movement
export function maxMove(u: Unit) {
  let m = eq(u).move ?? CLASSES[u.cls].move;
  if (CLASSES[u.cls].mobile && hasTrait(u, 'blitz')) m += 1;
  return m;
}
export const movesLeft = (u: Unit) => Math.max(0, maxMove(u) - u.moved);
const VEHICLE = new Set<UnitClass>(['mot', 'mech', 'ltank', 'mtank', 'htank', 'td', 'art', 'rocket', 'aa']);

function terrainCost(g: GameState, u: Unit, p: string) {
  const t = P[p].terrain;
  const veh = VEHICLE.has(u.cls);
  let c = 1;
  if (t === 'M') c = u.cls === 'mtn' ? 1 : 2;
  else if (t === 'S' && veh) c = 2;
  else if (t === 'F' && veh && (u.cls === 'htank')) c = 2;
  if (veh && isMud(g) && inWinterZone(p)) c += 1;
  return c;
}
function blitzCapable(g: GameState, u: Unit) {
  return CLASSES[u.cls].mobile && (nationTrait(u.nation, 'blitz') || hasTrait(u, 'blitz'));
}
export const enemyLandNear = (g: GameState, n: string, p: string) => P[p].adj.some(a => { const e = landAt(g, a); return !!e && hostile(g, n, e.nation); });

export interface MoveOpt { prov: string; path: string[]; capture: boolean; mode: 'march' | 'rail' | 'sea' }

/** All provinces a land unit can reach this turn by marching. */
export function landMoves(g: GameState, u: Unit): Map<string, MoveOpt> {
  const out = new Map<string, MoveOpt>();
  if (u.acted || cat(u) !== 'land') return out;
  const start = movesLeft(u);
  if (start <= 0) return out;
  type S = { p: string; left: number; path: string[]; first: boolean };
  const best = new Map<string, number>([[u.prov, start]]);
  const queue: S[] = [{ p: u.prov, left: start, path: [u.prov], first: true }];
  while (queue.length) {
    const s = queue.shift()!;
    for (const q of P[s.p].adj) {
      if (!isLand(q)) continue;
      const c = ctrl(g, q);
      const occupant = landAt(g, q);
      const cost = terrainCost(g, u, q);
      if (cost > s.left && !s.first) continue;
      let left = Math.max(0, s.left - cost);
      let capture = false;
      if (friendly(g, u.nation, c)) {
        if (occupant && !friendly(g, u.nation, occupant.nation)) continue;
      } else if (hostile(g, u.nation, c)) {
        if (occupant) continue;
        capture = true;
        if (!blitzCapable(g, u)) left = 0;
      } else continue; // neutral or unowned: impassable
      if (enemyLandNear(g, u.nation, q)) left = 0; // zone of control
      const path = [...s.path, q];
      if (!occupant && !out.has(q)) out.set(q, { prov: q, path, capture, mode: 'march' });
      if ((best.get(q) ?? -1) < left) {
        best.set(q, left);
        // cannot continue past a captured province unless blitz; occupied friendly provinces can be passed through
        if (left > 0) queue.push({ p: q, left, path, first: false });
      }
    }
  }
  out.delete(u.prov);
  return out;
}

/** Strategic redeployment by rail through friendly territory (uses the whole turn). */
export function railMoves(g: GameState, u: Unit, maxSteps = 10): Map<string, MoveOpt> {
  const out = new Map<string, MoveOpt>();
  if (cat(u) !== 'land' || u.moved > 0 || u.acted) return out;
  if (!friendly(g, u.nation, ctrl(g, u.prov))) return out;
  const seen = new Map<string, string[]>([[u.prov, [u.prov]]]);
  let frontier = [u.prov];
  for (let k = 0; k < maxSteps && frontier.length; k++) {
    const next: string[] = [];
    for (const f of frontier) for (const q of P[f].adj) {
      if (!isLand(q) || seen.has(q) || !friendly(g, u.nation, ctrl(g, q))) continue;
      const path = [...seen.get(f)!, q];
      seen.set(q, path); next.push(q);
      if (!landAt(g, q) && !enemyLandNear(g, u.nation, q)) out.set(q, { prov: q, path, capture: false, mode: 'rail' });
    }
    frontier = next;
  }
  return out;
}

/** Naval transport of a land unit from a friendly port to any coastal province (landing on empty enemy coasts captures them). */
export function seaMoves(g: GameState, u: Unit, maxZones = 6): Map<string, MoveOpt> {
  const out = new Map<string, MoveOpt>();
  if (cat(u) !== 'land' || u.moved > 0 || u.acted) return out;
  const here = P[u.prov];
  if (!here.port || !friendly(g, u.nation, ctrl(g, u.prov))) return out;
  const zones = new Map<string, string[]>();
  let frontier: string[] = [];
  for (const z of here.adj) if (isSea(z) && seaPassable(g, u.nation, z)) { zones.set(z, [u.prov, z]); frontier.push(z); }
  for (let k = 1; k < maxZones && frontier.length; k++) {
    const next: string[] = [];
    for (const z of frontier) for (const q of P[z].adj) if (isSea(q) && !zones.has(q) && seaPassable(g, u.nation, q)) { zones.set(q, [...zones.get(z)!, q]); next.push(q); }
    frontier = next;
  }
  for (const [z, path] of zones) for (const q of P[z].adj) {
    if (!isLand(q) || q === u.prov || out.has(q) || landAt(g, q)) continue;
    const c = ctrl(g, q);
    if (friendly(g, u.nation, c)) out.set(q, { prov: q, path: [...path, q], capture: false, mode: 'sea' });
    else if (hostile(g, u.nation, c)) out.set(q, { prov: q, path: [...path, q], capture: true, mode: 'sea' });
  }
  return out;
}
function seaPassable(g: GameState, n: string, z: string) {
  const ships = navalAt(g, z);
  const enemy = ships.some(s => hostile(g, n, s.nation) && s.cls !== 'ss');
  const own = ships.some(s => friendly(g, n, s.nation));
  return !enemy || own;
}

export function navalMoves(g: GameState, u: Unit): Map<string, MoveOpt> {
  const out = new Map<string, MoveOpt>();
  if (cat(u) !== 'naval' || u.acted) return out;
  const start = movesLeft(u);
  if (start <= 0) return out;
  const seen = new Map<string, number>([[u.prov, start]]);
  const queue: { p: string; left: number; path: string[] }[] = [{ p: u.prov, left: start, path: [u.prov] }];
  while (queue.length) {
    const s = queue.shift()!;
    for (const q of P[s.p].adj) {
      if (isSea(q)) {
        const left = navalAt(g, q).some(x => hostile(g, u.nation, x.nation)) ? 0 : s.left - 1;
        if ((seen.get(q) ?? -1) >= left) continue;
        seen.set(q, left);
        out.set(q, { prov: q, path: [...s.path, q], capture: false, mode: 'march' });
        if (left > 0) queue.push({ p: q, left, path: [...s.path, q] });
      } else if (P[q].port && friendly(g, u.nation, ctrl(g, q)) && isSea(s.p)) {
        if (!out.has(q)) out.set(q, { prov: q, path: [...s.path, q], capture: false, mode: 'march' });
      }
    }
  }
  out.delete(u.prov);
  return out;
}

export function airMoves(g: GameState, u: Unit): Map<string, MoveOpt> {
  const out = new Map<string, MoveOpt>();
  if (cat(u) !== 'air' || u.acted || u.moved > 0) return out;
  const r = (eq(u).range ?? 2) + 2;
  for (const [q, d] of distFrom(u.prov, r)) {
    if (d === 0 || !isLand(q) || airAt(g, q) || !friendly(g, u.nation, ctrl(g, q))) continue;
    out.set(q, { prov: q, path: [u.prov, q], capture: false, mode: 'march' });
  }
  return out;
}

export function allMoves(g: GameState, u: Unit): Map<string, MoveOpt> {
  const c = cat(u);
  if (c === 'air') return airMoves(g, u);
  if (c === 'naval') return navalMoves(g, u);
  const m = landMoves(g, u);
  for (const [k, v] of railMoves(g, u)) if (!m.has(k)) m.set(k, v);
  for (const [k, v] of seaMoves(g, u)) if (!m.has(k)) m.set(k, v);
  return m;
}

/** Execute a move. Returns false if not allowed. */
export function moveUnit(g: GameState, u: Unit, to: string, fx: Fx[], opt?: MoveOpt): boolean {
  const o = opt ?? allMoves(g, u).get(to);
  if (!o) return false;
  fx.push({ type: 'move', unit: u.id, path: o.path, nation: u.nation });
  const c = cat(u);
  if (c === 'land') {
    // capture every hostile province along a blitz path
    for (const p of o.path.slice(1)) if (isLand(p) && hostile(g, u.nation, ctrl(g, p)) && !landAt(g, p)) captureProvince(g, p, u.nation, fx);
    placeUnit(g, u, to);
    if (o.mode === 'march') u.moved += o.path.slice(1).reduce((s, p) => s + (isLand(p) ? terrainCost(g, u, p) : 1), 0);
    if (o.mode !== 'march' || o.capture && !blitzCapable(g, u) || enemyLandNear(g, u.nation, to)) u.moved = 99;
    if (o.mode !== 'march') { u.acted = true; u.org = Math.max(20, u.org - (o.mode === 'sea' ? 25 : 10)); }
    u.entrench = 0;
  } else if (c === 'naval') {
    placeUnit(g, u, to);
    u.moved += Math.max(1, o.path.length - 1);
    if (isLand(to) || navalAt(g, to).some(x => hostile(g, u.nation, x.nation))) u.moved = 99;
  } else {
    placeUnit(g, u, to);
    u.moved = 99;
  }
  return true;
}

// ============================================================ attack targets
export function attackTargets(g: GameState, u: Unit): string[] {
  if (u.acted) return [];
  const e = eq(u);
  const c = cat(u);
  const out: string[] = [];
  if (c === 'land') {
    if (u.str < 10) return [];
    const range = isRangedUnit(u) ? (e.range ?? 1) : 1;
    for (const [q, d] of distFrom(u.prov, range)) {
      if (d === 0 || !isLand(q)) continue;
      const t = landAt(g, q);
      if (t && hostile(g, u.nation, t.nation)) out.push(q);
    }
  } else if (c === 'air') {
    const r = e.range ?? 2;
    for (const [q, d] of distFrom(u.prov, r)) {
      if (d === 0 && !airTargetsHere(g, u, q)) continue;
      if (airTargetsHere(g, u, q)) out.push(q);
    }
  } else {
    const r = u.cls === 'cv' ? (e.range ?? 3) : 1;
    for (const [q, d] of distFrom(u.prov, r)) {
      const ships = navalAt(g, q).filter(x => hostile(g, u.nation, x.nation));
      if (ships.length && (d <= 1 || u.cls === 'cv')) { out.push(q); continue; }
      if (u.cls === 'ss') continue;
      const t = isLand(q) ? landAt(g, q) : undefined;
      if (t && hostile(g, u.nation, t.nation) && (isSea(u.prov) || u.cls === 'cv') && (d === 1 || u.cls === 'cv')) out.push(q);
    }
  }
  return [...new Set(out)];
}
function airTargetsHere(g: GameState, u: Unit, q: string) {
  const land = isLand(q) ? landAt(g, q) : undefined;
  const air = isLand(q) ? airAt(g, q) : undefined;
  const ships = navalAt(g, q).filter(x => hostile(g, u.nation, x.nation));
  if (u.cls === 'fighter') return !!(air && hostile(g, u.nation, air.nation)) || !!(land && hostile(g, u.nation, land.nation)) || ships.length > 0;
  if (ships.length && (eq(u).sea ?? 0) > 0) return true;
  if (land && hostile(g, u.nation, land.nation)) return true;
  if (air && hostile(g, u.nation, air.nation)) return true;
  if (u.cls === 'strat' && isLand(q) && hostile(g, u.nation, ctrl(g, q)) && (P[q].ind ?? 0) > 0) return true;
  return false;
}

/** Pick the unit that will receive an attack on province q. */
export function pickTarget(g: GameState, u: Unit, q: string): Unit | null {
  const c = cat(u);
  const ships = navalAt(g, q).filter(x => hostile(g, u.nation, x.nation));
  const land = isLand(q) ? landAt(g, q) : undefined;
  const air = isLand(q) ? airAt(g, q) : undefined;
  const hostileLand = land && hostile(g, u.nation, land.nation) ? land : null;
  const hostileAir = air && hostile(g, u.nation, air.nation) ? air : null;
  const bestShip = ships.sort((a, b) => eq(b).cost * b.str - eq(a).cost * a.str)[0] ?? null;
  if (c === 'land') return hostileLand;
  if (c === 'air') {
    if (u.cls === 'fighter') return hostileAir ?? hostileLand ?? bestShip;
    if (bestShip && (eq(u).sea ?? 0) >= 5) return bestShip;
    return hostileLand ?? hostileAir ?? bestShip;
  }
  return bestShip ?? (u.cls !== 'ss' ? hostileLand : null);
}

// ============================================================ combat model
const TERRAIN_DEF: Record<string, number> = { P: 1, F: 1.2, H: 1.25, M: 1.5, D: 1, S: 1.15, U: 1.35 };

function rawOffense(a: Unit, d: Unit): number {
  const ea = eq(a), ed = eq(d);
  const ca = cat(a), cd = cat(d);
  const hd = CLASSES[d.cls].hardness;
  if (cd === 'air') return ca === 'air' ? (ea.air ?? 0) : ca === 'naval' ? (ea.aa ?? 1) : (ea.aa ?? 0.5);
  if (cd === 'naval') {
    if (ca === 'naval') return d.cls === 'ss' ? (a.cls === 'dd' || a.cls === 'cl' ? (ea.sea ?? 0) * 1.3 : (ea.sea ?? 0) * 0.3) : (ea.sea ?? 0);
    if (ca === 'air') return ea.sea ?? ea.hard * 0.5;
    return 0;
  }
  // land target
  let base = ea.soft * (1 - hd) + ea.hard * hd;
  if (ca === 'naval') base = ea.soft;
  if (ca === 'land' && ed.armor > 0 && hd >= 0.3) {
    const f = Math.pow(Math.min(1, Math.max(0.12, ea.pen / ed.armor)), 1.3);
    base = ea.soft * (1 - hd) * f + ea.hard * hd * f;
  }
  if (ca === 'land' && CLASSES[a.cls].hardness >= 0.8 && hd < 0.3) base *= 1.6; // armour exploiting against infantry
  return base;
}
function rawDefense(d: Unit, a: Unit): number {
  const ed = eq(d);
  if (cat(d) === 'air' && cat(a) === 'air') return Math.max(1, (ed.air ?? 0) * 0.7 + ed.def * 0.5);
  return Math.max(1, ed.def);
}

interface Ctx { g: GameState; prov: string; role: 'att' | 'def'; vs: Unit; active?:TraitId[] }
function mult(u: Unit, c: Ctx): number {
  const { g, prov, role } = c;
  const gd = gen(u), hd = hero(u);
  const t = isLand(prov) ? P[prov].terrain! : 'P';
  const ca = cat(u);
  let m = 1;
  // leaders
  let command = 0;
  for (const leader of [gd,hd]) {
    if (!leader || (leader.forClasses && !leader.forClasses.includes(u.cls))) continue;
    const stats = career(g,leader);
    command += role === 'att' ? stats.attack : stats.defense;
    if (role==='att' && CLASSES[u.cls].mobile && u.moved>0) command += 2*leader.mob;
  }
  m *= 1 + command/100;
  m *= 1 + advantage(g,u,c.vs,P[prov],role)/100;
  const skill = (id:TraitId) => {
    if (!hasTrait(u,id)) return false;
    c.active?.push(id);
    return true;
  };
  if (skill('inspiring')) m *= 1.1;
  if (role === 'def' && skill('defender')) m *= 1.2;
  if (CLASSES[u.cls].mobile && role === 'att' && skill('blitz')) m *= 1.15;
  if (t === 'D' && skill('desert')) m *= 1.25;
  if ((t === 'M' || t === 'H') && skill('mountain')) m *= 1.25;
  if (t === 'F' && role === 'att' && skill('partisan')) m *= 1.25;
  if (ca === 'air' && skill('airpower')) m *= 1.2;
  if (ca === 'air' && c.vs && cat(c.vs) === 'air' && skill('ace')) m *= 1.3;
  if (ca === 'air' && cat(c.vs) !== 'air' && skill('stuka')) m *= 1.3;
  if (ca === 'naval' && skill('admiral')) m *= 1.2;
  if (u.cls === 'ss' && skill('submariner')) m *= 1.3;
  if (CLASSES[u.cls].hardness >= 0.8 && ca === 'land' && skill('tank_ace')) m *= 1.25;
  if ((u.cls === 'inf' || u.cls === 'mtn' || u.cls === 'para') && (role==='def' || CLASSES[c.vs.cls].hardness<.3) && skill('sniper')) m *= role === 'att' ? 1.2 : 1.15;
  if (u.cls === 'para' && skill('airborne')) m *= 1.25;
  if (u.cls === 'cav' && skill('cavalry')) m *= 1.2;
  if ((u.cls === 'art' || u.cls === 'rocket') && skill('artillerist')) m *= 1.25;
  if (role==='att' && cat(c.vs)==='land' && (P[prov].city || P[prov].capital || t==='U' || g.provinces[prov].fort>0) && skill('siege')) m *= 1.25;
  if (role === 'att' && skill('commando')) m *= 1.25;
  // national doctrines
  if (ca === 'land' && role === 'att' && nationTrait(u.nation, 'auftrag')) m *= 1.1;
  if (role === 'att' && CLASSES[u.cls].mobile && nationTrait(u.nation, 'blitz') && g.date < '1942-01-01') m *= 1.15;
  if (role === 'def' && nationTrait(u.nation, 'honour')) m *= 1.15;
  if (role === 'def' && nationTrait(u.nation, 'sisu') && (t === 'F' || isWinter(g))) m *= 1.3;
  if (role === 'def' && nationTrait(u.nation, 'oxi') && (t === 'M' || t === 'H')) m *= 1.25;
  if (ca === 'naval' && nationTrait(u.nation, 'navy')) m *= 1.15;
  if (ca === 'naval' && nationTrait(u.nation, 'regia')) m *= 1.1;
  // state
  m *= 0.55 + 0.45 * (u.org / 100);
  m *= 1 + 0.05 * Math.floor(u.xp / 20);
  if ((u.outOfSupply ?? 0) > 0 && !hasTrait(u, 'logistician')) m *= 0.75;
  // winter in the east
  if (ca === 'land' && isWinter(g) && inWinterZone(prov) && !['SOV', 'FIN'].includes(u.nation) && !hasTrait(u, 'winter')) {
    m *= role === 'att' ? 0.7 : 0.85;
    if (g.date >= '1941-11-01' && g.date <= '1942-03-01' && u.nation === 'GER') m *= 0.85;
  }
  // difficulty
  const isPlayer = u.nation === g.player;
  const diff = g.difficulty;
  if (diff === 1) m *= isPlayer ? 1.15 : 0.92;
  if (diff === 3) m *= isPlayer ? 0.95 : 1.1;
  return m;
}

function defenderTerrain(g: GameState, d: Unit, a: Unit, prov: string): number {
  if (!isLand(prov) || cat(d) !== 'land') return 1;
  const t = P[prov].terrain!;
  let m = TERRAIN_DEF[t] ?? 1;
  const fort = g.provinces[prov].fort;
  if (fort > 0 && !hasTrait(a, 'commando')) m *= 1 + fort * (d.nation === 'FRA' || d.nation === 'VIC' ? 0.28 : 0.18);
  m *= 1 + 0.06 * d.entrench;
  return m;
}
function attackerTerrain(a: Unit, prov: string): number {
  if (!isLand(prov) || cat(a) !== 'land') return 1;
  const t = P[prov].terrain!;
  if (CLASSES[a.cls].hardness >= 0.8 && (t === 'F' || t === 'M' || t === 'S' || t === 'U')) return 0.8;
  return 1;
}

function lanchester(att: number, def: number, scale: number) {
  const a2 = att * att, d2 = def * def;
  return scale * a2 / (a2 + d2 + 0.0001);
}

export function activeSkills(g:GameState,u:Unit,vs:Unit,prov:string,role:'att'|'def') {
  const active:TraitId[]=[];
  mult(u,{g,prov,role,vs,active});
  return active;
}

export interface Preview { dmgDef: number; dmgAtt: number; counter: boolean }

/** Deterministic expected result (used by the UI preview and the AI). */
export function previewCombat(g: GameState, a: Unit, d: Unit, prov = d.prov): Preview {
  const ranged = isRangedUnit(a) || cat(a) === 'air' && cat(d) !== 'air' || cat(a) === 'naval' && cat(d) === 'land';
  const atk = rawOffense(a, d) * (0.5 + 0.5 * a.str / 100) * mult(a, { g, prov, role: 'att', vs: d }) * attackerTerrain(a, prov);
  const def = rawDefense(d, a) * (0.5 + 0.5 * d.str / 100) * mult(d, { g, prov, role: 'def', vs: a }) * defenderTerrain(g, d, a, prov) * 0.8;
  const dmgDef = Math.min(70, lanchester(atk, def, 34));
  let dmgAtt = 0;
  if (!ranged) {
    const catk = rawOffense(d, a) * (0.5 + 0.5 * d.str / 100) * mult(d, { g, prov, role: 'def', vs: a }) * 0.75;
    const cdef = rawDefense(a, d) * (0.5 + 0.5 * a.str / 100) * mult(a, { g, prov, role: 'att', vs: d }) * 0.8;
    dmgAtt = Math.min(60, lanchester(catk, cdef, 34));
  } else if (cat(a) === 'air') {
    // anti-aircraft fire from the target province
    const aa = flakAt(g, a.nation, prov);
    if (aa > 0) dmgAtt = Math.min(40, lanchester(aa, rawDefense(a, d) * 0.9, 22));
  }
  return { dmgDef, dmgAtt, counter: !ranged };
}

function flakAt(g: GameState, attackerNation: string, prov: string) {
  let aa = 0;
  const l = isLand(prov) ? landAt(g, prov) : undefined;
  if (l && hostile(g, attackerNation, l.nation)) aa += (eq(l).aa ?? 1.5) * (l.str / 100);
  for (const s of navalAt(g, prov)) if (hostile(g, attackerNation, s.nation)) aa += (eq(s).aa ?? 1) * (s.str / 100);
  return aa;
}

const rnd = () => 0.86 + Math.random() * 0.28;

export interface AttackResult { ok: boolean; dmgAtt: number; dmgDef: number; killedAtt: boolean; killedDef: boolean; advanced: boolean; target?: number }

export function attack(g: GameState, a: Unit, q: string, fx: Fx[]): AttackResult {
  const none: AttackResult = { ok: false, dmgAtt: 0, dmgDef: 0, killedAtt: false, killedDef: false, advanced: false };
  if (!attackTargets(g, a).includes(q)) return none;
  const d = pickTarget(g, a, q);
  g.stats.battles++;
  // strategic bombing of an empty industrial province
  if (!d) {
    if (a.cls === 'strat' && isLand(q)) {
      const ps = g.provinces[q];
      ps.dmg = Math.min(1, ps.dmg + (P[q].ind && (P[q].capital||P[q].city) ? 0.30 : 0.25) * a.str / 100);
      award(g,a,5);
      a.acted = true; a.moved = 99;
      fx.push({ type: 'combat', att: a.id, def: 0, from: a.prov, to: q, kind: 'bomb', dmgAtt: 0, dmgDef: 0, killedAtt: false, killedDef: false });
      return { ...none, ok: true };
    }
    return none;
  }
  const kind: 'land' | 'air' | 'naval' | 'ranged' = cat(a) === 'air' ? 'air' : cat(a) === 'naval' ? 'naval' : isRangedUnit(a) ? 'ranged' : 'land';

  // fighter interception of air strikes
  let intercept: { by: number; from: string; dmg: number } | undefined;
  if (cat(a) === 'air' && a.cls !== 'fighter') {
    const fighters = Object.values(g.units).filter(f => f.cls === 'fighter' && hostile(g, a.nation, f.nation) && (f.ic ?? 0) < 2 && f.str > 20 && dist(f.prov, q, 4) <= (eq(f).range ?? 2));
    fighters.sort((x, y) => (eq(y).air ?? 0) * y.str - (eq(x).air ?? 0) * x.str);
    const f = fighters[0];
    if (f) {
      f.ic = (f.ic ?? 0) + 1;
      const pv = previewCombat(g, f, a, q);
      const dmg = Math.round(pv.dmgDef * rnd());
      award(g,f,a.str<=dmg?12:4);
      a.str -= dmg;
      intercept = { by: f.id, from: f.prov, dmg };
      // bombers' defensive guns
      const back = Math.round(Math.min(25, lanchester((eq(a).air ?? 1) * 0.8, rawDefense(f, a), 18)) * rnd());
      f.str -= back;
      if (f.str<=0) award(g,a,8);
      if (f.str <= 0) { fx.push({ type: 'destroy', unit: f.id, prov: f.prov }); killUnit(g, f, a.nation); }
      if (a.str <= 0) {
        award(g,a,5);
        fx.push({ type: 'combat', att: a.id, def: d.id, from: a.prov, to: q, kind, dmgAtt: dmg, dmgDef: 0, killedAtt: true, killedDef: false, intercept });
        killUnit(g, a, f.nation);
        return { ...none, ok: true, killedAtt: true, dmgAtt: dmg };
      }
    }
  }

  const pv = previewCombat(g, a, d, q);
  const dmgDef = Math.max(1, Math.round(pv.dmgDef * rnd()));
  const dmgAtt = Math.round(pv.dmgAtt * rnd());
  d.str -= dmgDef; a.str -= dmgAtt;
  d.org = Math.max(0, d.org - (dmgDef * 0.6 + 5));
  a.org = Math.max(0, a.org - (pv.counter ? 12 + dmgAtt * 0.3 : 6));
  award(g,a,d.str<=0?13:5); award(g,d,a.str<=0?12:4);
  a.xp = Math.min(100, a.xp + 5); d.xp = Math.min(100, d.xp + 4);
  a.acted = true;
  if (cat(a) !== 'land' || isRangedUnit(a)) a.moved = 99;
  const killedDef = d.str <= 0, killedAtt = a.str <= 0;
  g.nations[d.nation].casualties += dmgDef; g.nations[a.nation].casualties += dmgAtt;
  fx.push({ type: 'combat', att: a.id, def: d.id, from: a.prov, to: q, kind, dmgAtt: dmgAtt + (intercept?.dmg ?? 0), dmgDef, killedAtt, killedDef, intercept });
  if (killedDef) { a.xp = Math.min(100, a.xp + 8); fx.push({ type: 'destroy', unit: d.id, prov: d.prov }); killUnit(g, d, a.nation); }
  if (killedAtt) { fx.push({ type: 'destroy', unit: a.id, prov: a.prov }); killUnit(g, a, d.nation); }
  let advanced = false;
  if (killedDef && !killedAtt && cat(a) === 'land' && !isRangedUnit(a) && isLand(q) && !landAt(g, q)) {
    fx.push({ type: 'move', unit: a.id, path: [a.prov, q], nation: a.nation });
    if (hostile(g, a.nation, ctrl(g, q))) captureProvince(g, q, a.nation, fx);
    placeUnit(g, a, q);
    a.moved = 99; a.entrench = 0; advanced = true;
  }
  return { ok: true, dmgAtt, dmgDef, killedAtt, killedDef, advanced, target: d.id };
}

export function killUnit(g: GameState, u: Unit, by?: string) {
  if (by && g.nations[by]) g.nations[by].kills++;
  removeUnit(g, u);
}

// ============================================================ capture & capitulation
export function captureProvince(g: GameState, p: string, by: NationId, fx: Fx[]) {
  const ps = g.provinces[p];
  const prev = ps.ctrl;
  let newCtrl = by;
  if (ps.owner && ps.owner !== by && allied(g, ps.owner, by) && g.nations[ps.owner]?.alive) newCtrl = ps.owner; // liberation
  ps.ctrl = newCtrl;
  if (g.nations[newCtrl]?.exile && ps.owner === newCtrl) { g.nations[newCtrl].exile = false; }
  fx.push({ type: 'capture', prov: p, by: newCtrl });
  // enemy aircraft flee, ships sail out
  const air = airAt(g, p);
  if (air && hostile(g, by, air.nation)) relocate(g, air, fx);
  for (const s of navalAt(g, p)) if (hostile(g, by, s.nation)) relocate(g, s, fx);
  const d = P[p];
  if (d.capital || d.city) log(g, { en: `${d.name} captured by ${nationLabel(newCtrl, 'en')}.`, vi: `${d.name} bị ${nationLabel(newCtrl, 'vi')} chiếm.` }, 'capture');
  if (prev) checkCapitulation(g, prev, fx);
  if (ps.owner && ps.owner !== prev) checkCapitulation(g, ps.owner, fx);
}

function relocate(g: GameState, u: Unit, fx: Fx[]) {
  const c = cat(u);
  let dest: string | undefined;
  if (c === 'naval') dest = P[u.prov].adj.find(z => isSea(z));
  else {
    for (const [q, d] of distFrom(u.prov, 4)) if (d > 0 && isLand(q) && friendly(g, u.nation, ctrl(g, q)) && !airAt(g, q)) { dest = q; break; }
  }
  if (dest) { fx.push({ type: 'move', unit: u.id, path: [u.prov, dest], nation: u.nation }); placeUnit(g, u, dest); u.moved = 99; }
  else { fx.push({ type: 'destroy', unit: u.id, prov: u.prov }); killUnit(g, u); }
}

export function checkCapitulation(g: GameState, n: string, fx: Fx[]) {
  const ns = g.nations[n];
  if (!ns || !ns.alive || ns.exile) return;
  const cores = coresOf(g, n);
  if (!cores.length) return;
  if (n === 'FRA' && g.historical && !g.firedEvents.includes('fall_of_france')) return; // handled by the armistice event
  const lost = cores.filter(p => !friendly(g, n, ctrl(g, p))).length / cores.length;
  const cap = capitalOf(g, n);
  const capLost = !!cap && !friendly(g, n, ctrl(g, cap));
  const held = controlledBy(g, n).length;
  if (held === 0 || capLost && lost >= ns.capitulateAt || lost >= Math.max(0.85, ns.capitulateAt + 0.25)) capitulate(g, n, fx);
}

export function capitulate(g: GameState, n: string, fx: Fx[]) {
  const ns = g.nations[n];
  const cores = coresOf(g, n);
  const cap = capitalOf(g, n);
  // the conqueror: whoever holds the capital, else whoever holds most cores
  const tally = new Map<string, number>();
  for (const p of cores) { const c = ctrl(g, p); if (c && hostile(g, n, c)) tally.set(c, (tally.get(c) ?? 0) + 1); }
  let captor: string | undefined = cap && ctrl(g, cap) && hostile(g, n, ctrl(g, cap)) ? ctrl(g, cap)! : [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!captor) captor = [...g.wars].map(w => w.split('|')).find(([x, y]) => x === n || y === n)?.find(x => x !== n) ?? undefined;
  for (const p of LAND) {
    const ps = g.provinces[p];
    if (ps.ctrl !== n) continue;
    if (ps.owner && ps.owner !== n && captor && allied(g, ps.owner, captor) && g.nations[ps.owner]?.alive) ps.ctrl = ps.owner;
    else ps.ctrl = captor ?? null;
    fx.push({ type: 'capture', prov: p, by: ps.ctrl ?? '' });
  }
  const exile = EXILE_NATIONS.has(n);
  for (const u of unitsOf(g, n)) {
    const safe = exile && (isSea(u.prov) || friendly(g, n, ctrl(g, u.prov)) && ctrl(g, u.prov) !== null);
    if (!safe) { fx.push({ type: 'destroy', unit: u.id, prov: u.prov }); removeUnit(g, u); }
  }
  ns.surrendered = g.date;
  if (exile) {
    ns.exile = true;
    log(g, { en: `${nationLabel(n, 'en')} has capitulated. Its government continues the fight in exile.`, vi: `${nationLabel(n, 'vi')} đã đầu hàng. Chính phủ lưu vong tiếp tục chiến đấu.` }, 'war');
  } else {
    ns.alive = false;
    for (const w of [...g.wars]) { const [x, y] = w.split('|'); if (x === n || y === n) removeWar(g, x, y); }
    log(g, { en: `${nationLabel(n, 'en')} has capitulated.`, vi: `${nationLabel(n, 'vi')} đã đầu hàng.` }, 'war');
  }
  fx.push({ type: 'capitulate', nation: n });
}

export function annex(g: GameState, n: string, by: string, fx: Fx[]) {
  for (const p of LAND) {
    const ps = g.provinces[p];
    if (ps.owner === n) { ps.owner = by; ps.ctrl = by; fx.push({ type: 'capture', prov: p, by }); }
    else if (ps.ctrl === n) { ps.ctrl = by; fx.push({ type: 'capture', prov: p, by }); }
  }
  for (const u of unitsOf(g, n)) { fx.push({ type: 'destroy', unit: u.id, prov: u.prov }); removeUnit(g, u); }
  g.nations[n].alive = false;
  for (const w of [...g.wars]) { const [x, y] = w.split('|'); if (x === n || y === n) removeWar(g, x, y); }
}

// ============================================================ economy & production
export function provinceIncome(g: GameState, p: string, n: string) {
  const d = P[p], ps = g.provinces[p];
  let v = 1 + (d.city ? 2 : 0) + (d.capital ? 4 : 0) + (d.ind ?? 0) * 2.5 + (d.res ? 1.5 : 0);
  if (d.oil) v += n === 'ROM' && nationTrait('ROM', 'oil') ? 6 : 3;
  const core = ps.owner === n || ps.owner && allied(g, ps.owner, n);
  v *= core ? 1 : 0.5;
  v *= 1 - ps.dmg * 0.6;
  return v;
}

export function upkeep(g: GameState, n: string) {
  return unitsOf(g, n).reduce((s, u) => s + eq(u).cost * 0.02, 0);
}

export function grossIncome(g: GameState, n: string) {
  const ns = g.nations[n];
  if (!ns.alive) return 0;
  let inc = controlledBy(g, n).reduce((s, p) => s + provinceIncome(g, p, n), 0);
  if (nationTrait(n, 'empire') && ns.alive) inc += 20;
  const def = NATION_BY_ID[n];
  if (def?.incomeBonus) inc += ns.faction === 'allies' ? def.incomeBonus * 2 : def.incomeBonus * 0.4;
  if (ns.exile) inc += 15;
  if (ns.ai) inc *= g.difficulty === 1 ? 0.9 : g.difficulty === 3 ? 1.15 : 1;
  return inc;
}
export const netIncome = (g: GameState, n: string) => grossIncome(g, n) - upkeep(g, n);

const EQUIP_ALIAS: Record<string, string> = { VIC: 'FRA' };
export function buildable(g: GameState, n: string): Equipment[] {
  const now = ym(g.date);
  const alias = EQUIP_ALIAS[n];
  return EQUIPMENT.filter(e => (e.nations.includes(n) || (alias && e.nations.includes(alias))) && e.from <= now && (!e.until || e.until >= now))
    .filter(e => !(n === 'FRA' && g.nations.FRA.exile && e.id === 'fra_inf_39' && g.date >= '1943-06-01'));
}
export function unitCost(g: GameState, n: string, e: Equipment) {
  let c = e.cost;
  if (nationTrait(n, 'deep') && (e.cls === 'inf' || e.cls === 'mtn' || e.cls === 'cav')) c *= 0.85;
  return Math.round(c);
}

/** Provinces where nation n may deploy a new unit of this equipment. */
export function deploySites(g: GameState, n: string, e: Equipment): string[] {
  const c = CLASSES[e.cls].cat;
  const ns = g.nations[n];
  const hosted = ns.exile || n === 'USA';
  const out: string[] = [];
  for (const p of LAND) {
    const pc = ctrl(g, p);
    const d = P[p];
    const own = pc === n;
    const host = hosted && !!pc && pc !== n && allied(g, pc, n) && (d.city || d.capital) && (d.port || d.capital);
    if (!own && !host) continue;
    if (!d.city && !d.capital) continue;
    if (industry(d,g.provinces[p].dmg)<roles[e.cls][1]) continue;
    if (c === 'naval') { if (d.port) out.push(p); continue; }
    if (c === 'land' && landAt(g, p)) continue;
    if (c === 'air' && airAt(g, p)) continue;
    out.push(p);
  }
  return out;
}

const counters = new Map<string, number>();
export function unitName(g: GameState, n: string, e: Equipment): string {
  const key = `${n}:${e.cls}`;
  const k = (counters.get(key) ?? (10 + (Object.keys(g.units).length % 40))) + 1;
  counters.set(key, k);
  const ord = (x: number) => x + (x % 100 >= 11 && x % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][x % 10] ?? 'th');
  const cls = e.cls;
  if (n === 'GER') {
    const m: Partial<Record<UnitClass, string>> = { inf: `${k}. Infanterie-Division`, mtn: `${k}. Gebirgs-Division`, para: `${k}. Fallschirmjäger-Division`, mot: `${k}. Infanterie-Division (mot.)`, mech: `${k}. Panzergrenadier-Division`, ltank: `${k}. Panzer-Division`, mtank: `${k}. Panzer-Division`, htank: `schwere Panzer-Abteilung ${500 + k}`, td: `Panzerjäger-Abteilung ${k}`, art: `Artillerie-Regiment ${k}`, rocket: `Werfer-Regiment ${k}`, aa: `Flak-Regiment ${k}`, fighter: `Jagdgeschwader ${k}`, tac: `Stukageschwader ${k}`, med: `Kampfgeschwader ${k}`, strat: `Kampfgeschwader ${k}`, ss: `U-${k * 13}`, dd: `Z ${k}` };
    if (m[cls]) return m[cls]!;
  }
  if (n === 'SOV') {
    const m: Partial<Record<UnitClass, string>> = { inf: `${ord(k)} Rifle Division`, mtn: `${ord(k)} Mountain Rifle Division`, cav: `${ord(k)} Cavalry Corps`, para: `${ord(k)} Airborne Corps`, ltank: `${ord(k)} Tank Brigade`, mtank: `${ord(k)} Tank Corps`, htank: `${ord(k)} Guards Heavy Tank Regiment`, td: `${ord(k)} SU Regiment`, art: `${ord(k)} Artillery Division`, rocket: `${ord(k)} Guards Mortar Regiment`, aa: `${ord(k)} AA Regiment`, fighter: `${ord(k)} Fighter Aviation Regiment`, tac: `${ord(k)} Shturmovik Regiment`, med: `${ord(k)} Bomber Regiment`, ss: `Shch-${100 + k}` };
    if (m[cls]) return m[cls]!;
  }
  if (CLASSES[cls].cat === 'naval') return `${e.name.replace(/ class.*$/i, '').replace(/\(.*\)/, '').trim()} ${k}`;
  const nm: Record<string, string> = { ENG: '', USA: '', FRA: 'e', ITA: 'ª', POL: '' };
  const suffix = nm[n] !== undefined ? (n === 'FRA' ? `${k}e` : n === 'ITA' ? `${k}ª` : ord(k)) : ord(k);
  return `${suffix} ${CLASSES[cls].name.en.replace(/s$/, '')}`;
}

export function buildUnit(g: GameState, n: string, e: Equipment, p: string, fx: Fx[]): Unit | null {
  const cost = unitCost(g, n, e);
  const ns = g.nations[n];
  if (ns.funds < cost || !deploySites(g, n, e).includes(p)) return null;
  if (!buildable(g,n).includes(e)) return null;
  const u = spawnUnit(g, n, p, e.id, unitName(g, n, e), undefined, 100);
  if (!u) return null;
  ns.funds -= cost;
  u.org = 60; u.moved = 99; u.acted = true;
  fx.push({ type: 'spawn', unit: u.id, prov: p });
  return u;
}

// ============================================================ leaders
export function availableLeaders(g: GameState, n: string): GeneralDef[] {
  const now = ym(g.date);
  const used = new Set(Object.values(g.units).flatMap(u => [u.general, u.hero]).filter(Boolean) as string[]);
  return GENERALS.filter(x => (x.nation === n) && x.from <= now && (!x.until || x.until > g.date) && !used.has(x.id));
}
export function canLead(gd: GeneralDef, u: Unit) {
  if (gd.nation !== u.nation) return false;
  const c = cat(u);
  if (gd.kind === 'hero') return !gd.forClasses || gd.forClasses.includes(u.cls);
  if (gd.kind === 'admiral') return c === 'naval';
  if (gd.kind === 'air') return c === 'air';
  return c === 'land';
}

// ============================================================ supply
export function computeSupply(g: GameState, n: string): Set<string> {
  const ok = new Set<string>();
  const frontier: string[] = [];
  for (const p of LAND) {
    const c = ctrl(g, p);
    if (!friendly(g, n, c)) continue;
    const d = P[p], ps = g.provinces[p];
    const source = d.capital && ps.owner === c || d.port || (ps.owner === n && c === n && (d.city || (d.ind ?? 0) >= 2));
    if (source) { ok.add(p); frontier.push(p); }
  }
  while (frontier.length) {
    const f = frontier.pop()!;
    for (const q of P[f].adj) if (isLand(q) && !ok.has(q) && friendly(g, n, ctrl(g, q))) { ok.add(q); frontier.push(q); }
  }
  return ok;
}
