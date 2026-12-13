import type { Mixer } from './mixer';

export const tracks = ['menu', 'calm', 'base', 'tension', 'battle'];
export class Score {
  private parts = new Map<string, { source: AudioBufferSourceNode; gain: GainNode }>();
  private group = '';
  private intensity = 0;
  constructor(
    private mixer: Mixer,
    private c: AudioContext,
    private output: GainNode,
    private fallback: () => void,
  ) {}
  mix(value: number) {
    this.intensity = Math.min(1, value);
    const weights: Record<string, number> = {
      calm: 1 - this.intensity,
      base: this.intensity,
      tension: this.intensity ** 2 * 0.66,
      battle: Math.max(0, this.intensity - 0.45) * 1.25,
    };
    this.parts.forEach(({ gain }, name) => gain.gain.setTargetAtTime((weights[name] ?? 1) * 0.59, this.c.currentTime, 0.85));
  }
  async start(group: string) {
    if (this.group === group) return;
    this.group = group;
    for (const { source, gain } of this.parts.values()) {
      gain.gain.setTargetAtTime(0, this.c.currentTime, 0.35);
      source.stop(this.c.currentTime + 2);
    }
    this.parts.clear();
    if (!group) return;
    const names = group === 'war' ? tracks.slice(1) : [group];
    try {
      const buffers = await Promise.all(names.map((id) => this.mixer.load('score-' + id)));
      if (this.group !== group || this.parts.size) return;
      const when = this.c.currentTime + 0.08;
      buffers.forEach((buffer, i) => {
        const source = this.c.createBufferSource(),
          gain = this.c.createGain();
        source.buffer = buffer;
        source.loop = true;
        gain.gain.value = 0;
        source.connect(gain).connect(this.output);
        source.start(when);
        this.parts.set(names[i], { source, gain });
      });
      this.mix(this.intensity);
    } catch {
      if (this.group === group) this.fallback();
    }
  }
}
