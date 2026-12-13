import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { MapView } from '../render/MapView';
import { t, tx, fmtDate, terrainName } from '../i18n';
import { P } from '../game/map';
import { NATION_BY_ID, nationName } from '../data/nations';
import { EQUIP_BY_ID } from '../data/equipment';
import {career,industry,perk,advantage} from '../game/command';
import {artUrl,hasArt} from '../art/assets';
import { GENERAL_BY_ID, TRAITS } from '../data/generals';
import { CLASSES } from '../data/classes';
import { unitsAt, landAt } from '../game/state';
import { encirclement,activeSkills,provinceIncome, maxMove, previewCombat, pickTarget, availableLeaders, canLead } from '../game/rules';
import { Bar, EquipStats, Flag, Modal, Portrait, Specs, Stars } from './common';
import { BuildPanel, GeneralsPanel, DiplomacyPanel, Encyclopedia, Chronicle, GameMenu } from './Panels';
import { EventModal } from './EventModal';
import type { Unit } from '../game/types';
import { audio } from '../audio/audio';

function MapCanvas() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const view = new MapView();
    const st = useStore.getState();
    view.speed = st.settings.speed;
    let alive = true;
    void view.init(ref.current!, {
      onClick: (id,unit) => void useStore.getState().clickProv(id,unit),
      onRightClick: () => useStore.getState().deselect(),
      onHover: (prov, x, y,unit) => useStore.setState({ hover: prov ? { prov, x, y,unit } : null }),
    }).then(() => {
      if (!alive) return;
      view.setLang(st.settings.lang);
      const g = useStore.getState().g;
      if (g) {
        view.syncAll(g);
        const cap = NATION_BY_ID[g.player]?.capital;
        if (cap) view.centerOn(cap, 1.25, true);
      }
      useStore.setState({ view });
    });
    return () => { alive = false; view.destroy(); useStore.setState({ view: null }); };
  }, []);
  return <div ref={ref} className="map-host" />;
}

function TopBar() {
  const { g, settings, set, endTurn, busy, busyNation, panel } = useStore();
  useStore(s => s.v);
  const lang = settings.lang;
  if (!g) return null;
  const ns = g.nations[g.player];
  const btn = (p: NonNullable<typeof panel>, icon: string, label: string) => (
    <button className={`tb-btn ${panel === p ? 'on' : ''}`} onClick={() => { audio.sfx(p==='chronicle'?'typewriter':'click'); set({ panel: panel === p ? null : p }); }} title={label}><span>{icon}</span><small>{label}</small></button>
  );
  return (
    <div className="topbar">
      <div className="tb-nation"><Flag id={g.player} size={26} /><div><b>{nationName(g.player, lang)}</b><small>{ns.exile ? t('exile', lang) : t(ns.faction === 'neutral' ? 'neutral' : ns.faction, lang)}</small></div></div>
      <div className="tb-date"><b>{fmtDate(g.date, lang)}</b><small>{t('turn', lang)} {g.turn}</small></div>
      <div className="tb-funds" title={t('income', lang)}><b>💰 {Math.round(ns.funds)}</b><small className={ns.income >= 0 ? 'pos' : 'neg'}>{ns.income >= 0 ? '+' : ''}{ns.income}/{t('week', lang)}</small></div>
      <div className="tb-actions">
        {btn('build', '🏭', t('build', lang))}
        {btn('generals', '🎖', t('generals', lang))}
        {btn('diplomacy', '🕊', t('diplomacy', lang))}
        {btn('encyclopedia', '📖', t('encyclopedia', lang))}
        {btn('chronicle', '📰', t('chronicle', lang))}
        {btn('menu', '☰', t('menu', lang))}
      </div>
      <button className="end-turn" disabled={busy} onClick={() => void endTurn()}>
        {busy ? (busyNation ? <><Flag id={busyNation} size={14} /> {nationName(busyNation, lang)}…</> : '…') : <>{t('endTurn', lang)} ▶</>}
      </button>
    </div>
  );
}

