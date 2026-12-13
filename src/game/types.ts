// Core type definitions shared by data, rules, renderer and UI.

export type Lang = 'vi' | 'en';
export interface LText { en: string; vi: string }

export type NationId = string;
export type ProvinceId = string;
export type Terrain = 'P' | 'F' | 'H' | 'M' | 'D' | 'S' | 'U';
export type Faction = 'axis' | 'allies' | 'comintern' | 'neutral';

export type UnitClass =
  // land
  | 'inf' | 'mtn' | 'para' | 'cav' | 'mot' | 'mech'
  | 'ltank' | 'mtank' | 'htank' | 'td' | 'art' | 'rocket' | 'aa'
  // air
  | 'fighter' | 'tac' | 'med' | 'strat'
  // naval
  | 'dd' | 'ss' | 'cl' | 'ca' | 'bb' | 'cv';

export type Category = 'land' | 'air' | 'naval';

export interface ProvinceDef {
  region?: string;
  id: ProvinceId;
  name: string;
  modern?: string;
  kind: 'land' | 'sea';
  x: number; y: number;
  lat: number; lon: number;
  area: number;
  poly: number[][][]; // polygons -> rings -> flat [x0,y0,x1,y1,...]
  adj: ProvinceId[];
  // land only
  owner?: NationId;
  terrain?: Terrain;
  capital?: boolean; city?: boolean; port?: boolean; naval?: boolean;
  oil?: boolean; res?: boolean; ind?: number; fort?: number; coastal?: boolean;
}

export interface MapData {
  rivers?: [string,number,number[]][];
  lakes?: [string,number,number[]][];
  meta: { name: string; width: number; height: number; kmPerPx: number; sources: string[] };
  provinces: ProvinceDef[];
  neutral: number[][][];
  edges: [string, string, number[]][];
}

export interface EquipSpecs {
  crew?: number;
  weight?: string;      // e.g. "22.3 t"
  armor?: string;       // e.g. "30 mm front"
  gun?: string;         // main armament
  speed?: string;       // e.g. "40 km/h", "31 kn"
  range?: string;
  engine?: string;
  produced?: string;    // number built
  displacement?: string;
  bombs?: string;
  strength?: string;    // division establishment
}

export interface Equipment {
  id: string;
  cls: UnitClass;
  name: string;
  nations: NationId[];  // who can build it
  from: string;         // 'YYYY-MM' first available (service entry)
  until?: string;       // 'YYYY-MM' no longer buildable
  cost: number;
  soft: number;         // attack vs soft targets
  hard: number;         // attack vs armoured targets
  def: number;          // defence
  armor: number;        // effective frontal armour, mm
  pen: number;          // penetration of main anti-tank weapon at ~500 m, mm
  air?: number;         // air-to-air
  aa?: number;          // anti-air from ground/ship
  sea?: number;         // anti-ship attack
  move?: number;        // provinces per turn (overrides class default)
  range?: number;       // strike range in provinces (air/art/naval)
  specs: EquipSpecs;
  info: LText;
}

export type TraitId =
  | 'blitz' | 'desert' | 'defender' | 'siege' | 'winter' | 'mountain' | 'inspiring'
  | 'logistician' | 'airpower' | 'admiral' | 'ace' | 'tank_ace' | 'sniper' | 'stuka' | 'airborne'
  | 'submariner' | 'partisan' | 'cavalry' | 'artillerist' | 'commando';

export interface GeneralDef {
  id: string;
  name: string;
  nation: NationId;
  kind: 'general' | 'admiral' | 'air' | 'hero';
  rank: number;          // 1..5 stars
  atk: number; def: number; mob: number; log: number; // 0..5
  traits: TraitId[];
  from: string;          // 'YYYY-MM' available
  until?: string;        // 'YYYY-MM-DD' leaves service (death, capture, dismissal)
  forClasses?: UnitClass[]; // heroes: unit classes they can join
  born?: string; died?: string;
  bio: LText;
}

export interface NationDef {
  id: NationId;
  name: LText;
  adjective?: LText;
  color: number;
  faction: Faction;
  capital: ProvinceId;
  leader?: string;
  playable: boolean;
  difficulty?: 1 | 2 | 3 | 4 | 5;
  startFunds: number;
  incomeBonus?: number;     // flat income per turn from off-map economy (USA)
  traits: { id: string; name: LText; desc: LText }[];
  flag: FlagDef;
  hostFor?: NationId;       // exile government hosted by this nation's territory
  blurb: LText;
}

export type FlagDef =
  | { type: 'hstripes'; colors: string[]; emblem?: Emblem }
  | { type: 'vstripes'; colors: string[]; emblem?: Emblem }
  | { type: 'nordic'; bg: string; cross: string; inner?: string }
  | { type: 'custom'; id: string };
export type Emblem = { kind: 'star' | 'circle' | 'cross' | 'crescent' | 'disc'; color: string; color2?: string };

// ----- runtime state -----

export interface Unit {
  id: number;
  nation: NationId;
  equip: string;
  cls: UnitClass;
  name: string;
  prov: ProvinceId;
  str: number;      // 0..100
  org: number;      // 0..100
  xp: number;       // 0..100 (levels every 20)
  general?: string;
  hero?: string;
  moved: number;    // movement points spent this turn
  acted: boolean;   // has attacked / used its action
  strategic?: boolean;
  entrench: number; // 0..3
  outOfSupply?: number; // turns without supply
  ic?: number;          // interceptions flown this turn (fighters)
}

export interface ProvState {
  owner: NationId | null;      // legal owner (core)
  ctrl: NationId | null;       // who controls it now
  fort: number;
  dmg: number;                 // infrastructure damage 0..1 from bombing
}

export interface LogEntry { turn: number; date: string; text: LText; kind: 'combat' | 'event' | 'info' | 'capture' | 'war' }

export interface NationState {
  id: NationId;
  alive: boolean;
  exile: boolean;
  faction: Faction;
  funds: number;
  income: number;
  capital: ProvinceId | null;
  surrendered?: string;     // date
  ai: boolean;
  generalsUsed: string[];
  casualties: number;
  kills: number;
  capitulateAt: number;     // fraction of core provinces lost to force capitulation
}

export interface PendingChoice {
  eventId: string;
}

export interface GameState {
  version: number;
  scenario: string;
  turn: number;
  date: string;            // ISO yyyy-mm-dd
  player: NationId;
  historical: boolean;
  difficulty: number;
  provinces: Record<ProvinceId, ProvState>;
  units: Record<number, Unit>;
  nextUnitId: number;
  nations: Record<NationId, NationState>;
  wars: string[];          // 'A|B' sorted pair
  firedEvents: string[];
  pendingEvents: string[]; // events waiting for the player to read
  log: LogEntry[];
  gameOver?: { winner: Faction | NationId; reason: LText };
  commandXP?: Record<string,number>;
  stats: { battles: number };
}
