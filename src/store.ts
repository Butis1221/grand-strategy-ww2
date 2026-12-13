import { t } from './i18n';
import { create } from 'zustand';
import type { GameState, Lang, NationId } from './game/types';
import { createGame, atWar, allied, landAt, airAt, navalAt, unitsAt, declareWar, faction, rebuildIdx, assignLeader } from './game/state';
import { type Fx, type MoveOpt, grossIncome, upkeep, allMoves, attackTargets, moveUnit, attack, buildUnit, deploySites, cat, canLead } from './game/rules';
import { runAI } from './game/ai';
import { startNewTurn, saveGame, loadGame } from './game/turn';
import { processEvents, resolveChoice } from './game/events';
import { EQUIP_BY_ID } from './data/equipment';
import { GENERAL_BY_ID } from './data/generals';
import { NATIONS } from './data/nations';
import { EVENT_BY_ID } from './data/events';
import type { MapView } from './render/MapView';
import { audio } from './audio/audio';
import { P } from './game/map';

export type Panel = null | 'build' | 'generals' | 'diplomacy' | 'encyclopedia' | 'chronicle' | 'settings' | 'menu';

interface Settings { music: number; sfx: number; ambience: number; ui: number; speed: number; lang: Lang; tutorial: boolean }
const loadSettings = (): Settings => {
  try { return { music: 0.6, sfx: 0.8, ambience: 0.5, ui: 0.7, speed: 2, lang: 'vi', tutorial: true, ...JSON.parse(localStorage.getItem('gsww2.settings') || '{}') }; }
  catch { return { music: 0.6, sfx: 0.8, ambience: 0.5, ui: 0.7, speed: 2, lang: 'vi', tutorial: true }; }
};

interface Store {
  screen: 'menu' | 'select' | 'game';
  settings: Settings;
  g: GameState | null;
  v: number;                       // bump to re-render after mutating g
  selProv: string | null;
  selUnit: number | null;
  moves: Map<string, MoveOpt> | null;
  targets: string[];
  buildEquip: string | null;
  deploy: string[];
  panel: Panel;
  busy: boolean;
  busyNation: string | null;
  events: string[];                // event ids waiting to be shown
  hover: { unit?:number; prov: string; x: number; y: number } | null;
  toast: { text: string; id: number } | null;
  view: MapView | null;

  set(p: Partial<Store>): void;
  setSettings(p: Partial<Settings>): void;
  startGame(nation: NationId, difficulty: number): void;
  continueGame(): boolean;
  quit(): void;
  clickProv(id: string, direct?: number): Promise<void>;
  selectUnit(id: number | null): void;
  deselect(): void;
  chooseBuild(equip: string | null): void;
  endTurn(): Promise<void>;
  answerEvent(id: string, yes: boolean): Promise<void>;
  dismissEvent(): void;
  declare(target: NationId): Promise<void>;
  assign(gid: string): void;
  disband(id: number): void;
  notify(text: string): void;
  bump(): void;
  play(fx: Fx[]): Promise<void>;
}

