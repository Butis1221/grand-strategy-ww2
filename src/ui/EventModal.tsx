import { useEffect,useState } from 'react';
import { useStore } from '../store';
import { EVENT_BY_ID, type EventDef } from '../data/events';
import { t, tx, fmtDate } from '../i18n';
import { P } from '../game/map';
import { audio } from '../audio/audio';
import { hasArt, artUrl } from '../art/assets';

/** Simple engraved-style illustrations for each kind of event. */
function Illustration({ kind }: { kind: EventDef['kind'] }) {
  const ink = '#2b2418';
  const sky = <><rect width="320" height="150" fill="#d9cdb0" /><circle cx="250" cy="40" r="22" fill="#e9dcbc" /></>;
  const ground = <path d="M0 120 Q80 108 160 118 T320 112 V150 H0Z" fill="#b9a983" />;
  const art: Record<string, React.ReactElement> = {
    war: <g fill={ink}>{ground}<path d="M70 112h80l8-10h-20v-10h-36l-6 10H70z" /><rect x="132" y="88" width="52" height="4" /><circle cx="82" cy="116" r="6" /><circle cx="100" cy="116" r="6" /><circle cx="118" cy="116" r="6" /><circle cx="136" cy="116" r="6" /><path d="M200 112h70l6-8h-16v-8h-28l-5 8h-27z" opacity="0.6" /><rect x="252" y="92" width="40" height="3" opacity="0.6" /></g>,
    battle: <g>{ground}<g fill={ink}><path d="M60 118 l20 -40 l8 18 l12 -30 l10 34 l16 -20 l8 38z" opacity="0.85" /></g><circle cx="200" cy="96" r="26" fill="#8a3a1a" opacity="0.5" /><circle cx="210" cy="90" r="14" fill="#c86a2a" opacity="0.7" /><path d="M150 120h110" stroke={ink} strokeWidth="3" /></g>,
    naval: <g><rect y="110" width="320" height="40" fill="#8aa0a8" /><path d="M40 112h220l-18 16H58z" fill={ink} /><rect x="120" y="92" width="40" height="20" fill={ink} /><rect x="135" y="74" width="10" height="18" fill={ink} /><rect x="70" y="104" width="36" height="5" fill={ink} /><rect x="190" y="104" width="36" height="5" fill={ink} /><path d="M140 60 q20 -10 40 0" stroke="#666" strokeWidth="5" fill="none" opacity="0.5" /></g>,
    air: <g fill={ink}>{[[80, 70], [150, 50], [220, 80], [120, 100]].map(([x, y], i) => <path key={i} transform={`translate(${x} ${y}) scale(${1 - i * 0.12})`} d="M0 0 l40 -3 l4 -10 l6 10 l30 3 l-30 4 l-6 10 l-4 -10z" />)}</g>,
    treaty: <g>{ground}<rect x="110" y="60" width="100" height="70" fill="#f1e8d0" stroke={ink} strokeWidth="2" />{[72, 82, 92, 102].map(y => <line key={y} x1="122" x2="198" y1={y} y2={y} stroke={ink} strokeWidth="1.5" opacity="0.6" />)}<path d="M180 118 q10 -8 20 0" stroke="#8a1a1a" strokeWidth="2" fill="none" /><path d="M210 40 l-30 70" stroke={ink} strokeWidth="4" /></g>,
    surrender: <g>{ground}<line x1="160" y1="40" x2="160" y2="125" stroke={ink} strokeWidth="4" /><path d="M162 42 q30 8 55 0 q-8 16 0 30 q-25 8 -55 0z" fill="#f4f1e6" stroke={ink} /></g>,
    politics: <g>{ground}<rect x="100" y="70" width="120" height="50" fill={ink} /><path d="M90 70 L160 40 L230 70Z" fill={ink} />{[112, 136, 160, 184, 208].map(x => <rect key={x} x={x - 4} y="76" width="8" height="40" fill="#d9cdb0" />)}</g>,
    chronicle: <g><rect x="80" y="30" width="160" height="100" fill="#f1e8d0" stroke={ink} /><rect x="92" y="40" width="136" height="14" fill={ink} />{[64, 74, 84, 94, 104, 114].map(y => <line key={y} x1="92" x2={y % 20 ? 228 : 180} y1={y} y2={y} stroke={ink} strokeWidth="2" opacity="0.5" />)}</g>,
  };
  return <svg className="ev-art" viewBox="0 0 320 150">{sky}{art[kind] ?? art.chronicle}</svg>;
}

export function ArchivePhoto({event:e,lang}:{event:EventDef;lang:'vi'|'en'}){
  const [failed,setFailed]=useState(false);
  if(!hasArt('events',e.id)||failed)return <Illustration kind={e.kind}/>;
  const opening=e.id==='pact';
  return <figure className={'archive-photo'+(opening?' pact-photo':'')}>
    <img loading="lazy" onError={()=>setFailed(true)} src={artUrl('events',e.id)} alt={opening?t('kremlin',lang):t('archive',lang)}/>
    <figcaption>
      <span>{opening?t('kremlin',lang):t('archive',lang)}</span>
      <a target="_blank" rel="noreferrer" href={import.meta.env.BASE_URL+'art/archive.html#events/'+e.id}>{t('sourcePhoto',lang)} ↗</a>
    </figcaption>
  </figure>;
}

export function EventModal() {
  const { events, g, settings, answerEvent, dismissEvent, view } = useStore();
  const lang = settings.lang;
  const id = events[0];
  const e = id ? EVENT_BY_ID[id] : null;
  useEffect(() => { if (e?.place && P[e.place]) view?.centerOn(e.place); if (e) audio.sfx('event'); }, [id]);
  if (!e || !g) return null;
  const pending = g.pendingEvents.includes(e.id);
  const KIND: Record<string, { en: string; vi: string }> = {
    war: { en: 'War', vi: 'Chiến tranh' }, battle: { en: 'Battle', vi: 'Trận đánh' }, naval: { en: 'At sea', vi: 'Trên biển' }, air: { en: 'In the air', vi: 'Trên không' },
    treaty: { en: 'Diplomacy', vi: 'Ngoại giao' }, surrender: { en: 'Surrender', vi: 'Đầu hàng' }, politics: { en: 'Politics', vi: 'Chính trị' }, chronicle: { en: 'World news', vi: 'Tin thế giới' },
  };
  return (
    <div className="modal-back event-back">
      <div className="newspaper">
        <div className="np-mast">
          <span>{fmtDate(e.date, lang)}</span>
          <b>{lang === 'vi' ? 'THỜI SỰ CHIẾN TRANH' : 'THE WAR GAZETTE'}</b>
          <span>{tx(KIND[e.kind], lang)}</span>
        </div>
        <ArchivePhoto key={e.id} event={e} lang={lang}/>
        <h2 className="np-title">{tx(e.title, lang)}</h2>
        <p className="np-text">{tx(e.text, lang)}</p>
        <div className="np-actions">
          {pending && e.choice ? (
            <>
              <button className="btn primary" onClick={() => void answerEvent(e.id, true)}>{tx(e.choice.yes, lang)}</button>
              <button className="btn" onClick={() => void answerEvent(e.id, false)}>{tx(e.choice.no, lang)}</button>
            </>
          ) : <button className="btn primary" onClick={() => dismissEvent()}>{t('ok', lang)}{events.length > 1 ? ` (${events.length - 1})` : ''}</button>}
        </div>
      </div>
    </div>
  );
}
