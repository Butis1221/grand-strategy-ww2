import type { Faction, GameState, LText, NationId } from '../game/types';
import type { Deploy } from './scenario1939';

/**
 * Historical events 1939–1945. Dates are the real dates. An event fires on the first turn whose week
 * contains its date, once its condition is met. Effects that would decide the player's own nation's
 * policy (declaring war, signing an armistice) are offered as a choice instead of being forced.
 */
export type Effect =
  | { t: 'war'; a: NationId; b: NationId; solo?: boolean }
  | { t: 'peace'; a: NationId; b: NationId }
  | { t: 'faction'; n: NationId; f: Faction }
  | { t: 'transfer'; to: NationId; provs: string[]; owner?: boolean; from?: NationId[] }
  | { t: 'annex'; n: NationId; by: NationId }
  | { t: 'spawn'; units: Deploy[]; aiOnly?: boolean; near?: string[] }
  | { t: 'invade'; units: Deploy[]; targets: string[]; staging: string[] }
  | { t: 'funds'; n: NationId; amount: number }
  | { t: 'fort'; provs: string[]; level: number; ctrl?: NationId }
  | { t: 'capitulate'; n: NationId }
  | { t: 'exile'; n: NationId }
  | { t: 'activate'; n: NationId; faction: Faction }
  | { t: 'destroy'; name: string; nation?: NationId }
  | { t: 'damage'; name: string; amount: number }
  | { t: 'convertUnits'; from: NationId; to: NationId; provs?: string[] }
  | { t: 'removeUnits'; n: NationId; provs: string[] }
  | { t: 'shock'; n: NationId; amount: number }
  | { t: 'moveUnits'; n: NationId; fromProvs: string[]; to: string[]; cat: 'land' | 'naval'; str?: number };

export interface H {
  g: GameState;
  date: string;
  ctrl(p: string): NationId | null;
  owner(p: string): NationId | null;
  war(a: NationId, b: NationId): boolean;
  alive(n: NationId): boolean;
  faction(n: NationId): Faction;
  fired(id: string): boolean;
  unit(name: string): boolean;
  isAI(n: NationId): boolean;
  axisCtrl(p: string): boolean;
  alliesCtrl(p: string): boolean;
  axisHeld(owner: NationId): number; // core provinces of `owner` held by the Axis
}

export interface EventDef {
  id: string;
  date: string;
  latest?: string;
  kind: 'war' | 'treaty' | 'battle' | 'naval' | 'air' | 'politics' | 'surrender' | 'chronicle';
  title: LText;
  text: LText;
  place?: string;            // province to focus the camera on
  cond?: (h: H) => boolean;
  effects: Effect[];
  /** if the player's nation is this actor, they choose; "no" runs altEffects */
  choice?: { actor: NationId; yes: LText; no: LText; altEffects?: Effect[] };
}

// ---------------- province groups ----------------
const POLAND_EAST = ['grodno', 'nowogrodek', 'molodeczno', 'bialystok', 'lomza', 'brzesc', 'pinsk', 'kowel', 'lutsk', 'rowne', 'sarny', 'lwow', 'tarnopol', 'stanislawow', 'przemysl', 'wilno'];
const POLAND_WEST = ['warszawa', 'lodz', 'krakow', 'katowice', 'czestochowa', 'kielce', 'radom', 'lublin', 'poznan', 'bydgoszcz', 'torun', 'gdynia', 'plock', 'kalisz', 'modlin', 'tarnow', 'nowy_sacz', 'siedlce', 'ciechanow', 'chelm', 'zamosc'];
const FRANCE_OCCUPIED = ['paris', 'lille', 'dunkerque', 'amiens', 'rouen', 'le_havre', 'caen', 'cherbourg', 'rennes', 'brest', 'lorient', 'nantes', 'le_mans', 'tours', 'orleans', 'reims', 'sedan', 'nancy', 'dijon', 'besancon', 'troyes', 'poitiers', 'la_rochelle', 'bordeaux'];
const ALSACE_LORRAINE = ['metz', 'strasbourg', 'mulhouse'];
const FRANCE_FREE_ZONE = ['vichy', 'limoges', 'lyon', 'grenoble', 'clermont', 'bourges', 'toulouse', 'pau', 'montpellier', 'perpignan', 'marseille', 'toulon', 'nice', 'ajaccio'];
const FRENCH_NORTH_AFRICA = ['casablanca', 'rabat', 'fes', 'marrakech', 'agadir', 'oujda', 'oran', 'alger', 'constantine', 'biskra', 'ghardaia', 'ain_sefra', 'colomb_bechar', 'ouargla', 'in_salah'];
const TUNISIA = ['tunis', 'kasserine', 'sfax', 'gabes'];
const LEVANT = ['damascus', 'beirut', 'aleppo', 'homs', 'deir_ez_zor'];
const ITALY_SOUTH = ['napoli', 'bari', 'taranto', 'potenza', 'cosenza', 'reggio', 'foggia', 'cagliari', 'sassari', 'palermo', 'catania'];
const ITALY_NORTH = ['roma', 'milano', 'torino', 'genova', 'venezia', 'trieste', 'pola', 'fiume', 'zara', 'udine', 'bolzano', 'verona', 'bologna', 'firenze', 'livorno', 'ancona', 'perugia', 'pescara', 'cassino', 'tirana', 'korce', 'vlore', 'rhodes', 'ljubljana', 'split', 'podgorica', 'ioannina', 'larissa', 'patras', 'kalamata', 'florina', 'nice', 'ajaccio'];

const T = (en: string, vi: string): LText => ({ en, vi });
const D = (n: string, p: string, e: string, name: string, gen?: string, str?: number): Deploy => [n, p, e, name, gen, str];

