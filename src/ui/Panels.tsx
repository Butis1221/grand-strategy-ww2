import {ArchivePhoto} from './EventModal';
import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { t, tx, fmtDate } from '../i18n';
import { buildable, unitCost, deploySites, availableLeaders, canLead, cat } from '../game/rules';
import { CLASSES } from '../data/classes';
import { EQUIPMENT } from '../data/equipment';
import { GENERALS } from '../data/generals';
import { NATIONS, NATION_BY_ID, nationName, hex } from '../data/nations';
import { EVENTS, EVENT_BY_ID } from '../data/events';
import { atWar, allied, faction, controlledBy, unitsOf } from '../game/state';
import { EquipStats, Flag, LeaderCard, Modal, Specs } from './common';
import type { Category, Equipment, Lang } from '../game/types';
import {requirement,perk} from '../game/command';
import {hasArt,artUrl} from '../art/assets';
import { audio } from '../audio/audio';

function EquipRow({ e, lang, right, open, onToggle }: { e: Equipment; lang: Lang; right?: React.ReactNode; open: boolean; onToggle: () => void }) {
  return (
    <div className={`equip ${open ? 'open' : ''}`}>
      <div className="equip-head" onClick={onToggle}>
        <span className="cls">{tx(CLASSES[e.cls].short, lang)}</span>
        <span className="ename">{e.name}<small className="doctrine">{requirement(e.cls,lang)}</small></span>
        <span className="flags">{e.nations.slice(0, 4).map(n => <Flag key={n} id={n} size={11} />)}</span>
        <span className="year">{e.from.slice(0, 4)}</span>
        {right}
      </div>
      {open && (
        <div className="equip-body">
          {hasArt('units',e.id) && <img className="model large" src={artUrl('units',e.id)} alt={e.name}/>}
          <div className="doctrine">{perk(e.cls,lang)}</div>
          <p>{tx(e.info, lang)}</p>
          <div className="two-col"><EquipStats e={e} lang={lang} /><Specs e={e} lang={lang} /></div>
        </div>
      )}
    </div>
  );
}

export function BuildPanel() {
  const { g, settings, chooseBuild, set, buildEquip } = useStore();
  useStore(s => s.v);
  const lang = settings.lang;
  const [tab, setTab] = useState<Category>('land');
  const [open, setOpen] = useState<string | null>(null);
  if (!g) return null;
  const n = g.player;
  const list = buildable(g, n).filter(e => CLASSES[e.cls].cat === tab).sort((a, b) => CLASSES[a.cls].move - CLASSES[b.cls].move || a.cls.localeCompare(b.cls) || b.from.localeCompare(a.from));
  const funds = g.nations[n].funds;
  return (
    <div className="drawer">
      <div className="drawer-head">
        <h2>{t('build', lang)}</h2>
        <div className="funds">💰 {Math.round(funds)}</div>
        <button className="x" onClick={() => { chooseBuild(null); set({ panel: null }); }}>✕</button>
      </div>
      <div className="tabs">
        {(['land', 'air', 'naval'] as const).map(c => <button key={c} className={tab === c ? 'on' : ''} onClick={() => setTab(c)}>{t(c, lang)}</button>)}
      </div>
      {buildEquip && <div className="hint">{t('deploy', lang)}</div>}
      <div className="drawer-list">
        {list.map(e => {
          const cost = unitCost(g, n, e);
          const sites = deploySites(g, n, e).length;
          const can = funds >= cost && sites > 0;
          return (
            <EquipRow key={e.id} e={e} lang={lang} open={open === e.id} onToggle={() => setOpen(open === e.id ? null : e.id)}
              right={<div><button className={`btn small ${buildEquip === e.id ? 'primary' : ''}`} disabled={!can} title={!sites ? t('noSites', lang) : funds < cost ? t('notEnoughFunds', lang) : ''}
                onClick={ev => { ev.stopPropagation(); audio.sfx('click'); chooseBuild(buildEquip === e.id ? null : e.id); }}>💰{cost}</button><small className="sites">{sites} {t('sites',lang)}</small></div>} />
          );
        })}
        {!list.length && <div className="muted pad">—</div>}
      </div>
    </div>
  );
}

