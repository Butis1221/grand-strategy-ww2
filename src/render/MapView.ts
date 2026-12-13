import { Application, Container, Graphics, Sprite, Text, TilingSprite, FillPattern, Texture, Rectangle } from 'pixi.js';
import type { GameState } from '../game/types';
import { MAP, P, LAND, SEA } from '../game/map';
import { NATION_BY_ID } from '../data/nations';
import {Atlas} from './Atlas';
import { UnitSprite } from './units';
import { oceanTexture, paperTexture, hatchTexture, vignetteTexture, terrainGlyphs, glowTexture } from './textures';
import type { Fx, MoveOpt } from '../game/rules';
import { cat,encirclement } from '../game/rules';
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
  onClick(prov: string, unit?: number): void;
  onRightClick(): void;
  onHover(prov: string | null, x: number, y: number, unit?:number): void;
}

export class MapView {
  app = new Application();
  world = new Container();
  private atlas=new Atlas();
  private marks: [Sprite,string,number][]=[];
  private L = {
    sea: new Container(), seaLines: new Graphics(), coast: new Graphics(), neutral: new Graphics(), land: new Container(), occupied: new Graphics(),
    terrain: new Container(), paper: null as TilingSprite | null, borders: new Graphics(), nationBorders: new Graphics(), highlight: new Graphics(),
    hover: new Graphics(), select: new Graphics(), cities: new Container(), labels: new Container(), seaLabels: new Container(), units: new Container(), fx: new Container(),
  };
  private routes:Map<string,MoveOpt>|null=null;
  private guide=new Graphics();
  private costs=new Container();
  private bounds:{g:Graphics;l:number;r:number;t:number;b:number}[]=[];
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
    for(const id of ['explosion','smoke','bomb','muzzle','flak','splash'])this.art.image('fx',id);
    this.art.onArt = groups => {
      if(this.destroyed)return;
      if(groups.has('terrain'))this.refreshTerrain();
      if(groups.has('cities')||groups.has('landmarks'))this.buildCities();
      if(groups.has('units')||groups.has('generic')||groups.has('soldiers')){
        for(const [id,s] of this.unitSprites){
          const unit=this.g?.units[id];
          if(unit)s.refreshFigure(unit);
        }
      }
    };
    this.art.onPortrait = leader => {
      if (this.destroyed || !this.g) return;
      for (const [id,sprite] of this.unitSprites) {
        const u = this.g.units[id];
        if (u && (u.general === leader || u.hero === leader)) sprite.draw(u,true);
      }
    };
    this.buildStatic();
    void this.art.loadImages().then(() => { if(!this.destroyed)for(const [id,s] of this.unitSprites){
      const u=this.g?.units[id];
      if(u)s.draw(u,true);
    } });
    this.costs.eventMode=this.guide.eventMode='none';
    this.world.addChild(this.costs,this.guide);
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
    for(const strip of this.strips.values())for(const frame of strip)frame.destroy(false);
    this.strips.clear();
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
    L.sea.addChild(shade,this.atlas);
    const shimmer=new TilingSprite({texture:this.ocean.texture,width:W,height:H});
    shimmer.alpha=.085;
    shimmer.blendMode='add';
    L.sea.addChild(shimmer);
    this.ocean=shimmer;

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
      if(p.region!==p.id)continue;
      const t = new Text({ text: p.name.toUpperCase(), style: { fontFamily: 'Roboto Slab, serif', fontStyle: 'italic', fontSize: 15, fill: 0xbfdcf2, letterSpacing: 3 } });
      t.alpha = 0.38; t.anchor.set(0.5); t.position.set(p.x, p.y); t.resolution = 2;
      L.seaLabels.addChild(t);
    }

    for(const id of SEA) {
      const p=P[id];
      const ring=p.poly[0][0];
      for(const n of p.adj){
        const q=P[n];
        if(q.kind!=='land')continue;
        const i=(Math.round(Math.atan2(q.y-p.y,q.x-p.x)*3/Math.PI)+6)%6;
        L.coast.moveTo(ring[i*2],ring[i*2+1]).lineTo(ring[(i*2+2)%12],ring[(i*2+3)%12]);
      }
    }
    L.coast.stroke({color:0x092335,width:2,alpha:.8});
    // coastal glow: strokes drawn under the land fill, only the outer half stays visible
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

    for(const [id,g] of [...this.provG,...this.seaG]){
      let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
      for(const [ring] of P[id].poly)for(let i=0;i<ring.length;i+=2){
        l=Math.min(l,ring[i]); r=Math.max(r,ring[i]);
        t=Math.min(t,ring[i+1]); b=Math.max(b,ring[i+1]);
      }
      this.bounds.push({g,l,r,t,b});
    }
    const placedMarks:{x:number;y:number}[]=[];
    // Deterministic Poisson rejection, including across province boundaries.
    const glyphs = terrainGlyphs(this.app.renderer);
    for (const id of LAND) {
      const p = P[id];
      const kind=p.terrain??'P';
      this.art.image('terrain',kind);
      const tex = glyphs[kind]??glyphs.H;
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
        if(p.poly.some(poly=>poly.slice(1).some(h=>pointInRing(x,y,h))))continue;
        if(placedMarks.some(q=>(x-q.x)**2+(y-q.y)**2<38**2))continue;
        if(p.city||p.capital||placed>0)continue;
        placedMarks.push({x,y});
        const s = new Sprite(tex);
        this.marks.push([s,kind,kind==='P'?21:34+rnd()*9]);
        s.anchor.set(0.5); s.position.set(x, y); s.scale.set(0.8 + rnd() * 0.5);
        s.tint = 0x2a2a20; s.alpha = p.terrain === 'D' ? 0.3 : 0.26;
        if(kind==='P')s.visible=false;
        L.terrain.addChild(s);
        placed++;
      }
    }
    L.paper = new TilingSprite({ texture: paperTexture(), width: W, height: H });
    L.paper.blendMode = 'multiply';
    L.paper.alpha = 0.32;
    L.paper.eventMode = 'none';

    this.buildCities();
    L.neutral.alpha=.65;
    L.coast.alpha=.42;
    for (const k of ['sea', 'seaLines', 'seaLabels', 'coast', 'neutral', 'land', 'occupied', 'terrain', 'paper', 'borders', 'nationBorders', 'highlight', 'hover', 'select', 'cities', 'labels', 'units', 'fx'] as const) {
      const obj = L[k];
      if (obj) this.world.addChild(obj);
      if(k==='land')this.world.addChild(this.atlas.snow,this.atlas.water);
      if(k==='nationBorders')this.world.addChild(this.atlas.front);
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
    g.on('pointermove', e => {
      const hit=this.pickUnit(e.global.x,e.global.y);
      const prov=hit?.prov??id;
      this.cb.onHover(prov, e.global.x, e.global.y,hit?.id);
    });
    g.on('pointerout', () => { this.L.hover.clear(); this.guide.clear(); this.cb.onHover(null, 0, 0); });
  }

  // ------------------------------------------------------------------ input & camera
  // Rank overlapping figures by screen-space distance, including displaced stacks.
  private pickUnit(x:number,y:number) {
    const point=this.world.toLocal({x,y});
    let best=Infinity, unit;
    for(const s of this.unitSprites.values()){
      if(!s.visible)continue;
      const scale=s.scale.x*this.zoom;
      const dx=(point.x-s.x)*this.zoom, dy=(point.y-s.y)*this.zoom;
      const u=this.g?.units[s.unitId];
      const badge=u?.general||u?.hero;
      const d=Math.min(
        (dx/Math.min(31*this.zoom,Math.max(19,scale*(s.cat==='naval'?39:30))))**2+(dy/Math.min(31*this.zoom,Math.max(19,scale*32)))**2,
        badge ? (dx/(scale*21))**2+((dy+scale*28)/(scale*17))**2 : Infinity,
      );
      if(d<=1 && d<best && this.g?.units[s.unitId]){ best=d;unit=this.g.units[s.unitId]; }
    }
    return unit;
  }
  private setupInput() {
    const stage = this.app.stage;
    stage.eventMode = 'static';
    stage.hitArea = this.app.screen;
    stage.on('pointertapcapture',e=>{
      if(this.dragging || e.button===2)return;
      const u=this.pickUnit(e.global.x,e.global.y);
      if(u){e.stopPropagation();this.cb.onClick(u.prov,u.id);}
    });
    stage.on('pointerdown', e => { this.pressed = true; this.dragging = false; this.last = { x: e.global.x, y: e.global.y }; this.downAt = { ...this.last }; });
    stage.on('globalpointermove', e => {
      if (!this.pressed) return;
      const dx = e.global.x - this.last.x, dy = e.global.y - this.last.y;
      if (!this.dragging && Math.hypot(e.global.x - this.downAt.x, e.global.y - this.downAt.y) > (e.pointerType==='touch'?10:6)) this.dragging = true;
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
  private deferred=false;
  private combatTurn=-1;
  private previousBattles:string[]=[];
  private battles:string[]=[];
  private noteBattle(g:GameState,location?:string){
    if(g.turn!==this.combatTurn){
      this.previousBattles=g.turn===this.combatTurn+1?this.battles:[];
      this.combatTurn=g.turn;
      this.battles=[];
    }
    if(location)this.battles.push(location);
  }
  private listen(g:GameState){
    this.noteBattle(g);
    let nearest=P.berlin, dist=Infinity;
    for(const p of MAP.provinces){
      const d=(p.x-this.cx)**2+(p.y-this.cy)**2;
      if(d<dist){dist=d;nearest=p}
    }
    const winter=isWinter(g)&&(inWinterZone(nearest.id)||nearest.lat>52);
    const sea=nearest.coastal||nearest.kind==='sea';
    const activity=this.battles.length?this.battles:this.previousBattles;
    const near=activity.filter(id=>this.visible(P[id].x,P[id].y)).length;
    const capital=P[NATION_BY_ID[g.player]?.capital??''];
    const threatened=capital?.adj.some(id=>atWar(g,g.player,ctrl(g,id)??''));
    audio.score.mix((threatened?.55:0)+activity.length*.035+near*.13);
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
    for(const q of this.bounds)q.g.visible=q.l<=this.cx+hw&&q.r>=this.cx-hw&&q.t<=this.cy+hh&&q.b>=this.cy-hh;
    for(const [s,kind] of this.marks)s.visible=(kind!=='P'||s.tint===0xffffff)&&this.visible(s.x,s.y);
    this.atlas.updateTiles(this.cx,this.cy,hw,hh,this.zoom);
    this.atlas.front.alpha=.83+.17*Math.sin(this.selectPulse*3);
    this.world.scale.set(this.zoom);
    this.world.position.set(this.app.screen.width / 2 - this.cx * this.zoom, this.app.screen.height / 2 - this.cy * this.zoom);
    this.ocean.tilePosition.x += dt * 0.004; this.ocean.tilePosition.y += dt * 0.002;
    this.vignette.width = this.app.screen.width; this.vignette.height = this.app.screen.height;
    // zoom-dependent detail
    const z = this.zoom;
    this.L.seaLabels.alpha = z < 0.45 ? 0 : Math.min(1, (z - 0.45) * 4);
    this.L.cities.alpha = z < 0.42 ? 0 : Math.min(1, (z - 0.42) * 4);
    for(const line of this.L.labels.children)line.visible=Math.abs(line.x-this.cx)<hw+420&&Math.abs(line.y-this.cy)<hh+420;
    this.L.labels.alpha=Math.max(0,Math.min(.93,(1.22-z)*1.6));
    if(this.L.land.alpha===1 && this.atlas.children[0].visible){
      this.L.land.alpha=.69;
      for(const gr of this.provG.values())gr.blendMode='multiply';
    }
    this.L.labels.visible=this.L.labels.alpha>.01;
    this.L.terrain.alpha = z < 0.35 ? 0.5 : 1;
    const us = .79;
    const full = z >= 0.75;
    for (const s of this.unitSprites.values()) { s.visible=this.visible(s.x,s.y); if(s.visible){s.scale.set(s.cat==="naval"?.73:us); s.setDetail(full);s.motion(this.selectPulse);} }
    for (const c of this.cityNodes) {c.visible=this.visible(c.x,c.y); c.scale.set(us*.9);}
    this.layoutLabels(us*.9);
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

  private ownership='';
  private diplomacy='';
  syncAll(g: GameState) {
    this.g = g;
    if (!this.ready) return;
    this.wrecks=this.wrecks.filter(({mark,turn})=>{
      mark.alpha=1-(g.turn-turn)/3;
      if(mark.alpha>0)return true;
      mark.destroy();
      return false;
    });
    this.deferred=false;
    this.atlas.winter(g);
    const ownership=LAND.map(id=>g.provinces[id].ctrl+'/'+g.provinces[id].owner).join(',');
    const diplomacy=g.wars.join(',');
    if(this.ownership!==ownership){
      this.drawOwnership(g);
      this.drawLabels(g);
    }
    if(this.ownership!==ownership||this.diplomacy!==diplomacy)this.drawBorders(g);
    this.ownership=ownership;
    this.diplomacy=diplomacy;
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
    b.clear(); nb.clear();this.atlas.front.clear();
    for (const [a, c, pts] of MAP.edges) {
      const ca = g.provinces[a].ctrl, cc = g.provinces[c].ctrl;
      if (ca !== cc) {
        const war=ca&&cc&&atWar(g,ca,cc);
        if(war)this.atlas.ribbon(pts);
        nb.poly(pts,false).stroke({color:war?0xec5332:nationColor(ca),width:war?10:7,alpha:.35});
        nb.poly(pts, false).stroke({ color: 0x1c160c, width: war?5.7:3.1, alpha: 0.75, join: 'round', cap: 'round' });
        nb.poly(pts, false).stroke({ color: 0xffefbc, width: .95, alpha: war?0:.64 });
      } else b.poly(pts, false).stroke({ color: 0x1a1408, width: 0.78, alpha: 0.26 });
    }
  }

  private drawLabels(g: GameState) {
    this.L.labels.removeChildren().forEach(c => c.destroy({children:true}));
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
      let xx=0,xy=0,yy=0;
      for(const id of comp.ids){
        const x=P[id].x-comp.x,y=P[id].y-comp.y;
        xx+=x*x;xy+=x*y;yy+=y*y;
      }
      const line=new Container();
      line.rotation=Math.max(-.84,Math.min(.84,Math.atan2(2*xy,xx-yy)/2));
      line.position.set(comp.x,comp.y);
      const letters=Array.from(def.name[this.lang].toUpperCase());
      const font=Math.min(size,Math.sqrt(areaPx)*.88/letters.length);
      for(const [i,letter] of letters.entries()){
        if(letter===' ')continue;
        const u=(i+.5)/letters.length-.5;
        const t=new Text({text:letter,style:{fontFamily:'Oswald',fontSize:font,fontWeight:'600',fill:darken(def.color,.35),stroke:{color:0xffefc8,width:font*.045}}});
        t.anchor.set(.5);t.resolution=2;
        t.position.set(u*letters.length*font,font*(u*u*1.55-.18));
        t.rotation=Math.atan(3.1*u/letters.length);
        line.addChild(t);
      }
      this.L.labels.addChild(line);
    }
  }

  /** Towns: painted landmarks / regional skylines when the art pack has them, code-drawn otherwise. */
  private labelHomes=new WeakMap<Text,number>();
  private labelZoom=-1;
  private layoutLabels(scale:number){
    if(Math.abs(this.labelZoom-this.zoom)<.025)return;
    this.labelZoom=this.zoom;
    // A label only competes with the labels and unit anchors in its grid cells.
    const cells = new Map<number, number[][]>();
    const occupy = (left:number, right:number, top:number, bottom:number, force=false) => {
      const keys:number[]=[];
      for(let row=Math.floor(top/96);row<=Math.floor(bottom/96);row++){
        for(let col=Math.floor(left/96);col<=Math.floor(right/96);col++){
          const key=row*128+col;
          keys.push(key);
          if(force)continue;
          for(const [l,r,t,b] of cells.get(key)??[]){
            if(right>l&&left<r&&bottom>t&&top<b)return false;
          }
        }
      }
      const box=[left,right,top,bottom];
      for(const key of keys){
        const group=cells.get(key);
        if(group)group.push(box);
        else cells.set(key,[box]);
      }
      return true;
    };
    for(const s of this.unitSprites.values()){
      occupy(s.x-25*scale,s.x+25*scale,s.y-29*scale,s.y+22*scale,true);
    }
    for(const t of this.cityLabels){
      const small=t.label==='province';
      if(small&&this.zoom<=1.25){t.visible=false;continue}
      if(!this.labelHomes.has(t))this.labelHomes.set(t,t.y);
      t.y=this.labelHomes.get(t)!;
      const x=t.parent!.x,w=t.width*scale*.5+3,h=t.height*scale+3;
      const fits=()=>{
        const y=t.parent!.y+t.y*scale;
        return occupy(x-w,x+w,y-h,y);
      };
      t.visible=fits();
      if(!t.visible&&!small){
        t.y-=15;
        t.visible=fits();
      }
    }
  }
  private buildCities() {
    this.labelZoom=-1;
    for (const n of this.cityNodes) n.destroy({ children: true });
    this.cityNodes = []; this.cityLabels = [];
    type Kind = 'capital' | 'city' | 'industry' | 'port';
    for (const id of LAND) {
      const p = P[id];
      if(p.region!==id)continue;
      const big = p.city || p.capital;
      const ind = (p.ind ?? 0) >= 3;
      if(!big&&!ind){
        const t=new Text({text:p.name,style:{fontFamily:'Be Vietnam Pro',fontSize:10,fill:0xfff4de,stroke:{color:0x392f26,width:2.4}}});
        t.label='province';t.anchor.set(.5,1);t.resolution=2;t.y=-19;
        const node=new Container();node.position.set(p.x,p.y);node.addChild(t);
        this.L.cities.addChild(node);this.cityNodes.push(node);this.cityLabels.push(t);
        continue;
      }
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
        this.cityLabels.unshift(t);
        node.addChild(t);
      }
      this.cityNodes.push(node);
      this.L.cities.addChild(node);
    }
  }

  /** New painted textures arrived: rebuild towns and redraw unit figures in place. */
  private refreshTerrain() {
    if (this.destroyed) return;
    for(const [sprite,kind,w] of this.marks){
      const tex=this.art.image('terrain',kind);
      if(!tex)continue;
      sprite.visible=true;
      sprite.texture=tex;
      sprite.scale.set(w/tex.width);
      sprite.tint=0xffffff;
      sprite.alpha=kind==='P'?.22:.56;
    }

  }

  syncUnits(g: GameState) {
    const alive = new Set<number>();

    this.labelZoom=-1;
    const units=Object.values(g.units);
    const enemies = new Map<string, typeof units>();
    for (const nation of new Set(units.map(u=>u.nation))) {
      const hostile = new Set(Object.keys(g.nations).filter(n=>atWar(g,nation,n)));
      enemies.set(nation,units.filter(u=>hostile.has(u.nation)));
    }
    for (const u of Object.values(g.units)) {
      alive.add(u.id);
      let s = this.unitSprites.get(u.id);
      if (!s) { s = new UnitSprite(u, this.art); this.unitSprites.set(u.id, s); this.L.units.addChild(s); }
      else s.draw(u);
      const pos = this.unitPos(g, u.id);
      s.position.set(pos.x,pos.y);
      s.setPressure(encirclement(g,u).penalty);
      let nearest=Infinity,dx=1;
      for(const enemy of enemies.get(u.nation)??[]){
        const p=P[enemy.prov];
        if(!p)continue;
        const d=(p.x-s.x)**2+(p.y-s.y)**2;
        if(d<nearest){nearest=d;dx=p.x-s.x}
      }
      s.face(dx);
      s.setDone(u.nation === g.player && (u.acted || u.moved >= 99));
    }
    for (const [id, s] of this.unitSprites) if (!alive.has(id)) { s.destroy(); this.unitSprites.delete(id); }
    this.labelZoom=-1;
    this.sortUnits();
  }
  private sortUnits() { this.L.units.children.sort((a, b) => a.y - b.y); }

  private unitPos(g: GameState, id: number, provOverride?: string) {
    const u = g.units[id];
    const prov = provOverride ?? u?.prov;
    const p = P[prov!];
    if (!u || !p) return { x: p?.x ?? 0, y: p?.y ?? 0 };
    return {x:p.x,y:p.y+4};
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
    this.routes=moves;
    this.costs.visible=true;
    this.guide.clear();
    this.costs.removeChildren().forEach(c=>c.destroy());
    const h = this.L.highlight;
    h.clear();
    if (moves) for (const o of moves.values()) {
      const col = o.mode === 'march' ? (o.capture ? 0x9df27a : 0x6fe07a) : 0x6fb6ff;
      const p=P[o.prov];
      const cost=new Text({text:String(o.path.length-1),style:{fontFamily:'Oswald',fontWeight:'600',fontSize:15,fill:0xfff6cb,stroke:{color:0x14281f,width:3}}});
      cost.resolution=2; cost.anchor.set(.5);cost.position.set(p.x,p.y+19);
      this.costs.addChild(cost);
      const strong = o.mode === 'march';
      for (const poly of P[o.prov].poly) h.poly(poly[0]).fill({ color: col, alpha: strong ? (o.capture ? 0.38 : 0.26) : 0.1 }).stroke({ color: col, width: strong ? 1.6 : 1.1, alpha: strong ? 0.9 : 0.55 });
    }
    for (const t of targets) for (const poly of P[t].poly) h.poly(poly[0]).fill({ color: 0xff4a3a, alpha: 0.33 }).stroke({ color: 0xff6a5a, width: 2.4, alpha: 1 });
    for (const d of deploy) for (const poly of P[d].poly) h.poly(poly[0]).fill({ color: 0xffd84a, alpha: 0.3 }).stroke({ color: 0xffd84a, width: 1.8, alpha: 1 });
  }
  private drawHover(id: string) {
    const route=this.routes?.get(id);
    const line=this.guide.clear();
    if(route){
      const coords=route.path.flatMap(key=>[P[key].x,P[key].y]);
      line.poly(coords,false).stroke({width:6,color:0x1f241d,alpha:.9,cap:'round'});
      line.poly(coords,false).stroke({width:3,color:0xffe797,cap:'round'});
      for(let i=1;i<route.path.length;i++){
        const a=P[route.path[i-1]],b=P[route.path[i]];
        const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
        const dx=(b.x-a.x)/68,dy=(b.y-a.y)/68;
        line.poly([x+9*dx,y+9*dy,x-5*dx-6*dy,y-5*dy+6*dx,x-5*dx+6*dy,y-5*dy-6*dx]).fill(0xffea9b).stroke({width:1.4,color:0x302314});
        line.circle(b.x,b.y,5).fill(0xffea9b).stroke({width:2,color:0x302314});
      }
    }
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

  flushDeferred(g:GameState) {
    if(this.deferred)this.syncAll(g);
  }

  /** Animate effects. Consecutive moves run in parallel; `quick` resolves everything instantly. */
  async play(fx: Fx[], g: GameState, quick = false) {
    this.g = g;
    this.guide.clear();
    this.costs.visible=false;
    this.L.highlight.clear();
    this.routes=null;
    // Consecutive unseen nations mutate the same campaign state. Reconcile their
    // sprites once, immediately before the next visible replay or turn sync.
    if (quick) {
      for (const f of fx) {
        if (f.type === 'combat') this.noteBattle(g,f.to);
        if (f.type === 'capitulate') audio.sfx('capitulate');
      }
      this.deferred = true;
      return;
    }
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
    if(fx.at(-1)?.type!=='sync')this.syncAll(g);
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
        let lastTrail=-1;
        await this.tween(d, k => {
          const seg = Math.min(pts.length - 2, Math.floor(k * (pts.length - 1)));
          const local = k * (pts.length - 1) - seg;
          const a = pts[Math.max(0, seg)], b = pts[Math.min(pts.length - 1, seg + 1)];
          s.face(b.x-a.x);
          if(d){
            s.tilt(-.075*Math.sin(Math.PI*k));
            if(k-lastTrail>.12&&engine!=='march'&&s.cat!=='air'){
              this.wake(s.x,s.y,s.cat==='naval',isWinter(g)&&inWinterZone(f.path[0]));
              lastTrail=k;
            }
          }
          const e = ease(local);
          s.position.set(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e);
          moving.forEach(h=>h.follow(this.soundAt(s),s.cat==='air'?k:undefined));
        });
        s.tilt(0); moving.forEach(h=>h.stop());
        break;
      }
      case 'capture': {
        const p = P[f.prov];
        this.ownership="";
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
        this.noteBattle(g,f.to);
        const show = this.visible(to.x, to.y) || this.visible(from.x, from.y);
        if (!show || this.speed >= 4 && (g.units[f.att]?.nation??this.unitSprites.get(f.att)?.nation)!==g.player) { this.refreshUnit(g, f.att); this.refreshUnit(g, f.def); return; }
        const as = this.unitSprites.get(f.att);
        const a = as ? { x: as.x, y: as.y } : { x: from.x, y: from.y };
        const tgt = this.unitSprites.get(f.def);
        const b = tgt ? { x: tgt.x, y: tgt.y } : { x: to.x, y: to.y };
        as?.face(b.x-a.x);
        tgt?.face(a.x-b.x);
        const actor=g.units[f.att];
        const playerAction=(actor?.nation??as?.nation)===g.player;
        const foot=['inf','para','mtn'].includes(actor?.cls??as?.unitClass??'');
        const duration=(ms:number)=>playerAction?Math.max(ms*.8,this.dur(ms)):this.dur(ms);
        if(as)await this.tween(duration(260),k=>as.attackPose(k,!!foot));
        if(f.kind==='land'||f.kind==='ranged'||f.kind==='naval')this.firing(as,a,b,f.kind==='land');
        if (f.kind === 'air' || f.kind === 'bomb') {
          const aircraft=g.units[f.att];
          if(as)as.showAircraft(false);
          const flight=audio.play(aircraft?motor(aircraft):'fighter',this.soundAt(a));
          if(aircraft?.equip.startsWith('ju87'))audio.play('siren',this.soundAt(a));
          audio.play(f.kind==='bomb'?'bomb':'dive',this.soundAt(b));
          const tex=aircraft&&this.art.unitImage(aircraft);
          const plane=tex?new Sprite(tex):new Graphics();
          if(plane instanceof Graphics){
          plane.poly([0, -9, 2, -2, 11, 1, 11, 3, 2, 2, 1, 8, 4, 10, -4, 10, -1, 8, -2, 2, -11, 3, -11, 1, -2, -2]).fill({ color: 0x1b1b1b }).stroke({ color: 0xffffff, width: 0.8, alpha: 0.6 });
          plane.rotation = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
          plane.scale.set(1.3);
          }else{
            plane.anchor.set(.5);
            plane.scale.set((b.x<a.x?-1:1)*74/plane.texture.width,74/plane.texture.width);
          }
          this.L.fx.addChild(plane);
          await this.tween(duration(420), k => { plane.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 30); flight.follow(this.soundAt(plane),k*.5); });
          if(plane instanceof Sprite)plane.scale.x*=-1;
          else plane.rotation+=Math.PI;
          if (f.intercept) { this.sheet('flak',b.x,b.y-20,48); audio.play('flak',this.soundAt(b)); audio.play('strafe',this.soundAt(plane)); this.burst(b.x, b.y - 20, 0xffd060, 6, 10); }
          if(f.kind==='bomb'){
            const bomb=new Graphics().ellipse(0,0,2.7,6).fill(0x302f26).stroke({color:0xffda8d,width:1});
            this.L.fx.addChild(bomb);
            await this.tween(duration(195),k=>bomb.position.set(b.x,b.y-40*(1-k*k)),()=>bomb.destroy());
            if(!this.sheet('bomb',b.x,b.y,88))this.explosion(b.x,b.y,1.1);
            for(const dir of [-1,1])void this.tween(dir<0?108:215,()=>{},()=>this.explosion(b.x+dir*22,b.y+dir*7,.72));
          }
          audio.play(f.kind==='bomb'?'large':'strafe',this.soundAt(b));
          if(f.kind==='bomb')for(const delay of [108,215])audio.play('impact',{...this.soundAt(b),delay});
          if(f.kind==='air')this.explosion(b.x, b.y, 1.1);
          await this.tween(duration(300), k => { plane.position.set(b.x + (a.x - b.x) * k, b.y + (a.y - b.y) * k - Math.sin(k * Math.PI) * 30); flight.follow(this.soundAt(plane),.5+k*.5); plane.alpha = 1 - k * 0.6; }, () => plane.destroy());
          flight.stop();
          if(as)as.showAircraft(true);
        } else if (f.kind === 'ranged' || f.kind === 'naval') {
          const shot=g.units[f.att]?volley(g.units[f.att]):f.kind==='naval'?'cannon':'artillery';
          audio.play(shot,this.soundAt(a));
          if(f.kind==='ranged')audio.play('whistle',this.soundAt(b));
          this.burst(a.x, a.y, 0xffe08a, 5, 6);
          if(as)void this.tween(duration(340),k=>as.attackPose(1+k,false));
          const shell = new Graphics(); shell.circle(0, 0, 3).fill({ color: 0xfff2b0 });
          this.L.fx.addChild(shell);
          await this.tween(duration(380), k => { shell.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 50); }, () => shell.destroy());
          audio.play(shot==='torpedo'?'underwater':f.kind==='naval'?'splash':'impact',this.soundAt(b));
          if(f.kind==='naval')this.splash(b.x+12,b.y);
          this.explosion(b.x, b.y, 1.2);
        } else {
          audio.play(volley(g.units[f.att]),this.soundAt(a));
          const armour=/tank|^td$/.test(g.units[f.def]?.cls??'');
          audio.play(armour?(f.dmgDef>20?'penetrate':f.dmgDef<5?'ricochet':'clang'):'small',{...this.soundAt(b),delay:85});
          if(as)await this.tween(duration(350),k=>as.attackPose(1+k,!!foot));
          this.burst(a.x + (b.x - a.x) * 0.3, a.y + (b.y - a.y) * 0.3, 0xffe08a, 6, 8);
          this.explosion(b.x, b.y, 0.9);
          if (f.dmgAtt > 0) this.explosion(a.x, a.y, 0.5);
        }
        if(as)await this.tween(duration(210),k=>as.attackPose(2+k,!!foot),()=>as.rest());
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
        if(s.cat==='land')this.wreck(s.x,s.y,g.turn);
        else if(s.cat==='naval')this.splash(s.x,s.y);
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

  private wrecks:{mark:Graphics;turn:number}[]=[];
  private wreck(x:number,y:number,turn:number){
    const mark=new Graphics();
    mark.ellipse(x,y,19,7).fill({color:0x291f19,alpha:.55});
    mark.poly([x-14,y,x-8,y-7,x+4,y-6,x+13,y+1,x+8,y+4,x-11,y+3]).fill(0x362924);
    mark.moveTo(x-8,y-6).lineTo(x-2,y-5).lineTo(x+2,y-3).stroke({color:0xcc6733,width:1.8});
    this.L.units.addChildAt(mark,0);
    this.wrecks.push({mark,turn});
    if(this.sheet('smoke',x,y,94)){
      for(const ms of [260,510,760,1010])void this.tween(ms,()=>{},()=>this.sheet('smoke',x+ms*.008,y-ms*.036,92+ms*.025));
      return;
    }
    for(let i=0;i<7;i++){
      const smoke=new Graphics().circle(0,0,5+i*.8).fill(0x2d2927);
      this.L.fx.addChild(smoke);
      void this.tween(1750,k=>{
        const t=Math.max(0,k*1.6-i*.095);
        smoke.position.set(x+15*t+4*Math.sin(t*8+i),y-t*60);
        smoke.alpha=t>0?.58*Math.max(0,1-t):0;
        smoke.scale.set(.45+t*1.35);
      },()=>smoke.destroy());
    }
  }
  private strips=new Map<string,Texture[]>();
  private sheet(id:string,x:number,y:number,size:number,direction=1){
    const tex=this.art.image('fx',id);
    if(!tex||tex.width!==tex.height*8)return false;
    const w=tex.width/8;
    let strip=this.strips.get(id);
    if(!strip){
      strip=Array.from({length:8},(_,i)=>new Texture({source:tex.source,frame:new Rectangle(i*w,0,w,tex.height)}));
      this.strips.set(id,strip);
    }
    const frames=strip;
    const sprite=new Sprite(frames[0]);
    sprite.anchor.set(id==='muzzle'?92/256:.5,id==='splash'?177/256:id==='bomb'?144/256:.5);
    sprite.label='effect-'+id;
    sprite.position.set(x,y);
    sprite.scale.set(direction*size/w,size/w);
    this.L.fx.addChild(sprite);
    void this.tween(445,k=>{sprite.texture=frames[Math.min(7,Math.floor(k*8))]},()=>{
      sprite.destroy();

    });
    return true;
  }
  private wake(x:number,y:number,water:boolean,snow:boolean){
    const puff=new Graphics();
    if(water)puff.ellipse(0,0,9,3).stroke({color:0xdff8ff,width:1.8});
    else puff.circle(0,0,4).circle(-4,-2,3).fill(snow?0xf0faff:0xc6a16a);
    puff.position.set(x,y+8);
    this.L.fx.addChild(puff);
    void this.tween(440,k=>{
      puff.scale.set(.6+k*1.6);
      puff.alpha=.66*(1-k);
      if(!water)puff.y=y+8-k*12;
    },()=>puff.destroy());
  }
  private firing(sprite:UnitSprite|undefined,a:{x:number;y:number},b:{x:number;y:number},tracers:boolean){
    const dir=b.x<a.x?-1:1, x=a.x+dir*21, y=a.y-5;
    if(!this.sheet('muzzle',x,y,54,dir)){
      const fire=new Graphics().poly([0,-3,9,-7,7,-2,24,0,8,2,12,8,0,3]).fill(0xffce50)
        .poly([0,-2,13,0,0,2]).fill(0xfffee7);
      fire.position.set(x,y);
      fire.scale.x=dir;
      fire.blendMode='add';
      this.L.fx.addChild(fire);
      void this.tween(135,k=>{fire.alpha=1-k},()=>fire.destroy());
    }

    if(tracers)for(let i=0;i<3;i++){
      const line=new Graphics().moveTo(0,0).lineTo((b.x-x)*.23,(b.y-y)*.23).stroke({color:0xffdf80,width:1.7});
      this.L.fx.addChild(line);
      void this.tween(225,k=>{
        const t=k*1.6-i*.26;
        line.visible=t>=0&&t<=.8;
        line.position.set(x+(b.x-x)*t,y+(b.y-y)*t+i*3);
      },()=>line.destroy());
    }
  }
  private splash(x:number,y:number){
    if(this.sheet('splash',x,y,91))return;
    for(let i=-2;i<=2;i++){
      const drop=new Graphics().ellipse(0,0,3,12).fill(0xc4efff);
      drop.rotation=i*.21;
      this.L.fx.addChild(drop);
      void this.tween(510,k=>{
        drop.position.set(x+i*10*k,y-(39-6*Math.abs(i))*Math.sin(Math.PI*k));
        drop.alpha=1-k;
      },()=>drop.destroy());
    }
  }

  private explosion(x: number, y: number, size = 1) {
    if(this.sheet('explosion',x,y,78*size))return;
    this.sheet('smoke',x,y-14,58*size);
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
