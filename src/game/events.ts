import {regions} from './hex';
import type { GameState } from './types';
import { EVENTS, EVENT_BY_ID, type Effect, type EventDef, type H } from '../data/events';
import { P, isLand, isSea, distFrom } from './map';
import {
  occupied,addDays, addWar, ctrl, owner, atWar, faction, declareWar, removeWar, setFaction, landAt, airAt, navalAt, spawnUnit, placeUnit,
  removeUnit, unitsOf, friendly, hostile, log, isAI,
} from './state';
import { annex, captureProvince, capitulate, type Fx, cat } from './rules';
import { CLASSES } from '../data/classes';
import { EQUIP_BY_ID } from '../data/equipment';
import { GENERAL_BY_ID } from '../data/generals';

export function helpers(g: GameState): H {
  const axis = (n: string | null) => !!n && faction(g, n) === 'axis';
  const allies = (n: string | null) => !!n && (faction(g, n) === 'allies' || faction(g, n) === 'comintern');
  return {
    g, date: g.date,
    ctrl: p => ctrl(g, p), owner: p => owner(g, p),
    war: (a, b) => atWar(g, a, b),
    alive: n => !!g.nations[n]?.alive && !g.nations[n]?.exile,
    faction: n => faction(g, n),
    fired: id => g.firedEvents.includes(id) && !g.firedEvents.includes(id + ':no'),
    unit: name => Object.values(g.units).some(u => u.name === name),
    isAI: n => isAI(g, n),
    axisCtrl: p => axis(ctrl(g, p)),
    alliesCtrl: p => allies(ctrl(g, p)),
    axisHeld: o => Object.entries(g.provinces).filter(([p, ps]) => P[p].region===p && ps.owner === o && axis(ps.ctrl)).length,
  };
}

/** Fire every event due this turn. Returns ids to show to the player (including choices waiting for an answer). */
export function processEvents(g: GameState, fx: Fx[]): string[] {
  const shown: string[] = [];
  const weekEnd = addDays(g.date, 6);
  const h = helpers(g);
  for (const e of EVENTS) {
    if (g.firedEvents.includes(e.id) || g.pendingEvents.includes(e.id)) continue;
    if (e.date > weekEnd) continue;
    if (e.latest && g.date > e.latest) continue;
    let ok = false;
    try { ok = !e.cond || e.cond(h); } catch (err) { console.warn('event cond failed', e.id, err); }
    if (!ok) continue;
    if (e.choice && e.choice.actor === g.player && g.nations[g.player]?.alive) {
      g.pendingEvents.push(e.id);
      shown.push(e.id);
      continue;
    }
    g.firedEvents.push(e.id);
    applyEffects(g, e, e.effects, fx);
    log(g, e.title, e.kind === 'war' ? 'war' : 'event');
    shown.push(e.id);
  }
  return shown;
}

/** The player answered an event choice. */
export function resolveChoice(g: GameState, id: string, yes: boolean, fx: Fx[]) {
  const e = EVENT_BY_ID[id];
  g.pendingEvents = g.pendingEvents.filter(x => x !== id);
  if (!e || g.firedEvents.includes(id)) return;
  g.firedEvents.push(id);
  if (!yes) g.firedEvents.push(id + ':no');
  const effects = yes ? e.effects : (e.choice?.altEffects ?? []);
  applyEffects(g, e, effects, fx);
  log(g, e.title, 'event');
}

export function applyEffects(g: GameState, e: EventDef, effects: Effect[], fx: Fx[]) {
  for (const ef of effects) {
    try { applyEffect(g, ef, fx); } catch (err) { console.warn('effect failed', e.id, ef, err); }
  }
  fx.push({ type: 'sync' });
}

