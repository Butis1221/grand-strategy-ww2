import {career} from '../game/command';
import type {GameState} from '../game/types';
import {audio} from '../audio/audio';
import type { ReactNode } from 'react';
import type { Equipment, GeneralDef, Lang, Unit } from '../game/types';
import { flagUrl } from '../art/flags';
import { portraitUrl,portraitSvg } from '../art/portrait';
import { CLASSES } from '../data/classes';
import { TRAITS } from '../data/generals';
import { t, tx } from '../i18n';
import { nationName } from '../data/nations';

export const Flag = ({ id, size = 22 }: { id: string; size?: number }) => (
  <img className="flag" src={flagUrl(id)} width={size * 1.5} height={size} alt={id} />
);

export const Portrait = ({ g, size = 64 }: { g: GeneralDef; size?: number }) => (
  <img loading="lazy" onError={ev=>{const el=ev.currentTarget;if(!el.src.startsWith('data:')) el.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(portraitSvg(g))}} className="portrait" src={portraitUrl(g)} width={size} height={size * 1.25} alt={g.name} />
);

export const Stars = ({ n }: { n: number }) => <span className="stars">{'★'.repeat(n)}</span>;

export function Bar({ value, max = 100, color }: { value: number; max?: number; color?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const c = color ?? (pct > 66 ? '#5fd35f' : pct > 33 ? '#e8c24a' : '#e0553f');
  return <div className="bar"><div style={{ width: `${pct}%`, background: c }} /></div>;
}

export function Stat({ label, value, max = 20 }: { label: string; value: number; max?: number }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <div className="statbar"><div style={{ width: `${Math.min(100, (value / max) * 100)}%` }} /></div>
      <b>{Math.round(value * 10) / 10}</b>
    </div>
  );
}

export function EquipStats({ e, lang }: { e: Equipment; lang: Lang }) {
  const c = CLASSES[e.cls].cat;
  return (
    <div className="stats">
      {c !== 'naval' && <Stat label={t('softAtk', lang)} value={e.soft} />}
      {c !== 'naval' && <Stat label={t('hardAtk', lang)} value={e.hard} />}
      <Stat label={t('defence', lang)} value={e.def} max={c === 'naval' ? 30 : 20} />
      {c === 'land' && e.armor > 0 && <Stat label={`${t('armour', lang)} (mm)`} value={e.armor} max={200} />}
      {c === 'land' && e.pen > 0 && <Stat label={`${t('penetration', lang)} (mm)`} value={e.pen} max={200} />}
      {e.air != null && <Stat label={t('airAtk', lang)} value={e.air} max={22} />}
      {e.sea != null && <Stat label={t('seaAtk', lang)} value={e.sea} max={30} />}
      {e.aa != null && <Stat label={t('aa', lang)} value={e.aa} max={14} />}
    </div>
  );
}

const SPEC_LABEL: Record<string, { en: string; vi: string }> = {
  crew: { en: 'Crew', vi: 'Kíp lái' }, weight: { en: 'Weight', vi: 'Khối lượng' }, armor: { en: 'Armour', vi: 'Giáp' }, gun: { en: 'Armament', vi: 'Vũ khí' },
  speed: { en: 'Speed', vi: 'Tốc độ' }, range: { en: 'Range', vi: 'Tầm' }, engine: { en: 'Engine', vi: 'Động cơ' }, produced: { en: 'Built', vi: 'Số lượng sản xuất' },
  displacement: { en: 'Displacement', vi: 'Lượng giãn nước' }, bombs: { en: 'Bomb load', vi: 'Tải trọng bom' }, strength: { en: 'Establishment', vi: 'Biên chế' },
};
export function Specs({ e, lang }: { e: Equipment; lang: Lang }) {
  return (
    <table className="specs">
      <tbody>
        <tr><td>{t('inService', lang)}</td><td>{e.from.replace('-', '/')}</td></tr>
        {Object.entries(e.specs).map(([k, v]) => <tr key={k}><td>{SPEC_LABEL[k]?.[lang] ?? k}</td><td>{String(v)}</td></tr>)}
      </tbody>
    </table>
  );
}

export function LeaderCard({ g, lang, action,game }: { g: GeneralDef; lang: Lang; action?: ReactNode;game?:GameState|null }) {
  const stats=game?career(game,g):null;
  return (
    <div className="leader">
      <Portrait g={g} size={g.nation==='GER'?84:58} />
      <div className="leader-body">
        <div className="leader-name">{g.name} <Stars n={stats?.rank??g.rank} /> <button className="listen" title={t('listenOrder',lang)} onClick={()=>void audio.mixer.order(g.id)}>♫</button></div>
        <div className="muted small">{nationName(g.nation, lang)} · {g.born}–{g.died} · {g.kind === 'hero' ? t('hero', lang) : g.kind === 'admiral' ? '⚓' : g.kind === 'air' ? '✈' : '⚔'}</div>
        {stats && <div className="doctrine">{t('level',lang)} {stats.level} · {stats.level===10?'MAX':stats.xp%30+'/30 XP'} · ⚔ +{stats.attack}% · 🛡 +{stats.defense}%{stats.rank<5 && <> · ★ +{60-stats.xp%60} XP</>}</div>}
        <div className="ratings"  title={t('rating', lang)}>⚔{g.atk} 🛡{g.def} ➤{g.mob} ⛽{g.log}</div>
        <div className="traits">{g.traits.map(tr => <details className="trait" key={tr}><summary>{tx(TRAITS[tr]?.name, lang)}</summary>{tx(TRAITS[tr]?.desc, lang)}</details>)}</div>
        {g.nation==='GER' && <a className="photo-source" target="_blank" rel="noreferrer" href={import.meta.env.BASE_URL+'art/archive.html#portraits/'+g.id}>{t('sourcePhoto',lang)} ↗</a>}
        <div className="bio">{tx(g.bio, lang)}</div>
        {action}
      </div>
    </div>
  );
}

export const unitClassName = (u: Unit, lang: Lang) => tx(CLASSES[u.cls].name, lang);

export function Modal({ children, onClose, wide, title }: { children: ReactNode; onClose?: () => void; wide?: boolean; title?: ReactNode }) {
  return (
    <div className="modal-back" onMouseDown={e => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`modal ${wide ? 'wide' : ''}`}>
        {title && <div className="modal-title"><h2>{title}</h2>{onClose && <button className="x" onClick={onClose}>✕</button>}</div>}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
