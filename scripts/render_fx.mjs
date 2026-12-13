// Original eight-frame particle animations for the Pixi effects layer.
// CHROME=/path/to/chromium node scripts/render_fx.mjs /path/to/fx.zip
import { chromium } from 'playwright-core';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const output = resolve(process.argv[2]);
const dir = mkdtempSync(join(tmpdir(), 'atlas-fx-'));
mkdirSync(join(dir, 'art/fx'), { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME });
try {
  const page = await browser.newPage();
  for (const kind of ['explosion', 'muzzle', 'flak', 'smoke', 'bomb', 'splash']) {
    const url = await page.evaluate(render, kind);
    writeFileSync(join(dir, 'art/fx', kind + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  }
  execFileSync('zip', ['-qr', output, 'art'], { cwd: dir });
} finally {
  await browser.close();
}

function render(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 256;
  const c = canvas.getContext('2d');
  const tau = Math.PI * 2;
  const flash = kind === 'muzzle',
    water = kind === 'splash',
    smoke = kind === 'smoke',
    flak = kind === 'flak',
    bomb = kind === 'bomb';
  let seed = 4763;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function ball(x, y, r, inner, outer, alpha = 1, aspect = 1) {
    if (r < 0.01 || alpha <= 0) return;
    c.save();
    c.translate(x, y);
    c.scale(1, aspect);
    c.globalAlpha = Math.min(1, alpha);
    const grad = c.createRadialGradient(-0.19 * r, -0.28 * r, 0, 0, 0, r);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.61, outer);
    grad.addColorStop(1, outer + '00');
    c.fillStyle = grad;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();
  }
  function streak(x, y, dx, dy, w, color, alpha) {
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + dx, y + dy);
    c.lineWidth = w;
    c.lineCap = 'round';
    c.strokeStyle = color;
    c.stroke();
    c.restore();
  }
  function mist(t, steam = false) {
    // Fixed particles follow expanding, rising vortices across the strip.
    for (let i = 0; i < 132; i++) {
      const a = random() * tau,
        speed = Math.sqrt(random()) * (0.77 + 0.23 * Math.sin(5 * a)),
        size = 7 + random() * 21;
      const orbit = (0.15 + t) * speed * (flash ? 23 : 47);
      let x = Math.cos(a + t * 0.49) * orbit + 16 * t * t;
      let y = Math.sin(a + t * 0.49) * orbit * 0.72 - t * (bomb ? 46 : 29);
      if (flash) {
        x += 22 * t;
        y *= 0.62;
      }
      const alpha = (1 - t ** 3) * (0.3 + random() * 0.56) * (smoke ? 1 : Math.min(1, 3 * t));
      const light = steam ? '#f1fbfc' : flak ? '#756d65' : smoke ? '#a29582' : '#a88a68';
      const shadow = steam ? '#7eb4d0' : flak ? '#211e23' : '#352e2b';
      ball(x, y, size * (0.32 + t * 0.84), light, shadow, alpha);
    }
  }
  function fountain(t) {
    const size = 25 + t * 70;
    c.beginPath();
    c.ellipse(0, 0, size, size * 0.24, 0, 0, tau);
    c.strokeStyle = 'rgba(212,251,255,' + (1 - t) + ')';
    c.lineWidth = 4 * (1 - t) + 1;
    c.stroke();
    ball(0, 0, size + 12, '#effaff', '#8fbdd3', 1 - t, 0.22);
    for (let i = 0; i < 240; i++) {
      const vx = (random() - 0.5) * 150,
        vy = 140 + random() * 350 - Math.abs(vx) * 2;
      const life = 0.64 + random() * 0.4;
      const h = t * vy * (1 - t / life);
      const dx = vx * t;
      const r = 2 + random() * 8;
      if (h < 0) continue;
      const shade = dx < 0 ? '#ffffff' : '#caebfa';
      streak(dx, -h, -vx * 0.036, (1 - (2 * t) / life) * vy * 0.038, r * 0.62, shade, 0.94 - t * 0.7);
      ball(dx, -h, r, shade, '#81b7d6', 0.78 - t * 0.6);
    }
    for (let i = 0; i < 100; i++) {
      const x = (random() - 0.5) * 180 * t;
      const y = -(130 + random() * 360) * t * (1 - t);
      ball(x, y, 1 + random() * 3, '#ffffff', '#edf9ff', 1 - t * t);
    }
  }
  function fire(t) {
    const heat = Math.exp(-Math.pow(t * (flash ? 4.6 : flak ? 4 : 2.65), 2));
    const spread = 1 - Math.exp(-5 * t);
    const radius = flash ? 38 : flak ? 42 : bomb ? 78 : 68;
    ball(0, 0, radius * 1.32, '#fff6a9', '#ff701a', heat * 0.31);
    for (let i = 0; i < 170; i++) {
      const a = random() * tau;
      const r = radius * Math.sqrt(random()) * spread;
      const lobes = 0.8 + 0.18 * Math.sin(7 * a + 3 * t) + 0.09 * Math.sin(15 * a);
      const x = flash ? r * 1.5 : r * Math.cos(a) * lobes;
      const y = flash ? Math.sin(a) * r * 0.53 : r * Math.sin(a) * lobes * 0.78 - t * 29;
      const size = (4 + random() * 16) * (0.58 + 0.55 * spread);
      const shade = r / radius + t + random() * 0.27;
      ball(x, y, size, shade < 0.77 ? '#fffbbc' : '#ffb82d', shade < 0.94 ? '#ffb01e' : '#dd330d', heat);
    }
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 68; i++) {
      const a = flash ? (random() - 0.5) * 1.3 : random() * tau;
      const speed = 36 + random() * 66;
      const dx = Math.cos(a) * speed,
        dy = Math.sin(a) * speed * 0.75;
      const x = dx * spread,
        y = dy * spread + 24 * t * t;
      const spark = random() > 0.24;
      const tail = 0.025 + random() * 0.16 * (1 - t);
      streak(x, y, -dx * tail, -dy * tail, random() * 2 + 1, spark ? '#ffa92d' : '#ffe48b', heat + 0.28 * (1 - t) ** 1.5);
    }
    ball(0, 0, (flash ? 50 : 65) * (1 - t), '#fffef7', '#ffae28', heat, flash ? 0.5 : 0.8);
    c.globalCompositeOperation = 'source-over';
    if (!flash)
      for (let i = 0; i < 53; i++) {
        const dx = (random() - 0.5) * 202,
          dy = -random() * 139;
        const x = dx * spread,
          y = dy * spread + 82 * t * t;
        const r = 1 + random() * 3;
        streak(x, y, dx * 0.026, dy * 0.018, r, '#31241b', Math.min(1, 4 * t) * (1 - t * t));
      }
  }
  for (let i = 0; i < 8; i++) {
    seed = 4763;
    const t = (i + 0.45) / 8;
    c.save();
    c.beginPath();
    c.rect(i * 256, 0, 256, 256);
    c.clip();
    c.translate(i * 256 + (flash ? 92 : 128), water ? 177 : bomb ? 144 : 128);
    if (water) fountain(t);
    else {
      mist(t);
      if (!smoke) fire(t);
    }
    if (t > 0.56) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = 'rgba(0,0,0,' + Math.max(0, (1 - t) / 0.44) + ')';
      c.fillRect(256 * i, 0, 256, 256);
    }
    c.restore();
  }
  return canvas.toDataURL('image/png');
}
