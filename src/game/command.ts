import {t} from '../i18n';
import type {GameState,GeneralDef,Unit,UnitClass,Lang,ProvinceDef} from './types';
import {GENERAL_BY_ID} from '../data/generals';
import {CLASSES} from '../data/classes';

export function career(g: GameState, leader: GeneralDef) {
  const xp=g.commandXP?.[leader.id]??0;
  const level=1+Math.floor(xp/30);
  const rank=Math.min(5,leader.rank+Math.floor(xp/60));
  const bonus=(role:'att'|'def')=> 3*rank+2*(level-1)+4*(role==='att'?leader.atk:leader.def);
  return {xp,level,rank,attack:bonus('att'),defense:bonus('def')};
}

export function award(g: GameState,u:Unit,points:number){
  const xp=g.commandXP??={};
  for(const id of [u.general,u.hero]){
    if(!id || !GENERAL_BY_ID[id])continue;
    xp[id]=Math.min(270,(xp[id]??0)+points);
  }
}

// Effect, minimum city industry level.
type Advantage=[number,number];
export const roles:Record<UnitClass,Advantage>={
  inf:[15,0],
  mtn:[25,0],
  para:[15,1],
  cav:[15,0],
  mot:[12,1],
  mech:[15,2],
  ltank:[14,1],
  mtank:[15,2],
  htank:[18,3],
  td:[22,2],
  art:[20,1],
  rocket:[18,2],
  aa:[25,1],
  fighter:[15,1],
  tac:[18,1],
  med:[15,2],
  strat:[20,3],
  dd:[20,0],
  ss:[22,0],
  cl:[18,1],
  ca:[16,1],
  bb:[15,2],
  cv:[15,2],
};
export function perk(cls:UnitClass,lang:Lang){
  const r=roles[cls];
  return '+'+r[0]+'% '+t(`perk_${cls}`,lang);
}
export function requirement(cls:UnitClass,lang:Lang){
  const port=CLASSES[cls].cat==='naval',tier=roles[cls][1];
  return t(port?'portCity':'city',lang)+(tier?' · 🏭 ≥ '+tier:'');
}
export function industry(p:ProvinceDef,damage:number){
  return Math.floor((p.ind??0)*(1-damage)+1e-6);
}
export function advantage(g:GameState,u:Unit,v:Unit,p:ProvinceDef,role:'att'|'def'){
  const attack=role==='att',city=!!(p.city||p.capital),t=p.terrain;
  const target=CLASSES[v.cls],armour=target.cat==='land'&&target.hardness>=.8;
  let active=false;
  switch(u.cls){
    case 'inf': active=!attack&&city;break;
    case 'mtn': active=t==='H'||t==='M';break;
    case 'para': active=attack&&!v.entrench;break;
    case 'cav': active=attack&&t==='P';break;
    case 'mot': active=attack&&u.moved>0;break;
    case 'mech': active=!attack&&!city;break;
    case 'ltank':case 'rocket':active=attack&&target.cat==='land'&&target.hardness<.3;break;
    case 'mtank':active=attack&&(t==='P'||t==='D');break;
    case 'htank':active=!attack&&armour;break;
    case 'td':case 'tac':active=attack&&armour;break;
    case 'art':active=attack&&(g.provinces[p.id].fort>0||v.entrench>0);break;
    case 'aa':case 'cl':active=!attack&&target.cat==='air';break;
    case 'fighter':active=target.cat==='air';break;
    case 'med':active=attack&&city;break;
    case 'strat':active=attack&&city&&!!p.ind;break;
    case 'dd':active=attack&&v.cls==='ss';break;
    case 'ss':active=attack&&(v.cls==='bb'||v.cls==='cv');break;
    case 'ca':active=attack&&v.cls==='cl';break;
    case 'bb':active=attack&&target.cat==='land';break;
    case 'cv':active=attack&&target.cat==='naval';break;
  }
  return active?roles[u.cls][0]:0;
}
