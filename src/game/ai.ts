import type { GameState, Unit, Equipment } from './types';
import { P, LAND, isLand } from './map';
import { CLASSES } from '../data/classes';
import {
  landAt, unitsOf, enemiesOf, ctrl, hostile, friendly, capitalOf, assignLeader, navalAt, faction,
} from './state';
import {
  type Fx, attackTargets, pickTarget, previewCombat, attack, landMoves, railMoves, moveUnit, cat, eq, isRangedUnit,
  airMoves, navalMoves, seaMoves, buildable, deploySites, buildUnit, unitCost, availableLeaders, canLead,
} from './rules';

/** Multi-source BFS distance (over land) from every province held by an enemy of n. */
function enemyDistance(g: GameState, n: string): Map<string, number> {
  const d = new Map<string, number>();
  let frontier: string[] = [];
  for (const p of LAND) if (hostile(g, n, ctrl(g, p))) { d.set(p, 0); frontier.push(p); }
  for (let k = 1; frontier.length && k < 40; k++) {
    const next: string[] = [];
    for (const f of frontier) for (const q of P[f].adj) if (isLand(q) && !d.has(q)) { d.set(q, k); next.push(q); }
    frontier = next;
  }
  return d;
}

const provValue = (p: string) => { const d = P[p]; return 4 + (d.capital ? 60 : 0) + (d.city ? 15 : 0) + (d.ind ?? 0) * 5 + (d.oil ? 12 : 0) + (d.port ? 3 : 0); };

export function runAI(g: GameState, n: string, fx: Fx[]) {
  const ns = g.nations[n];
  if (!ns?.alive) return;
  const enemies = enemiesOf(g, n);
  const atWarNow = enemies.length > 0;
  const dEnemy = atWarNow ? enemyDistance(g, n) : new Map<string, number>();
  assignLeaders(g, n);
  produce(g, n, atWarNow, dEnemy, fx);
  if (!atWarNow) return;

  const units = () => unitsOf(g, n);
  // 1. ranged and air strikes soften the line
  for (const u of units().filter(u => (isRangedUnit(u) || cat(u) === 'air') && !u.acted)) strike(g, u, fx);
  // 2. naval actions
  for (const u of units().filter(u => cat(u) === 'naval' && !u.acted)) naval(g, u, fx);
  // 3. ground assaults, strongest first
  const ground = units().filter(u => cat(u) === 'land' && !isRangedUnit(u)).sort((a, b) => score(b) - score(a));
  for (const u of ground) if (g.units[u.id] && !u.acted) assault(g, u, fx);
  // 4. exploit: grab undefended provinces
  for (const u of units().filter(u => cat(u) === 'land' && !u.acted)) if (g.units[u.id]) exploit(g, u, fx);
  // 5. second round of assaults for units that moved into contact
  for (const u of ground) if (g.units[u.id] && !u.acted) assault(g, u, fx);
  // 6. reposition toward the front, guard the capital
  guardCapital(g, n, dEnemy, fx);
  for (const u of units().filter(u => cat(u) === 'land' && !u.acted)) if (g.units[u.id]) advance(g, u, dEnemy, fx);
  // 7. air rebasing
  for (const u of units().filter(u => cat(u) === 'air' && !u.acted)) rebase(g, u, dEnemy, fx);
}

const score = (u: Unit) => { const e = eq(u); return (e.soft + e.hard + e.def) * u.str; };

function strike(g: GameState, u: Unit, fx: Fx[]) {
  let best: { q: string; v: number } | null = null;
  for (const q of attackTargets(g, u)) {
    const t = pickTarget(g, u, q);
    if (!t) { if (u.cls === 'strat') { const v = (P[q].ind ?? 0) * 3; if (!best || v > best.v) best = { q, v }; } continue; }
    const pv = previewCombat(g, u, t, q);
    let v = pv.dmgDef * (eq(t).cost / 40) - pv.dmgAtt * (eq(u).cost / 40) * 1.2;
    if (pv.dmgDef >= t.str) v += 15;
    if (u.cls === 'fighter' && cat(t) === 'air') v += 4;
    if (!best || v > best.v) best = { q, v };
  }
  if (best && best.v > 1.5) attack(g, u, best.q, fx);
}

function assault(g: GameState, u: Unit, fx: Fx[]) {
  if (u.str < 30) return;
  let best: { q: string; v: number } | null = null;
  for (const q of attackTargets(g, u)) {
    const t = landAt(g, q);
    if (!t) continue;
    const pv = previewCombat(g, u, t, q);
    let v = pv.dmgDef - pv.dmgAtt * 1.1;
    if (pv.dmgDef >= t.str) v += 20 + provValue(q) / 4;
    if (t.str < 30) v += 6;
    if (!best || v > best.v) best = { q, v };
  }
  if (best && best.v > (u.str > 70 ? -2.5 : 1)) attack(g, u, best.q, fx);
}

