import type { Unit } from '../game/types';
import { EQUIP_BY_ID } from '../data/equipment';

export function motor(u: Unit) {
  const { cls, equip } = u;
  if (/^(t34_|kv[12]|is2)/.test(equip)) return 'diesel';
  if (equip === 'me262') return 'jet';
  if (/fw190|i16|zero|p47|corsair/.test(equip)) return 'radial';
  if (/panther|tiger/.test(equip)) return 'heavy';
  if (/tank|^td$/.test(cls) && /diesel|V-2/i.test(EQUIP_BY_ID[equip]?.specs.engine ?? '')) return 'diesel';
  switch (cls) {
    case 'fighter':
    case 'tac':
      return 'fighter';
    case 'med':
      return 'twin';
    case 'strat':
      return 'bomber';
    case 'mot':
      return /motorcycle/i.test(u.name) ? 'motorcycle' : 'truck';
    case 'mech':
      return 'halftrack';
    case 'ltank':
      return 'light';
    case 'htank':
      return 'heavy';
    case 'mtank':
    case 'td':
      return 'medium';
    case 'dd':
    case 'ss':
    case 'bb':
    case 'cv':
    case 'ca':
    case 'cl':
      return 'marine';
    default:
      return 'march';
  }
}
export function volley(u?: Unit) {
  if (!u) return 'gunfire';
  const { cls, nation, equip } = u;
  const gun = EQUIP_BY_ID[equip]?.specs.gun ?? '';
  switch (cls) {
    case 'rocket':
      return nation === 'GER' ? 'nebel' : 'katyusha';
    case 'art':
      return /howitzer|15[025]/i.test(gun) ? 'howitzer' : 'artillery';
    case 'aa':
      return /88/.test(gun) ? 'flakHeavy' : /40/.test(gun) ? 'bofors' : 'flak';
    case 'bb':
      return 'cannon';
    case 'dd':
      return 'destroyer';
    case 'ss':
      return 'torpedo';
    case 'cl':
    case 'ca':
    case 'cv':
      return 'secondary';
    case 'htank':
    case 'ltank':
    case 'mtank':
    case 'td': {
      const size = gun.match(/([0-9.]+)\s*(cm|mm)/);
      const mm = size ? parseFloat(size[1]) * (size[2] === 'cm' ? 10 : 1) : 0;
      if (mm >= 122) return 'siege';
      if (mm === 88) return 'tankHeavy';
      return (mm ? mm <= 50 : cls === 'ltank' || gun.includes('2-pdr')) ? 'tankLight' : 'tank';
    }
    default:
      return Math.random() < 0.28
        ? 'gunfire'
        : /para|mech/.test(cls)
          ? 'smg'
          : nation === 'GER'
            ? 'rip'
            : nation === 'SOV'
              ? 'maxim'
              : 'bren';
  }
}
