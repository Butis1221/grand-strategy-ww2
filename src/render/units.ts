import { Container, Graphics, Text } from 'pixi.js';
import type { Unit, UnitClass } from '../game/types';
import { CLASSES } from '../data/classes';
import { NATION_BY_ID } from '../data/nations';

const darken = (c: number, f: number) => {
  const r = Math.round(((c >> 16) & 255) * f), g = Math.round(((c >> 8) & 255) * f), b = Math.round((c & 255) * f);
  return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b);
};

/** NATO-style symbol for land units drawn inside a 16×11 frame centred at (cx, cy). */
function natoSymbol(g: Graphics, cls: UnitClass, cx: number, cy: number) {
  const w = 16, h = 11, x0 = cx - w / 2, y0 = cy - h / 2;
  const line = { color: 0xffffff, width: 1.3 };
  g.rect(x0, y0, w, h).stroke(line);
  const X = () => { g.moveTo(x0, y0).lineTo(x0 + w, y0 + h).stroke(line); g.moveTo(x0 + w, y0).lineTo(x0, y0 + h).stroke(line); };
  const oval = (inset = 2.5) => g.roundRect(x0 + inset, y0 + 2.5, w - inset * 2, h - 5, 3).stroke(line);
  switch (cls) {
    case 'inf': X(); break;
    case 'mtn': X(); g.poly([cx - 3, y0 + h, cx, y0 + h - 4, cx + 3, y0 + h]).fill({ color: 0xffffff }); break;
    case 'para': X(); g.moveTo(cx - 5, y0 + 3).quadraticCurveTo(cx - 2.5, y0 + 0.5, cx, y0 + 3).quadraticCurveTo(cx + 2.5, y0 + 0.5, cx + 5, y0 + 3).stroke(line); break;
    case 'cav': g.moveTo(x0, y0 + h).lineTo(x0 + w, y0).stroke(line); break;
    case 'mot': X(); g.circle(x0 + 4, y0 + h + 2.2, 1.4).fill({ color: 0xffffff }); g.circle(x0 + w - 4, y0 + h + 2.2, 1.4).fill({ color: 0xffffff }); break;
    case 'mech': X(); oval(3); break;
    case 'ltank': oval(); g.moveTo(cx, y0 + 2.5).lineTo(cx, y0 + h - 2.5).stroke(line); break;
    case 'mtank': oval(); break;
    case 'htank': oval(1.6); g.roundRect(x0 + 4, y0 + 4, w - 8, h - 8, 1.5).stroke(line); break;
    case 'td': oval(); g.moveTo(x0 + 2, y0 + h - 1).lineTo(cx, y0 + 1).lineTo(x0 + w - 2, y0 + h - 1).stroke(line); break;
    case 'art': g.circle(cx, cy, 2.2).fill({ color: 0xffffff }); break;
    case 'rocket': g.circle(cx - 2, cy + 1, 1.8).fill({ color: 0xffffff }); g.moveTo(cx - 1, cy).lineTo(cx + 5, cy - 3.5).stroke(line); g.poly([cx + 5, cy - 3.5, cx + 2.5, cy - 3.8, cx + 4.2, cy - 1.4]).fill({ color: 0xffffff }); break;
    case 'aa': g.moveTo(x0 + 2, y0 + h - 1).quadraticCurveTo(cx, y0 - 3, x0 + w - 2, y0 + h - 1).stroke(line); g.circle(cx, cy + 1.5, 1.5).fill({ color: 0xffffff }); break;
    default: X();
  }
}

