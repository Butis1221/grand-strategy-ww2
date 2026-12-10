import type { Category, LText, UnitClass } from '../game/types';

export interface ClassDef {
  cls: UnitClass;
  cat: Category;
  move: number;       // default provinces per turn
  hardness: number;   // 0 = soft infantry, 1 = fully armoured
  mobile: boolean;    // benefits from Blitzkrieg breakthrough
  name: LText;
  short: LText;
}

export const CLASSES: Record<UnitClass, ClassDef> = {
  inf:    { cls: 'inf', cat: 'land', move: 1, hardness: 0, mobile: false, name: { en: 'Infantry', vi: 'Bộ binh' }, short: { en: 'INF', vi: 'BB' } },
  mtn:    { cls: 'mtn', cat: 'land', move: 1, hardness: 0, mobile: false, name: { en: 'Mountain infantry', vi: 'Bộ binh sơn chiến' }, short: { en: 'MTN', vi: 'SC' } },
  para:   { cls: 'para', cat: 'land', move: 1, hardness: 0, mobile: false, name: { en: 'Airborne', vi: 'Lính dù' }, short: { en: 'ABN', vi: 'DÙ' } },
  cav:    { cls: 'cav', cat: 'land', move: 2, hardness: 0, mobile: true, name: { en: 'Cavalry', vi: 'Kỵ binh' }, short: { en: 'CAV', vi: 'KB' } },
  mot:    { cls: 'mot', cat: 'land', move: 2, hardness: 0.1, mobile: true, name: { en: 'Motorised infantry', vi: 'Bộ binh cơ giới' }, short: { en: 'MOT', vi: 'CG' } },
  mech:   { cls: 'mech', cat: 'land', move: 2, hardness: 0.35, mobile: true, name: { en: 'Mechanised infantry', vi: 'Bộ binh cơ giới hóa' }, short: { en: 'MECH', vi: 'CGH' } },
  ltank:  { cls: 'ltank', cat: 'land', move: 2, hardness: 0.8, mobile: true, name: { en: 'Light tanks', vi: 'Tăng hạng nhẹ' }, short: { en: 'LT', vi: 'TN' } },
  mtank:  { cls: 'mtank', cat: 'land', move: 2, hardness: 0.9, mobile: true, name: { en: 'Medium tanks', vi: 'Tăng hạng trung' }, short: { en: 'MT', vi: 'TT' } },
  htank:  { cls: 'htank', cat: 'land', move: 1, hardness: 0.95, mobile: true, name: { en: 'Heavy tanks', vi: 'Tăng hạng nặng' }, short: { en: 'HT', vi: 'TNg' } },
  td:     { cls: 'td', cat: 'land', move: 2, hardness: 0.85, mobile: true, name: { en: 'Tank destroyers / assault guns', vi: 'Pháo tự hành' }, short: { en: 'TD', vi: 'PTH' } },
  art:    { cls: 'art', cat: 'land', move: 1, hardness: 0.2, mobile: false, name: { en: 'Artillery', vi: 'Pháo binh' }, short: { en: 'ART', vi: 'PB' } },
  rocket: { cls: 'rocket', cat: 'land', move: 1, hardness: 0.2, mobile: false, name: { en: 'Rocket artillery', vi: 'Pháo phản lực' }, short: { en: 'RKT', vi: 'PPL' } },
  aa:     { cls: 'aa', cat: 'land', move: 1, hardness: 0.2, mobile: false, name: { en: 'Anti-air / anti-tank guns', vi: 'Pháo phòng không' }, short: { en: 'AA', vi: 'PK' } },
  fighter:{ cls: 'fighter', cat: 'air', move: 3, hardness: 0, mobile: false, name: { en: 'Fighters', vi: 'Tiêm kích' }, short: { en: 'FTR', vi: 'TK' } },
  tac:    { cls: 'tac', cat: 'air', move: 3, hardness: 0, mobile: false, name: { en: 'Ground-attack aircraft', vi: 'Cường kích' }, short: { en: 'CAS', vi: 'CK' } },
  med:    { cls: 'med', cat: 'air', move: 3, hardness: 0, mobile: false, name: { en: 'Medium bombers', vi: 'Ném bom hạng trung' }, short: { en: 'BMB', vi: 'NB' } },
  strat:  { cls: 'strat', cat: 'air', move: 4, hardness: 0, mobile: false, name: { en: 'Heavy bombers', vi: 'Ném bom chiến lược' }, short: { en: 'HB', vi: 'NBCL' } },
  dd:     { cls: 'dd', cat: 'naval', move: 4, hardness: 0.3, mobile: false, name: { en: 'Destroyers', vi: 'Khu trục hạm' }, short: { en: 'DD', vi: 'KT' } },
  ss:     { cls: 'ss', cat: 'naval', move: 3, hardness: 0.3, mobile: false, name: { en: 'Submarines', vi: 'Tàu ngầm' }, short: { en: 'SS', vi: 'TN' } },
  cl:     { cls: 'cl', cat: 'naval', move: 4, hardness: 0.5, mobile: false, name: { en: 'Light cruisers', vi: 'Tuần dương hạm nhẹ' }, short: { en: 'CL', vi: 'TDN' } },
  ca:     { cls: 'ca', cat: 'naval', move: 4, hardness: 0.6, mobile: false, name: { en: 'Heavy cruisers', vi: 'Tuần dương hạm nặng' }, short: { en: 'CA', vi: 'TDNg' } },
  bb:     { cls: 'bb', cat: 'naval', move: 3, hardness: 0.9, mobile: false, name: { en: 'Battleships', vi: 'Thiết giáp hạm' }, short: { en: 'BB', vi: 'TGH' } },
  cv:     { cls: 'cv', cat: 'naval', move: 3, hardness: 0.6, mobile: false, name: { en: 'Aircraft carriers', vi: 'Tàu sân bay' }, short: { en: 'CV', vi: 'TSB' } },
};

export const catOf = (c: UnitClass): Category => CLASSES[c].cat;
export const isArmored = (c: UnitClass) => CLASSES[c].hardness >= 0.8;
export const isRanged = (c: UnitClass) => c === 'art' || c === 'rocket';