function exploit(g: GameState, u: Unit, fx: Fx[]) {
  const opts = [...landMoves(g, u).values()].filter(o => o.capture);
  if (!opts.length) return;
  opts.sort((a, b) => provValue(b.prov) - provValue(a.prov) || b.path.length - a.path.length);
  // don't abandon a front-line position that is the only thing holding a city
  const here = P[u.prov];
  if ((here.capital || here.city) && P[u.prov].adj.some(a => { const e = landAt(g, a); return e && hostile(g, u.nation, e.nation); })) return;
  moveUnit(g, u, opts[0].prov, fx, opts[0]);
}

function advance(g: GameState, u: Unit, dEnemy: Map<string, number>, fx: Fx[]) {
  const here = dEnemy.get(u.prov) ?? 99;
  if (here <= 1) return; // already on the front line
  const march = landMoves(g, u);
  let best: { p: string; d: number } | null = null;
  for (const o of march.values()) {
    const d = dEnemy.get(o.prov) ?? 99;
    if (d < 1) continue;
    const crowd = P[o.prov].adj.filter(a => { const x = landAt(g, a); return x && x.nation === u.nation; }).length * 0.1;
    if (d + crowd < here && (!best || d + crowd < best.d)) best = { p: o.prov, d: d + crowd };
  }
  if (here > 4 && u.moved === 0) {
    for (const o of railMoves(g, u, 14).values()) {
      const d = dEnemy.get(o.prov) ?? 99;
      if (d >= 1 && d + 1 < (best?.d ?? here)) best = { p: o.prov, d: d + 1 };
    }
  }
  if (!best && u.moved === 0) {
    // no land route to the enemy: embark at a port, or rail to one
    for (const o of seaMoves(g, u).values()) {
      if (o.capture) continue;
      const d = dEnemy.get(o.prov) ?? 99;
      if (d >= 1 && d < (best?.d ?? Math.min(here, 60))) best = { p: o.prov, d };
    }
    if (!best && here >= 99 && !P[u.prov].port && Math.random() < 0.5) {
      const port = [...railMoves(g, u, 12).values()].find(o => P[o.prov].port);
      if (port) best = { p: port.prov, d: 0 };
    }
  }
  if (best) moveUnit(g, u, best.p, fx);
}

function guardCapital(g: GameState, n: string, dEnemy: Map<string, number>, fx: Fx[]) {
  const cap = capitalOf(g, n);
  if (!cap || ctrl(g, cap) !== n || landAt(g, cap)) return;
  if ((dEnemy.get(cap) ?? 99) > 4) return;
  const cands = unitsOf(g, n).filter(u => cat(u) === 'land' && !u.acted);
  for (const u of cands) {
    const o = landMoves(g, u).get(cap) ?? railMoves(g, u).get(cap);
    if (o) { moveUnit(g, u, cap, fx, o); return; }
  }
}

function naval(g: GameState, u: Unit, fx: Fx[]) {
  let best: { q: string; v: number } | null = null;
  for (const q of attackTargets(g, u)) {
    const t = pickTarget(g, u, q);
    if (!t) continue;
    const pv = previewCombat(g, u, t, q);
    const v = pv.dmgDef * eq(t).cost / 60 - pv.dmgAtt * eq(u).cost / 60;
    if (!best || v > best.v) best = { q, v };
  }
  if (best && (best.v > 0 || u.cls === 'ss')) { attack(g, u, best.q, fx); return; }
  // damaged ships return to port
  if (u.str < 50 && !isLand(u.prov)) {
    const port = [...navalMoves(g, u).values()].find(o => isLand(o.prov));
    if (port) moveUnit(g, u, port.prov, fx, port);
    return;
  }
  // hunt: move next to enemy ships we can beat
  const moves = navalMoves(g, u);
  for (const o of moves.values()) {
    if (isLand(o.prov)) continue;
    const enemy = P[o.prov].adj.concat(o.prov).flatMap(z => navalAt(g, z)).filter(s => hostile(g, u.nation, s.nation));
    if (enemy.length && enemy.every(s => previewCombat(g, u, s).dmgDef > previewCombat(g, s, u).dmgDef)) { moveUnit(g, u, o.prov, fx, o); return; }
  }
}