function planeIcon(g: Graphics, cls: UnitClass, cx: number, cy: number, s = 1) {
  const c = { color: 0xffffff };
  const big = cls === 'med' || cls === 'strat';
  const span = (big ? 13 : 10) * s, len = (big ? 9 : 8) * s;
  g.poly([cx, cy - len, cx + 1.4 * s, cy - len + 3 * s, cx + 1.2 * s, cy + len * 0.7, cx + 3.5 * s, cy + len, cx - 3.5 * s, cy + len, cx - 1.2 * s, cy + len * 0.7, cx - 1.4 * s, cy - len + 3 * s]).fill(c);
  g.poly([cx - span, cy + 0.5 * s, cx, cy - 2.5 * s, cx + span, cy + 0.5 * s, cx + span, cy + 2.2 * s, cx, cy + 0.6 * s, cx - span, cy + 2.2 * s]).fill(c);
  if (big) for (const dx of cls === 'strat' ? [-8, -4, 4, 8] : [-5, 5]) g.circle(cx + dx * s, cy - 0.4 * s, 1.2 * s).fill({ color: 0xdddddd });
  if (cls === 'tac') g.moveTo(cx - 3 * s, cy + len + 2 * s).lineTo(cx + 3 * s, cy + len + 2 * s).stroke({ color: 0xffffff, width: 1 });
}

function shipIcon(g: Graphics, cls: UnitClass, cx: number, cy: number) {
  const c = { color: 0xffffff };
  const L: Record<string, number> = { bb: 15, cv: 15, ca: 13, cl: 12, dd: 10, ss: 11 };
  const l = L[cls] ?? 11;
  if (cls === 'ss') {
    g.roundRect(cx - l, cy, l * 2, 3.6, 1.8).fill(c);
    g.rect(cx - 2, cy - 3, 4, 3).fill(c);
    return;
  }
  g.poly([cx - l, cy, cx + l, cy, cx + l - 3, cy + 4, cx - l + 2, cy + 4]).fill(c);
  if (cls === 'cv') { g.rect(cx - l, cy - 2, l * 2, 2).fill(c); g.rect(cx + 4, cy - 5, 3, 3).fill(c); return; }
  g.rect(cx - 3, cy - 4, 6, 4).fill(c);
  g.rect(cx - 1, cy - 7, 2, 3).fill(c);
  const guns = cls === 'bb' ? 2 : 1;
  for (let i = 0; i < guns; i++) { g.rect(cx - l + 3 + i * 4, cy - 2, 3, 2).fill(c); g.rect(cx + l - 6 - i * 4, cy - 2, 3, 2).fill(c); }
}

export class UnitSprite extends Container {
  unitId: number;
  private body = new Graphics();
  private bar = new Graphics();
  private txt: Text;
  private ring = new Graphics();
  private marks = new Graphics();
  cat: 'land' | 'air' | 'naval';
  selected = false;

  constructor(u: Unit) {
    super();
    this.unitId = u.id;
    this.cat = CLASSES[u.cls].cat;
    this.txt = new Text({ text: '', style: { fontFamily: 'Oswald, sans-serif', fontSize: 10, fill: 0xffffff, fontWeight: '600', stroke: { color: 0x000000, width: 2 } } });
    this.txt.anchor.set(0.5);
    this.txt.resolution = 3;
    this.addChild(this.ring, this.body, this.marks, this.bar, this.txt);
    this.draw(u);
    this.eventMode = 'none';
  }

