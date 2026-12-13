import type { GameState, NationId } from './types';
import { P, LAND, isLand } from './map';
import { GENERAL_BY_ID } from '../data/generals';
import { NATIONS } from '../data/nations';
import {
  addDays, unitsOf, isWinter, inWinterZone, friendly, ctrl, log, removeUnit, migrateHexes, rebuildIdx, faction, SAVE_VERSION,
} from './state';
import { runAI } from './ai';
import { processEvents } from './events';
import { type Fx, computeSupply, eq, cat, grossIncome, upkeep, hasTrait, checkCapitulation } from './rules';

export const END_DATE = '1945-12-31';

/** Run every AI nation for the current turn. */
export function runAllAI(g: GameState, fx: Fx[], only?: NationId[]) {
  const order = NATIONS.map(n => n.id).filter(id => g.nations[id]?.alive && id !== g.player && (!only || only.includes(id)));
  for (const n of order) {
    try { runAI(g, n, fx); } catch (err) { console.error('AI failed for', n, err); }
  }
}

/** Advance the calendar one week and resolve upkeep, supply, attrition, income and events. Returns events to show. */
export function startNewTurn(g: GameState, fx: Fx[]): string[] {
  g.turn += 1;
  g.date = addDays(g.date, 7);
  const winter = isWinter(g);

  for (const n of Object.keys(g.nations)) {
    const ns = g.nations[n];
    if (!ns.alive) continue;
    const supplied = computeSupply(g, n);
    let repairBudget = Math.max(0, ns.funds * 0.4);
    for (const u of unitsOf(g, n)) {
      const stayed = u.moved === 0 && !u.acted;
      u.entrench = stayed && cat(u) === 'land' ? Math.min(3, u.entrench + 1) : 0;
      u.moved = 0; u.acted = false; u.ic = 0; u.strategic = false;
      const c = cat(u);
      const inSupply = c === 'naval' || !isLand(u.prov) || supplied.has(u.prov);
      if (!inSupply && !hasTrait(u, 'logistician')) {
        u.outOfSupply = (u.outOfSupply ?? 0) + 1;
        u.str -= 7; u.org = Math.max(0, u.org - 20);
      } else u.outOfSupply = 0;
      if (c === 'land' && winter && inWinterZone(u.prov) && !['SOV', 'FIN'].includes(u.nation) && !hasTrait(u, 'winter')) {
        u.str -= g.date < '1942-03-01' && u.nation === 'GER' ? 6 : 3;
        u.org = Math.max(0, u.org - 10);
      }
      if (u.str <= 0) { fx.push({ type: 'destroy', unit: u.id, prov: u.prov }); removeUnit(g, u); continue; }
      // recover
      u.org = Math.min(100, u.org + (u.general ? GENERAL_BY_ID[u.general].log : 0) + (u.hero ? GENERAL_BY_ID[u.hero].log : 0) + (hasTrait(u, 'inspiring') ? 35 : 25));
      if (inSupply && u.str < 100 && friendly(g, n, isLand(u.prov) ? ctrl(g, u.prov) : n)) {
        const city = isLand(u.prov) && (P[u.prov].city || P[u.prov].capital || P[u.prov].port);
        const heal = Math.min(100 - u.str, (city ? 20 : 12) + (hasTrait(u, 'logistician') ? 8 : 0));
        const cost = eq(u).cost * heal / 100 * 0.5;
        if (repairBudget >= cost) { u.str += heal; repairBudget -= cost; ns.funds -= cost; }
      }
    }
    // retire leaders whose service ended
    for (const u of unitsOf(g, n)) {
      for (const key of ['general', 'hero'] as const) {
        const id = u[key];
        const gd = id ? GENERAL_BY_ID[id] : undefined;
        if (gd?.until && gd.until <= g.date) {
          u[key] = undefined;
          if (n === g.player) log(g, { en: `${gd.name} is no longer in command.`, vi: `${gd.name} không còn chỉ huy.` }, 'info');
        }
      }
    }
    const inc = grossIncome(g, n);
    ns.income = Math.round(inc - upkeep(g, n));
    ns.funds = Math.round(ns.funds + ns.income);
    if (ns.funds < -50) ns.funds = -50;
  }
  // bomb damage is slowly repaired
  for (const p of LAND) { const ps = g.provinces[p]; if (ps.dmg > 0) ps.dmg = Math.max(0, ps.dmg - 0.05); }
  for (const n of Object.keys(g.nations)) checkCapitulation(g, n, fx);
  rebuildIdx(g);
  const shown = processEvents(g, fx);
  checkGameOver(g);
  return shown;
}

export function checkGameOver(g: GameState) {
  if (g.gameOver) return;
  const pl = g.nations[g.player];
  const plUnits = unitsOf(g, g.player).length;
  if (pl && (!pl.alive || pl.exile && plUnits === 0)) {
    g.gameOver = { winner: 'axis', reason: { en: 'Your nation has been defeated.', vi: 'Quốc gia của bạn đã bại trận.' } };
    return;
  }
  const ger = g.nations.GER;
  const axisLost = !ger.alive;
  const alliesLost = !g.nations.ENG.alive && !g.nations.SOV.alive;
  const plFaction = faction(g, g.player);
  if (axisLost) {
    g.gameOver = plFaction === 'axis'
      ? { winner: 'allies', reason: { en: 'Germany has surrendered. The Axis has lost the war.', vi: 'Đức đã đầu hàng. Phe Trục thua cuộc.' } }
      : { winner: 'allies', reason: { en: 'Germany has surrendered unconditionally. Victory in Europe!', vi: 'Đức đã đầu hàng vô điều kiện. Chiến thắng ở châu Âu!' } };
    return;
  }
  if (alliesLost) {
    g.gameOver = plFaction === 'axis'
      ? { winner: 'axis', reason: { en: 'Britain and the Soviet Union have fallen. The Axis dominates Europe.', vi: 'Anh và Liên Xô đã sụp đổ. Phe Trục thống trị châu Âu.' } }
      : { winner: 'axis', reason: { en: 'Britain and the Soviet Union have fallen.', vi: 'Anh và Liên Xô đã sụp đổ.' } };
    return;
  }
  if (g.date > END_DATE) {
    g.gameOver = { winner: 'neutral', reason: { en: 'The war has ended in a stalemate at the end of 1945.', vi: 'Cuộc chiến kết thúc bế tắc vào cuối năm 1945.' } };
  }
}

// ---------------------------------------------------------------- save / load
const KEY = 'gsww2.save';
export function saveGame(g: GameState, slot = 'auto') {
  try { localStorage.setItem(`${KEY}.${slot}`, JSON.stringify(g)); return true; } catch { return false; }
}
export function loadGame(slot = 'auto'): GameState | null {
  try {
    const s = localStorage.getItem(`${KEY}.${slot}`);
    if (!s) return null;
    const g = JSON.parse(s) as GameState;
    if (g.version !== SAVE_VERSION) return null;
    migrateHexes(g);
    return g;
  } catch { return null; }
}
export function hasSave(slot = 'auto') { try { return !!localStorage.getItem(`${KEY}.${slot}`); } catch { return false; } }
export function deleteSave(slot = 'auto') { try { localStorage.removeItem(`${KEY}.${slot}`); } catch { /* ignore */ } }