export function GeneralsPanel() {
  const { g, settings, set, selUnit, assign } = useStore();
  useStore(s => s.v);
  const lang = settings.lang;
  if (!g) return null;
  const n = g.player;
  const sel = selUnit ? g.units[selUnit] : null;
  const free = availableLeaders(g, n);
  const serving = Object.values(g.units).filter(u => u.nation === n && (u.general || u.hero));
  const upcoming = GENERALS.filter(x => x.nation === n && x.from > g.date.slice(0, 7));
  return (
    <div className="drawer wide">
      <div className="drawer-head"><h2>{t('generals', lang)}</h2><button className="x" onClick={() => set({ panel: null })}>✕</button></div>
      <div className="hint">{sel && sel.nation === n ? `→ ${sel.name}` : t('selectUnitFirst', lang)}</div>
      <div className="drawer-list">
        <div className="hint small">{t('progressHint',lang)}</div>
        {sel && sel.nation===n && GENERALS.filter(x=>[sel.general,sel.hero].includes(x.id)).map(x=><LeaderCard game={g} key={x.id} g={x} lang={lang} action={<small>→ {sel.name}</small>}/>)}
        <h4>{t('available', lang)} ({free.length})</h4>
        {free.map(x => <LeaderCard game={g} key={x.id} g={x} lang={lang} action={
          <button className="btn small primary" disabled={!sel || !canLead(x, sel)} onClick={() => assign(x.id)}>{t('assignTo', lang)}</button>} />)}
        <h4>{t('serving', lang)} ({serving.filter(u=>u!==sel).reduce((n,u)=>n+Number(!!u.general)+Number(!!u.hero),0)})</h4>
        {serving.filter(u=>u!==sel).flatMap(u => [u.general, u.hero].filter(Boolean).map(id => {
          const gd = GENERALS.find(x => x.id === id)!;
          return <LeaderCard game={g} key={id} g={gd} lang={lang} action={<div className="muted small">→ {u.name}</div>} />;
        }))}
        <h4>{t('upcoming', lang)} ({upcoming.length})</h4>
        {upcoming.map(x => <LeaderCard game={g} key={x.id} g={x} lang={lang} action={<div className="muted small">{x.from.replace('-', '/')}</div>} />)}
        <p className="muted small pad">{t('realPortraitNote', lang)}</p>
      </div>
    </div>
  );
}

export function DiplomacyPanel() {
  const { g, settings, set, declare } = useStore();
  useStore(s => s.v);
  const lang = settings.lang;
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!g) return null;
  const me = g.player;
  const rows = NATIONS.filter(n => n.id !== me && g.nations[n.id]?.alive);
  const groups: Record<string, typeof rows> = { war: [], allied: [], neutral: [] };
  for (const n of rows) groups[atWar(g, me, n.id) ? 'war' : allied(g, me, n.id) ? 'allied' : 'neutral'].push(n);
  const row = (n: (typeof rows)[0]) => {
    const ns = g.nations[n.id];
    return (
      <div key={n.id} className="dip-row">
        <Flag id={n.id} size={18} />
        <span className="dname">{n.name[lang]}</span>
        <span className="muted small">{t(ns.faction === 'neutral' ? 'neutral' : ns.faction, lang)}{ns.exile ? ` · ${t('exile', lang)}` : ''}</span>
        <span className="muted small">{controlledBy(g, n.id).length}p · {unitsOf(g, n.id).length}u</span>
        {!atWar(g, me, n.id) && !allied(g, me, n.id) && !ns.exile && <button className="btn small danger" onClick={() => setConfirm(n.id)}>{t('declareWar', lang)}</button>}
      </div>
    );
  };
  return (
    <div className="drawer">
      <div className="drawer-head"><h2>{t('diplomacy', lang)}</h2><button className="x" onClick={() => set({ panel: null })}>✕</button></div>
      <div className="drawer-list">
        <div className="faction-tag">{t('alliedTo', lang)}: <b>{t(faction(g, me) === 'neutral' ? 'neutral' : faction(g, me), lang)}</b></div>
        <h4 className="war">⚔ {t('atWar', lang)}</h4>{groups.war.map(row)}
        <h4 className="ally">🤝 {t('alliedTo', lang)}</h4>{groups.allied.map(row)}
        <h4>⚖ {t('neutral', lang)}</h4>{groups.neutral.map(row)}
      </div>
      {confirm && (
        <Modal title={`${t('confirmWar', lang)} ${nationName(confirm, lang)}?`} onClose={() => setConfirm(null)}>
          <p>{lang === 'vi' ? 'Các đồng minh của họ cũng sẽ tham chiến chống lại bạn.' : 'Their allies will join the war against you.'}</p>
          <div className="row"><button className="btn" onClick={() => setConfirm(null)}>{t('back', lang)}</button><button className="btn danger" onClick={() => { void declare(confirm); setConfirm(null); }}>{t('declareWar', lang)}</button></div>
        </Modal>
      )}
    </div>
  );
}

