import { Assets, Container, Graphics, Texture, type Renderer } from 'pixi.js';
import type { Unit, UnitClass } from '../game/types';
import { EQUIP_BY_ID } from '../data/equipment';
import { hasArt, artUrl, artIds, type ArtGroup } from '../art/assets';
import { NATION_BY_ID } from '../data/nations';
import { GENERAL_BY_ID } from '../data/generals';
import { portraitSvg,portraitUrl } from '../art/portrait';
import { flagSvg } from '../art/flags';

/**
 * Vector illustrations for the map: side-view tanks, soldiers, guns, top-down aircraft and ships,
 * painted in each nation's colour, plus city skylines. Drawn once with Graphics and baked into
 * textures so hundreds of units stay cheap to render.
 */

const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
export const shade = (c: number, f: number) => (cl(((c >> 16) & 255) * f) << 16) | (cl(((c >> 8) & 255) * f) << 8) | cl((c & 255) * f);
const mix = (a: number, b: number, t: number) => {
  const ch = (s: number) => cl(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
const INK = 0x16130d;

interface Pal { base: number; dark: number; light: number; deep: number; metal: number; skin: number }
function palette(nation: string): Pal {
  // military colours: the nation colour pulled toward olive drab so units read as hardware, not flags
  const c = NATION_BY_ID[nation]?.color ?? 0x777766;
  const base = shade(mix(c, 0x5a5b45, 0.12), 1.12);
  return { base, dark: shade(base, 0.66), light: shade(base, 1.32), deep: shade(base, 0.48), metal: 0x34342e, skin: 0xe0b896 };
}

// ---------------------------------------------------------------- land figures (side view, facing right)
function tank(g: Graphics, p: Pal, kind: 'ltank' | 'mtank' | 'htank' | 'td') {
  const s = kind === 'ltank' ? 0.82 : kind === 'htank' ? 1.12 : 1;
  const W = 21 * s;
  // tracks & wheels
  g.roundRect(-W, 1 * s, W * 2, 9 * s, 4.5 * s).fill(0x23221d).stroke({ color: INK, width: 1 });
  const n = kind === 'htank' ? 6 : 5;
  for (let i = 0; i < n; i++) g.circle(-W + 4 * s + i * ((W * 2 - 8 * s) / (n - 1)), 5.5 * s, 2.9 * s).fill(0x5b5a50).stroke({ color: INK, width: 0.8 });
  // hull
  g.poly([-W - 1, 2 * s, -W + 3 * s, -5 * s, W - 4 * s, -5 * s, W + 1, 2 * s]).fill(p.base).stroke({ color: INK, width: 1.2 });
  g.poly([-W + 3 * s, -5 * s, W - 4 * s, -5 * s, W - 5 * s, -3.4 * s, -W + 4 * s, -3.4 * s]).fill(p.light);
  // fenders / track guard
  g.rect(-W, 0.5 * s, W * 2, 1.6 * s).fill(p.dark);
  if (kind === 'td') {
    // casemate with a long hull gun
    g.poly([-W + 5 * s, -5 * s, -W + 8 * s, -11 * s, 6 * s, -11 * s, 12 * s, -5 * s]).fill(p.base).stroke({ color: INK, width: 1.2 });
    g.poly([-W + 8 * s, -11 * s, 6 * s, -11 * s, 7 * s, -9.6 * s, -W + 9 * s, -9.6 * s]).fill(p.light);
    g.rect(10 * s, -8.6 * s, 17 * s, 2.2 * s).fill(p.metal).stroke({ color: INK, width: 0.8 });
    return;
  }
  // turret
  const tw = kind === 'htank' ? 20 : kind === 'ltank' ? 12 : 16;
  g.roundRect(-tw / 2 * s - 2 * s, -12.5 * s, tw * s, 8 * s, 3 * s).fill(p.base).stroke({ color: INK, width: 1.2 });
  g.roundRect(-tw / 2 * s - 1 * s, -12 * s, tw * s - 2 * s, 2.4 * s, 1.2 * s).fill(p.light);
  g.roundRect(-4 * s, -15 * s, 5 * s, 3 * s, 1.2 * s).fill(p.dark).stroke({ color: INK, width: 0.8 }); // cupola
  // gun
  const gl = kind === 'htank' ? 21 : kind === 'ltank' ? 9 : 15;
  g.rect(tw / 2 * s - 2 * s, -9.6 * s, gl * s, (kind === 'htank' ? 2.6 : 2) * s).fill(p.metal).stroke({ color: INK, width: 0.8 });
  if (kind === 'htank') g.rect(tw / 2 * s - 2 * s + gl * s - 3 * s, -10.4 * s, 3.4 * s, 4 * s).fill(p.metal).stroke({ color: INK, width: 0.8 });
}

function soldier(g: Graphics, p: Pal, x: number, y: number, h = 1, rifle = true) {
  // legs
  g.moveTo(x - 1.6 * h, y).lineTo(x - 2.4 * h, y + 7 * h).stroke({ color: p.deep, width: 2.2 * h, cap: 'round' });
  g.moveTo(x + 1.2 * h, y).lineTo(x + 2.6 * h, y + 7 * h).stroke({ color: p.deep, width: 2.2 * h, cap: 'round' });
  // body
  g.roundRect(x - 3.2 * h, y - 8 * h, 6.4 * h, 9 * h, 2 * h).fill(p.base).stroke({ color: INK, width: 0.9 });
  g.rect(x - 3 * h, y - 1.8 * h, 6 * h, 1.2 * h).fill(p.deep); // belt
  // head & helmet
  g.circle(x, y - 10.2 * h, 2.3 * h).fill(p.skin);
  g.poly([x - 3.6 * h, y - 10.4 * h, x - 2.6 * h, y - 13.6 * h, x + 2.6 * h, y - 13.6 * h, x + 3.6 * h, y - 10.4 * h]).fill(p.dark).stroke({ color: INK, width: 0.8 });
  if (rifle) {
    g.moveTo(x - 4 * h, y - 3 * h).lineTo(x + 7 * h, y - 12 * h).stroke({ color: 0x4a3420, width: 1.5 * h, cap: 'round' });
    g.moveTo(x + 4 * h, y - 9.6 * h).lineTo(x + 7.6 * h, y - 12.6 * h).stroke({ color: p.metal, width: 1.1 * h, cap: 'round' });
  }
}

function infantry(g: Graphics, p: Pal, cls: UnitClass) {
  if (cls === 'mtn') g.poly([-22, 9, -12, -10, -6, -1, 0, -9, 10, 9]).fill({ color: 0xbfc3c6, alpha: 0.55 });
  soldier(g, p, -12, 2, 1.15);
  soldier(g, p, 12, 2, 1.15);
  soldier(g, p, 0, 5, 1.35);
  if (cls === 'para') {
    g.moveTo(-14, -26).quadraticCurveTo(0, -40, 14, -26).lineTo(-14, -26).fill({ color: 0xe9e4d2 }).stroke({ color: INK, width: 1 });
    for (const x of [-14, -5, 5, 14]) g.moveTo(x, -26).lineTo(0, -12).stroke({ color: INK, width: 0.6 });
  }
}

function cavalry(g: Graphics, p: Pal) {
  const horse = 0x6a4a2e;
  g.ellipse(0, 0, 12, 5).fill(horse).stroke({ color: INK, width: 1 });
  g.poly([9, -2, 16, -11, 19, -9, 13, 1]).fill(horse).stroke({ color: INK, width: 1 });
  g.ellipse(18, -10, 3.4, 2).fill(horse);
  for (const x of [-9, -5, 6, 10]) g.moveTo(x, 3).lineTo(x + (x < 0 ? -1 : 1), 11).stroke({ color: shade(horse, 0.7), width: 2.2, cap: 'round' });
  g.moveTo(-12, -1).quadraticCurveTo(-17, 2, -16, 8).stroke({ color: shade(horse, 0.6), width: 2 });
  soldier(g, p, 0, -4, 0.9, true);
}

function truck(g: Graphics, p: Pal, halftrack = false) {
  if (halftrack) {
    g.roundRect(-18, 2, 22, 8, 4).fill(0x23221d).stroke({ color: INK, width: 1 });
    for (let i = 0; i < 4; i++) g.circle(-14 + i * 5, 6, 2.5).fill(0x5b5a50);
  } else {
    g.circle(-12, 7, 4).fill(0x23221d); g.circle(-3, 7, 4).fill(0x23221d);
  }
  g.circle(13, 7, 4).fill(0x23221d).stroke({ color: INK, width: 0.8 });
  g.circle(13, 7, 1.6).fill(0x6a6a5e);
  if (halftrack) g.poly([-20, 3, -18, -8, 8, -8, 19, -2, 19, 3]).fill(p.base).stroke({ color: INK, width: 1.2 });
  else {
    g.roundRect(-20, -10, 24, 13, 2).fill(p.light).stroke({ color: INK, width: 1.2 }); // canvas cover
    g.roundRect(4, -7, 13, 10, 2).fill(p.base).stroke({ color: INK, width: 1.2 }); // cab
    g.rect(11, -5, 4, 3.5).fill(0x9fc0d0);
  }
  if (halftrack) { soldier(g, p, -10, -8, 0.6, false); soldier(g, p, -2, -8, 0.6, false); }
}

function fieldGun(g: Graphics, p: Pal, kind: 'art' | 'rocket' | 'aa') {
  if (kind === 'rocket') {
    g.circle(-12, 7, 4).fill(0x23221d); g.circle(-3, 7, 4).fill(0x23221d); g.circle(13, 7, 4).fill(0x23221d);
    g.roundRect(4, -7, 13, 10, 2).fill(p.base).stroke({ color: INK, width: 1.2 });
    g.rect(-20, 0, 26, 4).fill(p.dark);
    g.poly([-20, -1, 4, -15, 6, -12, -18, 2]).fill(p.metal).stroke({ color: INK, width: 1 });
    for (let i = 0; i < 4; i++) g.moveTo(-18 + i * 5, -2 - i * 3).lineTo(-12 + i * 5, -6 - i * 3).stroke({ color: 0xb9b2a0, width: 1.4 });
    return;
  }
  if (kind === 'aa') {
    g.moveTo(-16, 8).lineTo(16, 8).stroke({ color: p.dark, width: 3, cap: 'round' });
    g.moveTo(-8, 8).lineTo(0, 0).lineTo(8, 8).stroke({ color: p.dark, width: 2.4 });
    g.roundRect(-6, -6, 12, 8, 2).fill(p.base).stroke({ color: INK, width: 1.1 });
    g.poly([2, -4, 17, -22, 19.5, -20.5, 5, -1]).fill(p.metal).stroke({ color: INK, width: 0.8 });
    return;
  }
  // towed howitzer
  g.moveTo(-4, 4).lineTo(-20, 10).stroke({ color: p.dark, width: 2.6, cap: 'round' });
  g.poly([-6, -6, 6, -9, 7, 3, -5, 4]).fill(p.base).stroke({ color: INK, width: 1.1 }); // shield
  g.poly([2, -4, 20, -12, 21, -9.6, 3, -1.4]).fill(p.metal).stroke({ color: INK, width: 0.8 });
  g.circle(0, 6, 5.5).fill(0x2a261f).stroke({ color: INK, width: 1 });
  g.circle(0, 6, 2).fill(0x6a6a5e);
}

export function drawLandFigure(g: Graphics, cls: UnitClass, nation: string) {
  const p = palette(nation);
  switch (cls) {
    case 'ltank': case 'mtank': case 'htank': case 'td': tank(g, p, cls); break;
    case 'cav': cavalry(g, p); break;
    case 'mot': truck(g, p); break;
    case 'mech': truck(g, p, true); break;
    case 'art': case 'rocket': case 'aa': fieldGun(g, p, cls); break;
    default: infantry(g, p, cls);
  }
}

// ---------------------------------------------------------------- aircraft (top-down, nose up)
export function drawPlane(g: Graphics, cls: UnitClass, nation: string) {
  const p = palette(nation);
  const big = cls === 'med' || cls === 'strat';
  const span = cls === 'strat' ? 30 : big ? 25 : 19, len = big ? 22 : 17;
  const body = cls === 'fighter' ? p.light : p.base;
  // wings
  g.poly([-span, 2, -3, -4, 3, -4, span, 2, span - 2, 6, 3, 3, -3, 3, -span + 2, 6]).fill(body).stroke({ color: INK, width: 1.2 });
  // tailplane
  g.poly([-8, len - 4, -1.5, len - 8, 1.5, len - 8, 8, len - 4, 7, len - 1.5, -7, len - 1.5]).fill(body).stroke({ color: INK, width: 1 });
  // fuselage
  g.roundRect(-3, -len + 3, 6, len * 2 - 6, 3).fill(p.base).stroke({ color: INK, width: 1.2 });
  g.ellipse(0, -len * 0.35, 2, 3.4).fill(0x9fc6dd).stroke({ color: INK, width: 0.6 }); // canopy
  // engines & propellers
  const engines = cls === 'strat' ? [-18, -9, 9, 18] : big ? [-10, 10] : [0];
  for (const x of engines) {
    const y = x === 0 ? -len + 2 : -3;
    if (x !== 0) g.roundRect(x - 2.4, -8, 4.8, 9, 2).fill(p.dark).stroke({ color: INK, width: 0.8 });
    g.ellipse(x, y - 1, 6, 1.1).fill({ color: 0xdddddd, alpha: 0.55 });
  }
  // national markings on the wings
  for (const x of [-span * 0.62, span * 0.62]) g.circle(x, 2, 2.6).fill(0xf2efe6).stroke({ color: INK, width: 0.8 });
  if (cls === 'tac') for (const x of [-7, 7]) g.circle(x, 6, 1.8).fill(0x2a2a24); // bombs
}

// ---------------------------------------------------------------- ships (side view, bow right)
export function drawShip(g: Graphics, cls: UnitClass, nation: string) {
  const p = palette(nation);
  const hull = mix(0x6a7078, p.base, 0.35), deck = shade(hull, 1.25), dark = shade(hull, 0.65);
  const L: Record<string, number> = { bb: 30, cv: 30, ca: 26, cl: 23, dd: 19, ss: 20 };
  const l = L[cls] ?? 22;
  if (cls === 'ss') {
    g.roundRect(-l, -2, l * 2, 7, 3.5).fill(dark).stroke({ color: INK, width: 1.2 });
    g.roundRect(-4, -9, 9, 8, 2).fill(hull).stroke({ color: INK, width: 1 });
    g.rect(1, -14, 1.4, 5).fill(INK);
    g.rect(-l, 2, l * 2, 2).fill({ color: p.base, alpha: 0.8 });
    return;
  }
  g.poly([-l, -2, l + 4, -2, l - 2, 7, -l + 3, 7]).fill(hull).stroke({ color: INK, width: 1.2 });
  g.rect(-l + 2, 3, l * 2 - 4, 1.6).fill(p.base); // boot topping in national colour
  if (cls === 'cv') {
    g.rect(-l - 2, -6, l * 2 + 6, 4).fill(deck).stroke({ color: INK, width: 1 });
    g.roundRect(l * 0.35, -14, 8, 8, 1.5).fill(hull).stroke({ color: INK, width: 1 });
    g.rect(l * 0.35 + 3, -19, 1.4, 5).fill(INK);
    for (const x of [-l * 0.6, -l * 0.15]) g.poly([x, -8, x + 4, -10, x + 8, -8, x + 4, -6.5]).fill(p.light);
    return;
  }
  // superstructure, funnels, mast
  g.roundRect(-6, -10, 13, 8, 1.5).fill(deck).stroke({ color: INK, width: 1 });
  g.roundRect(-2, -16, 6, 6, 1).fill(deck).stroke({ color: INK, width: 1 });
  g.rect(-12, -13, 4.5, 11).fill(dark).stroke({ color: INK, width: 0.8 });
  g.rect(0.4, -24, 1.4, 8).fill(INK);
  const turrets = cls === 'bb' ? [[-l + 8, 1], [-l + 15, 1], [l - 14, 1], [l - 7, 1]] : cls === 'ca' ? [[-l + 7, 1], [l - 12, 1], [l - 6, 1]] : cls === 'cl' ? [[-l + 7, 1], [l - 8, 1]] : [[l - 7, 1]];
  for (const [x] of turrets) {
    const big = cls === 'bb' ? 1.3 : 1;
    g.roundRect(x - 3.5 * big, -5 * big, 7 * big, 3.6 * big, 1.6).fill(hull).stroke({ color: INK, width: 0.8 });
    g.rect(x + (x > 0 ? 3 : -9) * big, -4 * big, 6 * big, 1.2).fill(INK);
  }
}

// ---------------------------------------------------------------- cities
export type CityKind = 'capital' | 'city' | 'industry' | 'port';
export function drawCity(g: Graphics, kind: CityKind) {
  const wall = 0xd8c9a6, wallD = 0xa99772, roof = 0x9a4a32, roofD = 0x6e3424, win = 0xffe9a8, stone = 0xc8bc9c;
  const house = (x: number, w: number, h: number, r = roof) => {
    g.rect(x, -h, w, h).fill(wall).stroke({ color: INK, width: 0.9 });
    g.rect(x + w * 0.6, -h, w * 0.4, h).fill(wallD);
    g.poly([x - 1, -h, x + w / 2, -h - w * 0.55, x + w + 1, -h]).fill(r).stroke({ color: INK, width: 0.9 });
    for (let yy = -h + 3; yy < -2; yy += 4) g.rect(x + 2, yy, 1.8, 2).fill(win);
  };
  if (kind === 'industry') {
    g.rect(-16, -10, 30, 10).fill(0x8b7f6a).stroke({ color: INK, width: 1 });
    for (let i = 0; i < 3; i++) g.poly([-16 + i * 10, -10, -11 + i * 10, -15, -6 + i * 10, -10]).fill(0x6a6156).stroke({ color: INK, width: 0.8 });
    for (const x of [-10, 2, 9]) g.rect(x, -24, 3.4, 14).fill(0x7a4a3a).stroke({ color: INK, width: 0.8 });
    for (const [x, y, r] of [[-8, -28, 4], [-5, -33, 5], [4, -29, 3.6], [6, -35, 4.6], [11, -28, 3.4]]) g.circle(x, y, r).fill({ color: 0x8a8a86, alpha: 0.55 });
    return;
  }
  if (kind === 'port') {
    g.rect(-14, -2, 28, 3).fill(0x6b6556).stroke({ color: INK, width: 0.8 });
    g.moveTo(-8, -2).lineTo(-8, -20).lineTo(6, -20).stroke({ color: 0x3a3428, width: 2 });
    g.moveTo(4, -20).lineTo(4, -12).stroke({ color: 0x3a3428, width: 1 });
    g.rect(1.6, -12, 5, 4).fill(0x8a3a2a);
    g.poly([6, 0, 20, 0, 17, 5, 8, 5]).fill(0x5a6068).stroke({ color: INK, width: 0.8 });
    return;
  }
  if (kind === 'capital') {
    house(-26, 9, 11); house(17, 9, 12, roofD);
    // government palace with a dome and columns
    g.rect(-15, -14, 30, 14).fill(stone).stroke({ color: INK, width: 1 });
    for (let i = 0; i < 6; i++) g.rect(-13 + i * 5, -12, 2, 11).fill(0xefe6cc);
    g.poly([-17, -14, 0, -21, 17, -14]).fill(0xb7aa88).stroke({ color: INK, width: 1 });
    g.rect(-5, -26, 10, 6).fill(stone).stroke({ color: INK, width: 0.8 });
    g.moveTo(-6, -26).arc(0, -26, 6, Math.PI, 0).fill(0x6f8f7c).stroke({ color: INK, width: 1 });
    g.rect(-0.6, -38, 1.2, 7).fill(INK);
    g.poly([0.6, -38, 8, -36, 0.6, -34]).fill(0xd8b24a);
    // tower on the side
    g.rect(-24, -24, 6, 13).fill(wall).stroke({ color: INK, width: 0.9 });
    g.poly([-25, -24, -21, -31, -17, -24]).fill(roofD).stroke({ color: INK, width: 0.9 });
    return;
  }
  // ordinary city: houses with a church spire
  house(-18, 9, 9); house(-8, 10, 13, roofD); house(8, 9, 10);
  g.rect(1, -19, 6, 19).fill(stone).stroke({ color: INK, width: 0.9 });
  g.poly([0, -19, 4, -30, 8, -19]).fill(0x5a6a72).stroke({ color: INK, width: 0.9 });
  g.rect(3, -15, 2, 3).fill(win);
}

// ---------------------------------------------------------------- texture factory
/** Architectural style of a province's towns, by its 1938 owner. */
const REGION_OF: Record<string, string> = {
  FRA: 'western', VIC: 'western', BEL: 'western', LUX: 'western', SWI: 'western',
  ENG: 'british', IRE: 'british',
  GER: 'germanic', HOL: 'germanic',
  SWE: 'nordic', NOR: 'nordic', DEN: 'nordic', FIN: 'nordic', ICE: 'nordic', EST: 'nordic', LAT: 'nordic', LIT: 'nordic',
  POL: 'central', SLO: 'central', HUN: 'central',
  SOV: 'russian',
  ITA: 'mediterranean', SPA: 'mediterranean', POR: 'mediterranean', GRE: 'mediterranean',
  ROM: 'balkan', BUL: 'balkan', YUG: 'balkan', CRO: 'balkan', ALB: 'balkan',
  TUR: 'middle_east', IRQ: 'middle_east', PER: 'middle_east', SAU: 'middle_east',
};
export function cityRegion(owner: string | null | undefined, lat: number, lon: number) {
  if (owner && REGION_OF[owner]) return REGION_OF[owner];
  if (lat < 38 && lon > 26) return 'middle_east';
  if (lat < 43) return 'mediterranean';
  return 'western';
}
const SOLDIER_CLS = new Set<UnitClass>(['inf', 'mtn', 'para', 'cav']);
/** Where the painted art places the ground / waterline (fraction of canvas height). */
export const ART_ANCHOR = { land: 448 / 512, air: 0.5, naval: 400 / 512, city: 352 / 384 };

export class ArtFactory {
  private cache = new Map<string, Texture>();
  portraits = new Map<string, Texture>();
  flags = new Map<string, Texture>();
  private imgs = new Map<string, Texture>();
  private loading = new Set<string>();
  private pending?: number;
  /** called (debounced) whenever newly loaded painted art should replace code-drawn art */
  private changed = new Set<ArtGroup>();
  onArt?: (groups: Set<ArtGroup>) => void;
  constructor(private renderer: Renderer) {}

  /** Painted texture if loaded; otherwise starts loading it and returns undefined. */
  image(group: ArtGroup, id: string): Texture | undefined {
    if (!hasArt(group, id)) return undefined;
    const key = `${group}/${id}`;
    const t = this.imgs.get(key);
    if (t || this.loading.has(key)) return t;
    this.loading.add(key);
    Assets.load<Texture>({ src: artUrl(group, id), data: { autoGenerateMipmaps: true, scaleMode: 'linear' } })
      .then(tex => {
        this.imgs.set(key, tex);
        this.changed.add(group);
        if (this.pending === undefined) this.pending = window.setTimeout(() => {
          const groups = this.changed;
          this.changed = new Set();
          this.pending = undefined;
          this.onArt?.(groups);
        }, 100);
      })
      .catch(() => undefined);
    return undefined;
  }
  /** Painted sprite for a unit: nation-specific soldiers, then the equipment model, then the generic class. */
  unitImage(u: Unit): Texture | undefined {
    const eq = EQUIP_BY_ID[u.equip];
    const keys: [ArtGroup, string][] = [];
    if (SOLDIER_CLS.has(u.cls) && (!eq || eq.nations.length > 1)) keys.push(['soldiers', `${u.nation}_${u.cls}`]);
    keys.push(['units', u.equip], ['generic', u.cls]);
    for (const [g, id] of keys) if (hasArt(g, id)) return this.image(g, id);
    return undefined;
  }
  /** Painted town: the province landmark, else the region's style, else another region's (same kind). */
  cityImage(kind: CityKind, region: string, prov?: string): { tex?: Texture; wanted: boolean } {
    if (prov && (kind === 'capital' || kind === 'city') && hasArt('landmarks', prov)) return { tex: this.image('landmarks', prov), wanted: true };
    const id = `${region}_${kind}`;
    if (hasArt('cities', id)) return { tex: this.image('cities', id), wanted: true };
    const other = artIds('cities').find(x => x.endsWith(`_${kind}`));
    if (other) return { tex: this.image('cities', other), wanted: true };
    return { wanted: false };
  }

  private bake(key: string, draw: (g: Graphics) => void, pad = 4) {
    let t = this.cache.get(key);
    if (t) return t;
    const g = new Graphics();
    draw(g);
    const c = new Container(); c.addChild(g);
    const b = g.getLocalBounds();
    t = this.renderer.generateTexture({ target: c, resolution: 3, frame: undefined, antialias: true });
    // remember the drawing origin so sprites can be anchored on (0,0)
    (t as Texture & { ox?: number; oy?: number }).ox = -b.x / b.width;
    (t as Texture & { ox?: number; oy?: number }).oy = -b.y / b.height;
    void pad;
    this.cache.set(key, t);
    g.destroy(); c.destroy();
    return t;
  }
  unit(cls: UnitClass, nation: string, cat: 'land' | 'air' | 'naval') {
    return this.bake(`u:${cls}:${nation}`, g => (cat === 'land' ? drawLandFigure(g, cls, nation) : cat === 'air' ? drawPlane(g, cls, nation) : drawShip(g, cls, nation)));
  }
  city(kind: CityKind) { return this.bake(`c:${kind}`, g => drawCity(g, kind)); }

  /** Load only leaders that have a medallion in this campaign. */
  portrait(id: string) {
    const existing = this.portraits.get(id);
    const key = 'portraits/' + id;
    if (existing || this.loading.has(key)) return existing;
    const leader = GENERAL_BY_ID[id];
    if (!leader) return;
    this.loading.add(key);
    const img = new Image();
    img.onerror = () => {
      img.onerror = null;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(portraitSvg(leader));
    };
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 112;
      const ctx = canvas.getContext('2d')!;
      ctx.beginPath();
      ctx.arc(56, 56, 55, 0, Math.PI * 2);
      ctx.clip();
      const size = img.width * .84;
      ctx.drawImage(img, img.width * .08, img.height * .095, size, size, 0, 0, 112, 112);
      this.portraits.set(id, Texture.from(canvas));
      this.onPortrait?.(id);
    };
    img.src = portraitUrl(leader);
  }
  onPortrait?: (id: string) => void;

  /** Rasterise flags into small textures. */
  async loadImages(onProgress?: () => void) {
    const toImg = (svg: string) => new Promise<HTMLImageElement>((res, rej) => {
      const img = new Image();
      img.onload = () => res(img); img.onerror = rej;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
    const jobs: Promise<void>[] = [];
    const nations = Object.keys(NATION_BY_ID);
    for (const n of nations) {
      jobs.push(toImg(flagSvg(n)).then(img => {
        const c = document.createElement('canvas'); c.width = 60; c.height = 40;
        c.getContext('2d')!.drawImage(img, 0, 0, 60, 40);
        this.flags.set(n, Texture.from(c));
      }).catch(() => undefined));
    }
    await Promise.all(jobs);
    onProgress?.();
  }
}
