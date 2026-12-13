import { Assets, Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { MAP, P, LAND } from '../game/map';
import type { GameState } from '../game/types';
import { month } from '../game/state';

export class Atlas extends Container {
  water = new Graphics();
  snow = new Graphics();
  front = new Graphics();
  private season = 0;
  private tiles = new Map<string, Sprite | null>();
  private overview = new Sprite();
  private last = '';
  constructor() {
    super();
    this.eventMode = this.water.eventMode = this.snow.eventMode = this.front.eventMode = 'none';
    this.overview.visible = false;
    this.addChild(this.overview);
    void this.load('atlas')
      .then((t) => {
        if (this.destroyed) return;
        this.overview.texture = t;
        this.overview.scale.set(2);
        this.overview.visible = true;
      })
      .catch(() => {});
    for (const [, rank, path] of MAP.rivers ?? []) {
      this.water
        .poly(path, false)
        .stroke({ width: 2.25 - rank * 0.26, color: 0x245874, alpha: 0.76, cap: 'round', join: 'round' });
      if (rank <= 2) this.water.poly(path, false).stroke({ width: 0.78, color: 0x9ad5df, alpha: 0.76 });
    }
    for (const [, , path] of MAP.lakes ?? []) this.water.poly(path).fill(0x326481).stroke({ width: 0.85, color: 0x9acbce });
  }
  private load(key: string) {
    return Assets.load<Texture>({
      src: import.meta.env.BASE_URL + 'relief/' + key + '.webp',
      data: { autoGenerateMipmaps: true, scaleMode: 'linear' },
    });
  }
  updateTiles(cx: number, cy: number, w: number, h: number, zoom: number) {
    const left = Math.max(0, Math.floor((cx - w) / 1024)),
      right = Math.min(4, Math.floor((cx + w) / 1024));
    const top = Math.max(0, Math.floor((cy - h) / 1024)),
      bottom = Math.min(3, Math.floor((cy + h) / 1024));
    const detail = zoom >= 0.92 && (right - left + 1) * (bottom - top + 1) <= 6;
    const key = [left, right, top, bottom, detail].join();
    if (this.last === key) return;
    this.last = key;
    const wanted = new Set<string>();
    if (detail)
      for (let x = left; x <= right; x++)
        for (let y = top; y <= bottom; y++) {
          const id = x + '-' + y;
          wanted.add(id);
          if (this.tiles.has(id)) continue;
          this.tiles.set(id, null);
          void this.load(id)
            .then((tex) => {
              if (this.destroyed || this.tiles.get(id) !== null) return;
              const tile = new Sprite(tex);
              tile.position.set(x * 1024, y * 1024);
              tile.scale.set(0.5);
              this.addChild(tile);
              this.tiles.set(id, tile);
            })
            .catch(() => {});
        }
    for (const [id, tile] of this.tiles)
      if (!wanted.has(id)) {
        tile?.texture.source.unload();
        tile?.destroy();
        this.tiles.delete(id);
      }
  }
  winter(g: GameState) {
    const m = month(g.date);
    if (this.season === m) return;
    this.season = m;
    this.snow.clear();
    if (m > 3 && m < 11) return;
    const threshold = ({ 11: 56, 12: 49, 1: 46, 2: 48, 3: 55 } as Record<number, number>)[m];
    for (const id of LAND) {
      const p = P[id];
      const depth = Math.min(1, (p.lat - threshold + Math.min(4, (p.lon - 22) * 0.3) + 3) / 8);
      if (depth <= 0) continue;
      for (const poly of p.poly) this.snow.poly(poly[0]).fill({ color: 0xe2f3fc, alpha: depth * 0.48 });
    }
  }
  ribbon(points: number[]) {
    let offset = 0;
    for (let i = 2; i < points.length; i += 2) {
      const x = points[i - 2],
        y = points[i - 1],
        dx = points[i] - x,
        dy = points[i + 1] - y;
      const len = Math.hypot(dx, dy);
      for (let a = -offset; a < len; a += 13) {
        const lo = Math.max(0, a) / len,
          hi = Math.min(len, a + 8) / len;
        if (hi > lo) this.front.moveTo(x + dx * lo, y + dy * lo).lineTo(x + dx * hi, y + dy * hi);
      }
      offset = (offset + len) % 13;
    }
    this.front.stroke({ width: 3.7, color: 0xff432c, cap: 'butt' });
  }
}
