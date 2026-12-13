import * as Tone from 'tone';

import { Mixer, type Handle } from './mixer';
import { Score } from './score';

export type Sfx =
  | 'click'
  | 'select'
  | 'move'
  | 'gunfire'
  | 'mg'
  | 'tank'
  | 'artillery'
  | 'cannon'
  | 'bomb'
  | 'explosion'
  | 'plane'
  | 'fanfare'
  | 'event'
  | 'turn'
  | 'build'
  | 'error';

class Audio {
  private started = false;
  private musicVol = new Tone.Volume(-14).toDestination();

  private music: { stop(): void } | null = null;
  private last: Record<string, number> = {};
  musicLevel = 0.6;
  sfxLevel = 0.8;
  mood: 'menu' | 'war' = 'menu';

  private context = Tone.getContext().rawContext as AudioContext;
  mixer = new Mixer(this.context, (id) => {
    const old = [
      'click',
      'select',
      'move',
      'gunfire',
      'mg',
      'tank',
      'artillery',
      'cannon',
      'bomb',
      'explosion',
      'plane',
      'fanfare',
      'event',
      'turn',
      'build',
      'error',
    ];
    const bus = this.mixer.bank[id]?.bus;
    const kind = old.includes(id)
      ? (id as Sfx)
      : bus === 'ui'
        ? 'click'
        : bus === 'ambience'
          ? 'move'
          : /fighter|twin|bomber|radial|jet|siren|dive/.test(id)
            ? 'plane'
            : this.mixer.bank[id]?.loop
              ? 'move'
              : /tank|siege/i.test(id)
                ? 'tank'
                : /impact|large|cookoff|small|boom|collapse/.test(id)
                  ? 'explosion'
                  : /rip|bren|maxim|smg|strafe/.test(id)
                    ? 'mg'
                    : 'gunfire';
    this.synth(kind, bus ?? 'sfx');
  });
  score = new Score(this.mixer, this.context, this.mixer.buses.music, () => this.playMusic(this.mood));
  private beds = new Map<string, Handle>();
  lab = import.meta.env.DEV && location.search.includes('audiolab');

  async start() {
    if (this.started) return;
    try {
      await Tone.start();
      if (this.started) return;
      this.started = true;
      Tone.getTransport().bpm.value = 64;
      void this.mixer.preload();
      if (!this.lab && this.musicLevel) void this.score.start(this.mood);
    } catch {
      /* retry on next gesture */
    }
  }
  play(id: string, options?: Parameters<Mixer['play']>[1]) {
    return this.mixer.play(id, options);
  }
  sfx(id: string) {
    this.play(id);
  }
  ambience(levels: Record<string, number>) {
    for (const [id, h] of this.beds)
      if (!levels[id]) {
        h.stop();
        this.beds.delete(id);
      }
    if (!this.started) return;
    for (const [id, gain] of Object.entries(levels))
      if (gain) {
        const h = this.beds.get(id);
        if (h) h.volume(gain);
        else this.beds.set(id, this.play(id, { gain }));
      }
  }

  setLevels(music: number, sfx: number, ambience: number, ui: number) {
    this.mixer.levels({ music, sfx, ambience, ui });
    if (!music) {
      this.music?.stop();
      this.music = null;
    }
    if (this.started && !this.lab) void this.score.start(music ? this.mood : '');
    this.musicLevel = music;
    this.sfxLevel = sfx;
    this.musicVol.volume.value = music <= 0.01 ? -Infinity : -30 + music * 22;
  }

  setMood(m: 'menu' | 'war') {
    if (m === this.mood && this.music) return;
    this.mood = m;
    this.music?.stop();
    this.music = null;
    if (m === 'menu') this.ambience({});
    if (this.started && this.musicLevel) void this.score.start(m);
  }

