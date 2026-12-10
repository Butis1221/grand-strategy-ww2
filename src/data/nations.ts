import type { NationDef } from '../game/types';

// Colours follow the muted palette of period war maps.
// Flags are simplified; Germany uses the Balkenkreuz military insignia instead of the 1935–45 national flag.
export const NATIONS: NationDef[] = [
  {
    id: 'GER', name: { en: 'Germany', vi: 'Đức' }, color: 0x6f7a6a, faction: 'axis', capital: 'berlin', leader: 'Adolf Hitler',
    playable: true, difficulty: 2, startFunds: 260,
    traits: [
      { id: 'blitz', name: { en: 'Blitzkrieg', vi: 'Chiến tranh chớp nhoáng' }, desc: { en: 'Armour and motorised units advance through undefended provinces without stopping.', vi: 'Thiết giáp và cơ giới tiến xuyên qua các tỉnh bỏ trống mà không dừng lại.' } },
      { id: 'auftrag', name: { en: 'Auftragstaktik', vi: 'Chiến thuật nhiệm vụ' }, desc: { en: '+10% attack for all land units.', vi: '+10% tấn công cho mọi đơn vị bộ binh/thiết giáp.' } },
    ],
    flag: { type: 'custom', id: 'balkenkreuz' },
    blurb: { en: 'On 1 September 1939 the Wehrmacht invades Poland. Strong army and air force, but limited oil and a fleet far weaker than Britain\'s.', vi: 'Ngày 1/9/1939 Wehrmacht tấn công Ba Lan. Lục quân và không quân mạnh, nhưng thiếu dầu và hạm đội yếu hơn hẳn Anh.' },
  },
  {
    id: 'ITA', name: { en: 'Italy', vi: 'Ý' }, color: 0x5e8f6e, faction: 'axis', capital: 'roma', leader: 'Benito Mussolini',
    playable: true, difficulty: 4, startFunds: 160,
    traits: [{ id: 'regia', name: { en: 'Regia Marina', vi: 'Hải quân Hoàng gia Ý' }, desc: { en: '+10% naval attack in the Mediterranean.', vi: '+10% sức đánh hải quân ở Địa Trung Hải.' } }],
    flag: { type: 'vstripes', colors: ['#2f8a4a', '#f2f2ee', '#c8323c'] },
    blurb: { en: 'Non-belligerent in 1939; Mussolini declares war on 10 June 1940. Large navy and colonies in Libya, but weak armour.', vi: 'Không tham chiến năm 1939; Mussolini tuyên chiến ngày 10/6/1940. Hải quân lớn, thuộc địa Libya, nhưng thiết giáp yếu.' },
  },
  {
    id: 'SOV', name: { en: 'Soviet Union', vi: 'Liên Xô' }, color: 0x9c4b3e, faction: 'comintern', capital: 'moskva', leader: 'Joseph Stalin',
    playable: true, difficulty: 2, startFunds: 240,
    traits: [
      { id: 'winter', name: { en: 'General Winter', vi: 'Tướng Mùa Đông' }, desc: { en: 'No winter penalties; enemies suffer attrition in Soviet winters.', vi: 'Không bị phạt mùa đông; quân địch hao mòn trong mùa đông Nga.' } },
      { id: 'deep', name: { en: 'Deep Battle', vi: 'Chiến dịch chiều sâu' }, desc: { en: 'Cheaper infantry (−15% cost).', vi: 'Bộ binh rẻ hơn 15%.' } },
    ],
    flag: { type: 'custom', id: 'ussr' },
    blurb: { en: 'Bound to Germany by the Molotov–Ribbentrop Pact (23 Aug 1939). Vast manpower and industry beyond the Urals.', vi: 'Ràng buộc với Đức bởi Hiệp ước Molotov–Ribbentrop (23/8/1939). Nhân lực khổng lồ và công nghiệp sau dãy Ural.' },
  },
  {
    id: 'ENG', name: { en: 'United Kingdom', vi: 'Vương quốc Anh' }, color: 0xb5615a, faction: 'allies', capital: 'london', leader: 'Neville Chamberlain',
    playable: true, difficulty: 2, startFunds: 230,
    traits: [
      { id: 'navy', name: { en: 'Royal Navy', vi: 'Hải quân Hoàng gia' }, desc: { en: '+15% naval attack and defence.', vi: '+15% tấn công và phòng thủ hải quân.' } },
      { id: 'empire', name: { en: 'Empire', vi: 'Đế quốc' }, desc: { en: '+20 funds per turn from the Commonwealth.', vi: '+20 ngân sách mỗi lượt từ Khối Thịnh vượng chung.' } },
    ],
    flag: { type: 'custom', id: 'uk' },
    blurb: { en: 'Declares war on Germany on 3 September 1939. Commands the seas and an empire from Gibraltar to Suez.', vi: 'Tuyên chiến với Đức ngày 3/9/1939. Làm chủ biển cả và đế quốc từ Gibraltar đến Suez.' },
  },
  {
    id: 'FRA', name: { en: 'France', vi: 'Pháp' }, color: 0x5b7fb3, faction: 'allies', capital: 'paris', leader: 'Édouard Daladier',
    playable: true, difficulty: 3, startFunds: 220,
    traits: [{ id: 'maginot', name: { en: 'Maginot Line', vi: 'Phòng tuyến Maginot' }, desc: { en: '+25% defence in fortified provinces.', vi: '+25% phòng thủ ở tỉnh có công sự.' } }],
    flag: { type: 'vstripes', colors: ['#2a4f9e', '#f2f2ee', '#d23a3a'] },
    blurb: { en: 'One of the largest armies in the world sits behind the Maginot Line. Its colonies span North Africa and the Levant.', vi: 'Một trong những quân đội lớn nhất thế giới đứng sau phòng tuyến Maginot. Thuộc địa trải khắp Bắc Phi và Levant.' },
  },
  {
    id: 'POL', name: { en: 'Poland', vi: 'Ba Lan' }, color: 0xc98a8a, faction: 'allies', capital: 'warszawa', leader: 'Ignacy Mościcki',
    playable: true, difficulty: 5, startFunds: 90, hostFor: undefined,
    traits: [{ id: 'honour', name: { en: 'Honour and Fatherland', vi: 'Danh dự và Tổ quốc' }, desc: { en: '+15% defence; units in exile keep fighting.', vi: '+15% phòng thủ; quân lưu vong vẫn tiếp tục chiến đấu.' } }],
    flag: { type: 'hstripes', colors: ['#f2f2ee', '#d4213d'] },
    blurb: { en: 'Attacked from three sides. Its pilots and soldiers will fight on from Britain, Italy and Normandy.', vi: 'Bị tấn công từ ba phía. Phi công và binh sĩ sẽ tiếp tục chiến đấu từ Anh, Ý và Normandy.' },
  },
  {
    id: 'USA', name: { en: 'United States', vi: 'Hoa Kỳ' }, color: 0x7f9a5d, faction: 'neutral', capital: '', leader: 'Franklin D. Roosevelt',
    playable: true, difficulty: 1, startFunds: 100, incomeBonus: 60,
    traits: [{ id: 'arsenal', name: { en: 'Arsenal of Democracy', vi: 'Kho vũ khí của dân chủ' }, desc: { en: 'Large off-map income; units deploy in Allied ports.', vi: 'Thu nhập lớn ngoài bản đồ; đơn vị triển khai tại cảng Đồng Minh.' } }],
    flag: { type: 'custom', id: 'usa' },
    blurb: { en: 'Neutral until Germany declares war on 11 December 1941. Fights from Britain and North Africa.', vi: 'Trung lập cho đến khi Đức tuyên chiến ngày 11/12/1941. Tham chiến từ Anh và Bắc Phi.' },
  },
  {
    id: 'FIN', name: { en: 'Finland', vi: 'Phần Lan' }, color: 0x8fb0c9, faction: 'neutral', capital: 'helsinki', leader: 'Kyösti Kallio',
    playable: true, difficulty: 4, startFunds: 50,
    traits: [{ id: 'sisu', name: { en: 'Sisu', vi: 'Sisu' }, desc: { en: '+30% defence in forests and winter.', vi: '+30% phòng thủ trong rừng và mùa đông.' } }],
    flag: { type: 'nordic', bg: '#f2f2ee', cross: '#1f4f9c' },
    blurb: { en: 'Attacked by the Soviet Union on 30 November 1939 – the Winter War.', vi: 'Bị Liên Xô tấn công ngày 30/11/1939 – Chiến tranh Mùa Đông.' },
  },
  { id: 'SLO', name: { en: 'Slovakia', vi: 'Slovakia' }, color: 0x7d93a6, faction: 'axis', capital: 'bratislava', playable: false, startFunds: 20, traits: [], flag: { type: 'hstripes', colors: ['#f2f2ee', '#2a4f9e', '#d23a3a'] }, blurb: { en: 'German client state since March 1939.', vi: 'Quốc gia chư hầu của Đức từ tháng 3/1939.' } },
  { id: 'HUN', name: { en: 'Hungary', vi: 'Hungary' }, color: 0xa79361, faction: 'neutral', capital: 'budapest', playable: true, difficulty: 4, startFunds: 60, traits: [], flag: { type: 'hstripes', colors: ['#cd2a3e', '#f2f2ee', '#43734a'] }, blurb: { en: 'Regent Horthy seeks to recover lands lost in 1920. Joins the Axis in November 1940.', vi: 'Nhiếp chính Horthy muốn lấy lại lãnh thổ mất năm 1920. Gia nhập phe Trục tháng 11/1940.' } },
  { id: 'ROM', name: { en: 'Romania', vi: 'Romania' }, color: 0xc9b25b, faction: 'neutral', capital: 'bucuresti', playable: true, difficulty: 4, startFunds: 70, traits: [{ id: 'oil', name: { en: 'Ploiești Oil', vi: 'Dầu Ploiești' }, desc: { en: 'Oil provinces give double income.', vi: 'Tỉnh có dầu cho thu nhập gấp đôi.' } }], flag: { type: 'vstripes', colors: ['#1f3f8f', '#f4c62a', '#c8323c'] }, blurb: { en: 'Neutral and rich in oil. Loses Bessarabia, Transylvania and Dobruja in 1940, then joins the Axis.', vi: 'Trung lập và giàu dầu mỏ. Mất Bessarabia, Transylvania và Dobruja năm 1940 rồi gia nhập phe Trục.' } },
  { id: 'BUL', name: { en: 'Bulgaria', vi: 'Bulgaria' }, color: 0x7f9d5b, faction: 'neutral', capital: 'sofia', playable: false, startFunds: 35, traits: [], flag: { type: 'hstripes', colors: ['#f2f2ee', '#2f8a4a', '#d23a3a'] }, blurb: { en: 'Joins the Axis on 1 March 1941.', vi: 'Gia nhập phe Trục ngày 1/3/1941.' } },
  { id: 'YUG', name: { en: 'Yugoslavia', vi: 'Nam Tư' }, color: 0x8579a8, faction: 'neutral', capital: 'beograd', playable: true, difficulty: 5, startFunds: 55, traits: [], flag: { type: 'hstripes', colors: ['#2a4f9e', '#f2f2ee', '#d23a3a'] }, blurb: { en: 'Invaded on 6 April 1941 after a coup against the Axis pact.', vi: 'Bị xâm lược ngày 6/4/1941 sau cuộc đảo chính chống hiệp ước với phe Trục.' } },
  { id: 'GRE', name: { en: 'Greece', vi: 'Hy Lạp' }, color: 0x7aa7cf, faction: 'neutral', capital: 'athens', playable: true, difficulty: 4, startFunds: 50, traits: [{ id: 'oxi', name: { en: '"Ochi!"', vi: '"Không!"' }, desc: { en: '+25% defence in mountains.', vi: '+25% phòng thủ ở vùng núi.' } }], flag: { type: 'custom', id: 'greece' }, blurb: { en: 'Rejects Mussolini\'s ultimatum on 28 October 1940 and throws the Italians back into Albania.', vi: 'Bác bỏ tối hậu thư của Mussolini ngày 28/10/1940 và đẩy quân Ý về Albania.' } },
  { id: 'TUR', name: { en: 'Turkey', vi: 'Thổ Nhĩ Kỳ' }, color: 0xa57562, faction: 'neutral', capital: 'ankara', playable: false, startFunds: 70, traits: [], flag: { type: 'hstripes', colors: ['#d23a3a'], emblem: { kind: 'crescent', color: '#f2f2ee' } }, blurb: { en: 'Neutral; declares war on Germany on 23 February 1945.', vi: 'Trung lập; tuyên chiến với Đức ngày 23/2/1945.' } },
  { id: 'SPA', name: { en: 'Spain', vi: 'Tây Ban Nha' }, color: 0xc7a35c, faction: 'neutral', capital: 'madrid', playable: false, startFunds: 60, traits: [], flag: { type: 'hstripes', colors: ['#c8323c', '#f4c62a', '#f4c62a', '#c8323c'] }, blurb: { en: 'Exhausted by civil war; Franco stays out of the war.', vi: 'Kiệt quệ sau nội chiến; Franco đứng ngoài chiến tranh.' } },
  { id: 'POR', name: { en: 'Portugal', vi: 'Bồ Đào Nha' }, color: 0x5e9a7f, faction: 'neutral', capital: 'lisboa', playable: false, startFunds: 30, traits: [], flag: { type: 'vstripes', colors: ['#2f7a3a', '#d23a3a', '#d23a3a'] }, blurb: { en: 'Neutral.', vi: 'Trung lập.' } },
  { id: 'SWE', name: { en: 'Sweden', vi: 'Thụy Điển' }, color: 0xc4b36b, faction: 'neutral', capital: 'stockholm', playable: false, startFunds: 70, traits: [], flag: { type: 'nordic', bg: '#2a5ea8', cross: '#f4c62a' }, blurb: { en: 'Neutral; its iron ore feeds German industry.', vi: 'Trung lập; quặng sắt nuôi công nghiệp Đức.' } },
  { id: 'NOR', name: { en: 'Norway', vi: 'Na Uy' }, color: 0xb98d6c, faction: 'neutral', capital: 'oslo', playable: false, startFunds: 30, traits: [], flag: { type: 'nordic', bg: '#c8323c', cross: '#f2f2ee', inner: '#1f3f8f' }, blurb: { en: 'Invaded on 9 April 1940.', vi: 'Bị xâm lược ngày 9/4/1940.' } },
  { id: 'DEN', name: { en: 'Denmark', vi: 'Đan Mạch' }, color: 0xc58b8f, faction: 'neutral', capital: 'kobenhavn', playable: false, startFunds: 25, traits: [], flag: { type: 'nordic', bg: '#c8323c', cross: '#f2f2ee' }, blurb: { en: 'Occupied in six hours on 9 April 1940.', vi: 'Bị chiếm trong sáu giờ ngày 9/4/1940.' } },
  { id: 'ICE', name: { en: 'Iceland', vi: 'Iceland' }, color: 0x9fb5c4, faction: 'neutral', capital: 'reykjavik', playable: false, startFunds: 5, traits: [], flag: { type: 'nordic', bg: '#1f4f9c', cross: '#f2f2ee', inner: '#d23a3a' }, blurb: { en: 'Occupied by Britain on 10 May 1940.', vi: 'Bị Anh chiếm đóng ngày 10/5/1940.' } },
  { id: 'HOL', name: { en: 'Netherlands', vi: 'Hà Lan' }, color: 0xdc8f4b, faction: 'neutral', capital: 'amsterdam', playable: false, startFunds: 45, traits: [], flag: { type: 'hstripes', colors: ['#c8323c', '#f2f2ee', '#2a4f9e'] }, blurb: { en: 'Invaded on 10 May 1940.', vi: 'Bị xâm lược ngày 10/5/1940.' } },
  { id: 'BEL', name: { en: 'Belgium', vi: 'Bỉ' }, color: 0xc8a63f, faction: 'neutral', capital: 'bruxelles', playable: false, startFunds: 45, traits: [], flag: { type: 'vstripes', colors: ['#222222', '#f4c62a', '#d23a3a'] }, blurb: { en: 'Invaded on 10 May 1940.', vi: 'Bị xâm lược ngày 10/5/1940.' } },
  { id: 'LUX', name: { en: 'Luxembourg', vi: 'Luxembourg' }, color: 0x8aa6c1, faction: 'neutral', capital: 'luxembourg', playable: false, startFunds: 5, traits: [], flag: { type: 'hstripes', colors: ['#d23a3a', '#f2f2ee', '#4aa3d8'] }, blurb: { en: 'Invaded on 10 May 1940.', vi: 'Bị xâm lược ngày 10/5/1940.' } },
  { id: 'SWI', name: { en: 'Switzerland', vi: 'Thụy Sĩ' }, color: 0xb9a3a3, faction: 'neutral', capital: 'bern', playable: false, startFunds: 40, traits: [], flag: { type: 'custom', id: 'swiss' }, blurb: { en: 'Armed neutrality behind the National Redoubt.', vi: 'Trung lập vũ trang sau Pháo đài Quốc gia.' } },
  { id: 'IRE', name: { en: 'Ireland', vi: 'Ireland' }, color: 0x7fb88a, faction: 'neutral', capital: 'dublin', playable: false, startFunds: 15, traits: [], flag: { type: 'vstripes', colors: ['#2f8a4a', '#f2f2ee', '#e88a2a'] }, blurb: { en: 'Neutral ("The Emergency").', vi: 'Trung lập ("Tình trạng khẩn cấp").' } },
  { id: 'LIT', name: { en: 'Lithuania', vi: 'Litva' }, color: 0xa7b46a, faction: 'neutral', capital: 'kaunas', playable: false, startFunds: 12, traits: [], flag: { type: 'hstripes', colors: ['#f4c62a', '#2f7a3a', '#c8323c'] }, blurb: { en: 'Occupied by the USSR in June 1940.', vi: 'Bị Liên Xô chiếm tháng 6/1940.' } },
  { id: 'LAT', name: { en: 'Latvia', vi: 'Latvia' }, color: 0x8c5a62, faction: 'neutral', capital: 'riga', playable: false, startFunds: 12, traits: [], flag: { type: 'hstripes', colors: ['#8c2a35', '#f2f2ee', '#8c2a35'] }, blurb: { en: 'Occupied by the USSR in June 1940.', vi: 'Bị Liên Xô chiếm tháng 6/1940.' } },
  { id: 'EST', name: { en: 'Estonia', vi: 'Estonia' }, color: 0x6a86ad, faction: 'neutral', capital: 'tallinn', playable: false, startFunds: 10, traits: [], flag: { type: 'hstripes', colors: ['#3a74c4', '#222222', '#f2f2ee'] }, blurb: { en: 'Occupied by the USSR in June 1940.', vi: 'Bị Liên Xô chiếm tháng 6/1940.' } },
  { id: 'IRQ', name: { en: 'Iraq', vi: 'Iraq' }, color: 0x9d8458, faction: 'neutral', capital: 'baghdad', playable: false, startFunds: 15, traits: [], flag: { type: 'hstripes', colors: ['#222222', '#f2f2ee', '#2f7a3a'] }, blurb: { en: 'Kingdom bound to Britain by treaty; the April 1941 coup brings war.', vi: 'Vương quốc gắn với Anh bằng hiệp ước; cuộc đảo chính tháng 4/1941 dẫn tới chiến tranh.' } },
  { id: 'PER', name: { en: 'Iran', vi: 'Iran' }, color: 0x6f9e8f, faction: 'neutral', capital: 'tehran', playable: false, startFunds: 20, traits: [], flag: { type: 'hstripes', colors: ['#2f8a4a', '#f2f2ee', '#d23a3a'] }, blurb: { en: 'Invaded by Britain and the USSR on 25 August 1941.', vi: 'Bị Anh và Liên Xô tấn công ngày 25/8/1941.' } },
  { id: 'SAU', name: { en: 'Saudi Arabia', vi: 'Ả Rập Xê Út' }, color: 0x8f9a62, faction: 'neutral', capital: 'hail', playable: false, startFunds: 10, traits: [], flag: { type: 'hstripes', colors: ['#2f7a3a'] }, blurb: { en: 'Neutral.', vi: 'Trung lập.' } },
  // Created by events
  { id: 'VIC', name: { en: 'Vichy France', vi: 'Pháp Vichy' }, color: 0x7f8fb0, faction: 'neutral', capital: 'vichy', playable: false, startFunds: 40, traits: [], flag: { type: 'vstripes', colors: ['#2a4f9e', '#f2f2ee', '#d23a3a'] }, blurb: { en: 'The French State formed after the armistice of 22 June 1940.', vi: 'Nhà nước Pháp lập ra sau hiệp định đình chiến ngày 22/6/1940.' } },
  { id: 'CRO', name: { en: 'Croatia (NDH)', vi: 'Croatia (NDH)' }, color: 0x9a7fa0, faction: 'axis', capital: 'zagreb', playable: false, startFunds: 15, traits: [], flag: { type: 'hstripes', colors: ['#d23a3a', '#f2f2ee', '#2a4f9e'] }, blurb: { en: 'Axis puppet state proclaimed on 10 April 1941.', vi: 'Nhà nước bù nhìn của phe Trục lập ngày 10/4/1941.' } },
];

export const NATION_BY_ID: Record<string, NationDef> = Object.fromEntries(NATIONS.map(n => [n.id, n]));
export const nationName = (id: string, lang: 'vi' | 'en') => NATION_BY_ID[id]?.name[lang] ?? id;
export const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