export function Encyclopedia() {
  const { settings, set, g } = useStore();
  const lang = settings.lang;
  const [tab, setTab] = useState<'equipment' | 'generals' | 'events'>('equipment');
  const [q, setQ] = useState('');
  const [nation, setNation] = useState('ALL');
  const [open, setOpen] = useState<string | null>(null);
  const ql = q.toLowerCase();
  const eq = useMemo(() => EQUIPMENT.filter(e => (nation === 'ALL' || e.nations.includes(nation)) && (!ql || e.name.toLowerCase().includes(ql) || tx(e.info, lang).toLowerCase().includes(ql))).sort((a, b) => a.cls.localeCompare(b.cls) || a.from.localeCompare(b.from)), [nation, ql, lang]);
  const gens = GENERALS.filter(x => (nation === 'ALL' || x.nation === nation) && (!ql || x.name.toLowerCase().includes(ql)));
  const evs = EVENTS.filter(e => !ql || tx(e.title, lang).toLowerCase().includes(ql)).sort((a, b) => a.date.localeCompare(b.date));
  const nations = ['ALL', 'GER', 'SOV', 'ENG', 'USA', 'FRA', 'ITA', 'POL', 'FIN', 'HUN', 'ROM'];
  return (
    <Modal wide title={t('encyclopedia', lang)} onClose={() => set({ panel: null })}>
      <div className="tabs">
        {(['equipment', 'generals', 'events'] as const).map(x => <button key={x} className={tab === x ? 'on' : ''} onClick={() => setTab(x)}>{t(x === 'generals' ? 'generals' : x, lang)}</button>)}
        <input className="search" placeholder={t('search', lang)} value={q} onChange={e => setQ(e.target.value)} />
      </div>
      {tab !== 'events' && <div className="chips">{nations.map(n => <button key={n} className={`chip ${nation === n ? 'on' : ''}`} onClick={() => setNation(n)}>{n === 'ALL' ? t('all', lang) : <><Flag id={n} size={11} /> {nationName(n, lang)}</>}</button>)}</div>}
      <div className="enc-list">
        {tab === 'equipment' && eq.map(e => <EquipRow key={e.id} e={e} lang={lang} open={open === e.id} onToggle={() => setOpen(open === e.id ? null : e.id)} />)}
        {tab === 'generals' && <div className="leader-grid">{gens.map(x => <LeaderCard game={g} key={x.id} g={x} lang={lang} />)}</div>}
        {tab === 'events' && evs.map(e => (
          <div key={e.id} className="ev-row" onClick={() => setOpen(open === e.id ? null : e.id)}>
            <span className="ev-date">{fmtDate(e.date, lang)}</span><b>{tx(e.title, lang)}</b>
            {open === e.id && <><ArchivePhoto event={e} lang={lang}/><p>{tx(e.text, lang)}</p></>}
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function Chronicle() {
  const { g, settings, set } = useStore();
  const lang = settings.lang;
  if (!g) return null;
  const fired = g.firedEvents.filter(id => EVENT_BY_ID[id]);
  return (
    <Modal wide title={t('chronicle', lang)} onClose={() => set({ panel: null })}>
      <div className="chron">
        <div>
          <h4>{t('events', lang)}</h4>
          {fired.slice().reverse().map(id => { const e = EVENT_BY_ID[id]; return <div key={id} className="ev-row"><span className="ev-date">{fmtDate(e.date, lang)}</span><b>{tx(e.title, lang)}</b><ArchivePhoto event={e} lang={lang}/><p className="small">{tx(e.text, lang)}</p></div>; })}
        </div>
        <div>
          <h4>{t('log', lang)}</h4>
          {g.log.slice().reverse().slice(0, 150).map((l, i) => <div key={i} className={`log-row ${l.kind}`}><span className="ev-date">{fmtDate(l.date, lang)}</span>{tx(l.text, lang)}</div>)}
        </div>
      </div>
    </Modal>
  );
}

export function Settings({ onClose }: { onClose: () => void }) {
  const { settings, setSettings } = useStore();
  const lang = settings.lang;
  return (
    <Modal title={t('settings', lang)} onClose={onClose}>
      <div className="form">
        <label>{t('language', lang)}
          <div className="seg"><button className={lang === 'vi' ? 'on' : ''} onClick={() => setSettings({ lang: 'vi' })}>Tiếng Việt</button><button className={lang === 'en' ? 'on' : ''} onClick={() => setSettings({ lang: 'en' })}>English</button></div>
        </label>
        <label>{t('music', lang)}<input type="range" min={0} max={1} step={0.05} value={settings.music} onChange={e => { void audio.start(); setSettings({ music: +e.target.value }); }} /></label>
        {(['ambience','ui'] as const).map(key=><label key={key}>{t(key,lang)}<input type="range" min={0} max={1} step={.05} value={settings[key]} onChange={e=>{void audio.start();setSettings({[key]:+e.target.value});if(key==='ui')audio.sfx('click')}} /></label>)}
        <label>{t('sfx', lang)}<input type="range" min={0} max={1} step={0.05} value={settings.sfx} onChange={e => { void audio.start(); setSettings({ sfx: +e.target.value }); audio.sfx('latch'); }} /></label>
        <label>{t('animSpeed', lang)}
          <div className="seg">{[1, 2, 3, 4].map(s => <button key={s} className={settings.speed === s ? 'on' : ''} onClick={() => setSettings({ speed: s })}>{['▶', '▶▶', '▶▶▶', '⏭'][s - 1]}</button>)}</div>
        </label>
        <button className="btn" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); }}>{t('fullscreen', lang)}</button>
      </div>
    </Modal>
  );
}

export function GameMenu() {
  const { settings, set, quit, g, notify } = useStore();
  const lang = settings.lang;
  const [sub, setSub] = useState(false);
  if (sub) return <Settings onClose={() => setSub(false)} />;
  return (
    <Modal title={t('menu', lang)} onClose={() => set({ panel: null })}>
      <div className="menu-list">
        <button className="btn big" onClick={() => set({ panel: null })}>{t('ok', lang)}</button>
        <button className="btn big" onClick={async () => { const { saveGame } = await import('../game/turn'); if (g && saveGame(g)) notify(t('saved', lang)); set({ panel: null }); }}>{t('save', lang)}</button>
        <button className="btn big" onClick={() => setSub(true)}>{t('settings', lang)}</button>
        <button className="btn big" onClick={() => quit()}>{t('quit', lang)}</button>
      </div>
    </Modal>
  );
}

export { hex, NATION_BY_ID, cat };
