import { useEffect, useState } from 'react';
import { audio } from './audio';
import { tracks } from './score';
import { t } from '../i18n';
import { useStore } from '../store';

const scenarios = ['battleLab', 'diveLab', 'navalLab', 'flyLab', 'coldLab'] as const;
let cancel: Array<() => void> = [];
function stop() {
  for (const f of cancel) f();
  cancel = [];
  void audio.score.start('');
}
function fire(id: string, x = 0, delay = 0, variant?: number) {
  const h = audio.play(id, { x, delay, variant, isolated: variant !== undefined });
  cancel.push(h.stop);
  return h;
}
function scenario(i: number) {
  stop();
  if (i === 0)
    for (let j = 0; j < 10; j++) fire(['rip', 'tankHeavy', 'gunfire', 'bren', 'impact'][j % 5], Math.sin(j * 4), j * 145);
  if (i === 2)
    for (const x of [-0.8, 0.8]) {
      fire('cannon', x, x < 0 ? 0 : 940);
      fire('splash', -x, x < 0 ? 670 : 1610);
    }
  if (i === 4) {
    fire('wind');
    fire('front');
    return;
  }
  if (i !== 1 && i !== 3) return;
  const plane = fire('fighter', -1);
  if (i === 1) {
    fire('siren');
    fire('bomb', 0.3, 420);
    fire('large', 0.4, 1230);
  }
  let k = 0;
  const timer = setInterval(() => {
    plane.follow({ x: 2 * k - 1 }, k);
    k += 0.0125;
    if (k > 1) {
      clearInterval(timer);
      plane.stop();
    }
  }, 30);
  cancel.push(() => clearInterval(timer));
}
export function Lab() {
  const lang = useStore((s) => s.settings.lang);
  const [query, filter] = useState('');
  const [ids, set] = useState<string[]>([]);
  useEffect(() => {
    // The browser review script must meter the live instance even across Vite hot updates.
    if (import.meta.env.DEV) Object.assign(window, { reviewAudio: audio });
    void audio.mixer.ready.then(() => set(Object.keys(audio.mixer.bank).sort()));
    return stop;
  }, []);
  return (
    <main
      style={{ height: '100vh', overflow: 'auto', background: '#171f24', color: '#f7eac9', padding: '0 6%' }}
      onPointerDown={() => void audio.start()}
      onKeyDown={() => void audio.start()}
    >
      <header style={{ position: 'sticky', top: 0, background: '#171f24', padding: '18px 0' }}>
        <h1>
          {t('lab', lang)} · {ids.length}
        </h1>
        {scenarios.map((s, i) => (
          <button className="btn" key={s} onClick={() => scenario(i)}>
            {t(s, lang)}
          </button>
        ))}
        <button className="btn primary" onClick={stop}>
          ■
        </button>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
          <input
            type="search"
            aria-label={t('filterAudio', lang)}
            placeholder={t('filterAudio', lang)}
            value={query}
            onChange={(e) => filter(e.target.value)}
            style={{ padding: 8, borderRadius: 5, background: '#243339', color: '#f7eac9', border: '1px solid #796746' }}
          />
          {tracks.map((id) => (
            <button
              className="btn"
              key={id}
              onClick={() => {
                stop();
                void audio.score.start(id);
              }}
            >
              ♫ {t(id, lang)}
            </button>
          ))}
        </div>
      </header>
      {ids
        .filter((id) => id.toLowerCase().includes(query.trim().toLowerCase()))
        .map((id) => {
          const e = audio.mixer.bank[id];
          return (
            <div
              key={id}
              style={{
                display: 'grid',
                alignItems: 'center',
                gridTemplateColumns: '2fr 2fr 1fr 1fr 3fr',
                padding: 6,
                borderTop: '1px solid #485254',
              }}
            >
              <b>{id}</b>
              {t(e.bus, lang)}
              <span>×{e.gain}</span>
              <button
                className="btn"
                onClick={() => {
                  stop();
                  fire(id);
                }}
              >
                ▶ {e.loop ? '↻' : ''}
              </button>
              <span>
                {e.files.map((file, i) => (
                  <button
                    className="btn"
                    key={file}
                    onClick={() => {
                      stop();
                      fire(id, 0, 0, i);
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
              </span>
            </div>
          );
        })}
    </main>
  );
}
