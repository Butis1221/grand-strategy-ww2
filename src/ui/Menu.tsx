import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { t, tx } from '../i18n';
import { NATIONS, hex } from '../data/nations';
import { MAP, LAND, P } from '../game/map';
import { Flag, Modal } from './common';
import { hasSave } from '../game/turn';
import { audio } from '../audio/audio';
import { Settings } from './Panels';
import { DEPLOYMENT } from '../data/scenario1939';

/** Faint map of Europe in 1939 behind the menus. */
function MenuMap({ highlight }: { highlight?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const W = MAP.meta.width, H = MAP.meta.height;
    const scale = Math.max(window.innerWidth / W, window.innerHeight / H) * 1.05;
    c.width = W * scale; c.height = H * scale;
    const ctx = c.getContext('2d')!;
    ctx.scale(scale, scale);
    for (const id of LAND) {
      const p = P[id];
      const col = NATIONS.find(n => n.id === p.owner)?.color ?? 0x777766;
      ctx.fillStyle = highlight ? (p.owner === highlight ? hex(col) : '#3a3a34') : hex(col);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      for (const poly of p.poly) {
        const r = poly[0];
        ctx.beginPath(); ctx.moveTo(r[0], r[1]);
        for (let i = 2; i < r.length; i += 2) ctx.lineTo(r[i], r[i + 1]);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  }, [highlight]);
  return <canvas ref={ref} className="menu-map" />;
}

export function MainMenu() {
  const { settings, set, continueGame, notify } = useStore();
  const lang = settings.lang;
  const [modal, setModal] = useState<null | 'settings' | 'credits'>(null);
  const save = hasSave();
  return (
    <div className="menu-screen" onClick={() => audio.start()}>
      <MenuMap />
      <div className="searchlights"><i /><i /><i /></div>
      <div className="menu-center">
        <div className="menu-eyebrow">1 · IX · 1939 — 8 · V · 1945</div>
        <h1 className="menu-title">{t('title', lang)}</h1>
        <div className="menu-sub">{t('subtitle', lang)}</div>
        <div className="menu-buttons">
          <button className="btn big primary" onClick={() => { audio.start(); audio.sfx('click'); set({ screen: 'select' }); }}>{t('newGame', lang)}</button>
          {save && <button className="btn big" onClick={() => { audio.start(); if (!continueGame()) notify('Save is from an older version'); }}>{t('continue', lang)}</button>}
          <button className="btn big" onClick={() => setModal('settings')}>{t('settings', lang)}</button>
          <button className="btn big" onClick={() => setModal('credits')}>{t('credits', lang)}</button>
        </div>
        <div className="lang-switch">
          <button className={lang === 'vi' ? 'on' : ''} onClick={() => useStore.getState().setSettings({ lang: 'vi' })}>Tiếng Việt</button>
          <button className={lang === 'en' ? 'on' : ''} onClick={() => useStore.getState().setSettings({ lang: 'en' })}>English</button>
        </div>
      </div>
      {modal === 'settings' && <Settings onClose={() => setModal(null)} />}
      {modal === 'credits' && <Credits onClose={() => setModal(null)} />}
    </div>
  );
}

function Credits({ onClose }: { onClose: () => void }) {
  const lang = useStore(s => s.settings.lang);
  return (
    <Modal title={t('credits', lang)} onClose={onClose}>
      <div className="prose">
        <p>{lang === 'vi' ? 'Trò chơi chiến lược theo lượt lấy cảm hứng từ dòng game chiến thuật Thế chiến II trên di động, làm lại hoàn toàn cho trình duyệt với bản đồ, trang bị, tướng lĩnh và sự kiện dựa trên lịch sử.' : 'A turn-based strategy game inspired by mobile WWII strategy games, rebuilt from scratch for the browser with a historically grounded map, equipment, commanders and events.'}</p>
        <h3>{t('sources', lang)}</h3>
        <ul>
          <li>{lang === 'vi' ? 'Đường bờ biển' : 'Coastlines'}: Natural Earth 1:50m (public domain)</li>
          <li>{lang === 'vi' ? 'Biên giới 1938–39' : '1938–39 borders'}: historical-basemaps — Aourednik, A. (GPL-3.0)</li>
          <li>{lang === 'vi' ? 'Thông số trang bị, tiểu sử, sự kiện: tổng hợp từ tài liệu lịch sử phổ thông; số liệu chiến đấu là đánh giá trong game.' : 'Equipment specifications, biographies and events: compiled from standard historical references; combat ratings are game abstractions.'}</li>
          <li>{lang === 'vi' ? 'Âm nhạc và hiệu ứng âm thanh: tổng hợp bằng Tone.js, không dùng bản ghi.' : 'Music and sound effects: synthesised with Tone.js, no recordings.'}</li>
          <li>{lang === 'vi' ? 'Chân dung: minh họa cách điệu tạo bằng mã (không phải ảnh thật).' : 'Portraits: stylised illustrations generated in code (not photographs).'}</li>
        </ul>
        <p className="muted small">{lang === 'vi' ? 'Lá cờ Đức được thay bằng phù hiệu Balkenkreuz của quân đội; trò chơi không dùng biểu tượng phát xít.' : 'Germany is shown with the Balkenkreuz military insignia; the game does not display Nazi symbols.'}</p>
      </div>
    </Modal>
  );
}

export function NationSelect() {
  const { settings, set, startGame } = useStore();
  const lang = settings.lang;
  const playable = NATIONS.filter(n => n.playable);
  const [pick, setPick] = useState('GER');
  const [diff, setDiff] = useState(2);
  const n = playable.find(x => x.id === pick)!;
  const units = DEPLOYMENT.filter(d => d[0] === pick).length;
  const provs = LAND.filter(p => P[p].owner === pick).length;
  return (
    <div className="select-screen">
      <MenuMap highlight={pick} />
      <div className="select-panel">
        <h2>{t('chooseNation', lang)}</h2>
        <div className="nation-grid">
          {playable.map(x => (
            <button key={x.id} className={`nation-card ${x.id === pick ? 'on' : ''}`} onClick={() => { audio.sfx('select'); setPick(x.id); }} style={{ borderColor: x.id === pick ? hex(x.color) : undefined }}>
              <Flag id={x.id} size={28} />
              <span>{x.name[lang]}</span>
              <small>{'★'.repeat(6 - (x.difficulty ?? 3))}</small>
            </button>
          ))}
        </div>
        <div className="nation-detail">
          <div className="nd-head"><Flag id={n.id} size={44} /><div><h3>{n.name[lang]}</h3><div className="muted">{n.leader ?? ''}</div></div></div>
          <p>{tx(n.blurb, lang)}</p>
          <div className="nd-facts">
            <span>{t('provinces', lang)}: <b>{provs}</b></span>
            <span>{t('units', lang)}: <b>{units}</b></span>
            <span>{t('funds', lang)}: <b>{n.startFunds}</b></span>
          </div>
          {n.traits.map(tr => <div key={tr.id} className="nd-trait"><b>{tx(tr.name, lang)}</b> — {tx(tr.desc, lang)}</div>)}
          <div className="diff">
            <span>{t('difficulty', lang)}:</span>
            {[1, 2, 3].map(d => <button key={d} className={`chip ${diff === d ? 'on' : ''}`} onClick={() => setDiff(d)}>{t(d === 1 ? 'easy' : d === 2 ? 'normal' : 'hard', lang)}</button>)}
          </div>
          <div className="row">
            <button className="btn" onClick={() => set({ screen: 'menu' })}>{t('back', lang)}</button>
            <button className="btn primary big" onClick={() => { audio.start(); audio.sfx('fanfare'); startGame(pick, diff); }}>{t('start', lang)}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