  draw(u: Unit) {
    const col = NATION_BY_ID[u.nation]?.color ?? 0x777777;
    const b = this.body;
    b.clear(); this.marks.clear(); this.bar.clear(); this.ring.clear();
    const dark = darken(col, 0.55), light = darken(col, 1.25);
    if (this.cat === 'land') {
      b.roundRect(-19, -12, 38, 24, 4).fill({ color: 0x000000, alpha: 0.35 });
      b.roundRect(-18, -13, 36, 22, 4).fill({ color: col }).stroke({ color: 0x15120c, width: 2 });
      b.roundRect(-16.5, -11.5, 33, 19, 3).stroke({ color: light, width: 0.8, alpha: 0.7 });
      b.roundRect(-17, -12, 34, 7, 3).fill({ color: light, alpha: 0.35 });
      natoSymbol(b, u.cls, -7, -2);
      this.txt.position.set(9.5, -2);
    } else if (this.cat === 'air') {
      b.circle(0, 1, 15).fill({ color: 0x000000, alpha: 0.35 });
      b.circle(0, 0, 14).fill({ color: col }).stroke({ color: 0x15120c, width: 2 });
      b.circle(0, 0, 11.5).stroke({ color: 0xffffff, width: 0.8, alpha: 0.6 });
      planeIcon(b, u.cls, 0, -1, 0.85);
      this.txt.position.set(0, 18);
    } else {
      b.roundRect(-21, -8, 42, 18, 8).fill({ color: 0x000000, alpha: 0.35 });
      b.roundRect(-20, -9, 40, 17, 8).fill({ color: col }).stroke({ color: 0x15120c, width: 2 });
      shipIcon(b, u.cls, 0, -1);
      this.txt.position.set(0, 15);
    }
    this.txt.text = String(Math.max(0, Math.round(u.str)));
    // strength bar
    const w = this.cat === 'naval' ? 40 : this.cat === 'air' ? 26 : 36;
    const y = this.cat === 'land' ? 10.5 : this.cat === 'air' ? 24 : 11;
    const x = -w / 2;
    if (this.cat === 'land') {
      this.bar.rect(x, y, w, 3.2).fill({ color: 0x111111, alpha: 0.85 });
      const s = Math.max(0, Math.min(1, u.str / 100));
      const c = s > 0.66 ? 0x5fd35f : s > 0.33 ? 0xe8c24a : 0xe0553f;
      this.bar.rect(x + 0.5, y + 0.5, (w - 1) * s, 2.2).fill({ color: c });
      // organisation
      this.bar.rect(x, y + 3.4, w, 1.6).fill({ color: 0x111111, alpha: 0.8 });
      this.bar.rect(x + 0.5, y + 3.6, (w - 1) * Math.max(0, u.org / 100), 1.1).fill({ color: 0x7fb6ff });
    }
    // leader & experience marks
    if (u.general) this.star(this.marks, this.cat === 'air' ? -12 : -18, this.cat === 'air' ? -12 : -14, 4.2, 0xf4c24a);
    if (u.hero) this.marks.circle(this.cat === 'land' ? 18 : 12, this.cat === 'land' ? -13 : -12, 3.4).fill({ color: 0xd9dde6 }).stroke({ color: 0x8a6a20, width: 1 });
    const lv = Math.floor(u.xp / 20);
    for (let i = 0; i < Math.min(lv, 4); i++) {
      const cx = (this.cat === 'land' ? -14 : -6) + i * 4.5, cy = this.cat === 'land' ? 16.5 : this.cat === 'air' ? -18 : -12;
      this.marks.poly([cx - 1.6, cy, cx, cy - 1.8, cx + 1.6, cy, cx + 1.6, cy + 1, cx, cy - 0.8, cx - 1.6, cy + 1]).fill({ color: 0xf4c24a });
    }
    if ((u.outOfSupply ?? 0) > 0) this.marks.circle(this.cat === 'land' ? 19 : 14, 8, 3).fill({ color: 0xe0553f }).stroke({ color: 0xffffff, width: 0.8 });
    if (this.selected) this.drawRing();
  }

  private star(g: Graphics, cx: number, cy: number, r: number, c: number) {
    const pts: number[] = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.45 : r; pts.push(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); }
    g.poly(pts).fill({ color: c }).stroke({ color: 0x5a4210, width: 0.8 });
  }

  setSelected(v: boolean) { this.selected = v; this.ring.clear(); if (v) this.drawRing(); }
  private drawRing() {
    if (this.cat === 'air') this.ring.circle(0, 0, 19).stroke({ color: 0xffe27a, width: 2.5 });
    else if (this.cat === 'naval') this.ring.roundRect(-24, -12, 48, 23, 10).stroke({ color: 0xffe27a, width: 2.5 });
    else this.ring.roundRect(-22, -16, 44, 33, 6).stroke({ color: 0xffe27a, width: 2.5 });
  }
  setDone(done: boolean) { this.body.alpha = done ? 0.62 : 1; }
}