function UnitCard({ u, selected }: { u: Unit; selected: boolean }) {
  const { g, settings, selectUnit, set, disband } = useStore();
  const lang = settings.lang;
  const [more, setMore] = useState(false);
  const e = EQUIP_BY_ID[u.equip];
  const gen = u.general ? GENERAL_BY_ID[u.general] : null;
  const hero = u.hero ? GENERAL_BY_ID[u.hero] : null;
  const mine = u.nation === g!.player;
  const pressure=encirclement(g!,u);
  const canGetLeader = mine && availableLeaders(g!, g!.player).some(x => canLead(x, u));
  return (
    <div className={`ucard ${selected ? 'sel' : ''}`} onClick={() => { audio.sfx('select'); selectUnit(u.id); }}>
      <div className="uc-head">
        <Flag id={u.nation} size={14} />
        {hasArt('units',e.id) && <img className="model" src={artUrl('units',e.id)} alt={e.name}/>}
        <div className="uc-name"><b>{u.name}</b><small>{e.name} · {tx(CLASSES[u.cls].name, lang)}</small></div>
      </div>
      <div className="uc-bars">
        <span>{t('strength', lang)}</span><Bar value={u.str} /><b>{Math.round(u.str)}</b>
        <span>{t('morale', lang)}</span><Bar value={u.org} color="#7fb6ff" /><b>{Math.round(u.org)}</b>
        <span>{t('experience', lang)}</span><Bar value={u.xp} color="#f4c24a" /><b>{'▲'.repeat(Math.floor(u.xp / 20)) || '–'}</b>
      </div>
      <div className="doctrine">{perk(u.cls,lang)}</div>
      {pressure.penalty>0 && <div className="neg small">{pressure.directions} {t('flanks',lang)} · −{pressure.penalty}%</div>}
      <div className="uc-tags">
        <span>➤ {Math.max(0, maxMove(u) - u.moved)}/{maxMove(u)}</span>
        {u.entrench > 0 && <span>⛏ {t('entrenched', lang)} {u.entrench}</span>}
        {(u.outOfSupply ?? 0) > 0 && <span className="neg">⚠ {t('outOfSupply', lang)}</span>}
        {u.acted && mine && <span className="muted">✓</span>}
      </div>
      {(gen || hero) && <div className="uc-leaders">{[gen, hero].filter(Boolean).map(x => <div key={x!.id} className="uc-leader"><Portrait g={x!} size={30} /><div><b>{x!.name}</b> <Stars n={career(g!,x!).rank} /><small>{t('level',lang)} {career(g!,x!).level} · {x!.kind === 'hero' ? t('hero', lang) : t('commander', lang)}</small></div></div>)}</div>}
      {selected && (
        <div className="uc-actions" onClick={ev => ev.stopPropagation()}>
          <button className="btn small" onClick={() => setMore(!more)}>{t('specs', lang)}</button>
          {(canGetLeader || (mine && (gen || hero))) && <button className="btn small" onClick={() => set({ panel: 'generals' })}>🎖 {t(gen||hero?'generals':'assign', lang)}</button>}
          {mine && <button className="btn small danger" onClick={() => disband(u.id)}>{t('disband', lang)}</button>}
        </div>
      )}
      {selected && more && <div className="uc-more"><p>{tx(e.info, lang)}</p><EquipStats e={e} lang={lang} /><Specs e={e} lang={lang} /></div>}
    </div>
  );
}

