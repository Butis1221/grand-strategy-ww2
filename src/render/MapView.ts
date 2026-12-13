import { Application, Container, Graphics, Sprite, Text, TilingSprite, FillPattern, type Texture } from 'pixi.js';
import type { GameState } from '../game/types';
import { MAP, P, LAND, SEA } from '../game/map';
import { NATION_BY_ID } from '../data/nations';
import { UnitSprite } from './units';
import { oceanTexture, paperTexture, hatchTexture, vignetteTexture, terrainGlyphs, glowTexture } from './textures';
import type { Fx, MoveOpt } from '../game/rules';
import { cat } from '../game/rules';
import { motor, volley } from '../audio/families';
import { landAt, isWinter, inWinterZone, atWar, ctrl } from '../game/state';
import { audio } from '../audio/audio';
import { ArtFactory, ART_ANCHOR, cityRegion } from './art';

type Lang = 'vi' | 'en';
interface Tween { t: number; dur: number; update: (k: number) => void; done?: () => void; resolve?: () => void }

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const jitter = (c: number, seed: number) => {
  const f = 0.94 + ((Math.sin(seed * 12.9898) * 43758.5453) % 1 + 1) % 1 * 0.12;
  const r = Math.min(255, Math.round(((c >> 16) & 255) * f)), g = Math.min(255, Math.round(((c >> 8) & 255) * f)), b = Math.min(255, Math.round((c & 255) * f));
  return (r << 16) | (g << 8) | b;
};
const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const darken = (c: number, f: number) => (cl(((c >> 16) & 255) * f) << 16) | (cl(((c >> 8) & 255) * f) << 8) | cl((c & 255) * f);
const nationColor = (n: string | null) => (n ? NATION_BY_ID[n]?.color ?? 0x888888 : 0x9a9a8a);
const hashStr = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

export interface MapCallbacks {
  onClick(prov: string): void;
  onRightClick(): void;
  onHover(prov: string | null, x: number, y: number): void;
}

export class MapView {
  app = new Application();
  world = new Container();
  private L = {
    sea: new Container(), seaLines: new Graphics(), coast: new Graphics(), neutral: new Graphics(), land: new Container(), occupied: new Graphics(),
    terrain: new Container(), paper: null as TilingSprite | null, borders: new Graphics(), nationBorders: new Graphics(), highlight: new Graphics(),
    hover: new Graphics(), select: new Graphics(), cities: new Container(), labels: new Container(), seaLabels: new Container(), units: new Container(), fx: new Container(),
  };
  private provG = new Map<string, Graphics>();
  private seaG = new Map<string, Graphics>();
  private unitSprites = new Map<number, UnitSprite>();
  private cityLabels: Text[] = [];
  private cityNodes: Container[] = [];
  art!: ArtFactory;
  private tweens: Tween[] = [];
  private ocean!: TilingSprite;
  private vignette!: Sprite;
  private hatch!: FillPattern;
  private glow!: Texture;
  private cb!: MapCallbacks;
  private g: GameState | null = null;
  private lang: Lang = 'vi';
  // camera
  zoom = 0.6; private tz = 0.6; private cx = 0; private cy = 0; private tcx = 0; private tcy = 0;
  private dragging = false; private pressed = false; private last = { x: 0, y: 0 }; private downAt = { x: 0, y: 0 };
  speed = 2;
  private ready = false;
  private selectPulse = 0;
  private selectedProv: string | null = null;
  private destroyed = false;