function applyEffect(g: GameState, ef: Effect, fx: Fx[]) {
  switch (ef.t) {
    case 'war': if (ef.solo) { if (g.nations[ef.a]?.alive && g.nations[ef.b]?.alive) addWar(g, ef.a, ef.b); } else declareWar(g, ef.a, ef.b); break;
    case 'peace': removeWar(g, ef.a, ef.b); break;
    case 'faction': setFaction(g, ef.n, ef.f); break;
    case 'funds': if (g.nations[ef.n]) g.nations[ef.n].funds += ef.amount; break;
    case 'activate': {
      const ns = g.nations[ef.n];
      ns.alive = true; ns.exile = false; ns.faction = ef.faction;
      break;
    }
    case 'exile': { const ns = g.nations[ef.n]; ns.exile = true; ns.surrendered = g.date; break; }
    case 'capitulate': capitulate(g, ef.n, fx); break;
    case 'annex': if (g.nations[ef.n]?.alive) annex(g, ef.n, ef.by, fx); break;
    case 'transfer':
      for (const p of ef.provs.flatMap(id=>regions[id]??[id])) {
        const ps = g.provinces[p];
        if (!ps || !isLand(p)) continue;
        if (ef.from && ps.ctrl && !ef.from.includes(ps.ctrl)) continue;
        const occupant = landAt(g, p);
        if (occupant && occupant.nation !== ef.to && !friendly(g, ef.to, occupant.nation)) {
          // displaced troops of a third party withdraw
          const dest = P[p].adj.find(q => isLand(q) && friendly(g, occupant.nation, ctrl(g, q)) && !occupied(g,q) && !ef.provs.includes(P[q].region??q));
          if (dest) { fx.push({ type: 'move', unit: occupant.id, path: [p, dest], nation: occupant.nation }); placeUnit(g, occupant, dest); }
          else { fx.push({ type: 'destroy', unit: occupant.id, prov: p }); removeUnit(g, occupant); }
        }
        ps.ctrl = ef.to;
        if (ef.owner) ps.owner = ef.to;
        fx.push({ type: 'capture', prov: p, by: ef.to });
      }
      break;
    case 'fort':
      for (const p of ef.provs) { const ps = g.provinces[p]; if (ps && (!ef.ctrl || ps.ctrl === ef.ctrl)) ps.fort = Math.max(ps.fort, ef.level); }
      break;
    case 'destroy': {
      const u = Object.values(g.units).find(x => x.name === ef.name && (!ef.nation || x.nation === ef.nation));
      if (u && isAI(g, u.nation)) { fx.push({ type: 'destroy', unit: u.id, prov: u.prov }); removeUnit(g, u); }
      break;
    }
    case 'damage': {
      const u = Object.values(g.units).find(x => x.name === ef.name);
      if (u && isAI(g, u.nation)) u.str = Math.max(10, u.str - ef.amount);
      break;
    }
    case 'convertUnits':
      for (const u of unitsOf(g, ef.from)) if (!ef.provs || ef.provs.includes(P[u.prov].region??u.prov) || isSea(u.prov) && cat(u) === 'naval' && ef.provs.some(p => P[p].adj.includes(u.prov))) {
        u.nation = ef.to;
        if (u.general && GENERAL_BY_ID[u.general]?.nation !== ef.to) u.general = undefined;
        if (u.hero && GENERAL_BY_ID[u.hero]?.nation !== ef.to) u.hero = undefined;
      }
      break;
    case 'removeUnits':
      for (const u of unitsOf(g, ef.n)) if (ef.provs.includes(P[u.prov].region??u.prov)) { fx.push({ type: 'destroy', unit: u.id, prov: u.prov }); removeUnit(g, u); }
      break;
    case 'shock':
      if (isAI(g, ef.n)) for (const u of unitsOf(g, ef.n)) u.org = Math.max(0, u.org - ef.amount);
      break;
    case 'moveUnits': {
      for (const u of unitsOf(g, ef.n)) {
        if (!ef.fromProvs.includes(P[u.prov].region??u.prov) || cat(u) !== ef.cat) continue;
        const dest = ef.to.filter(p=>!occupied(g,p)).find(p => ef.cat === 'naval' ? friendly(g, ef.n, ctrl(g, p)) || ctrl(g, p) === null && isSea(p) : !landAt(g, p) && friendly(g, ef.n, ctrl(g, p)));
        if (dest) {
          fx.push({ type: 'move', unit: u.id, path: [u.prov, dest], nation: u.nation });
          placeUnit(g, u, dest);
          if (ef.str) u.str = Math.max(5, Math.round(u.str * ef.str));
        }
      }
      break;
    }
    case 'spawn': {
      for (const d of ef.units) {
        const [n, p0, equip, name, gen, str] = d;
        if (ef.aiOnly && !isAI(g, n)) continue;
        if (!g.nations[n]?.alive) continue;
        const e = EQUIP_BY_ID[equip];
        if (!e) continue;
        const where = findSpawnSite(g, n, CLASSES[e.cls].cat, [p0, ...(ef.near ?? [])]);
        if (!where) continue;
        const genOk = gen && GENERAL_BY_ID[gen] && (!GENERAL_BY_ID[gen].until || GENERAL_BY_ID[gen].until! > g.date) && !Object.values(g.units).some(u => u.general === gen || u.hero === gen);
        const u = spawnUnit(g, n, where, equip, name, genOk ? gen : undefined, str ?? 100);
        if (u) { u.moved = 0; u.acted = false; u.org = 90; fx.push({ type: 'spawn', unit: u.id, prov: where }); }
      }
      break;
    }
    case 'invade': {
      for (const d of ef.units) {
        const [n, , equip, name, gen, str] = d;
        if (!g.nations[n]?.alive) continue;
        const e = EQUIP_BY_ID[equip];
        if (!e) continue;
        let placed: string | null = null;
        for (const t of ef.targets) {
          const occ = landAt(g, t);
          if (occ && hostile(g, n, occ.nation)) {
            // naval and air bombardment before the landing
            occ.str -= 45; occ.org = Math.max(0, occ.org - 40);
            if (occ.str <= 0) { fx.push({ type: 'destroy', unit: occ.id, prov: t }); removeUnit(g, occ); }
            else continue;
          }
          if (landAt(g, t)) continue;
          if (hostile(g, n, ctrl(g, t))) captureProvince(g, t, n, fx);
          if (friendly(g, n, ctrl(g, t))) { placed = t; break; }
        }
        if (!placed) placed = findSpawnSite(g, n, 'land', ef.staging);
        if (!placed) continue;
        const genOk = gen && GENERAL_BY_ID[gen] && (!GENERAL_BY_ID[gen].until || GENERAL_BY_ID[gen].until! > g.date) && !Object.values(g.units).some(u => u.general === gen || u.hero === gen);
        const u = spawnUnit(g, n, placed, equip, name, genOk ? gen : undefined, str ?? 100);
        if (u) { u.moved = 99; u.acted = true; u.org = 70; fx.push({ type: 'spawn', unit: u.id, prov: u.prov }); }
      }
      break;
    }
  }
}

function findSpawnSite(g: GameState, n: string, c: 'land' | 'air' | 'naval', prefer: string[]): string | null {
  const ok = (p: string) => {
    if (!P[p] || occupied(g,p)) return false;
    if (c === 'naval') return isSea(p) || friendly(g, n, ctrl(g, p)) && !!P[p].port;
    if (!isLand(p) || !friendly(g, n, ctrl(g, p))) return false;
    return c === 'land' ? !landAt(g, p) : !airAt(g, p);
  };
  for (const p of prefer) if (ok(p)) return p;
  // spiral out from the preferred places
  for (const p of prefer) {
    if (!P[p]) continue;
    for (const [q] of distFrom(p, 4)) if (ok(q) && (c !== 'naval' || navalAt(g, q).length < 6)) return q;
  }
  return null;
}