function SidePanel() {
  const { g, selProv, selUnit, settings } = useStore();
  useStore(s => s.v);
  const lang = settings.lang;
  if (!g || !selProv) return null;
  const p = P[selProv];
  const ps = g.provinces[selProv];
  const units = unitsAt(g, selProv);
  return (
    <div className="side">
      <div className="side-head">
        {ps.ctrl && <Flag id={ps.ctrl} size={20} />}
        <div><h3>{p.capital ? '★ ' : ''}{p.name}</h3>{p.modern && <small className="muted">{t('modernName', lang)}: {p.modern}</small>}</div>
      </div>
      {p.kind === 'land' ? (
        <div className="kv">
          <span>{t('terrain', lang)}</span><b>{terrainName(p.terrain, lang)}</b>
          <span>{t('owner', lang)}</span><b>{ps.owner ? nationName(ps.owner, lang) : '—'}</b>
          {ps.ctrl !== ps.owner && <><span>{t('controller', lang)}</span><b>{ps.ctrl ? nationName(ps.ctrl, lang) : '—'}</b></>}
          {(p.ind ?? 0) > 0 && <><span>{t('industry', lang)}</span><b>{'🏭'.repeat(p.ind!)}</b></>}
          <span>{t('production',lang)}</span><b>{p.city||p.capital ? (t('city',lang))+' · 🏭 '+industry(p,ps.dmg)+(p.port?' ⚓':'') : '—'}</b>
          {ps.fort > 0 && <><span>{t('fort', lang)}</span><b>{'▰'.repeat(ps.fort)}</b></>}
          <span>{t('provinceIncome', lang)}</span><b>{ps.ctrl ? provinceIncome(g, selProv, ps.ctrl).toFixed(1) : '—'}{p.oil ? ' 🛢' : ''}{p.res ? ' ⛏' : ''}{p.port ? ' ⚓' : ''}</b>
        </div>
      ) : <div className="muted small pad">{lang === 'vi' ? 'Vùng biển' : 'Sea zone'}</div>}
      <div className="side-units">
        {units.map(u => <UnitCard key={u.id} u={u} selected={u.id === selUnit} />)}
      </div>
      {selUnit && g.units[selUnit]?.nation === g.player && <div className="hint small">{t('moveHint', lang)}</div>}
    </div>
  );
}

function Tooltip() {
  const { hover, g, settings, selUnit, targets,moves,busy } = useStore();
  const lang = settings.lang;
  if (busy || !hover || !g) return null;
  const p = P[hover.prov];
  if (!p) return null;
  const ps = g.provinces[hover.prov];
  const land = hover.unit?g.units[hover.unit]: p.kind === 'land' ? landAt(g, hover.prov) : undefined;
  const sel = selUnit ? g.units[selUnit] : null;
  let preview: { d: number; a: number; perk:string; skills:string[] } | null = null;
  if (sel && targets.includes(hover.prov)) {
    const tgt = pickTarget(g, sel, hover.prov);
    if (tgt) { const pv = previewCombat(g, sel, tgt, hover.prov); preview = { d: Math.round(pv.dmgDef), a: Math.round(pv.dmgAtt), perk: advantage(g,sel,tgt,P[hover.prov],'att')?perk(sel.cls,lang):'',
      skills: [
        ...activeSkills(g,sel,tgt,hover.prov,'att').map(id=>'⚔ '+tx(TRAITS[id].name,lang)),
        ...activeSkills(g,tgt,sel,hover.prov,'def').map(id=>'🛡 '+tx(TRAITS[id].name,lang)),
      ] }; }
  }
  const route=moves?.get(hover.prov);
  const pressure=land&&encirclement(g,land);
  const n = unitsAt(g, hover.prov).length;
  return (
    <div className="tooltip" style={{ left: hover.x + 16, top: hover.y + 12 }}>
      <b>{p.name}</b>{ps?.ctrl && <span className="muted"> · {nationName(ps.ctrl, lang)}</span>}
      {p.kind === 'land' && <div className="small muted">{terrainName(p.terrain, lang)}{ps.fort ? ` · ${t('fort', lang)} ${ps.fort}` : ''}</div>}
      {land && <div className="small">{land.name} · {Math.round(land.str)}%</div>}
      {route && <div className="doctrine">➤ {route.path.length-1} {t('steps',lang)} · {route.path.slice(1).map(id=>P[id].name).join(' → ')}</div>}
      {!!pressure?.penalty && <div className="neg">{pressure.directions} {t('flanks',lang)} · −{pressure.penalty}%</div>}
      {n > 1 && <div className="small muted">+{n - 1}</div>}
      {preview && <div className="tt-preview">{t('expected', lang)}: <span className="neg">{t('enemy', lang)} −{preview.d}</span> / <span className="warn">{t('you', lang)} −{preview.a}</span>{preview.perk && <div className="doctrine">{preview.perk}</div>}{preview.skills.map(s=><div className="doctrine" key={s}>{s}</div>)}</div>}
    </div>
  );
}