  private playMusic(mood: 'menu' | 'war') {
    this.music?.stop();
    const tr = Tone.getTransport();
    tr.cancel();
    const reverb = new Tone.Reverb({ decay: 6, wet: 0.45 }).connect(this.musicVol);
    const pad = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 1.01,
      modulationIndex: 1.6,
      oscillator: { type: 'sine' },
      modulation: { type: 'triangle' },
      envelope: { attack: 2.2, decay: 1, sustain: 0.8, release: 4 },
      modulationEnvelope: { attack: 3, decay: 1, sustain: 0.5, release: 4 },
    }).connect(reverb);
    pad.volume.value = -14;
    const brass = new Tone.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 1, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.3, decay: 0.5, sustain: 0.6, release: 1.6 },
      filterEnvelope: { attack: 0.4, decay: 0.6, sustain: 0.4, baseFrequency: 180, octaves: 2.4 },
    }).connect(reverb);
    brass.volume.value = -18;
    const snareFilter = new Tone.Filter(2400, 'bandpass').connect(reverb);
    const snare = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.09, sustain: 0 },
    }).connect(snareFilter);
    snare.volume.value = -26;
    const timp = new Tone.MembraneSynth({
      pitchDecay: 0.08,
      octaves: 3,
      envelope: { attack: 0.002, decay: 1.2, sustain: 0, release: 1 },
    }).connect(reverb);
    timp.volume.value = -14;

    // i – VI – III – VII – i – iv – V in D minor
    const chords =
      mood === 'menu'
        ? [
            ['D3', 'F3', 'A3', 'D4'],
            ['Bb2', 'D3', 'F3', 'A3'],
            ['F2', 'A3', 'C4', 'F4'],
            ['C3', 'E3', 'G3', 'C4'],
            ['G2', 'Bb3', 'D4', 'G4'],
            ['A2', 'C#3', 'E3', 'A3'],
          ]
        : [
            ['D3', 'F3', 'A3'],
            ['G2', 'Bb3', 'D4'],
            ['Bb2', 'D3', 'F3'],
            ['A2', 'C#3', 'E3', 'G3'],
            ['D3', 'F3', 'A3'],
            ['F2', 'A3', 'C4'],
            ['G2', 'Bb3', 'D4'],
            ['A2', 'E3', 'C#4'],
          ];
    const melody = ['A3', 'D4', 'F4', 'E4', 'D4', 'C4', 'A3', 'Bb3', 'A3', 'G3', 'F3', 'E3', 'D3'];
    let bar = 0;
    const loop = new Tone.Loop((time) => {
      const c = chords[bar % chords.length];
      pad.triggerAttackRelease(c, '2m', time, 0.5);
      timp.triggerAttackRelease(c[0].replace(/\d/, '1'), '8n', time, 0.6);
      if (mood === 'war') {
        // snare roll motif on the last beat of every other bar
        if (bar % 2 === 1)
          for (let i = 0; i < 6; i++)
            snare.triggerAttackRelease('32n', time + Tone.Time('2n.').toSeconds() + i * 0.09, 0.2 + i * 0.1);
        if (bar % 4 === 2) {
          const start = Math.floor(Math.random() * 6);
          for (let i = 0; i < 4; i++)
            brass.triggerAttackRelease(
              melody[(start + i) % melody.length],
              '4n',
              time + i * Tone.Time('4n').toSeconds(),
              0.5,
            );
        }
      } else if (bar % 2 === 0) {
        const n = melody[Math.floor(Math.random() * melody.length)];
        brass.triggerAttackRelease(n.replace('3', '4'), '2n', time + Tone.Time('2n').toSeconds(), 0.25);
      }
      bar++;
    }, '2m');
    loop.start(0);
    tr.start();
    this.music = {
      stop: () => {
        loop.dispose();
        setTimeout(() => {
          pad.dispose();
          brass.dispose();
          snare.dispose();
          timp.dispose();
          reverb.dispose();
          snareFilter.dispose();
        }, 6000);
      },
    };
  }

  private synth(kind: Sfx, bus: 'music' | 'ui' | 'sfx' | 'ambience') {
    if (!this.started) return;
    const now = Tone.now();
    if ((this.last[kind] ?? 0) > now - 0.06) return;
    this.last[kind] = now;
    const out = this.mixer.buses[bus];
    const once = <T extends { dispose(): void }>(n: T, life = 3) => {
      setTimeout(() => n.dispose(), life * 1000);
      return n;
    };
    switch (kind) {
      case 'click':
      case 'select': {
        const s = once(
          new Tone.Synth({
            oscillator: { type: 'triangle' },
            envelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.05 },
          }).connect(out),
        );
        s.volume.value = -16;
        s.triggerAttackRelease(kind === 'click' ? 'G5' : 'C6', '32n', now);
        break;
      }
      case 'build': {
        const s = once(
          new Tone.Synth({
            oscillator: { type: 'square' },
            envelope: { attack: 0.005, decay: 0.12, sustain: 0, release: 0.1 },
          }).connect(out),
        );
        s.volume.value = -20;
        s.triggerAttackRelease('C5', '16n', now);
        s.triggerAttackRelease('G5', '16n', now + 0.09);
        break;
      }
      case 'error': {
        const s = once(
          new Tone.Synth({
            oscillator: { type: 'sawtooth' },
            envelope: { attack: 0.005, decay: 0.2, sustain: 0, release: 0.1 },
          }).connect(out),
        );
        s.volume.value = -22;
        s.triggerAttackRelease('C3', '8n', now);
        break;
      }
      case 'move': {
        const f = once(new Tone.Filter(320, 'lowpass').connect(out));
        const n = once(
          new Tone.NoiseSynth({
            noise: { type: 'brown' },
            envelope: { attack: 0.05, decay: 0.4, sustain: 0.2, release: 0.3 },
          }).connect(f),
        );
        n.volume.value = -14;
        n.triggerAttackRelease('0.5', now);
        break;
      }
      case 'gunfire':
      case 'mg': {
        const f = once(new Tone.Filter(kind === 'mg' ? 3000 : 1800, 'bandpass').connect(out));
        const n = once(
          new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.05, sustain: 0 } }).connect(f),
        );
        n.volume.value = -6;
        const shots = kind === 'mg' ? 10 : 5;
        for (let i = 0; i < shots; i++)
          n.triggerAttackRelease(
            '32n',
            now + i * (kind === 'mg' ? 0.06 : 0.11 + Math.random() * 0.1),
            0.5 + Math.random() * 0.5,
          );
        break;
      }
      case 'tank': {
        const m = once(
          new Tone.MembraneSynth({
            pitchDecay: 0.05,
            octaves: 4,
            envelope: { attack: 0.001, decay: 0.5, sustain: 0 },
          }).connect(out),
        );
        m.volume.value = -4;
        m.triggerAttackRelease('C1', '8n', now);
        const f = once(new Tone.Filter(200, 'lowpass').connect(out));
        const n = once(
          new Tone.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: 0.1, decay: 0.8, sustain: 0 } }).connect(f),
        );
        n.volume.value = -10;
        n.triggerAttackRelease('0.8', now);
        break;
      }
      case 'artillery':
      case 'cannon': {
        const m = once(
          new Tone.MembraneSynth({
            pitchDecay: 0.12,
            octaves: 6,
            envelope: { attack: 0.001, decay: 0.9, sustain: 0 },
          }).connect(out),
        );
        m.volume.value = -2;
        m.triggerAttackRelease(kind === 'cannon' ? 'D1' : 'A0', '4n', now);
        const f = once(new Tone.Filter(900, 'lowpass').connect(out));
        const n = once(
          new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.002, decay: 0.7, sustain: 0 } }).connect(f),
        );
        n.volume.value = -6;
        n.triggerAttackRelease('0.6', now + 0.02);
        break;
      }
      case 'bomb':
      case 'explosion': {
        const f = once(new Tone.Filter(kind === 'bomb' ? 600 : 800, 'lowpass').connect(out), 4);
        const n = once(
          new Tone.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: 0.005, decay: 1.6, sustain: 0 } }).connect(f),
          4,
        );
        n.volume.value = 2;
        n.triggerAttackRelease('1.5', now);
        const m = once(
          new Tone.MembraneSynth({
            pitchDecay: 0.2,
            octaves: 5,
            envelope: { attack: 0.001, decay: 1.2, sustain: 0 },
          }).connect(out),
          4,
        );
        m.volume.value = -2;
        m.triggerAttackRelease('G0', '2n', now);
        break;
      }
      case 'plane': {
        const s = once(new Tone.Oscillator(90, 'sawtooth'), 3);
        const f = once(new Tone.AutoFilter({ frequency: 7, baseFrequency: 200, octaves: 2 }).connect(out).start(), 3);
        const env = once(new Tone.AmplitudeEnvelope({ attack: 0.4, decay: 0.2, sustain: 0.8, release: 0.8 }).connect(f), 3);
        s.connect(env);
        s.volume.value = -16;
        s.start(now);
        s.frequency.rampTo(140, 1.2, now);
        env.triggerAttackRelease(1.0, now);
        s.stop(now + 2);
        break;
      }
      case 'fanfare':
      case 'event':
      case 'turn': {
        const s = once(
          new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: 'triangle' },
            envelope: { attack: 0.02, decay: 0.3, sustain: 0.4, release: 0.8 },
          }).connect(out),
          4,
        );
        s.volume.value = -14;
        const seq =
          kind === 'fanfare'
            ? [
                ['D4', 'F4', 'A4'],
                ['G4', 'Bb4', 'D5'],
                ['A4', 'C#5', 'E5'],
                ['D5', 'F5', 'A5'],
              ]
            : kind === 'event'
              ? [
                  ['D4', 'A4'],
                  ['F4', 'D5'],
                ]
              : [['A4'], ['D5']];
        seq.forEach((c, i) => s.triggerAttackRelease(c, '8n', now + i * 0.16));
        break;
      }
    }
  }
}

export const audio = new Audio();
