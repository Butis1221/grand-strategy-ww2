import { Texture, Graphics, type Renderer, RenderTexture, Container } from 'pixi.js';

/** Procedurally generated textures: ocean, paper grain, occupation hatching and terrain glyphs. */

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  return Texture.from(c);
}

// value noise for organic textures
function makeNoise(size: number, seed = 7) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const grid = 32;
  const g: number[] = Array.from({ length: (grid + 1) * (grid + 1) }, rnd);
  const at = (x: number, y: number) => g[(y % grid) * (grid + 1) + (x % grid)];
  return (x: number, y: number, oct = 4) => {
    let v = 0, amp = 1, freq = grid / size, tot = 0;
    for (let o = 0; o < oct; o++) {
      const fx = x * freq, fy = y * freq;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      v += amp * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
      tot += amp; amp *= 0.5; freq *= 2;
    }
    return v / tot;
  };
}

export function oceanTexture() {
  const size = 512;
  const noise = makeNoise(size, 11);
  return canvasTex(size, size, ctx => {
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const n = noise(x, y, 5);
      const w = Math.sin((x + y * 0.6) * 0.09 + n * 6) * 0.5 + 0.5;
      const i = (y * size + x) * 4;
      img.data[i] = 22 + n * 22 + w * 6;
      img.data[i + 1] = 52 + n * 30 + w * 8;
      img.data[i + 2] = 78 + n * 34 + w * 10;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
}

export function paperTexture() {
  const size = 256;
  const noise = makeNoise(size, 3);
  return canvasTex(size, size, ctx => {
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const n = noise(x, y, 6);
      const grain = Math.random() * 0.25;
      const v = 200 + (n - 0.5) * 90 + grain * 40;
      const i = (y * size + x) * 4;
      img.data[i] = v; img.data[i + 1] = v * 0.97; img.data[i + 2] = v * 0.9; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
}

export function hatchTexture() {
  return canvasTex(24, 24, ctx => {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    for (let k = -24; k <= 48; k += 12) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k - 24, 24); ctx.stroke(); }
  });
}

export function vignetteTexture() {
  return canvasTex(512, 512, ctx => {
    const g = ctx.createRadialGradient(256, 256, 140, 256, 256, 362);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
  });
}

export function glowTexture(color = 'rgba(255,220,150,1)') {
  return canvasTex(64, 64, ctx => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, color); g.addColorStop(0.4, color.replace(/[\d.]+\)$/, '0.5)')); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  });
}

/** Terrain glyphs drawn once into textures (white; tinted at use). */
export function terrainGlyphs(renderer: Renderer) {
  const make = (draw: (g: Graphics) => void, w = 28, h = 22) => {
    const g = new Graphics();
    draw(g);
    const rt = RenderTexture.create({ width: w, height: h, resolution: 2 });
    const c = new Container(); c.addChild(g);
    renderer.render({ container: c, target: rt });
    return rt;
  };
  const mountain = make(g => {
    g.poly([2, 20, 11, 4, 20, 20]).fill({ color: 0xffffff, alpha: 0.9 });
    g.poly([11, 4, 14, 9.5, 11.5, 8.5, 9, 10]).fill({ color: 0xffffff, alpha: 1 });
    g.poly([12, 20, 19, 9, 26, 20]).fill({ color: 0xffffff, alpha: 0.7 });
    g.poly([2, 20, 11, 4, 20, 20]).stroke({ color: 0xffffff, width: 1, alpha: 1 });
  });
  const hills = make(g => {
    g.moveTo(2, 18).quadraticCurveTo(9, 6, 16, 18).stroke({ color: 0xffffff, width: 2 });
    g.moveTo(12, 18).quadraticCurveTo(19, 9, 26, 18).stroke({ color: 0xffffff, width: 2 });
  });
  const forest = make(g => {
    for (const [x, s] of [[7, 1], [15, 1.2], [22, 0.9]] as const) {
      g.poly([x, 3 * s + 2, x - 5 * s, 15, x + 5 * s, 15]).fill({ color: 0xffffff });
      g.rect(x - 0.8, 15, 1.6, 4).fill({ color: 0xffffff });
    }
  });
  const desert = make(g => {
    g.moveTo(1, 15).quadraticCurveTo(7, 9, 13, 15).stroke({ color: 0xffffff, width: 1.6 });
    g.moveTo(11, 17).quadraticCurveTo(18, 11, 26, 17).stroke({ color: 0xffffff, width: 1.6 });
    for (const [x, y] of [[5, 19], [17, 7], [22, 20], [9, 6], [24, 9]]) g.circle(x, y, 0.9).fill({ color: 0xffffff });
  });
  const marsh = make(g => {
    for (let i = 0; i < 3; i++) g.moveTo(3 + i * 2, 12 + i * 4).lineTo(24 - i * 2, 12 + i * 4).stroke({ color: 0xffffff, width: 1.3 });
    for (const x of [8, 14, 19]) g.moveTo(x, 12).lineTo(x - 1, 4).stroke({ color: 0xffffff, width: 1.1 });
  });
  const urban = make(g => {
    g.rect(5, 10, 5, 8).fill({ color: 0xffffff }); g.rect(11, 6, 5, 12).fill({ color: 0xffffff }); g.rect(17, 11, 5, 7).fill({ color: 0xffffff });
  });
  return { M: mountain, H: hills, F: forest, D: desert, S: marsh, U: urban } as Record<string, Texture>;
}