  async init(host: HTMLElement, cb: MapCallbacks) {
    this.cb = cb;
    await this.app.init({ resizeTo: host, background: '#0b1622', antialias: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true });
    if (this.destroyed) { this.app.destroy(true); return; }
    host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.world);
    this.hatch = new FillPattern({ texture: hatchTexture(), repetition: 'repeat' });
    this.glow = glowTexture();
    this.art = new ArtFactory(this.app.renderer);
    this.art.onArt = () => this.refreshArt();
    this.buildStatic();
    void this.art.loadImages().then(() => { if (this.g && !this.destroyed) this.syncUnits(this.g); });
    this.setupInput();
    this.vignette = new Sprite(vignetteTexture());
    this.vignette.eventMode = 'none';
    this.app.stage.addChild(this.vignette);
    this.app.ticker.add(t => this.tick(t.deltaMS));
    this.centerOn('berlin', 0.62, true);
    this.ready = true;
  }

  destroy() {
    this.destroyed = true;
    window.removeEventListener('keydown', this.onKey);
    if (this.ready) this.app.destroy(true, { children: true });
  }

  // ------------------------------------------------------------------ static map
  private buildStatic() {
    const W = MAP.meta.width, H = MAP.meta.height;
    const L = this.L;
    this.ocean = new TilingSprite({ texture: oceanTexture(), width: W, height: H });
    this.ocean.tileScale.set(1.6);
    L.sea.addChild(this.ocean);
    const shade = new Graphics();
    shade.rect(0, 0, W, H).fill({ color: 0x061018, alpha: 0.25 });
    L.sea.addChild(shade);

    // sea zones (clickable) and their outlines
    for (const id of SEA) {
      const p = P[id];
      const g = new Graphics();
      for (const poly of p.poly) { g.poly(poly[0]).fill({ color: 0x000000, alpha: 0.001 }); }
      g.eventMode = 'static';
      g.cursor = 'pointer';
      this.bindProv(g, id);
      this.seaG.set(id, g);
      L.sea.addChild(g);
      for (const poly of p.poly) L.seaLines.poly(poly[0]).stroke({ color: 0x9cc7e8, width: 1.2, alpha: 0.13 });
      const t = new Text({ text: p.name.toUpperCase(), style: { fontFamily: 'Roboto Slab, serif', fontStyle: 'italic', fontSize: 15, fill: 0xbfdcf2, letterSpacing: 3 } });
      t.alpha = 0.38; t.anchor.set(0.5); t.position.set(p.x, p.y); t.resolution = 2;
      L.seaLabels.addChild(t);
    }

    // coastal glow: strokes drawn under the land fill, only the outer half stays visible
    for (const id of LAND) for (const poly of P[id].poly) {
      L.coast.poly(poly[0]).stroke({ color: 0x8fd0ff, width: 16, alpha: 0.05 });
      L.coast.poly(poly[0]).stroke({ color: 0xa8dcff, width: 9, alpha: 0.08 });
      L.coast.poly(poly[0]).stroke({ color: 0xd8f0ff, width: 4, alpha: 0.12 });
      L.coast.poly(poly[0]).stroke({ color: 0x0d1d2b, width: 2.4, alpha: 0.85 });
    }
    for (const poly of MAP.neutral) { L.neutral.poly(poly[0]).fill({ color: 0x8c8a7c }); L.neutral.poly(poly[0]).stroke({ color: 0x0d1d2b, width: 1.5, alpha: 0.7 }); }

    for (const id of LAND) {
      const p = P[id];
      const g = new Graphics();
      for (const poly of p.poly) {
        g.poly(poly[0]).fill({ color: 0xffffff });
        for (const hole of poly.slice(1)) g.poly(hole).cut();
      }
      g.eventMode = 'static';
      g.cursor = 'pointer';
      this.bindProv(g, id);
      this.provG.set(id, g);
      L.land.addChild(g);
    }

    // terrain glyphs scattered inside provinces
    const glyphs = terrainGlyphs(this.app.renderer);
    for (const id of LAND) {
      const p = P[id];
      const tex = glyphs[p.terrain ?? 'P'];
      if (!tex) continue;
      let seed = hashStr(id);
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const ring = p.poly.reduce((a, b) => (b[0].length > a.length ? b[0] : a), p.poly[0][0]);
      let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
      for (let i = 0; i < ring.length; i += 2) { minx = Math.min(minx, ring[i]); maxx = Math.max(maxx, ring[i]); miny = Math.min(miny, ring[i + 1]); maxy = Math.max(maxy, ring[i + 1]); }
      const areaPx = p.area / (MAP.meta.kmPerPx ** 2);
      const n = p.terrain === 'U' ? 1 : Math.max(1, Math.min(9, Math.round(areaPx / 2600)));
      let placed = 0;
      for (let k = 0; k < n * 8 && placed < n; k++) {
        const x = minx + rnd() * (maxx - minx), y = miny + rnd() * (maxy - miny);
        if (!pointInRing(x, y, ring) || Math.hypot(x - p.x, y - p.y) < (p.city || p.capital ? 42 : 26)) continue;
        const s = new Sprite(tex);
        s.anchor.set(0.5); s.position.set(x, y); s.scale.set(0.8 + rnd() * 0.5);
        s.tint = 0x2a2a20; s.alpha = p.terrain === 'D' ? 0.3 : 0.26;
        L.terrain.addChild(s);
        placed++;
      }
    }
    L.paper = new TilingSprite({ texture: paperTexture(), width: W, height: H });
    L.paper.blendMode = 'multiply';
    L.paper.alpha = 0.32;
    L.paper.eventMode = 'none';

    this.buildCities();

    for (const k of ['sea', 'seaLines', 'seaLabels', 'coast', 'neutral', 'land', 'occupied', 'terrain', 'paper', 'borders', 'nationBorders', 'highlight', 'hover', 'select', 'cities', 'labels', 'units', 'fx'] as const) {
      const obj = L[k];
      if (obj) this.world.addChild(obj);
    }
    for (const k of ['seaLines', 'seaLabels', 'coast', 'neutral', 'occupied', 'terrain', 'borders', 'nationBorders', 'highlight', 'hover', 'select', 'cities', 'labels', 'units', 'fx'] as const) (L[k] as Container).eventMode = 'none';
  }

  private bindProv(g: Graphics, id: string) {
    g.on('pointertap', e => {
      if (this.dragging) return;
      if (e.button === 2) { this.cb.onRightClick(); return; }
      this.cb.onClick(id);
    });
    g.on('pointerover', e => { this.drawHover(id); this.cb.onHover(id, e.global.x, e.global.y); });
    g.on('pointermove', e => this.cb.onHover(id, e.global.x, e.global.y));
    g.on('pointerout', () => { this.L.hover.clear(); this.cb.onHover(null, 0, 0); });
  }

  // ------------------------------------------------------------------ input & camera
  private setupInput() {
    const stage = this.app.stage;
    stage.eventMode = 'static';
    stage.hitArea = this.app.screen;
    stage.on('pointerdown', e => { this.pressed = true; this.dragging = false; this.last = { x: e.global.x, y: e.global.y }; this.downAt = { ...this.last }; });
    stage.on('globalpointermove', e => {
      if (!this.pressed) return;
      const dx = e.global.x - this.last.x, dy = e.global.y - this.last.y;
      if (!this.dragging && Math.hypot(e.global.x - this.downAt.x, e.global.y - this.downAt.y) > 5) this.dragging = true;
      if (this.dragging) { this.tcx -= dx / this.zoom; this.tcy -= dy / this.zoom; this.cx = this.tcx; this.cy = this.tcy; }
      this.last = { x: e.global.x, y: e.global.y };
    });
    const up = () => { this.pressed = false; setTimeout(() => (this.dragging = false), 0); };
    stage.on('pointerup', up); stage.on('pointerupoutside', up);
    this.app.canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const f = Math.exp(-e.deltaY * 0.0015);
      this.zoomAt(e.offsetX, e.offsetY, f);
    }, { passive: false });
    this.app.canvas.addEventListener('contextmenu', e => { e.preventDefault(); this.cb.onRightClick(); });
    window.addEventListener('keydown', this.onKey);
  }
  private onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const step = 140 / this.zoom;
    if (e.key === 'ArrowLeft' || e.key === 'a') this.tcx -= step;
    if (e.key === 'ArrowRight' || e.key === 'd') this.tcx += step;
    if (e.key === 'ArrowUp' || e.key === 'w') this.tcy -= step;
    if (e.key === 'ArrowDown' || e.key === 's') this.tcy += step;
    if (e.key === '+' || e.key === '=') this.tz = Math.min(2.6, this.tz * 1.2);
    if (e.key === '-') this.tz = Math.max(this.minZoom(), this.tz / 1.2);
  };
  private minZoom() { return Math.max(0.2, Math.min(this.app.screen.width / MAP.meta.width, this.app.screen.height / MAP.meta.height) * 0.95); }
  zoomAt(sx: number, sy: number, f: number) {
    const wx = this.cx + (sx - this.app.screen.width / 2) / this.zoom;
    const wy = this.cy + (sy - this.app.screen.height / 2) / this.zoom;
    const nz = Math.max(this.minZoom(), Math.min(2.6, this.tz * f));
    this.tz = nz;
    // keep the point under the cursor fixed
    this.tcx = wx - (sx - this.app.screen.width / 2) / nz;
    this.tcy = wy - (sy - this.app.screen.height / 2) / nz;
  }
  centerOn(prov: string, zoom?: number, instant = false) {
    const p = P[prov];
    if (!p) return;
    this.tcx = p.x; this.tcy = p.y;
    if (zoom) this.tz = zoom;
    if (instant) { this.cx = this.tcx; this.cy = this.tcy; this.zoom = this.tz; }
  }

  private soundAt({x,y}:{x:number;y:number}) {
    return {x:2*(x-this.cx)*this.zoom/this.app.screen.width,y:2*(y-this.cy)*this.zoom/this.app.screen.height,zoom:this.zoom};
  }
  private hearing=0;
  private combatTurn=-1;
  private battles:string[]=[];
  private listen(g:GameState){
    if(g.turn!==this.combatTurn){this.combatTurn=g.turn;this.battles=[]}
    let nearest=P.berlin, dist=Infinity;
    for(const p of MAP.provinces){
      const d=(p.x-this.cx)**2+(p.y-this.cy)**2;
      if(d<dist){dist=d;nearest=p}
    }
    const winter=isWinter(g)&&(inWinterZone(nearest.id)||nearest.lat>52);
    const sea=nearest.coastal||nearest.kind==='sea';
    const near=this.battles.filter(id=>this.visible(P[id].x,P[id].y)).length;
    const capital=P[NATION_BY_ID[g.player]?.capital??''];
    const threatened=capital?.adj.some(id=>atWar(g,g.player,ctrl(g,id)??''));
    audio.score.mix((threatened?.55:0)+this.battles.length*.035+near*.13);
    audio.ambience({sea:sea?.46:0,wind:winter?.82:.18,front:Math.min(1,near*.26),
      countryside:!sea&&!near?.37:0,rain:!winter&&g.turn%7===3?.32:0});
  }
  private tick(dt: number) {
    this.hearing+=dt;
    if(this.hearing>450&&this.g){this.hearing=0;this.listen(this.g)}
    const k = 1 - Math.pow(0.001, dt / 1000 * 3);
    this.zoom += (this.tz - this.zoom) * k;
    const W = MAP.meta.width, H = MAP.meta.height;
    const hw = this.app.screen.width / 2 / this.zoom, hh = this.app.screen.height / 2 / this.zoom;
    this.tcx = Math.max(Math.min(hw, W / 2), Math.min(Math.max(W - hw, W / 2), this.tcx));
    this.tcy = Math.max(Math.min(hh, H / 2), Math.min(Math.max(H - hh, H / 2), this.tcy));
    this.cx += (this.tcx - this.cx) * k;
    this.cy += (this.tcy - this.cy) * k;
    this.world.scale.set(this.zoom);
    this.world.position.set(this.app.screen.width / 2 - this.cx * this.zoom, this.app.screen.height / 2 - this.cy * this.zoom);
    this.ocean.tilePosition.x += dt * 0.004; this.ocean.tilePosition.y += dt * 0.002;
    this.vignette.width = this.app.screen.width; this.vignette.height = this.app.screen.height;
    // zoom-dependent detail
    const z = this.zoom;
    this.L.seaLabels.alpha = z < 0.45 ? 0 : Math.min(1, (z - 0.45) * 4);
    this.L.cities.alpha = z < 0.42 ? 0 : Math.min(1, (z - 0.42) * 4);
    this.L.labels.alpha = z > 1.4 ? 0.25 : z > 0.9 ? 0.55 : 0.85;
    this.L.terrain.alpha = z < 0.35 ? 0.5 : 1;
    const us = Math.max(0.75, Math.min(2.4, 1.25 / Math.pow(z, 0.5)));
    const full = z >= 0.75;
    for (const s of this.unitSprites.values()) { s.scale.set(us); s.setDetail(full); }
    for (const c of this.cityNodes) c.scale.set(us);
    // selection pulse
    this.selectPulse += dt / 1000;
    this.L.select.alpha = 0.65 + Math.sin(this.selectPulse * 5) * 0.3;
    this.L.highlight.alpha = 0.85 + Math.sin(this.selectPulse * 3) * 0.12;
    // tweens
    for (const tw of [...this.tweens]) {
      tw.t += dt;
      const kk = Math.min(1, tw.t / tw.dur);
      tw.update(kk);
      if (kk >= 1) { this.tweens.splice(this.tweens.indexOf(tw), 1); tw.done?.(); tw.resolve?.(); }
    }
  }

  // ------------------------------------------------------------------ dynamic state
  setLang(l: Lang) { this.lang = l; if (this.g) this.drawLabels(this.g); }

  syncAll(g: GameState) {
    this.g = g;
    if (!this.ready) return;
    this.drawOwnership(g);
    this.drawBorders(g);
    this.drawLabels(g);
    this.syncUnits(g);
  }

  private drawOwnership(g: GameState) {
    this.L.occupied.clear();
    for (const id of LAND) this.colorProv(g, id);
  }
  private colorProv(g: GameState, id: string, ctrlOverride?: string) {
    const ps = g.provinces[id];
    const c = ctrlOverride ?? ps.ctrl;
    const gr = this.provG.get(id);
    if (gr) gr.tint = jitter(nationColor(c), hashStr(id) % 97);
    if (ps.owner && c && ps.owner !== c) {
      for (const poly of P[id].poly) this.L.occupied.poly(poly[0]).fill({ fill: this.hatch, color: nationColor(ps.owner), alpha: 0.55 });
    }
  }

  private drawBorders(g: GameState) {
    const b = this.L.borders, nb = this.L.nationBorders;
    b.clear(); nb.clear();
    for (const [a, c, pts] of MAP.edges) {
      const ca = g.provinces[a].ctrl, cc = g.provinces[c].ctrl;
      if (ca !== cc) {
        nb.poly(pts, false).stroke({ color: 0x1c160c, width: 3.2, alpha: 0.75, join: 'round', cap: 'round' });
        nb.poly(pts, false).stroke({ color: darken(nationColor(ca), 1.25), width: 1, alpha: 0.35 });
      } else b.poly(pts, false).stroke({ color: 0x1a1408, width: 0.9, alpha: 0.28 });
    }
  }

  private drawLabels(g: GameState) {
    this.L.labels.removeChildren().forEach(c => c.destroy());
    // connected components per controller
    const seen = new Set<string>();
    const best = new Map<string, { area: number; x: number; y: number; ids: string[] }>();
    for (const id of LAND) {
      if (seen.has(id)) continue;
      const c = g.provinces[id].ctrl;
      if (!c) continue;
      const stack = [id]; seen.add(id);
      let area = 0, sx = 0, sy = 0; const ids: string[] = [];
      while (stack.length) {
        const p = stack.pop()!;
        ids.push(p);
        const a = P[p].area;
        area += a; sx += P[p].x * a; sy += P[p].y * a;
        for (const q of P[p].adj) if (!seen.has(q) && P[q].kind === 'land' && g.provinces[q].ctrl === c) { seen.add(q); stack.push(q); }
      }
      const cur = best.get(c);
      if (!cur || area > cur.area) best.set(c, { area, x: sx / area, y: sy / area, ids });
    }
    for (const [n, comp] of best) {
      const def = NATION_BY_ID[n];
      if (!def) continue;
      const areaPx = comp.area / (MAP.meta.kmPerPx ** 2);
      const size = Math.max(13, Math.min(92, Math.sqrt(areaPx) * 0.085));
      if (comp.ids.length < 2 && size < 18) continue;
      const t = new Text({ text: def.name[this.lang].toUpperCase(), style: { fontFamily: 'Oswald, sans-serif', fontSize: size, fontWeight: '600', fill: darken(def.color, 0.42), letterSpacing: size * 0.28, stroke: { color: darken(def.color, 1.3), width: Math.max(1, size * 0.05) } } });
      t.anchor.set(0.5); t.position.set(comp.x, comp.y); t.resolution = 1.5; t.alpha = 0.85;
      // nudge the label off the nearest unit cluster
      this.L.labels.addChild(t);
    }
  }

  /** Towns: painted landmarks / regional skylines when the art pack has them, code-drawn otherwise. */
  private buildCities() {
    for (const n of this.cityNodes) n.destroy({ children: true });
    this.cityNodes = []; this.cityLabels = [];
    type Kind = 'capital' | 'city' | 'industry' | 'port';
    for (const id of LAND) {
      const p = P[id];
      const big = p.city || p.capital;
      const ind = (p.ind ?? 0) >= 3;
      if (!big && !ind) continue;
      const node = new Container();
      node.position.set(p.x, p.y - 2);
      const region = cityRegion(p.owner, p.lat, p.lon);
      let top = 0;
      const add = (kind: Kind, x: number, y: number, sc = 1) => {
        const art = this.art.cityImage(kind, region, id);
        let sp: Sprite;
        if (art.tex) {
          // painted town: 512x384 canvas, ground line at 352
          sp = new Sprite(art.tex);
          sp.anchor.set(0.5, ART_ANCHOR.city);
          const w = 84 * sc;
          sp.scale.set(w / art.tex.width);
          top = Math.min(top, y - w * 0.62);
        } else {
          const tex = this.art.city(kind) as Texture & { ox?: number; oy?: number };
          sp = new Sprite(tex);
          sp.anchor.set(tex.ox ?? 0.5, tex.oy ?? 1);
          sp.scale.set(sc);
          top = Math.min(top, y - (kind === 'capital' ? 38 : 31) * sc);
        }
        sp.position.set(x, y);
        node.addChildAt(sp, 0);
      };
      if (big && p.port) add('port', 30, 2, 0.75);
      if (ind) add('industry', big ? -30 : 0, 2, big ? 0.75 : 0.85);
      if (big) add(p.capital ? 'capital' : 'city', 0, 0, p.capital ? 1 : 0.85);
      if (big) {
        const t = new Text({ text: p.name, style: { fontFamily: 'Be Vietnam Pro, sans-serif', fontSize: p.capital ? 13 : 11, fontWeight: p.capital ? '700' : '600', fill: p.capital ? 0xffe9a8 : 0xfdf8ea, stroke: { color: 0x1d1a14, width: 3.5 } } });
        t.anchor.set(0.5, 1); t.position.set(0, top - 2); t.resolution = 2;
        this.cityLabels.push(t);
        node.addChild(t);
      }
      this.cityNodes.push(node);
      this.L.cities.addChild(node);
    }
  }

  /** New painted textures arrived: rebuild towns and redraw unit figures in place. */
  private refreshArt() {
    if (this.destroyed) return;
    this.buildCities();
    const g = this.g;
    if (g) for (const [id, s] of this.unitSprites) { const u = g.units[id]; if (u) s.draw(u); }
  }

  syncUnits(g: GameState) {
    const alive = new Set<number>();
    for (const u of Object.values(g.units)) {
      alive.add(u.id);
      let s = this.unitSprites.get(u.id);
      if (!s) { s = new UnitSprite(u, this.art); this.unitSprites.set(u.id, s); this.L.units.addChild(s); }
      else s.draw(u);
      const pos = this.unitPos(g, u.id);
      s.position.set(pos.x, pos.y);
      s.setDone(u.nation === g.player && (u.acted || u.moved >= 99));
    }
    for (const [id, s] of this.unitSprites) if (!alive.has(id)) { s.destroy(); this.unitSprites.delete(id); }
    this.sortUnits();
  }
  private sortUnits() { this.L.units.children.sort((a, b) => a.y - b.y); }

  private unitPos(g: GameState, id: number, provOverride?: string) {
    const u = g.units[id];
    const prov = provOverride ?? u?.prov;
    const p = P[prov!];
    if (!u || !p) return { x: p?.x ?? 0, y: p?.y ?? 0 };
    const c = cat(u);
    if (p.kind === 'sea') {
      const ships = Object.values(g.units).filter(x => x.prov === prov).map(x => x.id).sort((a, b) => a - b);
      const i = ships.indexOf(id);
      return { x: p.x + ((i % 3) - 1) * 46, y: p.y + Math.floor(i / 3) * 24 };
    }
    if (c === 'air') return { x: p.x + 44, y: p.y + 4 };
    if (c === 'naval') {
      const z = p.adj.find(a => P[a].kind === 'sea');
      const zp = z ? P[z] : p;
      const dx = zp.x - p.x, dy = zp.y - p.y, d = Math.hypot(dx, dy) || 1;
      const ships = Object.values(g.units).filter(x => x.prov === prov && cat(x) === 'naval').map(x => x.id).sort((a, b) => a - b);
      const i = ships.indexOf(id);
      return { x: p.x + (dx / d) * 30 + i * 6, y: p.y + (dy / d) * 30 + i * 7 };
    }
    return { x: p.x, y: p.y + 18 };
  }

  setSelectedUnit(id: number | null) {
    for (const s of this.unitSprites.values()) s.setSelected(s.unitId === id);
  }

  // ------------------------------------------------------------------ highlights
  showSelection(prov: string | null) {
    this.selectedProv = prov;
    const s = this.L.select;
    s.clear();
    if (!prov) return;
    for (const poly of P[prov].poly) s.poly(poly[0]).stroke({ color: 0xffe27a, width: 3.5, alpha: 1 });
  }
  showMoves(moves: Map<string, MoveOpt> | null, targets: string[], deploy: string[] = []) {
    const h = this.L.highlight;
    h.clear();
    if (moves) for (const o of moves.values()) {
      const col = o.mode === 'march' ? (o.capture ? 0x9df27a : 0x6fe07a) : 0x6fb6ff;
      const strong = o.mode === 'march';
      for (const poly of P[o.prov].poly) h.poly(poly[0]).fill({ color: col, alpha: strong ? (o.capture ? 0.38 : 0.26) : 0.1 }).stroke({ color: col, width: strong ? 1.6 : 1.1, alpha: strong ? 0.9 : 0.55 });
    }
    for (const t of targets) for (const poly of P[t].poly) h.poly(poly[0]).fill({ color: 0xff4a3a, alpha: 0.33 }).stroke({ color: 0xff6a5a, width: 2.4, alpha: 1 });
    for (const d of deploy) for (const poly of P[d].poly) h.poly(poly[0]).fill({ color: 0xffd84a, alpha: 0.3 }).stroke({ color: 0xffd84a, width: 1.8, alpha: 1 });
  }
  private drawHover(id: string) {
    const h = this.L.hover;
    h.clear();
    for (const poly of P[id].poly) h.poly(poly[0]).stroke({ color: 0xffffff, width: 2, alpha: 0.65 });
  }

  // ------------------------------------------------------------------ effects
  private tween(dur: number, update: (k: number) => void, done?: () => void): Promise<void> {
    if (dur <= 0) { update(1); done?.(); return Promise.resolve(); }
    return new Promise(resolve => this.tweens.push({ t: 0, dur, update, done, resolve }));
  }
  private visible(x: number, y: number) {
    const hw = this.app.screen.width / 2 / this.zoom + 60, hh = this.app.screen.height / 2 / this.zoom + 60;
    return Math.abs(x - this.cx) < hw && Math.abs(y - this.cy) < hh;
  }
  private dur(ms: number) { return this.speed >= 4 ? 0 : ms / (this.speed === 1 ? 0.7 : this.speed === 2 ? 1.3 : 2.4); }

  /** Animate effects. Consecutive moves run in parallel; `quick` resolves everything instantly. */
  async play(fx: Fx[], g: GameState, quick = false) {
    this.g = g;
    const saved = this.speed;
    if (quick) this.speed = 4;
    try {
      for (let i = 0; i < fx.length; i++) {
        if (this.destroyed) return;
        if (fx[i].type === 'move') {
          const batch: Fx[] = [];
          while (i < fx.length && fx[i].type === 'move') batch.push(fx[i++]);
          i--;
          await Promise.all(batch.map(f => this.playOne(f, g).catch(e => console.warn('fx failed', e))));
          continue;
        }
        try { await this.playOne(fx[i], g); } catch (e) { console.warn('fx failed', e); }
      }
    } finally { this.speed = saved; }
    this.syncAll(g);
  }

  private async playOne(f: Fx, g: GameState) {
    switch (f.type) {
      case 'move': {
        const s = this.unitSprites.get(f.unit);
        if (!s) return;
        const pts = f.path.map(p => this.unitPos(g, f.unit, p));
        const show = pts.some(p => this.visible(p.x, p.y));
        const d = show ? this.dur(160 * Math.max(1, pts.length - 1)) : 0;
        const u=g.units[f.unit];
        const engine=u?motor(u):'march';
        const moving=d&&u?[audio.play(engine,this.soundAt(s))]:[];
        if(d&&u&&/tank|^td$|mech/.test(u.cls))moving.push(audio.play('tracks',this.soundAt(s)));
        if(d&&engine==='marine')audio.play(u?.cls==='ss'?'klaxon':'horn',this.soundAt(s));
        await this.tween(d, k => {
          const seg = Math.min(pts.length - 2, Math.floor(k * (pts.length - 1)));
          const local = k * (pts.length - 1) - seg;
          const a = pts[Math.max(0, seg)], b = pts[Math.min(pts.length - 1, seg + 1)];
          const e = ease(local);
          s.position.set(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e);
          moving.forEach(h=>h.follow(this.soundAt(s),s.cat==='air'?k:undefined));
        });
        moving.forEach(h=>h.stop());
        break;
      }
      case 'capture': {
        const p = P[f.prov];
        this.colorProv(g, f.prov, f.by);
        if (!this.visible(p.x, p.y) || this.speed >= 4) return;
        audio.play(p.capital?'capture':p.city?'collapse':'stamp',this.soundAt(p));
        const flash = new Graphics();
        for (const poly of p.poly) flash.poly(poly[0]).fill({ color: 0xffffff });
        this.L.fx.addChild(flash);
        await this.tween(this.dur(220), k => { flash.alpha = 0.55 * (1 - k); }, () => flash.destroy());
        break;
      }
      case 'combat': {
        const from = P[f.from], to = P[f.to];
        if (!from || !to) return;
        if(this.combatTurn!==g.turn){this.combatTurn=g.turn;this.battles=[]}
        this.battles.push(f.to);
        const show = this.visible(to.x, to.y) || this.visible(from.x, from.y);
        if (!show || this.speed >= 4) { this.refreshUnit(g, f.att); this.refreshUnit(g, f.def); return; }
        const as = this.unitSprites.get(f.att);
        const a = as ? { x: as.x, y: as.y } : { x: from.x, y: from.y };
        const tgt = this.unitSprites.get(f.def);
        const b = tgt ? { x: tgt.x, y: tgt.y } : { x: to.x, y: to.y };
        if (f.kind === 'air' || f.kind === 'bomb') {
          const aircraft=g.units[f.att];
          const flight=audio.play(aircraft?motor(aircraft):'fighter',this.soundAt(a));
          if(aircraft?.equip.startsWith('ju87'))audio.play('siren',this.soundAt(a));
          audio.play(f.kind==='bomb'?'bomb':'dive',this.soundAt(b));
          const plane = new Graphics();
          plane.poly([0, -9, 2, -2, 11, 1, 11, 3, 2, 2, 1, 8, 4, 10, -4, 10, -1, 8, -2, 2, -11, 3, -11, 1, -2, -2]).fill({ color: 0x1b1b1b }).stroke({ color: 0xffffff, width: 0.8, alpha: 0.6 });
          plane.rotation = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
          plane.scale.set(1.3);
          this.L.fx.addChild(plane);
          await this.tween(this.dur(420), k => { plane.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 30); flight.follow(this.soundAt(plane),k*.5); });
          if (f.intercept) { audio.play('flak',this.soundAt(b)); audio.play('strafe',this.soundAt(plane)); this.burst(b.x, b.y - 20, 0xffd060, 6, 10); }
          audio.play(f.kind==='bomb'?'large':'strafe',this.soundAt(b));
          if(f.kind==='bomb')for(const delay of [108,215])audio.play('impact',{...this.soundAt(b),delay});
          this.explosion(b.x, b.y, 1.1);
          await this.tween(this.dur(300), k => { plane.position.set(b.x + (a.x - b.x) * k, b.y + (a.y - b.y) * k - Math.sin(k * Math.PI) * 30); flight.follow(this.soundAt(plane),.5+k*.5); plane.alpha = 1 - k * 0.6; }, () => plane.destroy());
          flight.stop();
        } else if (f.kind === 'ranged' || f.kind === 'naval') {
          const shot=g.units[f.att]?volley(g.units[f.att]):f.kind==='naval'?'cannon':'artillery';
          audio.play(shot,this.soundAt(a));
          if(f.kind==='ranged')audio.play('whistle',this.soundAt(b));
          this.burst(a.x, a.y, 0xffe08a, 5, 6);
          const shell = new Graphics(); shell.circle(0, 0, 3).fill({ color: 0xfff2b0 });
          this.L.fx.addChild(shell);
          await this.tween(this.dur(380), k => { shell.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 50); }, () => shell.destroy());
          audio.play(shot==='torpedo'?'underwater':f.kind==='naval'?'splash':'impact',this.soundAt(b));
          this.explosion(b.x, b.y, 1.2);
        } else {
          audio.play(volley(g.units[f.att]),this.soundAt(a));
          const armour=/tank|^td$/.test(g.units[f.def]?.cls??'');
          audio.play(armour?(f.dmgDef>20?'penetrate':f.dmgDef<5?'ricochet':'clang'):'small',{...this.soundAt(b),delay:85});
          if (as) await this.tween(this.dur(140), k => { const e = Math.sin(k * Math.PI) * 0.35; as.position.set(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e); });
          this.burst(a.x + (b.x - a.x) * 0.3, a.y + (b.y - a.y) * 0.3, 0xffe08a, 6, 8);
          this.explosion(b.x, b.y, 0.9);
          if (f.dmgAtt > 0) this.explosion(a.x, a.y, 0.5);
        }
        this.floatText(b.x, b.y - 18, `-${f.dmgDef}`, 0xff5a4a);
        if (f.dmgAtt > 0) this.floatText(a.x, a.y - 18, `-${f.dmgAtt}`, 0xffb04a);
        this.shake(f.killedDef ? 7 : 3);
        this.refreshUnit(g, f.att); this.refreshUnit(g, f.def);
        await this.tween(this.dur(140), () => { /* let the explosion breathe */ });
        break;
      }
      case 'destroy': {
        const s = this.unitSprites.get(f.unit);
        if (!s) return;
        this.unitSprites.delete(f.unit);
        if (!this.visible(s.x, s.y) || this.speed >= 4) { s.destroy(); return; }
        audio.play(s.cat==='naval'?'large':Math.random()<.35?'cookoff':'explosion',this.soundAt(s));
        this.explosion(s.x, s.y, 1.6);
        await this.tween(this.dur(300), k => { s.alpha = 1 - k; s.scale.set(s.scale.x * (1 - k * 0.04)); s.rotation = k * 0.4; }, () => s.destroy());
        break;
      }
      case 'spawn': {
        const u = g.units[f.unit];
        if (!u || this.unitSprites.has(f.unit)) return;
        const s = new UnitSprite(u, this.art);
        this.unitSprites.set(u.id, s);
        this.L.units.addChild(s);
        const pos = this.unitPos(g, u.id);
        s.position.set(pos.x, pos.y);
        if (!this.visible(pos.x, pos.y) || this.speed >= 4) return;
        audio.play(u.cls==='ss'?'ping':s.cat==='naval'?'horn':'deploy',this.soundAt(pos));
        await this.tween(this.dur(220), k => { s.alpha = k; });
        break;
      }
      case 'capitulate': audio.sfx('capitulate'); break;
      case 'sync': this.syncAll(g); break;
    }
  }

  private refreshUnit(g: GameState, id: number) {
    const s = this.unitSprites.get(id);
    const u = g.units[id];
    if (s && u) s.draw(u);
  }

  private explosion(x: number, y: number, size = 1) {
    const flash = new Sprite(this.glow);
    flash.anchor.set(0.5); flash.position.set(x, y); flash.blendMode = 'add';
    this.L.fx.addChild(flash);
    void this.tween(this.dur(420), k => { flash.scale.set((0.6 + k * 1.4) * size); flash.alpha = 1 - k; }, () => flash.destroy());
    this.burst(x, y, 0xff8a2a, 10, 18 * size);
    // smoke
    for (let i = 0; i < 6; i++) {
      const sm = new Graphics(); sm.circle(0, 0, 5 + Math.random() * 4).fill({ color: 0x3a3a3a, alpha: 0.55 });
      const dx = (Math.random() - 0.5) * 18 * size, rise = 18 + Math.random() * 20;
      sm.position.set(x + dx, y); this.L.fx.addChild(sm);
      void this.tween(this.dur(900 + Math.random() * 400), k => { sm.position.set(x + dx * (1 + k), y - rise * k); sm.scale.set(1 + k * 1.8 * size); sm.alpha = 0.6 * (1 - k); }, () => sm.destroy());
    }
  }
  private burst(x: number, y: number, color: number, n: number, r: number) {
    for (let i = 0; i < n; i++) {
      const p = new Graphics(); p.circle(0, 0, 1.6 + Math.random() * 2).fill({ color });
      p.blendMode = 'add';
      const a = Math.random() * Math.PI * 2, d = r * (0.5 + Math.random());
      p.position.set(x, y); this.L.fx.addChild(p);
      void this.tween(this.dur(380 + Math.random() * 200), k => { p.position.set(x + Math.cos(a) * d * k, y + Math.sin(a) * d * k); p.alpha = 1 - k; }, () => p.destroy());
    }
  }
  private floatText(x: number, y: number, text: string, color: number) {
    const t = new Text({ text, style: { fontFamily: 'Oswald, sans-serif', fontSize: 15, fontWeight: '700', fill: color, stroke: { color: 0x000000, width: 3 } } });
    t.anchor.set(0.5); t.position.set(x, y); t.resolution = 2;
    t.scale.set(Math.max(0.7, 1 / Math.pow(this.zoom, 0.6)));
    this.L.fx.addChild(t);
    void this.tween(this.dur(1000), k => { t.position.set(x, y - 26 * k); t.alpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; }, () => t.destroy());
  }
  private shake(px: number) {
    if (this.speed >= 3) return;
    const ox = this.cx, oy = this.cy;
    void this.tween(this.dur(220), k => { const m = (1 - k) * px / this.zoom; this.cx = ox + (Math.random() - 0.5) * m; this.cy = oy + (Math.random() - 0.5) * m; }, () => { this.cx = ox; this.cy = oy; });
  }

  /** screen position of a province (for tooltips) */
  screenOf(prov: string) {
    const p = P[prov];
    return { x: (p.x - this.cx) * this.zoom + this.app.screen.width / 2, y: (p.y - this.cy) * this.zoom + this.app.screen.height / 2 };
  }
  unitAtProv(g: GameState, prov: string) { return landAt(g, prov); }
}

function pointInRing(x: number, y: number, r: number[]) {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