export const EVENTS: EventDef[] = [
  // ============================ 1939 ============================
  {
    id: 'pact', date: '1939-09-01', kind: 'treaty', place: 'warszawa',
    title: T('The Molotov–Ribbentrop Pact', 'Hiệp ước Molotov–Ribbentrop'),
    text: T('On 23 August 1939 Germany and the Soviet Union signed a ten-year non-aggression pact. A secret protocol divided Eastern Europe: eastern Poland, Latvia, Estonia, Finland and Bessarabia fell into the Soviet sphere; Lithuania and western Poland into Germany\'s.',
      'Ngày 23/8/1939 Đức và Liên Xô ký hiệp ước không xâm phạm lẫn nhau 10 năm. Nghị định thư bí mật chia Đông Âu: miền đông Ba Lan, Latvia, Estonia, Phần Lan và Bessarabia thuộc phạm vi ảnh hưởng của Liên Xô; Litva và miền tây Ba Lan thuộc về Đức.'),
    effects: [],
  },
  {
    id: 'fall_weiss', date: '1939-09-01', kind: 'war', place: 'danzig',
    title: T('Germany invades Poland', 'Đức tấn công Ba Lan'),
    text: T('At 04:45 on 1 September 1939 the old battleship Schleswig-Holstein opened fire on the Polish depot at Westerplatte in Danzig, while 1.5 million German troops crossed the border from Pomerania, East Prussia, Silesia and Slovakia. The pretext was a staged SS "attack" on the Gleiwitz radio station the night before.',
      'Lúc 4:45 sáng 1/9/1939, thiết giáp hạm cũ Schleswig-Holstein khai hỏa vào kho quân sự Ba Lan ở Westerplatte (Danzig), trong khi 1,5 triệu quân Đức vượt biên từ Pomerania, Đông Phổ, Silesia và Slovakia. Cái cớ là một vụ "tấn công" giả do SS dàn dựng vào đài phát thanh Gleiwitz đêm hôm trước.'),
    effects: [],
  },
  {
    id: 'allies_declare', date: '1939-09-03', kind: 'war', place: 'london',
    title: T('Britain and France declare war', 'Anh và Pháp tuyên chiến'),
    text: T('Germany ignored the British ultimatum, which expired at 11:00 on 3 September. Chamberlain announced on the radio that "this country is at war with Germany". France followed at 17:00. Australia, New Zealand, South Africa and Canada joined within days.',
      'Đức phớt lờ tối hậu thư của Anh hết hạn lúc 11:00 ngày 3/9. Chamberlain tuyên bố trên đài phát thanh rằng "đất nước này đang trong tình trạng chiến tranh với Đức". Pháp tuyên chiến lúc 17:00. Úc, New Zealand, Nam Phi và Canada tham gia trong vài ngày sau.'),
    cond: h => h.alive('POL'),
    effects: [{ t: 'war', a: 'ENG', b: 'GER' }, { t: 'war', a: 'FRA', b: 'GER' }],
    choice: { actor: 'ENG', yes: T('Honour the guarantee to Poland', 'Giữ cam kết bảo đảm cho Ba Lan'), no: T('Stay out of the war', 'Đứng ngoài chiến tranh') },
  },
  {
    id: 'bef', date: '1939-09-10', kind: 'politics', place: 'lille',
    title: T('The British Expeditionary Force crosses to France', 'Lực lượng Viễn chinh Anh sang Pháp'),
    text: T('By October four British divisions under Lord Gort had taken up positions on the Franco-Belgian border near Lille. The "Phoney War" began: months of almost no fighting in the West.',
      'Đến tháng 10, bốn sư đoàn Anh dưới quyền Lord Gort đã vào vị trí ở biên giới Pháp–Bỉ gần Lille. "Chiến tranh kỳ quặc" bắt đầu: nhiều tháng gần như không có giao tranh ở phía Tây.'),
    cond: h => h.war('ENG', 'GER') && h.ctrl('lille') === 'FRA',
    effects: [{ t: 'spawn', units: [D('ENG', 'lille', 'eng_inf_39', 'British Expeditionary Force', 'gort'), D('ENG', 'amiens', 'matilda2', '1st Army Tank Brigade')], near: ['lille', 'amiens', 'dunkerque', 'reims'] }],
  },
  {
    id: 'soviet_poland', date: '1939-09-17', kind: 'war', place: 'brzesc',
    title: T('The Red Army enters Poland', 'Hồng quân tiến vào Ba Lan'),
    text: T('Claiming that the Polish state had ceased to exist, the Soviet Union invaded eastern Poland with the Belorussian and Ukrainian Fronts. Polish forces, ordered not to resist except in self-defence, were caught between two invaders.',
      'Tuyên bố rằng nhà nước Ba Lan đã không còn tồn tại, Liên Xô tấn công miền đông Ba Lan bằng Phương diện quân Belorussia và Ukraina. Quân Ba Lan, được lệnh không kháng cự trừ khi tự vệ, bị kẹp giữa hai kẻ xâm lược.'),
    cond: h => h.alive('POL') && !h.war('SOV', 'GER'),
    effects: [{ t: 'war', a: 'SOV', b: 'POL', solo: true }],
    choice: { actor: 'SOV', yes: T('Invade eastern Poland', 'Tiến vào miền đông Ba Lan'), no: T('Do not intervene', 'Không can thiệp') },
  },
  {
    id: 'poland_partition', date: '1939-09-28', kind: 'treaty', place: 'brzesc',
    title: T('The partition of Poland', 'Ba Lan bị chia cắt'),
    text: T('The German–Soviet Boundary and Friendship Treaty of 28 September fixed the new border along the Bug and San rivers. Polish soldiers and airmen escaped through Romania and Hungary to fight on in France and Britain; the government went into exile.',
      'Hiệp ước Biên giới và Hữu nghị Đức–Xô ngày 28/9 ấn định đường biên mới dọc sông Bug và San. Binh sĩ và phi công Ba Lan trốn qua Romania, Hungary để tiếp tục chiến đấu ở Pháp và Anh; chính phủ lưu vong.'),
    cond: h => !h.alive('POL') && h.fired('soviet_poland') && h.alive('SOV') && !h.war('SOV', 'GER'),
    effects: [
      { t: 'transfer', to: 'SOV', provs: POLAND_EAST, owner: true, from: ['GER', 'SOV', 'POL'] },
      { t: 'transfer', to: 'GER', provs: POLAND_WEST, owner: true, from: ['GER', 'SOV', 'POL'] },
    ],
  },
  {
    id: 'vilnius', date: '1939-10-10', kind: 'treaty', place: 'wilno',
    title: T('Vilnius handed to Lithuania', 'Vilnius được trao cho Litva'),
    text: T('Under the Soviet–Lithuanian Mutual Assistance Treaty, Moscow transferred Wilno (Vilnius) to Lithuania – in exchange for Soviet military bases on Lithuanian soil.',
      'Theo Hiệp ước Tương trợ Xô–Litva, Moskva trao Wilno (Vilnius) cho Litva – đổi lại các căn cứ quân sự Liên Xô trên đất Litva.'),
    cond: h => h.ctrl('wilno') === 'SOV' && h.alive('LIT'),
    effects: [{ t: 'transfer', to: 'LIT', provs: ['wilno'], owner: true }],
  },
  {
    id: 'royal_oak', date: '1939-10-14', kind: 'naval', place: 'scapa_flow',
    title: T('U-47 sinks HMS Royal Oak in Scapa Flow', 'U-47 đánh chìm HMS Royal Oak trong Scapa Flow'),
    text: T('Kapitänleutnant Günther Prien slipped U-47 through Kirk Sound into the Home Fleet\'s anchorage and torpedoed the battleship Royal Oak. 835 of her crew died.',
      'Đại úy Günther Prien đưa U-47 lách qua eo Kirk Sound vào nơi neo đậu của Hạm đội Nhà quốc và phóng ngư lôi vào thiết giáp hạm Royal Oak. 835 thủy thủ thiệt mạng.'),
    cond: h => h.war('GER', 'ENG') && h.unit('HMS Royal Oak') && h.isAI('ENG'),
    effects: [{ t: 'destroy', name: 'HMS Royal Oak' }],
  },
  {
    id: 'winter_war', date: '1939-11-30', kind: 'war', place: 'viipuri',
    title: T('The Winter War', 'Chiến tranh Mùa Đông'),
    text: T('After Finland refused to cede territory on the Karelian Isthmus, the Red Army attacked with some 450,000 men. Stalin expected a two-week campaign; the Finns, fighting on skis in temperatures of −40 °C, held the Mannerheim Line for three months.',
      'Sau khi Phần Lan từ chối nhượng đất trên eo đất Karelia, Hồng quân tấn công với khoảng 450.000 quân. Stalin dự kiến chiến dịch kéo dài hai tuần; người Phần Lan, chiến đấu trên ván trượt trong cái lạnh −40 °C, giữ phòng tuyến Mannerheim suốt ba tháng.'),
    cond: h => h.alive('FIN') && h.alive('SOV') && !h.war('SOV', 'GER'),
    effects: [{ t: 'war', a: 'SOV', b: 'FIN' }],
    choice: { actor: 'SOV', yes: T('Attack Finland', 'Tấn công Phần Lan'), no: T('Keep negotiating', 'Tiếp tục đàm phán') },
  },
  {
    id: 'river_plate', date: '1939-12-13', kind: 'naval', place: 'atl_west_iberia',
    title: T('Battle of the River Plate', 'Trận cửa sông La Plata'),
    text: T('Three British cruisers cornered the "pocket battleship" Admiral Graf Spee off Uruguay. Damaged and believing a larger force was waiting, Captain Langsdorff scuttled his ship outside Montevideo on 17 December.',
      'Ba tuần dương hạm Anh dồn "thiết giáp hạm bỏ túi" Admiral Graf Spee ngoài khơi Uruguay. Bị hư hại và tin rằng một lực lượng lớn hơn đang chờ, thuyền trưởng Langsdorff tự đánh đắm tàu ngoài cảng Montevideo ngày 17/12.'),
    cond: h => h.war('GER', 'ENG') && h.unit('Admiral Graf Spee') && h.isAI('GER'),
    effects: [{ t: 'destroy', name: 'Admiral Graf Spee' }],
  },

  // ============================ 1940 ============================
  {
    id: 'moscow_peace', date: '1940-03-13', kind: 'treaty', place: 'viipuri',
    title: T('The Moscow Peace Treaty', 'Hòa ước Moskva'),
    text: T('Finland kept its independence but ceded the Karelian Isthmus with Viipuri, its second city, and Ladoga Karelia – 11% of its territory. 422,000 Karelians left their homes.',
      'Phần Lan giữ được độc lập nhưng phải nhượng eo đất Karelia cùng Viipuri, thành phố lớn thứ hai, và vùng Karelia bên hồ Ladoga – 11% lãnh thổ. 422.000 người Karelia rời bỏ quê hương.'),
    cond: h => h.war('SOV', 'FIN') && h.alive('FIN'),
    effects: [{ t: 'peace', a: 'SOV', b: 'FIN' }, { t: 'transfer', to: 'SOV', provs: ['viipuri', 'sortavala'], owner: true }],
    choice: { actor: 'FIN', yes: T('Accept the peace terms', 'Chấp nhận điều kiện hòa bình'), no: T('Fight on', 'Tiếp tục chiến đấu'), altEffects: [] },
  },
  {
    id: 'weserubung', date: '1940-04-09', kind: 'war', place: 'oslo',
    title: T('Operation Weserübung', 'Chiến dịch Weserübung'),
    text: T('To secure Swedish iron ore shipped through Narvik, Germany invaded Denmark and Norway. Denmark surrendered within six hours. In Oslofjord, the fortress of Oscarsborg sank the heavy cruiser Blücher, giving the King and government time to escape.',
      'Để bảo đảm quặng sắt Thụy Điển chở qua Narvik, Đức tấn công Đan Mạch và Na Uy. Đan Mạch đầu hàng trong sáu giờ. Ở vịnh Oslo, pháo đài Oscarsborg đánh chìm tuần dương hạm Blücher, cho Nhà vua và chính phủ thời gian chạy thoát.'),
    cond: h => h.alive('NOR') && h.alive('GER') && h.war('GER', 'ENG'),
    effects: [
      { t: 'war', a: 'GER', b: 'DEN' }, { t: 'war', a: 'GER', b: 'NOR' },
      { t: 'faction', n: 'NOR', f: 'allies' },
      { t: 'annex', n: 'DEN', by: 'GER' },
      { t: 'invade', units: [D('GER', 'oslo', 'ger_inf_39', 'Gruppe XXI', 'dietl'), D('GER', 'bergen', 'ger_mtn', '3. Gebirgs-Division'), D('GER', 'trondheim', 'ger_inf_39', '181. Infanterie-Division')], targets: ['oslo', 'bergen', 'trondheim', 'kristiansand', 'stavanger', 'narvik'], staging: ['aalborg', 'kobenhavn', 'kiel'] },
    ],
    choice: { actor: 'GER', yes: T('Launch Weserübung', 'Phát động Weserübung'), no: T('Leave Scandinavia alone', 'Để yên Scandinavia') },
  },
  {
    id: 'fork', date: '1940-05-10', kind: 'politics', place: 'reykjavik',
    title: T('Operation Fork: Britain occupies Iceland', 'Chiến dịch Fork: Anh chiếm đóng Iceland'),
    text: T('745 Royal Marines landed at Reykjavík to deny the island to Germany. Iceland protested but did not resist; American troops took over in July 1941.',
      '745 lính thủy đánh bộ Hoàng gia đổ bộ lên Reykjavík để ngăn Đức chiếm hòn đảo. Iceland phản đối nhưng không kháng cự; quân Mỹ tiếp quản tháng 7/1941.'),
    cond: h => h.alive('ICE') && h.war('ENG', 'GER'),
    effects: [{ t: 'annex', n: 'ICE', by: 'ENG' }],
  },
  {
    id: 'fall_gelb', date: '1940-05-10', kind: 'war', place: 'sedan',
    title: T('Fall Gelb: the attack in the West', 'Kế hoạch Vàng: tấn công ở phía Tây'),
    text: T('Germany invaded the Netherlands, Belgium and Luxembourg. Paratroopers seized Fort Eben-Emael with gliders while seven panzer divisions crept through the "impassable" Ardennes towards Sedan. The same day Winston Churchill became Prime Minister.',
      'Đức tấn công Hà Lan, Bỉ và Luxembourg. Lính dù đáp tàu lượn chiếm pháo đài Eben-Emael trong khi bảy sư đoàn thiết giáp lặng lẽ xuyên qua rừng Ardennes "không thể vượt qua" hướng về Sedan. Cùng ngày, Winston Churchill trở thành Thủ tướng.'),
    cond: h => h.alive('FRA') && h.war('GER', 'FRA'),
    effects: [
      { t: 'war', a: 'GER', b: 'HOL' }, { t: 'war', a: 'GER', b: 'BEL' }, { t: 'war', a: 'GER', b: 'LUX' },
      { t: 'faction', n: 'HOL', f: 'allies' }, { t: 'faction', n: 'BEL', f: 'allies' }, { t: 'faction', n: 'LUX', f: 'allies' },
      { t: 'spawn', aiOnly: true, units: [D('GER', 'aachen', 'pz3e', 'Panzergruppe Kleist'), D('GER', 'koblenz', 'pz38t', '7. Panzer-Division', 'rommel'), D('GER', 'muenster', 'ger_inf_39', '18. Armee'), D('GER', 'koeln', 'pz4d', 'XVI. Armeekorps (mot.)')], near: ['aachen', 'koblenz', 'koeln', 'muenster', 'saarbruecken'] },
    ],
    choice: { actor: 'GER', yes: T('Launch the offensive in the West', 'Mở cuộc tấn công ở phía Tây'), no: T('Wait', 'Chờ đợi') },
  },
  {
    id: 'sedan', date: '1940-05-13', kind: 'battle', place: 'sedan',
    title: T('Breakthrough at Sedan', 'Đột phá tại Sedan'),
    text: T('After three days crossing the Ardennes, Guderian\'s XIX Corps forced the Meuse at Sedan under a storm of Stuka attacks. The French 55th Division – reservists in second-rate positions – broke. With the best Allied armies committed in Belgium, the road to the Channel lay open: the "sickle cut" (Sichelschnitt).',
      'Sau ba ngày xuyên qua Ardennes, Quân đoàn XIX của Guderian vượt sông Meuse tại Sedan giữa bão tấn công của Stuka. Sư đoàn 55 Pháp – lính dự bị trong các vị trí hạng hai – tan vỡ. Khi các đạo quân Đồng Minh tốt nhất đã sa vào Bỉ, con đường tới eo biển Manche rộng mở: "nhát cắt lưỡi liềm" (Sichelschnitt).'),
    cond: h => h.war('GER', 'FRA') && h.ctrl('sedan') === 'FRA' && h.isAI('FRA') && h.fired('fall_gelb'),
    effects: [
      { t: 'damage', name: '2e Armée', amount: 55 }, { t: 'damage', name: '9e Armée', amount: 45 },
      { t: 'shock', n: 'FRA', amount: 60 }, { t: 'shock', n: 'BEL', amount: 40 }, { t: 'shock', n: 'ENG', amount: 30 },
      { t: 'damage', name: '1re Armée', amount: 30 }, { t: 'damage', name: '7e Armée', amount: 30 }, { t: 'damage', name: '4e Armée', amount: 25 }, { t: 'damage', name: 'Grand Quartier Général', amount: 30 },
      { t: 'spawn', aiOnly: true, units: [D('GER', 'luxembourg', 'pz3e', 'XIX. Armeekorps (Ardennen)', 'guderian'), D('GER', 'bastogne', 'pz4d', 'XLI. Armeekorps (mot.)'), D('GER', 'koblenz', 'ju87b', 'VIII. Fliegerkorps (Sedan)')], near: ['luxembourg', 'bastogne', 'koblenz', 'aachen', 'saarbruecken', 'namur', 'liege'] },
    ],
  },
  {
    id: 'rotterdam', date: '1940-05-14', kind: 'surrender', place: 'rotterdam',
    title: T('Rotterdam bombed – the Netherlands capitulates', 'Rotterdam bị ném bom – Hà Lan đầu hàng'),
    text: T('With negotiations under way, German bombers destroyed the centre of Rotterdam, killing some 900 people. Threatened with the same fate for Utrecht, General Winkelman surrendered the next day; Queen Wilhelmina and the government had already left for London.',
      'Trong lúc đàm phán đang diễn ra, máy bay ném bom Đức phá hủy trung tâm Rotterdam, giết khoảng 900 người. Bị đe dọa Utrecht sẽ chịu chung số phận, tướng Winkelman đầu hàng ngày hôm sau; Nữ hoàng Wilhelmina và chính phủ đã sang London.'),
    cond: h => h.war('GER', 'HOL') && h.alive('HOL') && h.isAI('HOL'),
    effects: [{ t: 'capitulate', n: 'HOL' }],
  },
  {
    id: 'belgium_surrenders', date: '1940-05-28', kind: 'surrender', place: 'bruxelles',
    title: T('Belgium capitulates', 'Bỉ đầu hàng'),
    text: T('After eighteen days of fighting, surrounded against the coast, King Leopold III surrendered the Belgian army – against the advice of his government, which fled to London.',
      'Sau mười tám ngày chiến đấu, bị bao vây sát bờ biển, Vua Leopold III đầu hàng cùng quân đội Bỉ – trái với lời khuyên của chính phủ, vốn đã chạy sang London.'),
    cond: h => h.war('GER', 'BEL') && h.alive('BEL') && h.isAI('BEL') && (h.axisCtrl('liege') || h.axisCtrl('namur') || h.axisCtrl('bruxelles') || h.axisCtrl('sedan')),
    effects: [{ t: 'capitulate', n: 'BEL' }, { t: 'annex', n: 'LUX', by: 'GER' }],
  },
  {
    id: 'fall_rot', date: '1940-06-05', kind: 'battle', place: 'amiens',
    title: T('Fall Rot: the Battle of France', 'Kế hoạch Đỏ: Trận nước Pháp'),
    text: T('The Germans attacked the hastily built "Weygand Line" on the Somme and the Aisne. French units fought hard in "hedgehog" strongpoints, but after four days the line broke. The government left Paris for Tours, then Bordeaux; Paul Reynaud resigned on 16 June.',
      'Quân Đức tấn công "phòng tuyến Weygand" dựng vội trên sông Somme và Aisne. Quân Pháp chiến đấu kiên cường trong các cứ điểm "con nhím", nhưng sau bốn ngày phòng tuyến vỡ. Chính phủ rời Paris tới Tours rồi Bordeaux; Paul Reynaud từ chức ngày 16/6.'),
    cond: h => h.war('GER', 'FRA') && h.alive('FRA') && h.isAI('FRA') && (h.axisCtrl('sedan') || h.axisCtrl('lille') || h.axisCtrl('amiens') || h.axisCtrl('reims') || h.axisCtrl('bastogne') || h.axisCtrl('namur')),
    effects: [
      { t: 'shock', n: 'FRA', amount: 80 }, { t: 'shock', n: 'ENG', amount: 40 },
      { t: 'damage', name: '6e Armée', amount: 40 }, { t: 'damage', name: '3e Armée', amount: 30 }, { t: 'damage', name: '5e Armée', amount: 30 }, { t: 'damage', name: '8e Armée', amount: 30 },
      { t: 'spawn', aiOnly: true, units: [D('GER', 'sedan', 'pz3e', 'Panzergruppe Guderian'), D('GER', 'amiens', 'pz4d', 'Panzergruppe Kleist'), D('GER', 'reims', 'ger_inf_39', '12. Armee'), D('GER', 'lille', 'pz38t', 'XV. Armeekorps (mot.)', 'hoth'), D('GER', 'namur', 'ger_mot', 'XIV. Armeekorps (mot.)'), D('GER', 'luxembourg', 'ju87b', 'Stukageschwader 1')], near: ['sedan', 'amiens', 'reims', 'lille', 'namur', 'bastogne', 'luxembourg', 'liege', 'aachen', 'koblenz'] },
    ],
  },
  {
    id: 'dynamo', date: '1940-05-26', kind: 'naval', place: 'dunkerque',
    title: T('Operation Dynamo: the miracle of Dunkirk', 'Chiến dịch Dynamo: phép màu Dunkirk'),
    text: T('Trapped against the Channel, 338,226 British and French soldiers were lifted from the beaches and harbour of Dunkirk by destroyers and some 850 "little ships" between 26 May and 4 June. They left almost all their heavy equipment behind.',
      'Bị dồn ra sát biển Manche, 338.226 lính Anh và Pháp được khu trục hạm và khoảng 850 "tàu nhỏ" đưa khỏi bãi biển và cảng Dunkirk từ 26/5 đến 4/6. Họ bỏ lại gần như toàn bộ trang bị nặng.'),
    cond: h => h.war('GER', 'ENG') && h.axisCtrl('amiens') && h.isAI('ENG'),
    effects: [{ t: 'moveUnits', n: 'ENG', fromProvs: ['lille', 'dunkerque', 'amiens', 'gent', 'bruxelles', 'antwerpen', 'reims', 'sedan', 'namur', 'liege'], to: ['dover', 'portsmouth', 'london', 'norwich'], cat: 'land', str: 0.55 }],
  },
  {
    id: 'italy_war', date: '1940-06-10', kind: 'war', place: 'roma',
    title: T('Italy declares war', 'Ý tuyên chiến'),
    text: T('From the balcony of the Palazzo Venezia, Mussolini announced war on Britain and France, expecting a short conflict and a seat at the peace table. Roosevelt: "the hand that held the dagger has struck it into the back of its neighbour."',
      'Từ ban công Palazzo Venezia, Mussolini tuyên chiến với Anh và Pháp, mong một cuộc chiến ngắn và một ghế ở bàn hòa đàm. Roosevelt nói: "bàn tay cầm dao găm đã đâm vào lưng người láng giềng."'),
    cond: h => h.alive('ITA') && h.alive('FRA') && h.war('GER', 'FRA'),
    effects: [{ t: 'faction', n: 'ITA', f: 'axis' }, { t: 'war', a: 'ITA', b: 'FRA' }, { t: 'war', a: 'ITA', b: 'ENG' }],
    choice: { actor: 'ITA', yes: T('Declare war', 'Tuyên chiến'), no: T('Remain non-belligerent', 'Tiếp tục không tham chiến') },
  },
  {
    id: 'fall_of_france', date: '1940-05-20', kind: 'surrender', place: 'paris',
    title: T('The fall of France', 'Nước Pháp thất thủ'),
    text: T('The Germans entered an undefended Paris on 14 June. Marshal Pétain asked for an armistice, signed on 22 June in the same railway carriage at Compiègne used in 1918. Northern and western France was occupied; a French State based at Vichy kept the south and the empire. From London, General de Gaulle called on the French to continue the fight.',
      'Quân Đức vào Paris bỏ ngỏ ngày 14/6. Thống chế Pétain xin đình chiến, ký ngày 22/6 trong chính toa tàu ở Compiègne từng dùng năm 1918. Miền bắc và miền tây nước Pháp bị chiếm đóng; Nhà nước Pháp đặt tại Vichy giữ miền nam và các thuộc địa. Từ London, tướng de Gaulle kêu gọi người Pháp tiếp tục chiến đấu.'),
    // France asked for an armistice before Paris was the last line: the cabinet gave up once the front had collapsed
    cond: h => h.alive('FRA') && (h.axisCtrl('paris') || h.isAI('FRA') && h.date >= '1940-06-14' && h.axisHeld('FRA') >= 6),
    effects: [
      { t: 'activate', n: 'VIC', faction: 'neutral' },
      { t: 'transfer', to: 'VIC', provs: [...FRANCE_FREE_ZONE, ...FRENCH_NORTH_AFRICA, ...TUNISIA, ...LEVANT], owner: true, from: ['FRA'] },
      { t: 'convertUnits', from: 'FRA', to: 'VIC', provs: [...FRANCE_FREE_ZONE, ...FRENCH_NORTH_AFRICA, ...TUNISIA, ...LEVANT] },
      { t: 'transfer', to: 'GER', provs: ALSACE_LORRAINE, owner: true },
      { t: 'transfer', to: 'GER', provs: FRANCE_OCCUPIED, from: ['FRA', 'ENG'] },
      { t: 'removeUnits', n: 'FRA', provs: [...FRANCE_OCCUPIED, ...ALSACE_LORRAINE] },
      { t: 'peace', a: 'GER', b: 'VIC' }, { t: 'peace', a: 'ITA', b: 'VIC' },
      { t: 'exile', n: 'FRA' },
      { t: 'spawn', units: [D('FRA', 'london', 'fra_inf_39', 'Forces françaises libres', 'degaulle', 40)], near: ['london', 'portsmouth', 'dover', 'plymouth', 'alexandria', 'cairo'] },
    ],
    choice: {
      actor: 'FRA', yes: T('Ask for an armistice (historical)', 'Xin đình chiến (như lịch sử)'), no: T('Fight on from North Africa', 'Tiếp tục chiến đấu từ Bắc Phi'),
      altEffects: [
        { t: 'transfer', to: 'GER', provs: FRANCE_OCCUPIED, from: ['FRA'] },
        { t: 'removeUnits', n: 'FRA', provs: FRANCE_OCCUPIED },
      ],
    },
  },
  {
    id: 'mers_el_kebir', date: '1940-07-03', kind: 'naval', place: 'oran',
    title: T('Mers-el-Kébir', 'Mers-el-Kébir'),
    text: T('Fearing the French fleet would fall into German hands, Britain\'s Force H opened fire on French ships at Mers-el-Kébir after Admiral Gensoul rejected an ultimatum. The battleship Bretagne blew up; 1,297 French sailors were killed.',
      'Lo sợ hạm đội Pháp rơi vào tay Đức, Lực lượng H của Anh khai hỏa vào tàu Pháp ở Mers-el-Kébir sau khi đô đốc Gensoul bác bỏ tối hậu thư. Thiết giáp hạm Bretagne nổ tung; 1.297 thủy thủ Pháp thiệt mạng.'),
    cond: h => h.alive('VIC') && h.war('ENG', 'GER') && h.isAI('VIC'),
    effects: [{ t: 'destroy', name: '1re Escadre' }, { t: 'damage', name: 'Force de Raid', amount: 45 }],
  },
  {
    id: 'battle_of_britain', date: '1940-07-10', kind: 'air', place: 'london',
    title: T('The Battle of Britain', 'Trận chiến nước Anh'),
    text: T('The Luftwaffe set out to destroy the RAF as a prelude to invasion (Operation Sea Lion). Radar, the Dowding System and pilots from Britain, Poland, Czechoslovakia, Canada and the Commonwealth held. "Never in the field of human conflict was so much owed by so many to so few."',
      'Luftwaffe tìm cách tiêu diệt RAF để mở đường cho cuộc đổ bộ (chiến dịch Sư tử biển). Radar, hệ thống Dowding và các phi công Anh, Ba Lan, Tiệp Khắc, Canada cùng Khối Thịnh vượng chung đã trụ vững. "Chưa bao giờ trong lịch sử xung đột của nhân loại, lại có nhiều người mang ơn một số ít người đến thế."'),
    cond: h => h.war('GER', 'ENG') && h.alive('ENG'),
    effects: [{ t: 'spawn', units: [D('POL', 'london', 'hurricane', 'No. 303 (Polish) Squadron', 'urbanowicz'), D('ENG', 'dover', 'spitfire1', 'No. 10 Group')], near: ['london', 'dover', 'portsmouth', 'norwich', 'birmingham'] }],
  },
  {
    id: 'baltic_occupation', date: '1940-06-15', kind: 'politics', place: 'riga',
    title: T('Soviet occupation of the Baltic states', 'Liên Xô chiếm đóng các nước Baltic'),
    text: T('Moscow issued ultimatums to Lithuania, Latvia and Estonia and sent in the Red Army. After rigged elections the three republics were annexed in August 1940; tens of thousands were deported to Siberia in June 1941.',
      'Moskva gửi tối hậu thư tới Litva, Latvia và Estonia rồi đưa Hồng quân vào. Sau các cuộc bầu cử gian lận, ba nước bị sáp nhập tháng 8/1940; hàng chục nghìn người bị trục xuất sang Siberia tháng 6/1941.'),
    cond: h => h.alive('SOV') && h.alive('LAT') && !h.war('SOV', 'GER'),
    effects: [{ t: 'annex', n: 'LIT', by: 'SOV' }, { t: 'annex', n: 'LAT', by: 'SOV' }, { t: 'annex', n: 'EST', by: 'SOV' }],
    choice: { actor: 'SOV', yes: T('Occupy the Baltic states', 'Chiếm đóng các nước Baltic'), no: T('Respect their neutrality', 'Tôn trọng trung lập của họ') },
  },
  {
    id: 'bessarabia', date: '1940-06-28', kind: 'treaty', place: 'chisinau',
    title: T('Bessarabia and Northern Bukovina ceded to the USSR', 'Bessarabia và Bắc Bukovina nhượng cho Liên Xô'),
    text: T('A Soviet ultimatum gave Romania 24 hours to hand over Bessarabia and Northern Bukovina. Isolated after the fall of France, King Carol II gave in.',
      'Tối hậu thư Liên Xô cho Romania 24 giờ để trao Bessarabia và Bắc Bukovina. Bị cô lập sau khi Pháp thất thủ, Vua Carol II nhượng bộ.'),
    cond: h => h.alive('SOV') && h.alive('ROM') && h.ctrl('chisinau') === 'ROM' && !h.war('SOV', 'GER'),
    effects: [{ t: 'transfer', to: 'SOV', provs: ['chisinau', 'cetatea_alba', 'cernauti'], owner: true, from: ['ROM'] }],
    choice: { actor: 'ROM', yes: T('Yield to the ultimatum', 'Chấp nhận tối hậu thư'), no: T('Resist!', 'Kháng cự!'), altEffects: [{ t: 'war', a: 'SOV', b: 'ROM' }] },
  },
  {
    id: 'vienna_award', date: '1940-08-30', kind: 'treaty', place: 'cluj',
    title: T('The Second Vienna Award', 'Phán quyết Viên lần thứ hai'),
    text: T('Arbitrated by Germany and Italy, Romania was forced to return Northern Transylvania – 43,000 km² with 2.6 million people – to Hungary.',
      'Dưới sự phân xử của Đức và Ý, Romania buộc phải trả Bắc Transylvania – 43.000 km² với 2,6 triệu dân – cho Hungary.'),
    cond: h => h.alive('ROM') && h.alive('HUN') && h.ctrl('cluj') === 'ROM',
    effects: [{ t: 'transfer', to: 'HUN', provs: ['cluj', 'oradea', 'satu_mare', 'targu_mures'], owner: true, from: ['ROM'] }],
    choice: { actor: 'ROM', yes: T('Accept the award', 'Chấp nhận phán quyết'), no: T('Reject it', 'Bác bỏ'), altEffects: [] },
  },
  {
    id: 'craiova', date: '1940-09-07', kind: 'treaty', place: 'dobrich',
    title: T('Treaty of Craiova', 'Hiệp ước Craiova'),
    text: T('Romania returned Southern Dobruja to Bulgaria – the only territorial change of the period that survived the war.',
      'Romania trả Nam Dobruja cho Bulgaria – thay đổi lãnh thổ duy nhất thời kỳ này còn giữ được sau chiến tranh.'),
    cond: h => h.alive('ROM') && h.alive('BUL') && h.ctrl('dobrich') === 'ROM',
    effects: [{ t: 'transfer', to: 'BUL', provs: ['dobrich'], owner: true, from: ['ROM'] }],
  },
  {
    id: 'bismarck_commissioned', date: '1940-08-24', kind: 'naval', place: 'kiel',
    title: T('Bismarck commissioned', 'Bismarck được đưa vào biên chế'),
    text: T('The largest warship yet built in Europe joined the Kriegsmarine at Hamburg.', 'Chiến hạm lớn nhất từng được đóng ở châu Âu gia nhập Kriegsmarine tại Hamburg.'),
    cond: h => h.alive('GER') && h.ctrl('kiel') === 'GER',
    effects: [{ t: 'spawn', units: [D('GER', 'kiel', 'bismarck', 'Bismarck', 'luetjens')], near: ['kiel', 'wilhelmshaven', 'hamburg'] }],
  },
  {
    id: 'littorio', date: '1940-05-06', kind: 'naval', place: 'taranto',
    title: T('Littorio and Vittorio Veneto commissioned', 'Littorio và Vittorio Veneto được đưa vào biên chế'),
    text: T('Italy\'s two new 41,000-ton battleships join the fleet at Taranto.', 'Hai thiết giáp hạm 41.000 tấn mới của Ý gia nhập hạm đội ở Taranto.'),
    cond: h => h.alive('ITA') && h.ctrl('taranto') === 'ITA',
    effects: [{ t: 'spawn', units: [D('ITA', 'taranto', 'littorio', 'Littorio / Vittorio Veneto', 'iachino')], near: ['taranto', 'napoli'] }],
  },
  {
    id: 'kgv', date: '1940-12-11', kind: 'naval', place: 'scapa_flow',
    title: T('HMS King George V joins the Home Fleet', 'HMS King George V gia nhập Hạm đội Nhà quốc'),
    text: T('The first of Britain\'s new fast battleships, soon followed by Prince of Wales.', 'Chiếc đầu tiên trong lớp thiết giáp hạm nhanh mới của Anh, nhanh chóng có Prince of Wales theo sau.'),
    cond: h => h.alive('ENG'),
    effects: [{ t: 'spawn', units: [D('ENG', 'scapa_flow', 'kgv', 'HMS King George V / Prince of Wales')], near: ['scapa_flow', 'glasgow', 'portsmouth'] }],
  },
  {
    id: 'illustrious', date: '1940-08-30', kind: 'naval', place: 'alexandria',
    title: T('HMS Illustrious reaches the Mediterranean', 'HMS Illustrious tới Địa Trung Hải'),
    text: T('The armoured carrier joined Cunningham\'s fleet at Alexandria.', 'Tàu sân bay bọc thép gia nhập hạm đội của Cunningham ở Alexandria.'),
    cond: h => h.alive('ENG') && h.ctrl('alexandria') === 'ENG',
    effects: [{ t: 'spawn', units: [D('ENG', 'alexandria', 'illustrious', 'HMS Illustrious')], near: ['alexandria', 'valletta', 'gibraltar'] }],
  },
  {
    id: 'italy_greece', date: '1940-10-28', kind: 'war', place: 'ioannina',
    title: T('Italy invades Greece – "Ochi!"', 'Ý tấn công Hy Lạp – "Ochi!"'),
    text: T('At 03:00 the Italian ambassador handed Prime Minister Metaxas an ultimatum. His answer – "Alors, c\'est la guerre" – is remembered as "Ochi" (No). Within weeks the Greek army had pushed the invaders back into Albania.',
      'Lúc 3:00 sáng, đại sứ Ý trao tối hậu thư cho Thủ tướng Metaxas. Câu trả lời của ông – "Vậy thì chiến tranh" – được nhớ đến như tiếng "Ochi" (Không). Chỉ trong vài tuần, quân Hy Lạp đẩy kẻ xâm lược lùi về Albania.'),
    cond: h => h.alive('GRE') && h.alive('ITA') && h.faction('ITA') === 'axis',
    effects: [{ t: 'faction', n: 'GRE', f: 'allies' }, { t: 'war', a: 'ITA', b: 'GRE' }],
    choice: { actor: 'ITA', yes: T('Invade Greece', 'Tấn công Hy Lạp'), no: T('Call it off', 'Hủy bỏ') },
  },
  {
    id: 'taranto', date: '1940-11-11', kind: 'naval', place: 'taranto',
    title: T('The raid on Taranto', 'Trận tập kích Taranto'),
    text: T('Twenty-one Swordfish biplanes from HMS Illustrious attacked the Italian fleet at anchor at night, sinking or crippling three battleships for the loss of two aircraft. Japanese naval officers studied the raid closely.',
      'Hai mươi mốt máy bay hai tầng cánh Swordfish từ HMS Illustrious tập kích ban đêm hạm đội Ý đang neo đậu, đánh chìm hoặc làm tê liệt ba thiết giáp hạm, chỉ mất hai máy bay. Các sĩ quan hải quân Nhật nghiên cứu rất kỹ trận này.'),
    cond: h => h.war('ITA', 'ENG') && h.isAI('ITA'),
    effects: [{ t: 'damage', name: 'Conte di Cavour / Giulio Cesare', amount: 70 }, { t: 'damage', name: 'Littorio / Vittorio Veneto', amount: 30 }],
  },
  {
    id: 'tripartite_minors', date: '1940-11-20', kind: 'politics', place: 'budapest',
    title: T('Hungary, Romania and Slovakia join the Axis', 'Hungary, Romania và Slovakia gia nhập phe Trục'),
    text: T('Hungary (20 Nov), Romania (23 Nov) and Slovakia (24 Nov) signed the Tripartite Pact. A German military mission arrived to guard the Ploiești oil fields.',
      'Hungary (20/11), Romania (23/11) và Slovakia (24/11) ký Hiệp ước Ba bên. Một phái bộ quân sự Đức tới bảo vệ các mỏ dầu Ploiești.'),
    cond: h => h.alive('GER') && h.faction('GER') === 'axis',
    effects: [
      { t: 'faction', n: 'HUN', f: 'axis' }, { t: 'faction', n: 'ROM', f: 'axis' },
      { t: 'spawn', units: [D('GER', 'ploiesti', 'ger_inf_39', 'Deutsche Heeresmission Rumänien', undefined, 70)], near: ['ploiesti', 'bucuresti'] },
    ],
  },
  {
    id: 'compass', date: '1940-12-09', kind: 'battle', place: 'sidi_barrani',
    title: T('Operation Compass', 'Chiến dịch Compass'),
    text: T('O\'Connor\'s Western Desert Force – 36,000 men – attacked the Italian camps at Sidi Barrani. In two months it advanced 800 km to Beda Fomm and took 130,000 prisoners.',
      'Lực lượng Sa mạc phía Tây của O\'Connor – 36.000 quân – tấn công các doanh trại Ý ở Sidi Barrani. Trong hai tháng họ tiến 800 km tới Beda Fomm và bắt 130.000 tù binh.'),
    cond: h => h.war('ITA', 'ENG') && h.ctrl('cairo') === 'ENG',
    effects: [{ t: 'spawn', units: [D('ENG', 'mersa_matruh', 'matilda2', '7th Royal Tank Regiment'), D('ENG', 'alexandria', 'eng_commonwealth', '6th Australian Division')], near: ['mersa_matruh', 'el_alamein', 'alexandria', 'cairo'] }],
  },

  // ============================ 1941 ============================
  {
    id: 'afrika_korps', date: '1941-02-12', kind: 'war', place: 'tripoli',
    title: T('The Afrika Korps lands in Tripoli', 'Quân đoàn châu Phi đổ bộ Tripoli'),
    text: T('With the Italians in retreat, Hitler sent a "blocking force" under a little-known general, Erwin Rommel. He attacked at once, besieged Tobruk and reached the Egyptian border by April.',
      'Khi quân Ý đang rút chạy, Hitler gửi một "lực lượng chặn" dưới quyền một vị tướng ít tiếng tăm, Erwin Rommel. Ông tấn công ngay, vây Tobruk và tới biên giới Ai Cập vào tháng 4.'),
    cond: h => h.war('ITA', 'ENG') && h.ctrl('tripoli') === 'ITA' && h.alive('GER'),
    effects: [{ t: 'spawn', units: [D('GER', 'tripoli', 'pz3e', 'Deutsches Afrikakorps', 'rommel'), D('GER', 'tripoli', 'bf109e', 'I./JG 27', 'marseille')], near: ['tripoli', 'misrata', 'sirte', 'benghazi'] }],
    choice: { actor: 'GER', yes: T('Send the Afrika Korps', 'Gửi Quân đoàn châu Phi'), no: T('Leave Africa to Italy', 'Để châu Phi cho Ý'), altEffects: [] },
  },
  {
    id: 'lend_lease', date: '1941-03-11', kind: 'politics', place: 'london',
    title: T('Lend-Lease', 'Đạo luật Lend-Lease'),
    text: T('Roosevelt signed the Lend-Lease Act, making the United States the "arsenal of democracy". Over the war it delivered $50 billion of supplies, two-thirds to Britain.',
      'Roosevelt ký Đạo luật Lend-Lease, biến Hoa Kỳ thành "kho vũ khí của dân chủ". Suốt cuộc chiến, nó cung cấp 50 tỷ USD hàng hóa, 2/3 cho Anh.'),
    cond: h => h.alive('ENG'),
    effects: [{ t: 'funds', n: 'ENG', amount: 250 }],
  },
  {
    id: 'bulgaria_axis', date: '1941-03-01', kind: 'politics', place: 'sofia',
    title: T('Bulgaria joins the Axis', 'Bulgaria gia nhập phe Trục'),
    text: T('Bulgaria signed the Tripartite Pact and allowed the German 12th Army to deploy on its territory against Greece.', 'Bulgaria ký Hiệp ước Ba bên và cho phép Tập đoàn quân 12 của Đức triển khai trên lãnh thổ để chống Hy Lạp.'),
    cond: h => h.alive('BUL') && h.alive('GER'),
    effects: [{ t: 'faction', n: 'BUL', f: 'axis' }, { t: 'spawn', units: [D('GER', 'plovdiv', 'ger_inf_39', '12. Armee', 'list'), D('GER', 'sofia', 'pz3e', 'XL. Armeekorps (mot.)')], near: ['plovdiv', 'sofia', 'burgas', 'pleven'] }],
  },
  {
    id: 'yugoslav_invasion', date: '1941-04-06', kind: 'war', place: 'beograd',
    title: T('Operation Punishment: Yugoslavia and Greece invaded', 'Chiến dịch Trừng phạt: Nam Tư và Hy Lạp bị xâm lược'),
    text: T('After a coup in Belgrade overthrew the government that had joined the Axis, Hitler ordered Yugoslavia destroyed. Belgrade was bombed on 6 April; German, Italian and Hungarian armies overran the country in eleven days while the 12th Army struck Greece.',
      'Sau khi cuộc đảo chính ở Belgrade lật đổ chính phủ vừa gia nhập phe Trục, Hitler ra lệnh hủy diệt Nam Tư. Belgrade bị ném bom ngày 6/4; quân Đức, Ý và Hungary tràn ngập đất nước trong mười một ngày trong khi Tập đoàn quân 12 đánh vào Hy Lạp.'),
    cond: h => h.alive('YUG') && h.alive('GER'),
    effects: [
      { t: 'faction', n: 'YUG', f: 'allies' }, { t: 'faction', n: 'GRE', f: 'allies' },
      { t: 'war', a: 'GER', b: 'YUG' }, { t: 'war', a: 'GER', b: 'GRE' }, { t: 'war', a: 'ITA', b: 'YUG' }, { t: 'war', a: 'HUN', b: 'YUG' },
      { t: 'spawn', aiOnly: true, units: [D('GER', 'graz', 'pz3j', '2. Armee'), D('GER', 'klagenfurt', 'ger_mtn', 'XLIX. Gebirgskorps'), D('GER', 'ploiesti', 'pz4d', '1. Panzergruppe', 'kleist')], near: ['graz', 'klagenfurt', 'timisoara', 'sofia', 'pleven', 'ploiesti'] },
    ],
    choice: { actor: 'GER', yes: T('Invade Yugoslavia and Greece', 'Xâm lược Nam Tư và Hy Lạp'), no: T('Hold back', 'Kiềm chế') },
  },
  {
    id: 'yugoslavia_partition', date: '1941-04-17', kind: 'treaty', place: 'zagreb',
    title: T('Yugoslavia partitioned', 'Nam Tư bị chia cắt'),
    text: T('The Independent State of Croatia (NDH) was proclaimed on 10 April. Italy annexed Ljubljana and Dalmatia, Hungary took Bačka, Bulgaria took Macedonia, and Germany occupied Serbia. Resistance began almost at once – royalist Chetniks and Tito\'s Partisans.',
      'Nhà nước Độc lập Croatia (NDH) được tuyên bố ngày 10/4. Ý sáp nhập Ljubljana và Dalmatia, Hungary lấy Bačka, Bulgaria lấy Macedonia, Đức chiếm đóng Serbia. Kháng chiến bắt đầu gần như ngay lập tức – phe Chetnik bảo hoàng và du kích của Tito.'),
    cond: h => !h.alive('YUG') && h.fired('yugoslav_invasion'),
    effects: [
      { t: 'activate', n: 'CRO', faction: 'axis' },
      { t: 'transfer', to: 'CRO', provs: ['zagreb', 'banja_luka', 'sarajevo', 'osijek', 'mostar', 'dubrovnik'], owner: true, from: ['GER', 'ITA', 'HUN', 'BUL', 'YUG'] },
      { t: 'transfer', to: 'ITA', provs: ['ljubljana', 'split', 'podgorica'], owner: true, from: ['GER', 'ITA', 'HUN', 'BUL', 'YUG', 'CRO'] },
      { t: 'transfer', to: 'HUN', provs: ['novi_sad'], owner: true, from: ['GER', 'ITA', 'HUN', 'BUL', 'YUG'] },
      { t: 'transfer', to: 'BUL', provs: ['skopje', 'bitola'], owner: true, from: ['GER', 'ITA', 'HUN', 'BUL', 'YUG'] },
      { t: 'transfer', to: 'GER', provs: ['beograd', 'nis', 'uzice'], from: ['GER', 'ITA', 'HUN', 'BUL', 'YUG'] },
    ],
  },
  {
    id: 'greece_occupation', date: '1941-04-23', kind: 'treaty', place: 'athens',
    title: T('Greece occupied', 'Hy Lạp bị chiếm đóng'),
    text: T('The Greek army in Epirus capitulated on 20–23 April; British and Commonwealth troops evacuated to Crete and Egypt. The country was divided into German, Italian and Bulgarian zones. The famine of the winter of 1941–42 killed tens of thousands in Athens.',
      'Quân Hy Lạp ở Epirus đầu hàng ngày 20–23/4; quân Anh và Khối Thịnh vượng chung di tản sang Crete và Ai Cập. Đất nước bị chia thành các vùng chiếm đóng của Đức, Ý và Bulgaria. Nạn đói mùa đông 1941–42 giết chết hàng chục nghìn người ở Athens.'),
    cond: h => !h.alive('GRE') && h.fired('yugoslav_invasion'),
    effects: [
      { t: 'transfer', to: 'BUL', provs: ['kavala', 'alexandroupoli'], owner: true, from: ['GER', 'ITA', 'BUL', 'GRE'] },
      { t: 'transfer', to: 'GER', provs: ['thessaloniki', 'athens', 'chania', 'heraklion'], from: ['GER', 'ITA', 'BUL', 'GRE'] },
      { t: 'transfer', to: 'ITA', provs: ['ioannina', 'larissa', 'patras', 'kalamata', 'florina'], from: ['GER', 'ITA', 'BUL', 'GRE'] },
    ],
  },
  {
    id: 'anglo_iraqi', date: '1941-05-02', kind: 'war', place: 'baghdad',
    title: T('The Anglo-Iraqi War', 'Chiến tranh Anh–Iraq'),
    text: T('Rashid Ali al-Gaylani seized power in Baghdad in a pro-Axis coup and besieged the RAF base at Habbaniya. A British relief column, "Habforce", crossed the desert from Transjordan.',
      'Rashid Ali al-Gaylani nắm quyền ở Baghdad bằng một cuộc đảo chính thân phe Trục và bao vây căn cứ RAF ở Habbaniya. Một đoàn quân cứu viện Anh, "Habforce", vượt sa mạc từ Transjordan.'),
    cond: h => h.alive('IRQ') && h.alive('ENG'),
    effects: [{ t: 'faction', n: 'IRQ', f: 'axis' }, { t: 'war', a: 'IRQ', b: 'ENG', solo: true }, { t: 'spawn', units: [D('ENG', 'basra', 'eng_commonwealth', '10th Indian Division', 'slim'), D('ENG', 'amman', 'eng_inf_39', 'Habforce', undefined, 70)], near: ['basra', 'amman', 'maan', 'haifa', 'jerusalem'] }],
  },
  {
    id: 'denmark_strait', date: '1941-05-24', kind: 'naval', place: 'faroe',
    title: T('Battle of the Denmark Strait', 'Trận eo biển Đan Mạch'),
    text: T('Bismarck and Prinz Eugen met HMS Hood and Prince of Wales. At 06:00 a shell from Bismarck struck Hood\'s magazines; she blew up and sank in three minutes. Only three of her 1,418 crew survived.',
      'Bismarck và Prinz Eugen chạm trán HMS Hood và Prince of Wales. Lúc 6:00, một quả đạn của Bismarck trúng kho đạn của Hood; con tàu nổ tung và chìm trong ba phút. Chỉ ba trong số 1.418 thủy thủ sống sót.'),
    cond: h => h.unit('HMS Hood') && h.unit('Bismarck') && h.war('GER', 'ENG') && h.isAI('ENG') && h.isAI('GER'),
    effects: [{ t: 'destroy', name: 'HMS Hood' }, { t: 'damage', name: 'Bismarck', amount: 25 }],
  },
  {
    id: 'bismarck_sunk', date: '1941-05-27', kind: 'naval', place: 'biscay',
    title: T('The sinking of the Bismarck', 'Bismarck bị đánh chìm'),
    text: T('A torpedo from a Swordfish of Ark Royal jammed Bismarck\'s rudders. The next morning King George V and Rodney pounded her into a wreck; she sank with more than 2,000 men.',
      'Một quả ngư lôi từ chiếc Swordfish của Ark Royal làm kẹt bánh lái Bismarck. Sáng hôm sau, King George V và Rodney nã pháo biến nó thành đống đổ nát; con tàu chìm cùng hơn 2.000 người.'),
    cond: h => h.fired('denmark_strait') && h.unit('Bismarck') && h.isAI('GER'),
    effects: [{ t: 'destroy', name: 'Bismarck' }],
  },
  {
    id: 'syria_campaign', date: '1941-06-08', kind: 'war', place: 'beirut',
    title: T('Operation Exporter: Syria and Lebanon', 'Chiến dịch Exporter: Syria và Liban'),
    text: T('To stop Vichy France letting German aircraft use Syrian airfields, British, Australian, Indian and Free French forces invaded the Levant. General Dentz signed the Armistice of Saint Jean d\'Acre on 14 July.',
      'Để ngăn Pháp Vichy cho máy bay Đức dùng sân bay Syria, quân Anh, Úc, Ấn Độ và Pháp Tự do tấn công vùng Levant. Tướng Dentz ký hiệp định đình chiến Saint Jean d\'Acre ngày 14/7.'),
    cond: h => h.alive('VIC') && h.ctrl('beirut') === 'VIC' && h.alive('ENG'),
    effects: [{ t: 'war', a: 'ENG', b: 'VIC', solo: true }, { t: 'spawn', units: [D('ENG', 'haifa', 'eng_commonwealth', '7th Australian Division'), D('FRA', 'jerusalem', 'fra_inf_39', '1re Division française libre', 'koenig', 70)], near: ['haifa', 'jerusalem', 'amman'] }],
  },
  {
    id: 'acre_armistice', date: '1941-07-14', kind: 'treaty', place: 'beirut',
    title: T('Armistice of Saint Jean d\'Acre', 'Hiệp định đình chiến Saint Jean d\'Acre'),
    text: T('Vichy forces in the Levant laid down their arms. Syria and Lebanon passed to Free French administration.', 'Quân Vichy ở Levant hạ vũ khí. Syria và Liban chuyển sang quyền quản lý của Pháp Tự do.'),
    cond: h => h.war('ENG', 'VIC') && h.alliesCtrl('beirut'),
    effects: [{ t: 'peace', a: 'ENG', b: 'VIC' }, { t: 'transfer', to: 'FRA', provs: LEVANT, owner: true, from: ['VIC', 'ENG'] }],
  },
  {
    id: 'aufbau_ost', date: '1941-06-01', kind: 'politics', place: 'warszawa',
    title: T('Aufmarsch Ost: three million men on the Soviet border', 'Aufmarsch Ost: ba triệu quân ở biên giới Liên Xô'),
    text: T('Throughout spring 1941 the Wehrmacht moved 153 divisions, 3,500 tanks and 2,700 aircraft to the East. Stalin dismissed over 80 warnings, including from his own spy Richard Sorge.',
      'Suốt mùa xuân 1941, Wehrmacht chuyển 153 sư đoàn, 3.500 xe tăng và 2.700 máy bay sang phía Đông. Stalin bỏ qua hơn 80 lời cảnh báo, kể cả từ điệp viên Richard Sorge của chính mình.'),
    cond: h => h.alive('GER') && h.alive('SOV') && !h.war('GER', 'SOV') && h.owner('warszawa') === 'GER',
    effects: [{
      t: 'spawn', aiOnly: true, near: ['koenigsberg', 'insterburg', 'allenstein', 'ciechanow', 'siedlce', 'warszawa', 'radom', 'lublin', 'chelm', 'zamosc', 'krakow', 'tarnow'],
      units: [
        D('GER', 'insterburg', 'pz3j', 'Panzergruppe 4', 'hoepner'), D('GER', 'allenstein', 'ger_inf_39', '18. Armee', 'kuechler'),
        D('GER', 'siedlce', 'pz38t', 'Panzergruppe 3', 'hoth'), D('GER', 'warszawa', 'ger_inf_39', '9. Armee'),
        D('GER', 'chelm', 'pz3j', 'Panzergruppe 2', 'guderian'), D('GER', 'lublin', 'ger_inf_39', '4. Armee', 'kluge'),
        D('GER', 'zamosc', 'pz4d', 'Panzergruppe 1', 'kleist'), D('GER', 'krakow', 'ger_inf_39', '17. Armee'),
        D('GER', 'radom', 'ger_inf_39', '6. Armee', 'reichenau'), D('GER', 'warszawa', 'ju87b', 'VIII. Fliegerkorps', 'richthofen'),
      ],
    }],
  },
  {
    id: 'barbarossa', date: '1941-06-22', kind: 'war', place: 'brzesc',
    title: T('Operation Barbarossa', 'Chiến dịch Barbarossa'),
    text: T('At 03:15 on 22 June 1941 – the anniversary of Napoleon\'s invasion – the largest invasion force in history attacked the Soviet Union along a 2,900 km front. The Luftwaffe destroyed 1,200 Soviet aircraft on the first day, most of them on the ground.',
      'Lúc 3:15 sáng 22/6/1941 – đúng ngày Napoleon xâm lược Nga năm 1812 – lực lượng xâm lược lớn nhất lịch sử tấn công Liên Xô trên mặt trận dài 2.900 km. Ngay ngày đầu, Luftwaffe phá hủy 1.200 máy bay Liên Xô, phần lớn còn nằm trên mặt đất.'),
    cond: h => h.alive('GER') && h.alive('SOV') && !h.war('GER', 'SOV'),
    effects: [
      { t: 'faction', n: 'SOV', f: 'allies' },
      { t: 'war', a: 'GER', b: 'SOV' }, { t: 'war', a: 'ROM', b: 'SOV' }, { t: 'war', a: 'ITA', b: 'SOV' }, { t: 'war', a: 'SLO', b: 'SOV' },
    ],
    choice: { actor: 'GER', yes: T('Launch Barbarossa', 'Phát động Barbarossa'), no: T('Keep the pact with Stalin', 'Giữ hiệp ước với Stalin') },
  },
  {
    id: 'continuation_war', date: '1941-06-25', kind: 'war', place: 'viipuri',
    title: T('Finland\'s Continuation War', 'Chiến tranh Tiếp diễn của Phần Lan'),
    text: T('After Soviet bombers struck Finnish cities, Finland declared it was at war – to recover the land lost in 1940.', 'Sau khi máy bay ném bom Liên Xô tấn công các thành phố Phần Lan, Phần Lan tuyên bố tham chiến – để lấy lại vùng đất đã mất năm 1940.'),
    cond: h => h.war('GER', 'SOV') && h.alive('FIN') && !h.war('FIN', 'SOV'),
    effects: [{ t: 'faction', n: 'FIN', f: 'axis' }, { t: 'war', a: 'FIN', b: 'SOV' }],
    choice: { actor: 'FIN', yes: T('Join the war', 'Tham chiến'), no: T('Stay neutral', 'Giữ trung lập') },
  },
  {
    id: 'hungary_barbarossa', date: '1941-06-27', kind: 'war', place: 'budapest',
    title: T('Hungary declares war on the USSR', 'Hungary tuyên chiến với Liên Xô'),
    text: T('After the unexplained bombing of Kassa, Hungary joined the war against the Soviet Union.', 'Sau vụ ném bom bí ẩn xuống Kassa, Hungary tham gia cuộc chiến chống Liên Xô.'),
    cond: h => h.war('GER', 'SOV') && h.alive('HUN'),
    effects: [{ t: 'war', a: 'HUN', b: 'SOV' }],
  },
  {
    id: 'blue_division', date: '1941-07-13', kind: 'politics', place: 'madrid',
    title: T('Spain sends the Blue Division', 'Tây Ban Nha gửi Sư đoàn Xanh'),
    text: T('Officially neutral, Franco allowed 18,000 Spanish volunteers to fight in Russia as the German 250th Infantry Division.', 'Chính thức trung lập, Franco cho phép 18.000 tình nguyện viên Tây Ban Nha chiến đấu ở Nga với tên Sư đoàn Bộ binh 250 của Đức.'),
    cond: h => h.war('GER', 'SOV') && h.alive('SPA'),
    effects: [{ t: 'spawn', units: [D('GER', 'warszawa', 'ger_inf_39', 'División Azul (250. ID)', undefined, 80)], near: ['novgorod', 'pskov', 'velikiye_luki', 'vitebsk', 'minsk', 'warszawa', 'koenigsberg'] }],
  },
  {
    id: 'iran', date: '1941-08-25', kind: 'war', place: 'tehran',
    title: T('Anglo-Soviet invasion of Iran', 'Anh–Xô tấn công Iran'),
    text: T('To secure the oil fields and a supply route to the USSR (the "Persian Corridor"), British and Soviet forces invaded neutral Iran. Reza Shah abdicated in favour of his son.',
      'Để bảo vệ mỏ dầu và tuyến tiếp tế cho Liên Xô ("Hành lang Ba Tư"), quân Anh và Liên Xô tấn công Iran trung lập. Reza Shah thoái vị nhường ngôi cho con trai.'),
    cond: h => h.alive('PER') && h.war('GER', 'SOV') && h.alive('ENG'),
    effects: [{ t: 'war', a: 'ENG', b: 'PER' }, { t: 'war', a: 'SOV', b: 'PER' }, { t: 'spawn', units: [D('ENG', 'basra', 'eng_commonwealth', 'Paiforce', undefined, 80), D('SOV', 'baku', 'sov_rifle_39', '47th Army')], near: ['basra', 'baku', 'yerevan', 'ganja'] }],
  },
  {
    id: 'leningrad_siege', date: '1941-09-08', kind: 'battle', place: 'leningrad',
    title: T('The siege of Leningrad begins', 'Cuộc vây hãm Leningrad bắt đầu'),
    text: T('German troops took Shlisselburg on Lake Ladoga, cutting Leningrad off by land. The siege lasted 872 days; around a million civilians died, most of them of hunger in the winter of 1941–42. Supplies crossed the frozen lake on the "Road of Life".',
      'Quân Đức chiếm Shlisselburg bên hồ Ladoga, cắt đứt Leningrad trên bộ. Cuộc vây hãm kéo dài 872 ngày; khoảng một triệu dân thường chết, phần lớn vì đói trong mùa đông 1941–42. Hàng tiếp tế đi qua mặt hồ đóng băng trên "Con đường Sự sống".'),
    cond: h => h.war('GER', 'SOV') && h.axisCtrl('novgorod') && h.ctrl('leningrad') === 'SOV',
    effects: [{ t: 'fort', provs: ['leningrad'], level: 2 }],
  },
  {
    id: 'moscow_counter', date: '1941-12-05', kind: 'battle', place: 'moskva',
    title: T('The Soviet winter counter-offensive at Moscow', 'Phản công mùa đông của Liên Xô ở Moskva'),
    text: T('With the Germans frozen at the gates of Moscow, Zhukov struck with fresh divisions brought from Siberia after Richard Sorge reported that Japan would not attack the USSR. The Wehrmacht was thrown back up to 250 km.',
      'Khi quân Đức chết cóng trước cửa ngõ Moskva, Zhukov tấn công bằng các sư đoàn mới chuyển về từ Siberia sau khi Richard Sorge báo rằng Nhật sẽ không tấn công Liên Xô. Wehrmacht bị đẩy lùi tới 250 km.'),
    cond: h => h.war('GER', 'SOV') && h.ctrl('moskva') === 'SOV',
    effects: [{ t: 'spawn', units: [D('SOV', 'moskva', 'sov_rifle_39', 'Siberian Rifle Divisions', 'zhukov'), D('SOV', 'moskva', 'sov_rifle_39', '1st Shock Army'), D('SOV', 'moskva', 't34_76', '1st Guards Tank Brigade', 'katukov'), D('SOV', 'moskva', 'sov_cav', '2nd Guards Cavalry Corps')], near: ['moskva', 'ryazan', 'tula', 'kalinin', 'yaroslavl', 'ivanovo', 'gorky', 'kaluga'] }],
  },
  {
    id: 'pearl_harbor', date: '1941-12-07', kind: 'chronicle', place: 'atl_north',
    title: T('Pearl Harbor', 'Trân Châu Cảng'),
    text: T('Japanese carrier aircraft attacked the US Pacific Fleet at Pearl Harbor, Hawaii, sinking or damaging eight battleships and killing 2,403 Americans. The United States declared war on Japan the next day.',
      'Máy bay từ tàu sân bay Nhật tấn công Hạm đội Thái Bình Dương của Mỹ ở Trân Châu Cảng, Hawaii, đánh chìm hoặc làm hư hại tám thiết giáp hạm và giết 2.403 người Mỹ. Ngày hôm sau, Hoa Kỳ tuyên chiến với Nhật.'),
    effects: [],
  },
  {
    id: 'usa_war', date: '1941-12-11', kind: 'war', place: 'london',
    title: T('Germany and Italy declare war on the United States', 'Đức và Ý tuyên chiến với Hoa Kỳ'),
    text: T('Honouring the Tripartite Pact, Hitler declared war on the United States in the Reichstag – a decision many historians consider his greatest blunder. Churchill: "So we had won after all!"',
      'Tôn trọng Hiệp ước Ba bên, Hitler tuyên chiến với Hoa Kỳ tại Quốc hội Đức – quyết định nhiều sử gia coi là sai lầm lớn nhất của ông ta. Churchill viết: "Vậy là cuối cùng chúng ta đã thắng!"'),
    cond: h => h.alive('GER'),
    effects: [{ t: 'faction', n: 'USA', f: 'allies' }, { t: 'war', a: 'GER', b: 'USA' }, { t: 'war', a: 'ITA', b: 'USA' }],
  },

  // ============================ 1942 ============================
  {
    id: 'usa_ulster', date: '1942-01-26', kind: 'politics', place: 'belfast',
    title: T('First American troops arrive in Europe', 'Lính Mỹ đầu tiên đến châu Âu'),
    text: T('The 34th Infantry Division landed in Northern Ireland – the first US troops in Europe.', 'Sư đoàn Bộ binh 34 đổ bộ lên Bắc Ireland – những lính Mỹ đầu tiên tới châu Âu.'),
    cond: h => h.war('USA', 'GER') && h.alliesCtrl('belfast'),
    effects: [{ t: 'spawn', units: [D('USA', 'belfast', 'usa_inf', '34th Infantry Division'), D('USA', 'london', 'usa_inf', '1st Infantry Division "Big Red One"')], near: ['belfast', 'glasgow', 'london', 'liverpool', 'portsmouth'] }],
  },
  {
    id: 'washington_home_fleet', date: '1942-04-03', kind: 'naval', place: 'scapa_flow',
    title: T('Task Force 39 joins the Home Fleet', 'Lực lượng Đặc nhiệm 39 gia nhập Hạm đội Nhà quốc'),
    text: T('USS Washington and the carrier Wasp reinforced the British Home Fleet to cover the Arctic convoys to Murmansk.', 'USS Washington và tàu sân bay Wasp tăng cường cho Hạm đội Nhà quốc Anh để yểm hộ các đoàn tàu Bắc Cực tới Murmansk.'),
    cond: h => h.war('USA', 'GER') && h.alliesCtrl('scapa_flow'),
    effects: [{ t: 'spawn', units: [D('USA', 'scapa_flow', 'north_carolina', 'USS Washington'), D('USA', 'scapa_flow', 'fletcher', 'Destroyer Squadron 8')], near: ['scapa_flow', 'glasgow'] }],
  },
  {
    id: 'case_blue', date: '1942-06-28', kind: 'battle', place: 'voronezh',
    title: T('Case Blue: the drive to the Caucasus', 'Kế hoạch Xanh: tiến về Kavkaz'),
    text: T('Germany\'s summer offensive aimed at the oil of Maikop, Grozny and Baku, with the 6th Army covering the flank on the Volga at Stalingrad.', 'Cuộc tổng tấn công mùa hè của Đức nhắm vào dầu mỏ Maikop, Grozny và Baku, với Tập đoàn quân 6 che chắn sườn bên sông Volga ở Stalingrad.'),
    cond: h => h.war('GER', 'SOV') && h.axisCtrl('kharkov'),
    effects: [{ t: 'spawn', aiOnly: true, units: [D('GER', 'kharkov', 'ger_inf_42', '6. Armee', 'paulus'), D('GER', 'kharkov', 'pz4f2', '4. Panzerarmee', 'hoth'), D('ITA', 'kharkov', 'ita_alpini', '8ª Armata (ARMIR)', 'reverberi'), D('HUN', 'kharkov', 'minor_inf', '2. magyar hadsereg', 'jany'), D('ROM', 'kharkov', 'minor_inf', 'Armata 3', 'dumitrescu')], near: ['kharkov', 'belgorod', 'kursk', 'poltava', 'sumy', 'stalino', 'dnepropetrovsk', 'voroshilovgrad'] }],
  },
  {
    id: 'eighth_air_force', date: '1942-08-17', kind: 'air', place: 'norwich',
    title: T('The Eighth Air Force\'s first mission', 'Phi vụ đầu tiên của Tập đoàn Không quân 8'),
    text: T('Twelve B-17s bombed the Rouen-Sotteville marshalling yards. By 1944 the "Mighty Eighth" could put more than 2,000 bombers in the air.', 'Mười hai chiếc B-17 ném bom ga tàu Rouen-Sotteville. Đến năm 1944, "Tập đoàn Không quân 8 hùng mạnh" có thể đưa hơn 2.000 máy bay ném bom lên trời.'),
    cond: h => h.war('USA', 'GER') && h.alliesCtrl('norwich'),
    effects: [{ t: 'spawn', units: [D('USA', 'norwich', 'b17', 'Eighth Air Force', 'spaatz'), D('USA', 'london', 'p38', 'VIII Fighter Command')], near: ['norwich', 'hull', 'london', 'birmingham', 'nottingham'] }],
  },
  {
    id: 'alamein', date: '1942-10-23', kind: 'battle', place: 'el_alamein',
    title: T('The Second Battle of El Alamein', 'Trận El Alamein lần thứ hai'),
    text: T('Montgomery\'s Eighth Army – reinforced with 300 new Sherman tanks – opened with a barrage of 882 guns. After twelve days the Axis line broke. Churchill: "Now this is not the end... but it is, perhaps, the end of the beginning."',
      'Tập đoàn quân 8 của Montgomery – được tăng cường 300 xe tăng Sherman mới – mở màn bằng loạt pháo kích của 882 khẩu pháo. Sau mười hai ngày, phòng tuyến phe Trục vỡ. Churchill nói: "Đây chưa phải là kết thúc... nhưng có lẽ là kết thúc của sự khởi đầu."'),
    cond: h => h.war('GER', 'ENG') && (h.ctrl('cairo') === 'ENG' || h.ctrl('alexandria') === 'ENG'),
    effects: [{ t: 'spawn', units: [D('ENG', 'alexandria', 'm4', '10th Armoured Division'), D('ENG', 'cairo', 'crusader', '1st Armoured Division'), D('ENG', 'alexandria', '25pdr', 'Eighth Army Artillery'), D('ENG', 'cairo', 'eng_commonwealth', '9th Australian Division', 'morshead')], near: ['el_alamein', 'alexandria', 'cairo', 'port_said', 'suez'] }],
  },
  {
    id: 'torch', date: '1942-11-08', kind: 'war', place: 'casablanca',
    title: T('Operation Torch', 'Chiến dịch Torch'),
    text: T('107,000 American and British troops landed at Casablanca, Oran and Algiers. After three days of fighting, Admiral Darlan ordered Vichy forces in North Africa to cease fire and join the Allies. Germany rushed troops into Tunisia.',
      '107.000 lính Mỹ và Anh đổ bộ lên Casablanca, Oran và Alger. Sau ba ngày giao tranh, Đô đốc Darlan ra lệnh quân Vichy ở Bắc Phi ngừng bắn và gia nhập Đồng Minh. Đức vội vã đưa quân vào Tunisia.'),
    cond: h => h.war('USA', 'GER') && h.alive('VIC') && (h.ctrl('casablanca') === 'VIC' || h.ctrl('alger') === 'VIC'),
    effects: [
      { t: 'transfer', to: 'FRA', provs: FRENCH_NORTH_AFRICA, owner: true, from: ['VIC'] },
      { t: 'convertUnits', from: 'VIC', to: 'FRA', provs: FRENCH_NORTH_AFRICA },
      { t: 'transfer', to: 'GER', provs: TUNISIA, from: ['VIC'] },
      { t: 'removeUnits', n: 'VIC', provs: TUNISIA },
      { t: 'spawn', units: [
        D('USA', 'casablanca', 'm3lee', 'Western Task Force', 'patton'), D('USA', 'oran', 'usa_inf', 'Center Task Force'), D('USA', 'casablanca', 'ranger', 'USS Ranger', 'hewitt'),
        D('ENG', 'alger', 'eng_inf_42', 'British First Army'), D('USA', 'oran', 'p40', 'Twelfth Air Force', 'doolittle'),
        D('GER', 'tunis', 'pz3j', '5. Panzerarmee'), D('GER', 'tunis', 'fw190a', 'Fliegerkorps Tunis'), D('ITA', 'sfax', 'ita_inf', 'Divisione "Superga"'),
      ], near: ['casablanca', 'oran', 'alger', 'rabat', 'constantine', 'tunis', 'sfax', 'kasserine', 'gabes'] },
    ],
  },
  {
    id: 'case_anton', date: '1942-11-11', kind: 'politics', place: 'vichy',
    title: T('Case Anton: Germany occupies Vichy France', 'Kế hoạch Anton: Đức chiếm đóng Pháp Vichy'),
    text: T('In response to Torch, German and Italian troops occupied the "free zone". When they reached Toulon on 27 November, the French fleet scuttled itself: 77 ships went to the bottom rather than fall into German hands.',
      'Đáp trả Torch, quân Đức và Ý chiếm đóng "vùng tự do". Khi họ tới Toulon ngày 27/11, hạm đội Pháp tự đánh đắm: 77 tàu chìm xuống đáy biển thay vì rơi vào tay Đức.'),
    cond: h => h.fired('torch') && h.alive('VIC'),
    effects: [
      { t: 'transfer', to: 'ITA', provs: ['nice', 'ajaccio'], from: ['VIC'] },
      { t: 'transfer', to: 'GER', provs: FRANCE_FREE_ZONE.filter(p => p !== 'nice' && p !== 'ajaccio'), from: ['VIC'] },
      { t: 'annex', n: 'VIC', by: 'GER' },
    ],
  },
  {
    id: 'uranus', date: '1942-11-19', kind: 'battle', place: 'stalingrad',
    title: T('Operation Uranus', 'Chiến dịch Uranus'),
    text: T('In thick fog, 3,500 Soviet guns opened fire on the Romanian armies guarding the flanks of Stalingrad. Four days later the pincers met at Kalach, trapping the German 6th Army – about 290,000 men.',
      'Trong sương mù dày đặc, 3.500 khẩu pháo Liên Xô khai hỏa vào các tập đoàn quân Romania canh giữ hai sườn Stalingrad. Bốn ngày sau, hai gọng kìm gặp nhau ở Kalach, vây chặt Tập đoàn quân 6 Đức – khoảng 290.000 người.'),
    cond: h => h.war('GER', 'SOV') && h.ctrl('saratov') === 'SOV',
    effects: [{ t: 'spawn', units: [D('SOV', 'saratov', 't34_76', '5th Tank Army', 'rokossovsky'), D('SOV', 'saratov', 'sov_rifle_42', '21st Army', 'vatutin'), D('SOV', 'saratov', 'sov_rifle_42', '51st Army', 'yeryomenko'), D('SOV', 'saratov', 'katyusha', 'Guards Mortar Regiments')], near: ['kalach', 'millerovo', 'elista', 'stalingrad', 'saratov', 'tambov', 'voronezh', 'penza', 'astrakhan'] }],
  },

  // ============================ 1943 ============================
  {
    id: 'stalingrad_surrender', date: '1943-01-31', kind: 'surrender', place: 'stalingrad',
    title: T('Paulus surrenders at Stalingrad', 'Paulus đầu hàng ở Stalingrad'),
    text: T('Promoted to field marshal the day before – no German field marshal had ever surrendered – Paulus gave himself up. 91,000 frozen and starving survivors went into captivity; about 5,000 returned home.',
      'Được phong thống chế một ngày trước đó – chưa thống chế Đức nào từng đầu hàng – Paulus vẫn ra hàng. 91.000 người sống sót đói rét bị bắt làm tù binh; chỉ khoảng 5.000 người trở về.'),
    cond: h => h.ctrl('stalingrad') === 'SOV' && h.war('GER', 'SOV'),
    effects: [{ t: 'funds', n: 'SOV', amount: 150 }],
  },
  {
    id: 'kursk', date: '1943-07-05', kind: 'battle', place: 'kursk',
    title: T('The Battle of Kursk', 'Trận Kursk'),
    text: T('Germany\'s last great offensive in the East struck a salient fortified with eight defensive belts. The new Panthers and Tigers broke down or bogged in minefields; at Prokhorovka the 5th Guards Tank Army counter-attacked. Within a week the initiative passed to the Red Army for good.',
      'Cuộc tấn công lớn cuối cùng của Đức ở phía Đông đánh vào một vùng lồi được gia cố bằng tám tuyến phòng thủ. Những chiếc Panther và Tiger mới hỏng hóc hoặc sa lầy trong bãi mìn; tại Prokhorovka, Tập đoàn quân xe tăng Cận vệ 5 phản công. Trong một tuần, thế chủ động vĩnh viễn chuyển sang Hồng quân.'),
    cond: h => h.war('GER', 'SOV') && h.ctrl('kursk') === 'SOV',
    effects: [{ t: 'fort', provs: ['kursk'], level: 3, ctrl: 'SOV' }, { t: 'spawn', units: [D('SOV', 'kursk', 't34_76', '5th Guards Tank Army', 'rotmistrov'), D('SOV', 'kursk', 'su76', '1st Tank Army')], near: ['kursk', 'orel', 'belgorod', 'voronezh', 'tambov'] }],
  },
  {
    id: 'husky', date: '1943-07-10', kind: 'war', place: 'palermo',
    title: T('Operation Husky: the invasion of Sicily', 'Chiến dịch Husky: đổ bộ Sicily'),
    text: T('The largest amphibious landing of the war to that date put 160,000 American, British and Canadian troops ashore in Sicily. Patton raced to Palermo and Messina.',
      'Cuộc đổ bộ lớn nhất tính đến lúc đó đưa 160.000 lính Mỹ, Anh và Canada lên bờ Sicily. Patton tiến nhanh tới Palermo và Messina.'),
    cond: h => h.war('USA', 'ITA') && h.alliesCtrl('tunis') && h.axisCtrl('palermo'),
    effects: [{ t: 'invade', units: [D('USA', 'palermo', 'm4', 'US Seventh Army', 'patton'), D('ENG', 'catania', 'eng_inf_42', 'British Eighth Army', 'montgomery'), D('USA', 'palermo', 'usa_abn', '82nd Airborne Division', 'ridgway'), D('ENG', 'catania', 'eng_commonwealth', '1st Canadian Division')], targets: ['palermo', 'catania'], staging: ['tunis', 'valletta', 'sfax', 'alger'] }],
  },
  {
    id: 'mussolini_falls', date: '1943-07-25', kind: 'politics', place: 'roma',
    title: T('Mussolini deposed', 'Mussolini bị phế truất'),
    text: T('The Fascist Grand Council voted against Mussolini; the King had him arrested. Marshal Badoglio formed a government and began secret talks with the Allies.', 'Đại Hội đồng Phát xít bỏ phiếu chống Mussolini; Nhà vua cho bắt ông ta. Thống chế Badoglio lập chính phủ và bắt đầu đàm phán bí mật với Đồng Minh.'),
    cond: h => h.war('ITA', 'ENG') && (h.alliesCtrl('palermo') || h.alliesCtrl('catania') || h.alliesCtrl('reggio')),
    effects: [],
  },
  {
    id: 'italy_armistice', date: '1943-09-08', kind: 'surrender', place: 'napoli',
    title: T('The Italian armistice and Operation Achse', 'Ý đình chiến và chiến dịch Achse'),
    text: T('Italy\'s armistice was announced on 8 September. Germany had prepared Operation Achse: within days it disarmed a million Italian soldiers and occupied northern and central Italy, the Balkans and the Aegean. The Italian fleet sailed to Malta; the battleship Roma was sunk on the way by a guided bomb.',
      'Hiệp định đình chiến của Ý được công bố ngày 8/9. Đức đã chuẩn bị sẵn chiến dịch Achse: trong vài ngày tước vũ khí một triệu lính Ý và chiếm miền bắc, miền trung nước Ý, vùng Balkan và biển Aegea. Hạm đội Ý chạy sang Malta; thiết giáp hạm Roma bị bom dẫn đường đánh chìm trên đường đi.'),
    cond: h => h.alive('ITA') && h.faction('ITA') === 'axis' && h.fired('husky') && (h.alliesCtrl('palermo') || h.alliesCtrl('catania')),
    effects: [
      { t: 'transfer', to: 'GER', provs: ITALY_NORTH, from: ['ITA'] },
      { t: 'removeUnits', n: 'ITA', provs: ITALY_NORTH },
      { t: 'peace', a: 'ITA', b: 'ENG' }, { t: 'peace', a: 'ITA', b: 'USA' }, { t: 'peace', a: 'ITA', b: 'SOV' }, { t: 'peace', a: 'ITA', b: 'GRE' }, { t: 'peace', a: 'ITA', b: 'FRA' }, { t: 'peace', a: 'ITA', b: 'YUG' },
      { t: 'faction', n: 'ITA', f: 'allies' }, { t: 'war', a: 'ITA', b: 'GER' },
      { t: 'moveUnits', n: 'ITA', fromProvs: ['taranto', 'napoli', 'genova', 'cagliari', 'venezia', 'pola', 'tyrrhenian', 'ionian'], to: ['valletta'], cat: 'naval', str: 0.8 },
      { t: 'invade', units: [D('USA', 'napoli', 'usa_inf', 'US Fifth Army', 'clark'), D('ENG', 'reggio', 'eng_inf_42', 'XIII Corps')], targets: ['napoli', 'reggio', 'bari', 'taranto'], staging: ['catania', 'palermo', 'valletta'] },
    ],
    choice: { actor: 'ITA', yes: T('Sign the armistice', 'Ký hiệp định đình chiến'), no: T('Fight on beside Germany', 'Tiếp tục chiến đấu cùng Đức'), altEffects: [] },
  },
  {
    id: 'gustav_line', date: '1943-11-01', kind: 'battle', place: 'cassino',
    title: T('The Gustav Line', 'Phòng tuyến Gustav'),
    text: T('Kesselring held the Allies on a fortified line across Italy anchored on Monte Cassino. Four battles and five months were needed to break it.', 'Kesselring cầm chân Đồng Minh trên phòng tuyến kiên cố cắt ngang nước Ý, tựa vào núi Cassino. Phải mất bốn trận đánh và năm tháng mới chọc thủng được.'),
    cond: h => h.ctrl('cassino') === 'GER',
    effects: [{ t: 'fort', provs: ['cassino', 'pescara'], level: 3, ctrl: 'GER' }],
  },
  {
    id: 'atlantic_wall', date: '1943-12-01', kind: 'politics', place: 'caen',
    title: T('Rommel strengthens the Atlantic Wall', 'Rommel củng cố Bức tường Đại Tây Dương'),
    text: T('Appointed to inspect the coastal defences, Rommel had millions of mines laid and beach obstacles ("Rommel\'s asparagus") planted along the Channel coast.', 'Được giao kiểm tra phòng thủ bờ biển, Rommel cho rải hàng triệu quả mìn và cắm chướng ngại vật trên bãi biển ("măng tây Rommel") dọc bờ eo biển Manche.'),
    cond: h => h.ctrl('caen') === 'GER',
    effects: [{ t: 'fort', provs: ['caen', 'cherbourg', 'le_havre', 'dunkerque', 'brest', 'lorient', 'middelburg', 'rouen'], level: 2, ctrl: 'GER' }],
  },
  {
    id: 'north_cape', date: '1943-12-26', kind: 'naval', place: 'barents',
    title: T('Battle of the North Cape', 'Trận mũi Bắc'),
    text: T('Sortieing against convoy JW 55B, Scharnhorst was tracked by radar and sunk by HMS Duke of York and her escorts in the Arctic night. 36 of her 1,968 crew survived.', 'Xuất kích tấn công đoàn tàu JW 55B, Scharnhorst bị radar theo dõi và bị HMS Duke of York cùng các tàu hộ tống đánh chìm trong đêm Bắc Cực. 36 trong số 1.968 thủy thủ sống sót.'),
    cond: h => h.unit('Scharnhorst') && h.war('GER', 'ENG') && h.isAI('GER'),
    effects: [{ t: 'destroy', name: 'Scharnhorst' }],
  },

  // ============================ 1944 ============================
  {
    id: 'leningrad_relieved', date: '1944-01-27', kind: 'battle', place: 'leningrad',
    title: T('The siege of Leningrad is lifted', 'Vòng vây Leningrad được phá'),
    text: T('After 872 days, the Leningrad–Novgorod offensive drove the Germans away from the city. Leningrad celebrated with a 324-gun salute.', 'Sau 872 ngày, chiến dịch Leningrad–Novgorod đẩy quân Đức khỏi thành phố. Leningrad ăn mừng bằng loạt pháo chào 324 phát.'),
    cond: h => h.ctrl('leningrad') === 'SOV' && h.war('GER', 'SOV') && h.alliesCtrl('novgorod'),
    effects: [{ t: 'spawn', units: [D('SOV', 'leningrad', 'sov_guards', '2nd Shock Army', 'govorov')], near: ['leningrad', 'novgorod', 'tikhvin', 'pskov'] }],
  },
  {
    id: 'overlord', date: '1944-06-06', kind: 'war', place: 'caen',
    title: T('D-Day: Operation Overlord', 'Ngày D: Chiến dịch Overlord'),
    text: T('156,000 American, British and Canadian troops landed on five Normandy beaches – Utah, Omaha, Gold, Juno and Sword – after three airborne divisions dropped behind the coast in the night. Nearly 7,000 vessels took part. By the end of August two million Allied soldiers were in France.',
      '156.000 lính Mỹ, Anh và Canada đổ bộ lên năm bãi biển Normandy – Utah, Omaha, Gold, Juno và Sword – sau khi ba sư đoàn dù nhảy xuống phía sau bờ biển trong đêm. Gần 7.000 tàu tham gia. Đến cuối tháng 8, hai triệu lính Đồng Minh đã ở trên đất Pháp.'),
    cond: h => h.war('USA', 'GER') && h.war('ENG', 'GER') && h.axisCtrl('caen'),
    effects: [{ t: 'invade', staging: ['portsmouth', 'plymouth', 'dover', 'exeter', 'london'], targets: ['caen', 'cherbourg', 'rennes', 'le_havre'],
      units: [
        D('USA', 'cherbourg', 'usa_inf', 'US First Army', 'bradley'), D('USA', 'cherbourg', 'usa_abn', '101st Airborne Division', 'winters'),
        D('USA', 'cherbourg', 'usa_abn', '82nd Airborne Division', 'gavin'), D('USA', 'caen', 'm4', '2nd Armored Division "Hell on Wheels"'),
        D('ENG', 'caen', 'eng_inf_44', 'British Second Army', 'dempsey'), D('ENG', 'caen', 'eng_inf_44', 'First Canadian Army', 'crerar'),
        D('ENG', 'caen', 'eng_abn', '6th Airborne Division'), D('ENG', 'caen', 'firefly', '7th Armoured Division'),
        D('POL', 'caen', 'firefly', '1 Dywizja Pancerna', 'maczek'), D('FRA', 'caen', 'm4', '2e Division blindée', 'leclerc'),
      ] }],
  },
  {
    id: 'bagration', date: '1944-06-22', kind: 'battle', place: 'minsk',
    title: T('Operation Bagration', 'Chiến dịch Bagration'),
    text: T('Exactly three years after Barbarossa, four Soviet fronts with 2.3 million men smashed German Army Group Centre in Belorussia. 28 German divisions were destroyed – a worse defeat than Stalingrad.', 'Đúng ba năm sau Barbarossa, bốn phương diện quân Liên Xô với 2,3 triệu quân đập tan Cụm Tập đoàn quân Trung tâm của Đức ở Belorussia. 28 sư đoàn Đức bị tiêu diệt – thất bại còn nặng hơn Stalingrad.'),
    cond: h => h.war('GER', 'SOV') && h.axisCtrl('minsk'),
    effects: [{ t: 'spawn', units: [D('SOV', 'smolensk', 't34_85', '5th Guards Tank Army', 'rotmistrov'), D('SOV', 'gomel', 'sov_guards', '1st Belorussian Front', 'rokossovsky'), D('SOV', 'vitebsk', 'sov_guards', '3rd Belorussian Front', 'chernyakhovsky'), D('SOV', 'polotsk', 'sov_guards', '1st Baltic Front', 'bagramyan'), D('SOV', 'smolensk', 'il2', '16th Air Army')], near: ['vitebsk', 'smolensk', 'gomel', 'polotsk', 'mogilev', 'velikiye_luki', 'bryansk', 'chernigov', 'korosten', 'mozyr'] }],
  },
  {
    id: 'warsaw_uprising', date: '1944-08-01', kind: 'battle', place: 'warszawa',
    title: T('The Warsaw Uprising', 'Khởi nghĩa Warszawa'),
    text: T('The Polish Home Army rose against the Germans as the Red Army approached. For 63 days they fought without the expected Soviet help; about 200,000 civilians were killed and the city was systematically destroyed.', 'Quân đội Nhà quốc Ba Lan nổi dậy chống quân Đức khi Hồng quân tiến tới gần. Suốt 63 ngày họ chiến đấu mà không nhận được sự trợ giúp như mong đợi từ Liên Xô; khoảng 200.000 dân thường thiệt mạng và thành phố bị phá hủy có hệ thống.'),
    cond: h => h.axisCtrl('warszawa') && h.alliesCtrl('lublin'),
    effects: [],
  },
  {
    id: 'dragoon', date: '1944-08-15', kind: 'war', place: 'marseille',
    title: T('Operation Dragoon', 'Chiến dịch Dragoon'),
    text: T('American and French forces landed in Provence. De Lattre\'s French First Army took Toulon and Marseille within two weeks.', 'Quân Mỹ và Pháp đổ bộ lên Provence. Tập đoàn quân 1 Pháp của de Lattre chiếm Toulon và Marseille trong hai tuần.'),
    cond: h => h.war('USA', 'GER') && h.axisCtrl('marseille'),
    effects: [{ t: 'invade', staging: ['ajaccio', 'sassari', 'cagliari', 'napoli', 'alger', 'oran'], targets: ['toulon', 'marseille', 'nice', 'montpellier'],
      units: [D('USA', 'toulon', 'usa_inf', 'US Seventh Army (VI Corps)', 'truscott'), D('FRA', 'marseille', 'fra_ffl', '1re Armée française', 'delattre'), D('FRA', 'toulon', 'm4', '1re Division blindée')] }],
  },
  {
    id: 'romania_switch', date: '1944-08-23', kind: 'politics', place: 'bucuresti',
    title: T('King Michael\'s Coup', 'Cuộc đảo chính của Vua Mihai'),
    text: T('As Soviet armies broke through at Iași, King Michael I had Marshal Antonescu arrested and Romania changed sides – shortening the war, some estimate, by six months.', 'Khi quân Liên Xô chọc thủng phòng tuyến ở Iași, Vua Mihai I cho bắt Thống chế Antonescu và Romania đổi phe – theo một số ước tính, rút ngắn chiến tranh sáu tháng.'),
    cond: h => h.alive('ROM') && h.faction('ROM') === 'axis' && h.war('ROM', 'SOV') && (h.alliesCtrl('chisinau') || h.alliesCtrl('iasi')),
    effects: [{ t: 'peace', a: 'ROM', b: 'SOV' }, { t: 'peace', a: 'ROM', b: 'ENG' }, { t: 'peace', a: 'ROM', b: 'USA' }, { t: 'faction', n: 'ROM', f: 'allies' }, { t: 'war', a: 'ROM', b: 'GER' }, { t: 'war', a: 'ROM', b: 'HUN' }],
    choice: { actor: 'ROM', yes: T('Switch sides', 'Đổi phe'), no: T('Stay with Germany', 'Ở lại với Đức'), altEffects: [] },
  },
  {
    id: 'paris_liberated', date: '1944-08-25', kind: 'battle', place: 'paris',
    title: T('Paris liberated', 'Paris được giải phóng'),
    text: T('Leclerc\'s 2nd Armoured Division entered Paris; General von Choltitz surrendered rather than carry out Hitler\'s order to destroy the city. De Gaulle walked down the Champs-Élysées the next day.', 'Sư đoàn Thiết giáp 2 của Leclerc tiến vào Paris; tướng von Choltitz đầu hàng thay vì thi hành lệnh của Hitler phá hủy thành phố. Ngày hôm sau, de Gaulle đi bộ trên đại lộ Champs-Élysées.'),
    cond: h => h.alliesCtrl('paris') && h.fired('fall_of_france'),
    effects: [{ t: 'funds', n: 'FRA', amount: 200 }],
  },
  {
    id: 'bulgaria_switch', date: '1944-09-09', kind: 'politics', place: 'sofia',
    title: T('Bulgaria changes sides', 'Bulgaria đổi phe'),
    text: T('After the Soviet Union declared war on 5 September, the Fatherland Front seized power in Sofia and declared war on Germany.', 'Sau khi Liên Xô tuyên chiến ngày 5/9, Mặt trận Tổ quốc nắm quyền ở Sofia và tuyên chiến với Đức.'),
    cond: h => h.alive('BUL') && h.faction('BUL') === 'axis' && (h.alliesCtrl('constanta') || h.alliesCtrl('bucuresti')),
    effects: [{ t: 'faction', n: 'BUL', f: 'allies' }, { t: 'war', a: 'BUL', b: 'GER' }],
  },
  {
    id: 'finland_armistice', date: '1944-09-19', kind: 'treaty', place: 'helsinki',
    title: T('The Moscow Armistice', 'Hiệp định đình chiến Moskva'),
    text: T('Finland made peace with the USSR, restoring the 1940 border and ceding Petsamo. It then had to expel German troops – the Lapland War.', 'Phần Lan làm hòa với Liên Xô, khôi phục đường biên năm 1940 và nhượng Petsamo. Sau đó phải trục xuất quân Đức – Chiến tranh Lapland.'),
    cond: h => h.war('FIN', 'SOV') && h.alive('FIN') && h.date >= '1944-06-01',
    effects: [{ t: 'peace', a: 'FIN', b: 'SOV' }, { t: 'transfer', to: 'SOV', provs: ['viipuri', 'sortavala', 'petsamo'], owner: true }, { t: 'faction', n: 'FIN', f: 'neutral' }, { t: 'war', a: 'FIN', b: 'GER' }],
    choice: { actor: 'FIN', yes: T('Sign the armistice', 'Ký hiệp định đình chiến'), no: T('Fight on', 'Tiếp tục chiến đấu'), altEffects: [] },
  },
  {
    id: 'market_garden', date: '1944-09-17', kind: 'battle', place: 'arnhem',
    title: T('Operation Market Garden', 'Chiến dịch Market Garden'),
    text: T('Three airborne divisions dropped to seize the bridges to Arnhem, while XXX Corps drove up a single road. The British 1st Airborne held the Arnhem bridge for four days before being overwhelmed – "a bridge too far".', 'Ba sư đoàn dù nhảy xuống để chiếm các cây cầu tới Arnhem, trong khi Quân đoàn XXX tiến theo một con đường duy nhất. Sư đoàn Dù 1 Anh giữ cầu Arnhem bốn ngày trước khi bị áp đảo – "một cây cầu quá xa".'),
    cond: h => h.axisCtrl('arnhem') && h.alliesCtrl('bruxelles'),
    effects: [{ t: 'spawn', units: [D('ENG', 'bruxelles', 'eng_abn', '1st Airborne Division'), D('POL', 'bruxelles', 'eng_abn', '1 Samodzielna Brygada Spadochronowa', 'sosabowski', 60), D('ENG', 'bruxelles', 'cromwell', 'Guards Armoured Division', 'horrocks')], near: ['eindhoven', 'antwerpen', 'bruxelles', 'gent', 'liege', 'namur'] }],
  },
  {
    id: 'bulge', date: '1944-12-16', kind: 'battle', place: 'bastogne',
    title: T('The Battle of the Bulge', 'Trận Ardennes ("Bulge")'),
    text: T('In freezing fog that grounded Allied aircraft, three German armies struck through the Ardennes towards Antwerp. The 101st Airborne, surrounded at Bastogne, answered a surrender demand with one word: "Nuts!" Patton\'s Third Army broke through on 26 December.',
      'Trong sương mù băng giá khiến máy bay Đồng Minh không thể cất cánh, ba tập đoàn quân Đức đánh xuyên Ardennes hướng về Antwerp. Sư đoàn Dù 101 bị vây ở Bastogne đáp lại yêu cầu đầu hàng bằng một từ: "Nuts!" (Vớ vẩn!). Tập đoàn quân 3 của Patton phá vây ngày 26/12.'),
    cond: h => h.war('GER', 'USA') && h.ctrl('koeln') === 'GER',
    effects: [{ t: 'spawn', units: [D('GER', 'koeln', 'panther', '5. Panzerarmee', 'manteuffel'), D('GER', 'koeln', 'tiger2', 's.Pz.Abt. 501'), D('GER', 'koeln', 'ger_vgd_44', '7. Armee'), D('GER', 'koeln', 'me262', 'Kommando Nowotny', 'galland')], near: ['aachen', 'koblenz', 'koeln', 'bastogne', 'luxembourg', 'liege', 'saarbruecken'] }],
  },

  // ============================ 1945 ============================
  {
    id: 'yalta', date: '1945-02-04', kind: 'treaty', place: 'sevastopol',
    title: T('The Yalta Conference', 'Hội nghị Yalta'),
    text: T('Roosevelt, Churchill and Stalin met in the Crimea to plan the defeat and occupation of Germany, the United Nations, and the post-war order in Eastern Europe.', 'Roosevelt, Churchill và Stalin gặp nhau ở Crimea để hoạch định việc đánh bại và chiếm đóng Đức, thành lập Liên Hợp Quốc và trật tự hậu chiến ở Đông Âu.'),
    effects: [],
  },
  {
    id: 'turkey_war', date: '1945-02-23', kind: 'war', place: 'ankara',
    title: T('Turkey declares war on Germany', 'Thổ Nhĩ Kỳ tuyên chiến với Đức'),
    text: T('To qualify for the founding conference of the United Nations, Turkey declared war on Germany and Japan.', 'Để đủ điều kiện dự hội nghị thành lập Liên Hợp Quốc, Thổ Nhĩ Kỳ tuyên chiến với Đức và Nhật.'),
    cond: h => h.alive('TUR') && h.alive('GER'),
    effects: [{ t: 'faction', n: 'TUR', f: 'allies' }, { t: 'war', a: 'TUR', b: 'GER' }],
  },
  {
    id: 'remagen', date: '1945-03-07', kind: 'battle', place: 'koblenz',
    title: T('The bridge at Remagen', 'Cây cầu ở Remagen'),
    text: T('The US 9th Armored Division found the Ludendorff railway bridge over the Rhine still standing and seized it minutes before the Germans could blow it.', 'Sư đoàn Thiết giáp 9 của Mỹ thấy cầu đường sắt Ludendorff bắc qua sông Rhine vẫn còn nguyên và chiếm được nó chỉ vài phút trước khi quân Đức kịp phá.'),
    cond: h => h.alliesCtrl('aachen') && h.axisCtrl('koblenz'),
    effects: [{ t: 'spawn', units: [D('USA', 'aachen', 'm26', '9th Armored Division', 'hodges')], near: ['aachen', 'koeln', 'luxembourg', 'liege'] }],
  },
  {
    id: 'berlin_battle', date: '1945-04-16', kind: 'battle', place: 'berlin',
    title: T('The Battle of Berlin', 'Trận Berlin'),
    text: T('Zhukov and Konev launched 2.5 million men against the Seelow Heights and the Neisse. On 30 April Hitler killed himself in his bunker; the Red Banner was raised over the Reichstag; the city surrendered on 2 May.', 'Zhukov và Konev tung 2,5 triệu quân đánh vào cao điểm Seelow và sông Neisse. Ngày 30/4 Hitler tự sát trong boongke; lá cờ đỏ được cắm trên tòa nhà Quốc hội; thành phố đầu hàng ngày 2/5.'),
    cond: h => h.war('GER', 'SOV') && h.axisCtrl('berlin') && (h.alliesCtrl('frankfurt_oder') || h.alliesCtrl('stettin') || h.alliesCtrl('breslau')),
    effects: [{ t: 'spawn', units: [D('SOV', 'frankfurt_oder', 'is2', '1st Belorussian Front', 'zhukov'), D('SOV', 'breslau', 't34_85', '1st Ukrainian Front', 'konev'), D('SOV', 'stettin', 'sov_guards', '8th Guards Army', 'chuikov')], near: ['frankfurt_oder', 'stettin', 'breslau', 'liegnitz', 'goerlitz', 'poznan', 'schneidemuehl'] }],
  },
];

export const EVENT_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map(e => [e.id, e]));