export const useStore = create<Store>((set, get) => ({
  screen: 'menu', settings: loadSettings(), g: null, v: 0,
  selProv: null, selUnit: null, moves: null, targets: [], buildEquip: null, deploy: [], panel: null,
  busy: false, busyNation: null, events: [], hover: null, toast: null, view: null,

  set: p => set(p),
  setSettings: p => {
    const s = { ...get().settings, ...p };
    set({ settings: s });
    try { localStorage.setItem('gsww2.settings', JSON.stringify(s)); } catch { /* ignore */ }
    audio.setLevels(s.music, s.sfx, s.ambience, s.ui);
    const view = get().view;
    if (view) { view.speed = s.speed; view.setLang(s.lang); }
  },
  bump: () => set(s => ({ v: s.v + 1 })),
  notify: text => set({ toast: { text, id: Date.now() } }),

  startGame: (nation, difficulty) => {
    const g = createGame(nation, difficulty);
    const fx: Fx[] = [];
    const shown = processEvents(g, fx);
    for (const n of Object.values(g.nations)) n.income = Math.round(grossIncome(g, n.id) - upkeep(g, n.id));
    set({ g, screen: 'game', events: shown, selProv: null, selUnit: null, moves: null, targets: [], panel: null, buildEquip: null, deploy: [] });
    audio.setMood('war');
    get().bump();
  },
  continueGame: () => {
    const g = loadGame();
    if (!g) return false;
    set({ g, screen: 'game', events: [...g.pendingEvents], selProv: null, selUnit: null, moves: null, targets: [], panel: null });
    audio.setMood('war');
    get().bump();
    return true;
  },
  quit: () => {
    const g = get().g;
    if (g && !g.gameOver) saveGame(g);
    set({ screen: 'menu', g: null, panel: null, view: null });
    audio.setMood('menu');
  },

  play: async fx => {
    const { view, g } = get();
    if (view && g && fx.length) await view.play(fx, g);
    else if (view && g) view.syncAll(g);
  },

  selectUnit: id => {
    const g = get().g!;
    const u = id ? g.units[id] : null;
    if (!u) { set({ selUnit: null, moves: null, targets: [] }); get().view?.setSelectedUnit(null); get().view?.showMoves(null,[]); return; }
    const mine = u.nation === g.player && !get().busy;
    set({ selUnit: u.id, moves: mine ? allMoves(g, u) : null, targets: mine ? attackTargets(g, u) : [] });
    get().view?.setSelectedUnit(u.id);
    get().view?.showMoves(get().moves, get().targets);
  },
  deselect: () => {
    set({ selUnit: null, moves: null, targets: [], selProv: null, buildEquip: null, deploy: [] });
    get().view?.setSelectedUnit(null);
    get().view?.showMoves(null, []);
    get().view?.showSelection(null);
  },

  chooseBuild: equip => {
    const g = get().g!;
    if (!equip) { set({ buildEquip: null, deploy: [] }); get().view?.showMoves(null, []); return; }
    const e = EQUIP_BY_ID[equip];
    const sites = deploySites(g, g.player, e);
    if (!sites.length) { get().notify(t('noSites',get().settings.lang)); audio.sfx('error'); return; }
    set({ buildEquip: equip, deploy: sites, selUnit: null, moves: null, targets: [] });
    get().view?.setSelectedUnit(null);
    get().view?.showMoves(null, [], sites);
  },

  clickProv: async (id,direct) => {
    const s = get();
    const g = s.g;
    if (!g || s.busy || s.events.length || g.gameOver) return;
    audio.sfx('click');
    // deploying a purchased unit
    if (s.buildEquip) {
      if (s.deploy.includes(id)) {
        const fx: Fx[] = [];
        const u = buildUnit(g, g.player, EQUIP_BY_ID[s.buildEquip], id, fx);
        if (u) {
          audio.sfx('build');
          await get().play(fx);
          const sites = deploySites(g, g.player, EQUIP_BY_ID[s.buildEquip]);
          set({ deploy: sites });
          get().view?.showMoves(null, [], sites);
          get().bump();
          return;
        }
      }
      get().chooseBuild(null);
    }
    const u = s.selUnit ? g.units[s.selUnit] : null;
    const hit=direct ? g.units[direct] : undefined;
    if(hit && hit.prov===id && hit.id!==s.selUnit && (hit.nation===g.player || (!s.targets.includes(id) && !s.moves?.has(id)))){
      set({selProv:id});
      get().view?.showSelection(id);
      get().selectUnit(hit.id);
      audio.sfx('select');
      return;
    }
    // act with the selected unit
    if (u && u.nation === g.player) {
      if (s.targets.includes(id)) {
        const fx: Fx[] = [];
        set({ busy: true });
        const speaker=u.general??u.hero;
        const result=attack(g, u, id, fx);
        if(result.ok && speaker && s.settings.sfx) void audio.mixer.order(speaker);
        await get().play(fx);
        set({ busy: false });
        get().bump();
        const still = g.units[u.id];
        set({selProv:still?.prov??id});
        get().selectUnit(still ? still.id : null);
        get().view?.showSelection(still ? still.prov : id);
        return;
      }
      const opt = s.moves?.get(id);
      if (opt) {
        const fx: Fx[] = [];
        set({ busy: true });
        moveUnit(g, u, id, fx, opt);
        await get().play(fx);
        set({ busy: false, selProv: id });
        get().bump();
        get().view?.showSelection(id);
        get().selectUnit(u.id);
        return;
      }
    }
    // select a province and cycle through its units
    const here = unitsAt(g, id);
    let next: number | null = null;
    if (here.length) {
      const i = here.findIndex(x => x.id === s.selUnit);
      const own = here.filter(x => x.nation === g.player);
      const pool = own.length ? own : here;
      next = s.selProv === id && i >= 0 ? (pool[(pool.findIndex(x => x.id === s.selUnit) + 1) % pool.length]?.id ?? pool[0].id) : pool[0].id;
    }
    set({ selProv: id });
    get().view?.showSelection(id);
    get().selectUnit(next);
    if (next) audio.sfx('select');
    if (!next) get().view?.showMoves(null, []);
  },

  endTurn: async () => {
    const s = get();
    const g = s.g;
    if (!g || s.busy || g.gameOver) return;
    get().deselect();
    set({ busy: true, panel: null });
    audio.sfx('turn');
    const order = NATIONS.map(n => n.id).filter(id => g.nations[id]?.alive && id !== g.player);
    // Share long runs of instant AI actions with the renderer. Decisions and
    // nation order stay synchronous within each country's turn.
    let deadline = performance.now() + 5;
    const nextFrame = async () => {
      if (get().view && !document.hidden) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      deadline = performance.now() + 5;
    };
    for (const n of order) {
      if (performance.now() > deadline) await nextFrame();
      if (get().g !== g) return;
      // Preserve the pre-action positions used by the next visible replay.
      if (atWar(g, g.player, n) || allied(g, g.player, n)) get().view?.flushDeferred(g);
      set({ busyNation: n });
      const fx: Fx[] = [];
      try { runAI(g, n, fx); } catch (e) { console.error('AI', n, e); }
      // animate nations that fight the player or fight beside them; others resolve instantly
      const involved = atWar(g, g.player, n) || allied(g, g.player, n);
      const view = get().view;
      if (view && fx.length) {
        const sp = view.speed;
        view.speed = Math.max(sp, 3);
        await view.play(fx, g, !involved);
        view.speed = sp;
      }
    }
    get().view?.flushDeferred(g);
    set({ busyNation: null });
    await nextFrame();
    if (get().g !== g) return;
    const fx: Fx[] = [];
    const shown = startNewTurn(g, fx);
    await get().play(fx);
    rebuildIdx(g);
    set({ busy: false, events: [...new Set([...get().events, ...shown])] });
    if (shown.length) audio.sfx('news');
    saveGame(g);
    get().bump();
  },

  answerEvent: async (id, yes) => {
    const g = get().g!;
    const fx: Fx[] = [];
    audio.sfx('stamp');
    resolveChoice(g, id, yes, fx);
    set({ events: get().events.filter(e => e !== id) });
    await get().play(fx);
    get().bump();
  },
  dismissEvent: () => {
    const [first, ...rest] = get().events;
    const g = get().g;
    if (first && g?.pendingEvents.includes(first)) return; // choices must be answered
    set({ events: rest });
    const next = rest[0] ? EVENT_BY_ID[rest[0]] : undefined;
    if (next?.place && P[next.place]) get().view?.centerOn(next.place);
  },

  declare: async target => {
    const g = get().g!;
    declareWar(g, g.player, target);
    g.log.push({ turn: g.turn, date: g.date, kind: 'war', text: { en: `We declared war on ${target}.`, vi: `Ta đã tuyên chiến với ${target}.` } });
    audio.sfx('fanfare');
    get().view?.syncAll(g);
    get().bump();
  },

  assign: gid => {
    const s = get();
    const g = s.g!;
    const u = s.selUnit ? g.units[s.selUnit] : null;
    const gd = GENERAL_BY_ID[gid];
    if (!u || !gd || !canLead(gd, u)) { audio.sfx('error'); return; }
    assignLeader(g, u, gid);
    audio.sfx('build');
    get().view?.syncAll(g);
    get().bump();
  },
  disband: id => {
    const g = get().g!;
    const u = g.units[id];
    if (!u || u.nation !== g.player) return;
    const fx: Fx[] = [{ type: 'destroy', unit: id, prov: u.prov }];
    g.nations[g.player].funds += Math.round(EQUIP_BY_ID[u.equip].cost * 0.25 * u.str / 100);
    delete g.units[id];
    rebuildIdx(g);
    get().deselect();
    void get().play(fx).then(() => get().bump());
  },
}));

export const isMine = (g: GameState, id: number | null) => !!id && g.units[id]?.nation === g.player;
export { landAt, airAt, navalAt, faction, cat };
