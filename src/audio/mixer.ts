type Bus = 'music' | 'sfx' | 'ui' | 'ambience';
type Entry = {
  files: string[];
  bus: Bus;
  gain: number;
  priority: number;
  voices: number;
  pitch: [number, number];
  loop: boolean;
  layers: { id: string; ms: number; gain: number }[];
};
export type Position = { x?: number; y?: number; zoom?: number };
type Options = Position & { variant?: number; gain?: number; delay?: number; isolated?: boolean };
export type Handle = { stop(): void; follow(p: Position, progress?: number): void; volume(g: number): void };
type Voice = Handle & { steal(): void; id: string; priority: number; level: number };
const clamp = (n: number) => Math.min(1, Math.max(-1, n));
const base = import.meta.env.BASE_URL + 'audio/';
const glide = (p: AudioParam, v: number, t: number, tau = 0.035) => p.setTargetAtTime(v, t, tau);

export class Mixer {
  bank: Record<string, Entry> = {};
  ready = fetch(base + 'manifest.json')
    .then((r) => r.json())
    .then((b) => {
      this.bank = b;
    })
    .catch(() => {});
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private last = new Map<string, number>();
  private voices = new Set<Voice>();
  readonly buses: Record<Bus, GainNode>;
  private ducks: GainNode[];
  private sends: GainNode[];
  readonly output: WaveShaperNode;
  private opus = !!document.createElement('audio').canPlayType('audio/ogg; codecs=opus');
  constructor(
    private c: AudioContext,
    private fallback: (id: string) => void,
  ) {
    const master = c.createDynamicsCompressor();
    master.threshold.value = -10;
    master.ratio.value = 16;
    master.attack.value = 0.002;
    master.release.value = 0.22;
    const limit = (this.output = c.createWaveShaper());
    limit.curve = Float32Array.from({ length: 4097 }, (_, i) => 0.88 * Math.tanh(i / 2048 - 1));
    master.connect(limit).connect(c.destination);
    this.buses = { music: c.createGain(), sfx: c.createGain(), ui: c.createGain(), ambience: c.createGain() };
    this.ducks = [this.buses.music, this.buses.ambience].map((bus) => {
      const duck = c.createGain();
      bus.connect(duck).connect(master);
      return duck;
    });
    this.buses.ui.connect(master);
    this.buses.sfx.connect(master);
    this.sends = [0.48, 1.9].map((seconds) => {
      const conv = c.createConvolver(),
        ir = c.createBuffer(2, Math.floor(c.sampleRate * seconds), c.sampleRate);
      for (let side = 0; side < 2; side++) {
        const channel = ir.getChannelData(side);
        for (let i = 0; i < channel.length; i++) channel[i] = (Math.random() * 2 - 1) * (1 - i / channel.length) ** 4;
      }
      conv.buffer = ir;
      const send = c.createGain();
      send.gain.value = seconds > 1 ? 0.26 : 0.14;
      send.connect(conv).connect(this.buses.sfx);
      return send;
    });
    let paused = false;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && c.state === 'running') {
        paused = true;
        void c.suspend().catch(() => {});
      } else if (!document.hidden && paused) {
        paused = false;
        void c.resume().catch(() => {});
      }
    });
  }
  levels(levels: Record<Bus, number>) {
    for (const key of Object.keys(levels) as Bus[]) glide(this.buses[key].gain, levels[key], this.c.currentTime);
  }
  load(file: string) {
    let request = this.buffers.get(file);
    if (!request) {
      const decode = async (ext: string) => {
        const response = await fetch(base + file + '.' + ext);
        if (!response.ok) throw Error(file);
        return this.c.decodeAudioData(await response.arrayBuffer());
      };
      request = this.opus && !file.startsWith('orders/') ? decode('ogg').catch(() => decode('mp3')) : decode('mp3');
      this.buffers.set(file, request);
    }
    return request;
  }
  private warm(id: string, seen: Set<string>) {
    if (seen.has(id)) return;
    seen.add(id);
    const entry = this.bank[id];
    entry?.files.forEach((file) => void this.load(file).catch(() => {}));
    entry?.layers.forEach((layer) => this.warm(layer.id, seen));
  }
  async preload() {
    await this.ready;
    const seen = new Set<string>();
    for (const id of [
      'click',
      'select',
      'gunfire',
      'tank',
      'explosion',
      'artillery',
      'march',
      'fighter',
      'turn',
      'rip',
      'tracks',
      'medium',
      'heavy',
      'diesel',
      'light',
      'truck',
      'marine',
      'halftrack',
      'jet',
      'twin',
      'radial',
      'bomber',
    ]) {
      this.warm(id, seen);
    }
  }
  private speech?: AudioBufferSourceNode;
  private orderId=0;
  async order(id:string){
    const request=++this.orderId;
    this.speech?.stop();
    try {
      const buffer=await this.load('orders/'+id);
      if(request!==this.orderId || document.hidden)return;
      const source=this.speech=this.c.createBufferSource();
      source.buffer=buffer;
      source.connect(this.buses.sfx);
      this.duck();
      source.start();
    } catch { this.buffers.delete('orders/'+id); }
  }
  private duck() {
    const now = this.c.currentTime;
    for (const { gain } of this.ducks) {
      gain.cancelScheduledValues(now);
      glide(gain, 0.63, now, 0.02);
      glide(gain, 1, now + 0.52, 0.28);
    }
  }
  play(id: string, opts: Options = {}): Handle {
    const pending: Promise<unknown>[] = [];
    const starts: ((when: number) => void)[] = [];
    const root = this.prepare(id, opts, pending, starts);
    // Queue the entire tree before awaiting any decoding. A cold layer cannot
    // move its own attack relative to the common Web Audio start time.
    void this.ready.then(async () => {
      await Promise.allSettled(pending);
      const when = this.c.currentTime + 0.006;
      for (const start of starts) start(when);
    });
    return root;
  }

  private prepare(id: string, opts: Options, pending: Promise<unknown>[], starts: ((when: number) => void)[]): Handle {
    const c = this.c;
    let stopped = false,
      source: AudioBufferSourceNode | undefined,
      amp: GainNode,
      pan: StereoPannerNode,
      filter: BiquadFilterNode;
    let pos: Position = opts,
      volume = opts.gain ?? 1,
      strength = 1,
      rate = 1,
      progress: number | undefined;
    const children: Handle[] = [];
    const voice: Voice = {
      id,
      priority: 0,
      level: 0,
      steal: () => {
        if (stopped) return;
        stopped = true;
        this.voices.delete(voice);
        source?.stop();
        amp?.disconnect();
      },
      stop: () => {
        if (stopped) return;
        stopped = true;
        this.voices.delete(voice);
        children.forEach((h) => h.stop());
        if (source) {
          const fade = this.bank[id].bus === 'ambience' ? 0.35 : 0.035;
          amp.gain.cancelScheduledValues(c.currentTime);
          glide(amp.gain, 0, c.currentTime, fade);
          source.stop(c.currentTime + fade * 5);
        }
      },
      follow: (p, k) => {
        pos = p;
        progress = k;
        if (!source) return;
        const { x = 0, y = 0, zoom = 1 } = p;
        const d = Math.hypot(x, y) * 0.72 + Math.max(0, 1 - zoom);
        voice.level = (strength * volume * (k === undefined ? 1 : 0.45 + 0.75 * Math.sin(k * Math.PI))) / (1 + d * d);
        const now = c.currentTime;
        glide(pan.pan, clamp(x), now);
        glide(filter.frequency, 18000 / (1 + 3 * d * d), now);
        glide(amp.gain, voice.level, now, this.bank[id].bus === 'ambience' ? 0.55 : 0.025);
        if (k !== undefined) glide(source.playbackRate, rate * (1.09 - 0.18 * k), now);
      },
      volume: (g) => {
        volume = g;
        voice.follow(pos, progress);
      },
    };
    const queue = () => {
      try {
        if (stopped) return;
        const e = this.bank[id];
        if (!e) throw Error(id);
        const n = e.files.length,
          last = this.last.get(id);
        const i =
          opts.variant ??
          (last === undefined ? Math.floor(Math.random() * n) : (last + 1 + Math.floor(Math.random() * (n - 1))) % n);
        this.last.set(id, i);
        if (!opts.isolated)
          for (const l of e.layers)
            children.push(
              this.prepare(
                l.id,
                { ...opts, variant: undefined, gain: volume * l.gain, delay: (opts.delay ?? 0) + l.ms },
                pending,
                starts,
              ),
            );
        const request = this.load(e.files[i]);
        let buffer: AudioBuffer | undefined;
        pending.push(
          request.then((decoded) => {
            buffer = decoded;
          }),
        );
        starts.push((when) => {
          if (!buffer) {
            if (!stopped) this.fallback(id);
            return;
          }
          if (stopped) return;
          voice.priority = e.bus === 'ambience' ? 5 : e.priority;
          const same = [...this.voices].filter((v) => v.id === id);
          const pool = same.length >= e.voices ? same : this.voices.size >= 28 ? [...this.voices] : [];
          if (pool.length) {
            const victim = pool.sort((a, b) => a.priority - b.priority || a.level - b.level)[0];
            if (victim.priority > voice.priority) return;
            victim.steal();
          }
          this.voices.add(voice);
          source = c.createBufferSource();
          source.buffer = buffer;
          source.loop = e.loop;
          rate = e.pitch[0] + Math.random() * (e.pitch[1] - e.pitch[0]);
          source.playbackRate.value = rate;
          strength = e.gain * 10 ** ((Math.random() * 3 - 1.5) / 20);
          filter = c.createBiquadFilter();
          filter.Q.value = -4;
          pan = c.createStereoPanner();
          amp = c.createGain();
          amp.gain.value = e.loop ? 0 : (strength * volume) / (1 + Math.hypot(pos.x ?? 0, pos.y ?? 0) ** 2);
          source.connect(filter).connect(pan).connect(amp).connect(this.buses[e.bus]);
          if (e.bus === 'sfx' && !e.loop) amp.connect(this.sends[Math.hypot(pos.x ?? 0, pos.y ?? 0) > 0.8 ? 1 : 0]);
          const distance = Math.hypot(pos.x ?? 0, pos.y ?? 0) * 0.72 + Math.max(0, 1 - (pos.zoom ?? 1));
          pan.pan.value = clamp(pos.x ?? 0);
          filter.frequency.value = 18000 / (1 + 3 * distance * distance);
          voice.follow(pos, progress);
          source.onended = () => {
            this.voices.delete(voice);
            amp.disconnect();
          };
          if (['large', 'explosion', 'event', 'victory', 'defeat', 'capitulate', 'capture', 'cannon'].includes(id))
            this.duck();
          source.start(when + (opts.delay ?? 0) / 1000);
        });
      } catch {
        if (!stopped) this.fallback(id);
      }
    };
    if (this.bank[id]) queue();
    else void this.ready.then(queue);
    return voice;
  }
}