function Toast() {
  const toast = useStore(s => s.toast);
  const [show, setShow] = useState(false);
  useEffect(() => { if (!toast) return; setShow(true); const h = setTimeout(() => setShow(false), 2600); return () => clearTimeout(h); }, [toast?.id]);
  if (!toast || !show) return null;
  return <div className="toast">{toast.text}</div>;
}

function Ticker() {
  const { g, settings } = useStore();
  useStore(s => s.v);
  if (!g) return null;
  const last = g.log.slice(-4).reverse();
  return <div className="ticker">{last.map((l, i) => <div key={i} className={`tk ${l.kind}`} style={{ opacity: 1 - i * 0.2 }}>{fmtDate(l.date, settings.lang)} — {tx(l.text, settings.lang)}</div>)}</div>;
}

function GameOver() {
  const { g, settings, quit, set } = useStore();
  const [hidden, setHidden] = useState(false);
  useStore(s => s.v);
  const lang = settings.lang;
  useEffect(()=>{
    if(!g?.gameOver)return;
    const faction=g.nations[g.player].faction, winner=g.gameOver.winner;
    audio.sfx(winner===faction || (winner==='allies'&&faction==='comintern')?'victory':'defeat');
  },[g?.gameOver]);
  if (!g?.gameOver || hidden) return null;
  const pf = g.nations[g.player].faction;
  const win = g.gameOver.winner === pf || (g.gameOver.winner === 'allies' && pf === 'comintern');
  return (
    <Modal title={t('gameOver', lang)}>
      <div className={`gameover ${win ? 'win' : 'lose'}`}>
        <h1>{win ? t('victory', lang) : g.gameOver.winner === 'neutral' ? '—' : t('defeat', lang)}</h1>
        <p>{tx(g.gameOver.reason, lang)}</p>
        <p className="muted">{fmtDate(g.date, lang)} · {t('turn', lang)} {g.turn} · {t('kills', lang)}: {g.nations[g.player].kills}</p>
        <div className="row"><button className="btn" onClick={() => setHidden(true)}>{t('keepPlaying', lang)}</button><button className="btn primary" onClick={() => { quit(); set({ screen: 'select' }); }}>{t('newCampaign', lang)}</button></div>
      </div>
    </Modal>
  );
}

function Tutorial() {
  const { settings, setSettings, events } = useStore();
  const lang = settings.lang;
  if (!settings.tutorial || events.length) return null;
  return (
    <div className="tutorial">
      <h4>🎖 {lang === 'vi' ? 'Hướng dẫn nhanh' : 'Quick guide'}</h4>
      <p>{t('tutorial1', lang)}</p><p>{t('tutorial2', lang)}</p><p>{t('tutorial3', lang)}</p>
      <p className="muted small">{lang === 'vi' ? 'Kéo để di chuyển bản đồ, cuộn để phóng to. Chuột phải để bỏ chọn.' : 'Drag to pan, scroll to zoom. Right-click to deselect.'}</p>
      <button className="btn primary small" onClick={() => setSettings({ tutorial: false })}>{t('gotIt', lang)}</button>
    </div>
  );
}

export function Game() {
  const { panel, busy } = useStore();
  return (
    <div className="game">
      <MapCanvas />
      <TopBar />
      <SidePanel />
      <Ticker />
      {panel === 'build' && <BuildPanel />}
      {panel === 'generals' && <GeneralsPanel />}
      {panel === 'diplomacy' && <DiplomacyPanel />}
      {panel === 'encyclopedia' && <Encyclopedia />}
      {panel === 'chronicle' && <Chronicle />}
      {panel === 'menu' && <GameMenu />}
      <Tooltip />
      <Tutorial />
      <EventModal />
      <GameOver />
      <Toast />
      {busy && <div className="busy-bar" />}
    </div>
  );
}
