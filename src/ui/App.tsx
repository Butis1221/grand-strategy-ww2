import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { loadMap } from '../game/map';
import { loadPortraitManifest } from '../art/portrait';
import { loadArtManifest } from '../art/assets';
import { MainMenu, NationSelect } from './Menu';
import { Game } from './Game';
import { audio } from '../audio/audio';

export function App() {
  const screen = useStore(s => s.screen);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    window.addEventListener('pointerdown',()=>void audio.start(),{once:true});
    window.addEventListener('keydown',()=>void audio.start(),{once:true});
    const s = useStore.getState().settings;
    audio.setLevels(s.music, s.sfx, s.ambience, s.ui);
    Promise.all([loadMap(), loadPortraitManifest(), loadArtManifest(), document.fonts?.ready]).then(() => setReady(true)).catch(e => setErr(String(e)));
  }, []);
  if (err) return <div className="loading">⚠ {err}</div>;
  if (!ready) return <div className="loading"><div className="spinner" />Loading map of Europe, 1939…</div>;
  return screen === 'game' ? <Game /> : screen === 'select' ? <NationSelect /> : <MainMenu />;
}
