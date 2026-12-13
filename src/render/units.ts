import { Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import type { Unit } from '../game/types';
import { CLASSES } from '../data/classes';
import { NATION_BY_ID } from '../data/nations';
import { type ArtFactory, shade, ART_ANCHOR } from './art';

type AnchoredTexture = Texture & { ox?: number; oy?: number };

/**
 * A unit on the map: an illustrated figure (tank, soldiers, gun, aircraft or ship) in national colours,
 * standing on a coloured base with the national flag, a strength plate, experience chevrons and
 * the portraits of its commander and hero.
 */
export class UnitSprite extends Container {
  unitId: number;
  nation: string;
  unitClass: Unit["cls"];
  cat: 'land' | 'air' | 'naval';
  selected = false;
  private squad=new Graphics();
  private pressure=new Graphics();
  private posing=false;
  private cloth=0x63644a;
  private ring = new Graphics();
  private base = new Graphics();
  private detail=new Graphics();
  private direction=1;
  private home=0;
  private armour=false;
  private figure = new Sprite();
  private flag = new Sprite();
  private plate = new Graphics();
  private txt: Text;
  private marks = new Graphics();
  private medals = new Container();

  constructor(u: Unit, private art: ArtFactory) {
    super();
    this.unitId = u.id;
    this.unitClass=u.cls;this.nation=u.nation;
    this.cat = CLASSES[u.cls].cat;
    this.txt = new Text({ text: '', style: { fontFamily: 'Oswald, sans-serif', fontSize: 9.5, fill: 0xffffff, fontWeight: '600' } });
    this.txt.anchor.set(0.5);
    this.txt.resolution = 3;
    this.addChild(this.ring, this.base, this.flag, this.figure, this.detail, this.plate, this.txt, this.marks, this.medals,this.squad,this.pressure);
    this.eventMode = 'none';
    this.draw(u);
  }

  refreshFigure(u: Unit) {
    const painted = this.art.unitImage(u);
    if (painted && this.figure.texture !== painted) this.draw(u, true);
  }
  private appearance='';
  draw(u: Unit,force=false) {
    const key=[u.cls,u.equip,u.nation,u.str,u.xp,u.outOfSupply,u.general,u.hero].join('/');
    if(!force&&key===this.appearance)return;
    this.appearance=key;
    this.unitClass=u.cls;this.nation=u.nation;
    this.detail.visible=true;
    const col = NATION_BY_ID[u.nation]?.color ?? 0x777777;
    this.cloth=({GER:0x69776e,ENG:0x958457,SOV:0x887644,USA:0x787a44,FRA:0x626e76} as Record<string,number>)[u.nation]??shade(col,1.2);
    const painted = this.art.unitImage(u);
    const tex = (painted ?? this.art.unit(u.cls, u.nation, this.cat)) as AnchoredTexture;
    this.figure.texture = tex;
    // Shared export models keep their silhouette, with a national colour wash.
    const liveries:Record<string,number>={GER:0xc2cfea,SOV:0xb9df95,ENG:0xffdfad,USA:0xd9dbad,FRA:0xcbebff,ITA:0xffcc94,POL:0xeed293,FIN:0xcdeaff};
    this.figure.tint=painted && /tank|^td$/.test(u.cls) ? liveries[u.nation]??shade(col,1.55) : 0xffffff;
    if (painted) this.figure.anchor.set(0.5, ART_ANCHOR[this.cat]);
    else this.figure.anchor.set(tex.ox ?? 0.5, tex.oy ?? 0.5);
    /** painted canvases are scaled to a fixed width in map units */
    const fit = (w: number) => this.figure.scale.set(w / tex.width);
    const tall = !!painted && u.cls === 'cav';
    this.base.clear(); this.plate.clear(); this.marks.clear(); this.ring.clear();
    this.medals.removeChildren().forEach(c => c.destroy({ children: true }));
    const ft = this.art.flags.get(u.nation);
    this.flag.visible = false;

    let plateY = 15;
    if (this.cat === 'land') {
      // shadow and painted base
      this.base.ellipse(0, 13, 25, 6.5).fill({ color: 0x000000, alpha: 0.35 });
      this.base.ellipse(0, 11, 24, 6.5).fill({ color: shade(col, 0.7) }).stroke({ color: 0x15120c, width: 1.4 });
      this.base.ellipse(0, 10, 22, 5.2).fill({ color: col });
      this.base.ellipse(-4, 8.6, 13, 2).fill({ color: 0xffffff, alpha: 0.18 });
      if (painted) { this.figure.position.set(0, 12); fit(tall ? 52 : 62); }
      else { this.figure.position.set(0, 6); this.figure.scale.set(1.15); }
      if (ft) {
        this.flag.texture = ft; this.flag.visible = true;
        this.flag.width = 13; this.flag.height = 8.6; this.flag.position.set(-26, -22);
        this.base.moveTo(-26, -22).lineTo(-26, 10).stroke({ color: 0x2a2418, width: 1.2 });
      }
      plateY = 19;
    } else if (this.cat === 'air') {
      this.base.ellipse(6, 16, 18, 5).fill({ color: 0x000000, alpha: 0.28 }); // shadow on the ground
      this.base.circle(0, 0, 21).fill({ color: col, alpha: 0.22 }).stroke({ color: shade(col, 1.2), width: 1.2, alpha: 0.7 });
      if (painted) { this.figure.position.set(0, -1); fit(60); }
      else { this.figure.position.set(0, -1); this.figure.scale.set(0.95); }
      plateY = 25;
    } else {
      this.base.ellipse(0, 9, 32, 5).fill({ color: 0xbfe2ff, alpha: 0.25 }); // wake
      this.base.moveTo(28, 8).quadraticCurveTo(36, 10, 40, 6).stroke({ color: 0xffffff, width: 1, alpha: 0.5 });
      if (painted) { this.figure.position.set(0, 9); fit(80); }
      else { this.figure.position.set(0, 4); this.figure.scale.set(1); }
      plateY = 17;
    }

    this.home=this.figure.y;
    this.armour=/tank|^td$|mech/.test(u.cls);
    this.detail.clear();
    if(this.cat==='air'&&u.equip!=='me262'){
      this.detail.ellipse(21,-3,2.6,9).fill({color:0xdaf4ff,alpha:.28}).stroke({color:0xffffff,width:.65});
    }else if(this.cat==='naval'){
      this.detail.moveTo(-49,3).quadraticCurveTo(-24,13,31,7).lineTo(25,11)
        .moveTo(-46,14).lineTo(-21,11).stroke({color:0xc7f4ff,width:1.7});
    }else if(this.armour){
      this.detail.circle(0,0,3.6).circle(-3,2,2.4).fill(0x403e39);
    }
    this.face(this.direction);
    // strength plate
    const s = Math.max(0, Math.min(1, u.str / 100));
    const c = s > 0.66 ? 0x5fd35f : s > 0.33 ? 0xe8c24a : 0xe0553f;
    this.plate.roundRect(-14, plateY - 6, 28, 12, 3).fill({ color: 0x14120e, alpha: 0.88 }).stroke({ color: shade(col, 1.1), width: 1 });
    this.plate.rect(-12, plateY + 3, 24, 1.8).fill({ color: 0x333333 });
    this.plate.rect(-12, plateY + 3, 24 * s, 1.8).fill({ color: c });
    this.txt.text = String(Math.max(0, Math.round(u.str)));
    this.txt.position.set(0, plateY - 1);

    // experience chevrons
    const lv = Math.min(4, Math.floor(u.xp / 20));
    for (let i = 0; i < lv; i++) {
      const cx = 18, cy = plateY - 3 - i * 3.2;
      this.marks.poly([cx - 3, cy + 1.6, cx, cy - 0.6, cx + 3, cy + 1.6, cx + 3, cy + 3, cx, cy + 0.8, cx - 3, cy + 3]).fill({ color: 0xf4c24a }).stroke({ color: 0x3a2a08, width: 0.6 });
    }
    if ((u.outOfSupply ?? 0) > 0) {
      this.marks.circle(-18, plateY, 4).fill({ color: 0xe0553f }).stroke({ color: 0xffffff, width: 1 });
      this.marks.rect(-18.6, plateY - 2.4, 1.2, 3).fill(0xffffff); this.marks.rect(-18.6, plateY + 1.2, 1.2, 1.2).fill(0xffffff);
    }

    // leaders are always visible on the map
    const top = this.cat === 'air' ? -24 : tall ? -31 : -26;
    if (u.general) this.medal(u.general, u.hero ? -10 : 0, top - 2, 13.5, 0xf2c94c);
    if (u.hero) this.medal(u.hero, u.general ? 15 : 0, top + (u.general ? 3 : 0), u.general ? 9.5 : 11.5, 0xd9dde6);
    if (this.selected) this.drawRing();
  }

  private medal(id: string, x: number, y: number, r: number, ring: number) {
    const m = new Container();
    m.position.set(x, y);
    const back = new Graphics();
    back.circle(0, 1.5, r + 2.2).fill({ color: 0x000000, alpha: 0.4 });
    back.circle(0, 0, r + 2).fill({ color: ring }).stroke({ color: 0x3a2a08, width: 1 });
    m.addChild(back);
    const tex = this.art.portrait(id);
    if (tex) {
      const p = new Sprite(tex);
      p.anchor.set(0.5); p.width = r * 2; p.height = r * 2;
      m.addChild(p);
    } else {
      const star = new Graphics();
      const pts: number[] = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.4 : r * 0.85; pts.push(rr * Math.cos(a), rr * Math.sin(a)); }
      star.circle(0, 0, r).fill(0x2a2a22); star.poly(pts).fill(ring);
      m.addChild(star);
    }
    this.medals.addChild(m);
  }

  setSelected(v: boolean) { this.selected = v; this.ring.clear(); if (v) this.drawRing(); }
  private drawRing() {
    if (this.cat === 'land') this.ring.ellipse(0, 11, 30, 10).fill({ color: 0xffe27a, alpha: 0.18 }).stroke({ color: 0xffe27a, width: 2.5 });
    else if (this.cat === 'air') this.ring.circle(0, 0, 26).stroke({ color: 0xffe27a, width: 2.5 });
    else this.ring.ellipse(0, 6, 38, 13).stroke({ color: 0xffe27a, width: 2.5 });
  }
  face(dx:number){
    if(Math.abs(dx)>.1)this.direction=Math.sign(dx);
    this.figure.scale.x=Math.abs(this.figure.scale.x)*this.direction;
    this.detail.scale.x=this.direction;
  }
  setPressure(amount:number){
    const p=this.pressure.clear();
    if(!amount)return;
    for(const y of (amount>=40?[0,6]:[0]))
      p.poly([-26,y+15,-21,y+19,-16,y+15],false).stroke({width:3,color:amount>=40?0xff513a:0xffba50});
  }
  showAircraft(visible:boolean){this.figure.visible=visible;this.detail.visible=visible}
  rest(){
    this.posing=false;
    this.squad.clear();this.figure.visible=true;
    this.figure.x=0;this.figure.y=this.home;this.figure.rotation=0;
  }
  // Three phases: take position, fire, return to the illustrated idle pose.
  attackPose(t:number,foot:boolean){
    this.posing=true;
    const k=Math.min(1,t,3-t);
    const pulse=t>1&&t<2?Math.sin((t-1)*Math.PI):0;
    if(!foot){
      const gun=['rocket','art','aa'].includes(this.unitClass);
      const cavalry=this.unitClass==='cav';
      const roll=this.cat==='naval'?.12:this.cat==='air'?-.24:gun?-.22:cavalry?-.14:-.065;
      this.figure.rotation=this.direction*(roll*k+.09*pulse);
      this.figure.x=this.direction*(k*(cavalry?10:gun?1:4)-pulse*(gun?7:this.cat==='naval'?4:9));
      this.figure.y=this.home-(this.cat==='air'?8*k:cavalry?5*k:0)+pulse*2;
      const g=this.squad.clear();
      g.scale.x=this.direction;
      if(this.armour || gun || cavalry){
        for(let j=0;j<5;j++){
          const progress=(t*.6+j*.2)%1;
          g.circle(-12-progress*16,10-progress*(3+j),1.6+progress*3)
            .fill({color:0xceb382,alpha:(1-progress)*k*.55});
        }
      }else if(this.cat==='naval'){
        for(let j=-1;j<=1;j++){
          const f=Math.max(0,1-Math.abs(t-1.15-j*.14)*5);
          if(f)g.circle(j*12,-5,3+6*f).fill({color:0xffcb6a,alpha:f});
        }
      }
      return;
    }
    this.figure.visible=false;
    const g=this.squad.clear(),coat=this.cloth;
    g.scale.x=this.direction;
    const limb=(x:number,y:number,a:number,b:number,color:number,size:number)=>{
      g.moveTo(x,y).lineTo(a,b).stroke({width:size+1.4,color:0x221c15,cap:'round'});
      g.moveTo(x,y).lineTo(a,b).stroke({width:size,color,cap:'round'});
    };
    for(const i of [-1,1,0]){
      const x=14*i,y=i===0?11:6;
      const bend=k*(i===0?7:3),hip=y-12+bend,shoulder=hip-11;
      const kick=t>=1&&t<2?Math.max(0,Math.sin((t-1)*Math.PI*4+i))*2:0;
      const sx=x+3*k-kick;
      limb(x,hip,x-6-k*2,y,shade(coat,.64),4);
      limb(x,hip,x+5,hip+4,coat,4);limb(x+5,hip+4,x+5,y,shade(coat,.8),4);
      limb(x,hip,sx,shoulder,coat,8);
      g.circle(sx+1,shoulder-6,4).fill(0xd9ac80).stroke({width:1,color:0x231c17});
      g.roundRect(sx-4,shoulder-11,10,6,2.5).fill(shade(coat,.8)).stroke({width:1,color:0x181914});
      limb(sx-4,shoulder-6,sx+6,shoulder-6,coat,1);
      const hand=shoulder+5-6*k;
      limb(sx,shoulder,sx+7,hand,coat,3);
      limb(sx-3,shoulder+3-3*k,sx+14,shoulder+10-11*k,0x785438,2.4);
      limb(sx+12,hand,sx+18,shoulder+12-13*k,0x34302a,1);
      if(kick>1.5)g.poly([sx+18,hand,sx+24,hand-3,sx+22,hand,sx+25,hand+3]).fill(0xffdf78);
    }
  }
  motion(time:number){
    if(this.posing)return;
    const phase=time*2+this.unitId*1.7;
    if(this.cat==='air'){
      this.figure.y=this.home+Math.sin(phase)*1.9;
      this.detail.y=this.figure.y;
      this.detail.alpha=.36+.26*Math.sin(time*38);
    }else if(this.cat==='naval'){
      this.figure.rotation=.035*Math.sin(phase);
      this.figure.y=this.home+.8*Math.cos(phase);
      this.detail.alpha=.4+.24*Math.sin(phase);
      this.detail.x=-this.direction*(1+Math.sin(phase))*2;
    }else if(this.armour){
      const k=(phase%9)/2.4;
      this.detail.visible=k<1;
      this.detail.position.set(-this.direction*(18+9*k),2-18*k);
      this.detail.scale.set(this.direction*(.6+k),.6+k);
      this.detail.alpha=.42*Math.max(0,1-k);
    }
  }
  tilt(amount:number){this.figure.rotation=amount*this.direction}
  recoil(amount:number){this.figure.x=-this.direction*amount}
  /** Keep leaders and flags readable through the overview transition. */
  setDetail(full: boolean) { this.medals.visible=true; this.medals.scale.set(full?1:.81); this.flag.alpha=full?1:.92; }
  setDone(done: boolean) { this.figure.alpha = done ? 0.6 : 1; this.base.alpha = done ? 0.75 : 1; }
}