function rebase(g: GameState, u: Unit, dEnemy: Map<string, number>, fx: Fx[]) {
  const here = dEnemy.get(u.prov) ?? 99;
  const range = eq(u).range ?? 2;
  if (here <= range && here >= 1) return;
  let best: { p: string; d: number } | null = null;
  for (const o of airMoves(g, u).values()) {
    const d = dEnemy.get(o.prov) ?? 99;
    if (d >= 1 && Math.abs(d - range) < Math.abs((best?.d ?? here) - range)) best = { p: o.prov, d };
  }
  if (best) moveUnit(g, u, best.p, fx);
}

function assignLeaders(g: GameState, n: string) {
  const free = availableLeaders(g, n);
  if (!free.length) return;
  const units = unitsOf(g, n).sort((a, b) => eq(b).cost * b.str - eq(a).cost * a.str);
  for (const gd of free.sort((a, b) => b.rank + b.atk + b.def - (a.rank + a.atk + a.def))) {
    const u = units.find(x => canLead(gd, x) && (gd.kind === 'hero' ? !x.hero : !x.general));
    if (u) assignLeader(g, u, gd.id);
  }
}

// ---------------------------------------------------------------- production
const BUILD_CAP: Record<string, number> = { GER: 7, SOV: 8, ENG: 6, USA: 6, FRA: 5, ITA: 4 };

function value(e: Equipment) {
  return (e.soft + e.hard * 1.2 + e.def * 1.2 + e.armor / 25 + e.pen / 50 + (e.air ?? 0) + (e.sea ?? 0) * 0.8) * (1 + (+e.from.slice(0, 4) - 1930) * 0.02);
}

function pickEquip(g: GameState, n: string, list: Equipment[], classes: string[], funds: number): Equipment | null {
  const opts = list.filter(e => classes.includes(e.cls) && unitCost(g, n, e) <= funds);
  if (!opts.length) return null;
  opts.sort((a, b) => value(b) - value(a));
  return opts[0];
}

function produce(g: GameState, n: string, war: boolean, dEnemy: Map<string, number>, fx: Fx[]) {
  const ns = g.nations[n];
  const list = buildable(g, n);
  if (!list.length) return;
  const mine = unitsOf(g, n);
  const land = mine.filter(u => cat(u) === 'land').length;
  const air = mine.filter(u => cat(u) === 'air').length;
  const sea = mine.filter(u => cat(u) === 'naval').length;
  const provs = LAND.filter(p => ctrl(g, p) === n).length;
  const minor = !BUILD_CAP[n];
  let cap = (BUILD_CAP[n] ?? 2) + (war ? Math.floor(Math.max(0, ns.funds) / 400) : 0);
  let budget = ns.funds - (war ? 10 : Math.max(30, ns.funds * 0.5));
  // neutrals keep a modest garrison
  const wantLand = war ? Math.ceil(provs * 0.55) + 4 : Math.min(Math.ceil(provs * 0.3) + 1, minor ? 6 : 14);
  const navalPower = ['ENG', 'USA', 'ITA', 'GER', 'FRA'].includes(n);
  for (let i = 0; i < 12 && cap > 0 && budget > 15; i++) {
    let classes: string[];
    if (land < wantLand) {
      const r = Math.random();
      classes = r < 0.55 || minor ? ['inf', 'mtn', 'cav'] : r < 0.85 ? ['mtank', 'htank', 'ltank', 'td', 'mech'] : ['art', 'rocket', 'aa'];
    } else if (war && air < land / 3) classes = Math.random() < 0.5 ? ['fighter'] : ['tac', 'med', 'strat'];
    else if (war && navalPower && sea < (n === 'ENG' ? 14 : 8)) classes = n === 'GER' ? ['ss'] : ['dd', 'ss', 'cl', 'ca', 'bb', 'cv'];
    else if (war) classes = Math.random() < 0.6 ? ['mtank', 'htank', 'td', 'inf'] : ['fighter', 'tac'];
    else break;
    const e = pickEquip(g, n, list, classes, budget) ?? pickEquip(g, n, list, ['inf'], budget);
    if (!e) break;
    const sites = deploySites(g, n, e);
    if (!sites.length) { cap--; continue; }
    sites.sort((a, b) => siteScore(g, n, a, dEnemy) - siteScore(g, n, b, dEnemy));
    const u = buildUnit(g, n, e, sites[0], fx);
    if (!u) break;
    budget -= unitCost(g, n, e);
    cap--;
  }
}
function siteScore(g: GameState, n: string, p: string, dEnemy: Map<string, number>) {
  const d = dEnemy.get(p) ?? 30;
  return (d <= 1 ? 3 : d) + (ctrl(g, p) === n ? 0 : 2) + (faction(g, n) === 'neutral' && P[p].capital ? -5 : 0);
}

export { friendly };
