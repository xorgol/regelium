// All balance numbers live here. Times are seconds, distances are tiles.
export const TICK = 0.1;
export const RES = ['food', 'wood', 'gold', 'stone'];
export const RES_NAME = { food: 'Food', wood: 'Timber', gold: 'Gold', stone: 'Stone' };
export const POP_MAX = 100;

export const AGES = [
  { name: 'Hearth Age' },
  { name: 'Banner Age', cost: { food: 500 }, time: 50 },
  { name: 'Crown Age', cost: { food: 800, gold: 400 }, time: 70 },
];

// tags drive bonus damage. am / ap = armour against melee / missiles.
export const UNITS = {
  settler: { name: 'Settler', at: 'hall', age: 0, cost: { food: 50 }, time: 14, hp: 32, atk: 3, type: 'm', rel: 2, am: 0, ap: 0, spd: 1.15, los: 5, tags: ['settler'], bonus: {}, desc: 'Gathers, builds and repairs.' },
  spearman: { name: 'Spearman', at: 'barracks', age: 0, cost: { food: 35, wood: 25 }, time: 14, hp: 52, atk: 4, type: 'm', rel: 2.2, am: 0, ap: 0, spd: 1.15, los: 5, tags: ['inf', 'spear'], bonus: { cav: 17 }, desc: 'Cheap. Strong against riders.' },
  swordsman: { name: 'Swordsman', at: 'barracks', age: 0, cost: { food: 55, gold: 20 }, time: 16, hp: 65, atk: 7, type: 'm', rel: 2, am: 1, ap: 1, spd: 1.1, los: 5, tags: ['inf'], bonus: { bld: 3 }, desc: 'Sturdy line infantry. Beats spearmen.' },
  archer: { name: 'Archer', at: 'range', age: 1, cost: { wood: 30, gold: 40 }, time: 18, hp: 34, atk: 6, type: 'p', rng: 5, rel: 2, am: 0, ap: 0, spd: 1.1, los: 7, tags: ['arc'], bonus: { spear: 3 }, desc: 'Ranged. Strong against infantry.' },
  javelin: { name: 'Javelineer', at: 'range', age: 1, cost: { food: 25, wood: 35 }, time: 15, hp: 38, atk: 3, type: 'p', rng: 5, rel: 2.4, am: 0, ap: 4, spd: 1.12, los: 7, tags: ['skirm'], bonus: { arc: 6 }, desc: 'Cheap. Strong against archers.' },
  outrider: { name: 'Outrider', at: 'stable', age: 0, cost: { food: 80 }, time: 16, hp: 65, atk: 4, type: 'm', rel: 2, am: 0, ap: 2, spd: 2.1, los: 9, tags: ['cav'], bonus: { settler: 2 }, desc: 'Fast scout and raider.' },
  lancer: { name: 'Lancer', at: 'stable', age: 2, cost: { food: 60, gold: 70 }, time: 22, hp: 125, atk: 11, type: 'm', rel: 1.9, am: 2, ap: 2, spd: 1.75, los: 6, tags: ['cav'], bonus: {}, desc: 'Heavy cavalry. Fears spears.' },
  ram: { name: 'Ram', at: 'workshop', age: 1, cost: { wood: 160, gold: 60 }, time: 26, hp: 190, atk: 3, type: 'm', rel: 4, am: -3, ap: 60, spd: 0.75, los: 4, tags: ['siege'], bonus: { bld: 125, siege: 20 }, bldOnly: 1, desc: 'Breaks buildings. Only melee stops it.' },
  slinger: { name: 'Stonethrower', at: 'workshop', age: 2, cost: { wood: 200, gold: 150 }, time: 36, hp: 110, atk: 38, type: 'm', rng: 9.5, minr: 2.5, rel: 6, am: 0, ap: 8, spd: 0.65, los: 10, tags: ['siege'], bonus: { bld: 110 }, aoe: 1.1, desc: 'Outranges roccas. Splash damage.' },
  mender: { name: 'Mender', at: 'chapel', age: 1, cost: { gold: 80 }, time: 20, hp: 34, atk: 0, type: 'm', rng: 3.5, rel: 1, am: 0, ap: 0, spd: 1, los: 7, tags: ['mender'], bonus: {}, heal: 3, desc: 'Heals nearby wounded.' },
  // one per realm, trained at the keep
  ranger: { name: 'Val Taro Ranger', at: 'keep', age: 2, civ: 'landi', cost: { wood: 45, gold: 50 }, time: 17, hp: 42, atk: 7, type: 'p', rng: 6.5, rel: 2, am: 0, ap: 1, spd: 1.1, los: 9, tags: ['arc'], bonus: { spear: 3 }, desc: 'Landi. Exceptional range.' },
  sapper: { name: 'Sapper', at: 'keep', age: 2, civ: 'rossi', cost: { food: 60, gold: 40 }, time: 17, hp: 95, atk: 11, type: 'm', rel: 2.2, am: 2, ap: 2, spd: 1.1, los: 5, tags: ['inf'], bonus: { bld: 24, siege: 10 }, desc: 'Rossi. Cracks walls by hand.' },
  mountbow: { name: 'Mounted Crossbow', at: 'keep', age: 2, civ: 'pallavicino', cost: { food: 50, gold: 60 }, time: 19, hp: 72, atk: 7, type: 'p', rng: 4.5, rel: 1.9, am: 0, ap: 2, spd: 1.8, los: 7, tags: ['cav', 'arc'], bonus: {}, desc: 'Pallavicino. Shoots from the saddle.' },
  carroccio: { name: 'Carroccio Guard', at: 'keep', age: 2, civ: 'parma', cost: { food: 55, gold: 35 }, time: 16, hp: 85, atk: 8, type: 'm', rel: 2.1, am: 2, ap: 3, spd: 1.15, los: 5, tags: ['inf', 'spear'], bonus: { cav: 24 }, desc: 'Parma. Sworn to the war cart. Bane of cavalry.' },
  pavisier: { name: 'Pavisier', at: 'keep', age: 2, civ: 'correggio', cost: { wood: 40, gold: 50 }, time: 18, hp: 64, atk: 9, type: 'p', rng: 5.5, rel: 2.6, am: 1, ap: 5, spd: 0.98, los: 7, tags: ['arc'], bonus: { inf: 2 }, desc: 'Da Correggio. Crossbow and tall shield. Shrugs off arrows.' },
  halberdier: { name: 'Halberdier', at: 'keep', age: 2, civ: 'sanvitale', cost: { food: 60, gold: 40 }, time: 17, hp: 98, atk: 9, type: 'm', rel: 2.1, am: 3, ap: 2, spd: 1.05, los: 5, tags: ['inf'], bonus: { inf: 5, cav: 6 }, desc: 'Sanvitale. Castle guard. Cuts down infantry.' },
  condottiere: { name: 'Company Lance', at: 'keep', age: 2, civ: 'terzi', cost: { food: 70, gold: 75 }, time: 21, hp: 138, atk: 12, type: 'm', rel: 1.9, am: 3, ap: 3, spd: 1.75, los: 6, tags: ['cav'], bonus: { arc: 3 }, desc: 'Terzi. The heaviest riders for hire.' },
  raider: { name: 'Lunigiana Raider', at: 'keep', age: 2, civ: 'malaspina', cost: { food: 50, gold: 25 }, time: 13, hp: 66, atk: 9, type: 'm', rel: 1.8, am: 0, ap: 3, spd: 1.5, los: 7, tags: ['inf'], bonus: { arc: 5, settler: 4, bld: 6 }, desc: 'Malaspina. Fast on foot. Falls on archers and settlers.' },
  wagon: { name: 'Baggage Wagon', age: 9, cost: {}, time: 1, hp: 340, atk: 0, type: 'm', rel: 2, am: 0, ap: 4, spd: 0.85, los: 4, tags: ['siege'], bonus: {}, desc: 'The plunder of Naples, on its way to France.' },
  sovereign: { name: 'Lord', age: 0, cost: {}, time: 1, hp: 130, atk: 9, type: 'm', rel: 1.8, am: 1, ap: 1, spd: 1.25, los: 7, tags: ['sovereign'], bonus: {}, desc: 'If your lord falls, the realm falls.' },
};
export const isMil = t => t !== 'settler' && t !== 'sovereign' && t !== 'wagon';

export const BLDS = {
  hall: { name: 'Palazzo', s: 4, age: 1, cost: { wood: 275, stone: 100 }, time: 90, hp: 2200, am: 2, ap: 7, los: 8, pop: 10, gar: 15, drop: RES, atk: 6, rng: 6.5, arrows: 1, maxA: 8, desc: 'Trains settlers. Stores everything.' },
  keep: { name: 'Rocca', s: 4, age: 2, cost: { stone: 600 }, time: 120, hp: 4000, am: 6, ap: 11, los: 10, pop: 20, gar: 20, atk: 9, rng: 7.5, arrows: 4, maxA: 12, desc: 'Fortress. The safest place for a lord.' },
  house: { name: 'House', s: 2, age: 0, cost: { wood: 30 }, time: 15, hp: 500, am: 0, ap: 7, los: 3, pop: 5, desc: 'Room for 5 more people.' },
  mill: { name: 'Mill', s: 2, age: 0, cost: { wood: 100 }, time: 22, hp: 600, am: 0, ap: 7, los: 4, drop: ['food'], desc: 'Food store. Farm research.' },
  lumber: { name: 'Timber Yard', s: 2, age: 0, cost: { wood: 100 }, time: 20, hp: 600, am: 0, ap: 7, los: 4, drop: ['wood'], desc: 'Timber store. Put it by a forest.' },
  mine: { name: 'Mining Lodge', s: 2, age: 0, cost: { wood: 100 }, time: 20, hp: 600, am: 0, ap: 7, los: 4, drop: ['gold', 'stone'], desc: 'Gold and stone store.' },
  farm: { name: 'Farm', s: 3, age: 0, cost: { wood: 60 }, time: 10, hp: 200, am: 0, ap: 0, los: 1, walk: 1, desc: 'Steady food for one settler.' },
  barracks: { name: 'Barracks', s: 3, age: 0, cost: { wood: 175 }, time: 32, hp: 1200, am: 1, ap: 8, los: 5, desc: 'Trains infantry.' },
  range: { name: 'Bowyard', s: 3, age: 1, cost: { wood: 175 }, time: 32, hp: 1200, am: 1, ap: 8, los: 5, desc: 'Trains archers and javelineers.' },
  stable: { name: 'Stable', s: 3, age: 1, cost: { wood: 175 }, time: 32, hp: 1200, am: 1, ap: 8, los: 5, desc: 'Trains riders.' },
  smithy: { name: 'Smithy', s: 3, age: 1, cost: { wood: 150 }, time: 28, hp: 1200, am: 1, ap: 8, los: 4, desc: 'Weapon and armour research.' },
  market: { name: 'Market', s: 3, age: 1, cost: { wood: 175 }, time: 32, hp: 1200, am: 1, ap: 8, los: 4, desc: 'Swap goods for gold.' },
  workshop: { name: 'Siege Works', s: 3, age: 1, cost: { wood: 200 }, time: 34, hp: 1200, am: 1, ap: 8, los: 4, desc: 'Builds siege engines.' },
  chapel: { name: 'Pieve', s: 3, age: 1, cost: { wood: 175 }, time: 32, hp: 1200, am: 1, ap: 8, los: 5, desc: 'Country church. Trains menders.' },
  tower: { name: 'Watchtower', s: 1, age: 1, cost: { wood: 50, stone: 110 }, time: 40, hp: 900, am: 3, ap: 9, los: 9, gar: 5, atk: 6, rng: 7, arrows: 1, maxA: 5, desc: 'Shoots nearby enemies.' },
  wall: { name: 'Stone Wall', s: 1, age: 1, cost: { stone: 5 }, time: 6, hp: 1300, am: 6, ap: 11, los: 1, desc: 'Drag to draw a line.' },
  gate: { name: 'Gate', s: 1, age: 1, cost: { stone: 30 }, time: 18, hp: 1800, am: 6, ap: 11, los: 3, desc: 'Opens only for your people.' },
};
// standing landmarks, which nobody can build
Object.assign(BLDS, {
  duomo: { name: 'Cathedral', s: 5, age: 9, cost: { stone: 900 }, time: 120, hp: 5000, am: 4, ap: 10, los: 8, gar: 20, desc: 'Finished in the 1100s. Its thick walls can shelter 20 people.' },
  battistero: { name: 'Baptistery', s: 3, age: 9, cost: { stone: 600 }, time: 120, hp: 3200, am: 4, ap: 10, los: 6, desc: 'Begun by Benedetto Antelami in 1196, and still being built.' },
  vescovado: { name: "Bishop's Palace", s: 4, age: 9, cost: { stone: 500 }, time: 120, hp: 3200, am: 4, ap: 10, los: 6, gar: 10, desc: 'The bishop keeps it like a fortress. Shelters 10 people.' },
  abbazia: { name: 'Abbey', s: 4, age: 9, cost: { stone: 400 }, time: 120, hp: 2600, am: 3, ap: 9, los: 6, desc: 'A church, its cloister and its monks.' },
  palazzo: { name: "Podestà's Palace", s: 3, age: 9, cost: { stone: 400 }, time: 120, hp: 2600, am: 4, ap: 10, los: 6, gar: 10, desc: 'Built from 1221. A gallery links it to the city hall. Shelters 10 people.' },
  arena: { name: 'Imperial Palace', s: 4, age: 9, cost: { stone: 600 }, time: 120, hp: 3600, am: 5, ap: 11, los: 7, gar: 15, desc: "The emperor's own palace, raised from the stones of the Roman arena. Shelters 15 people." },
  torre: { name: 'Tower House', s: 1, age: 9, cost: { stone: 60 }, time: 40, hp: 1000, am: 3, ap: 9, los: 7, pop: 5, desc: 'A great family lives here, and trusts nobody.' },
});
export const BUILD_MENU = ['house', 'farm', 'mill', 'lumber', 'mine', 'barracks', 'range', 'stable', 'smithy', 'market', 'workshop', 'chapel', 'tower', 'wall', 'gate', 'hall', 'keep'];

export const TECHS = {
  jerkin: { name: 'Padded Coats', at: 'hall', age: 0, cost: { gold: 50 }, time: 20, desc: 'Settlers +15 health, +1 armour' },
  carts: { name: 'Handcarts', at: 'hall', age: 1, cost: { food: 175, wood: 50 }, time: 45, desc: 'Settlers move 10% faster, carry +4' },
  plough: { name: 'Iron Plough', at: 'mill', age: 1, cost: { food: 75, wood: 75 }, time: 25, desc: 'Food gathered 15% faster' },
  rotation: { name: 'Field Rotation', at: 'mill', age: 2, req: 'plough', cost: { food: 125, wood: 175 }, time: 40, desc: 'Food gathered 15% faster' },
  saw: { name: 'Pit Saw', at: 'lumber', age: 1, cost: { food: 100, wood: 50 }, time: 25, desc: 'Timber gathered 20% faster' },
  sledge: { name: 'Log Sledges', at: 'lumber', age: 2, req: 'saw', cost: { food: 150, wood: 100 }, time: 40, desc: 'Timber gathered 20% faster' },
  pick: { name: 'Steel Picks', at: 'mine', age: 1, cost: { food: 100, wood: 75 }, time: 25, desc: 'Gold and stone 15% faster' },
  shaft: { name: 'Propped Shafts', at: 'mine', age: 2, req: 'pick', cost: { food: 200, wood: 150 }, time: 40, desc: 'Gold and stone 15% faster' },
  blade: { name: 'Whetted Blades', at: 'smithy', age: 1, cost: { food: 120 }, time: 35, desc: 'Melee troops +1 attack' },
  temper: { name: 'Tempered Steel', at: 'smithy', age: 2, req: 'blade', cost: { food: 220, gold: 120 }, time: 50, desc: 'Melee troops +2 attack' },
  fletch: { name: 'Goose Fletching', at: 'smithy', age: 1, cost: { food: 100, gold: 50 }, time: 30, desc: 'Archers, towers, roccas +1 attack' },
  bodkin: { name: 'Needle Points', at: 'smithy', age: 2, req: 'fletch', cost: { food: 200, gold: 150 }, time: 40, desc: 'Archers, towers, roccas +1 attack, +1 range' },
  mail: { name: 'Ringed Mail', at: 'smithy', age: 1, cost: { food: 100 }, time: 35, desc: 'All troops +1 armour' },
  plate: { name: 'Riveted Plate', at: 'smithy', age: 2, req: 'mail', cost: { food: 220, gold: 150 }, time: 55, desc: 'All troops +1 armour' },
  drill: { name: 'Shield Drill', at: 'barracks', age: 2, cost: { food: 200, gold: 100 }, time: 40, desc: 'Infantry +20% health, +1 attack' },
  yew: { name: 'Seasoned Yew', at: 'range', age: 2, cost: { food: 150, gold: 150 }, time: 40, desc: 'Archers and javelins +20% health, +1 attack' },
  barding: { name: 'Barding', at: 'stable', age: 2, cost: { food: 200, gold: 100 }, time: 40, desc: 'Riders +20% health' },
  physic: { name: 'Royal Physic', at: 'chapel', age: 1, cost: { gold: 150 }, time: 35, desc: 'Lord +70 health, menders heal 50% faster' },
  hoard: { name: 'Timber Hoardings', at: 'keep', age: 2, cost: { wood: 250, stone: 100 }, time: 45, desc: 'Roccas and towers +25% health' },
};

// Decrees need the sovereign out in the open: power against safety.
export const DECREES = {
  muster: { name: 'Muster', dur: 25, desc: 'Troops near your lord hit 25% harder and move 15% faster for 25s' },
  harvest: { name: 'Harvest', dur: 35, desc: 'All settlers gather 35% faster for 35s' },
  hearth: { name: 'Hearthguard', dur: 0, desc: 'Three spearmen rise at once to guard your lord' },
};
export const DECREE_CD = 100;

// Powers of the Parma area. The lords and seats are historical, though
// they lived up to two centuries apart; the strengths are the game's own.
export const CIVS = {
  parma: { name: 'Parma', full: 'Commune of Parma', ruler: 'Giberto da Correggio', uu: 'carroccio', perk: 'Settlers cost 42 food. Fairer market rates.', col: 2, lore: 'The free city. Its people proclaimed Giberto lord and defender in 1303.' },
  pallavicino: { name: 'Pallavicino', full: 'Pallavicino of Busseto', ruler: 'Oberto Pallavicino', uu: 'mountbow', perk: 'Riders +15% health and train 20% faster.', col: 1, lore: 'Lords of the plain. Oberto was a cavalry captain and imperial vicar in Lombardy.' },
  rossi: { name: 'Rossi', full: 'Rossi of San Secondo', ruler: 'Pier Maria Rossi', uu: 'sapper', perk: 'Buildings +15% health. Stone and gold 10% faster.', col: 0, lore: 'Castle builders. Pier Maria raised Torrechiara between 1448 and 1460.' },
  landi: { name: 'Landi', full: 'Landi of Val Taro', ruler: 'Ubertino Landi', uu: 'ranger', perk: 'Timber gathered 15% faster. Archers +10% health.', col: 3, lore: 'Mountain lords. Ubertino fought on in the Apennines from Bardi and Compiano.' },
  correggio: { name: 'Da Correggio', full: 'Da Correggio of Guardasone', ruler: 'Azzo da Correggio', uu: 'pavisier', perk: 'River tolls bring 12 gold every 30 seconds, and 12 more for each market, up to three.', col: 8, lore: 'Lords of the Enza and the Po tolls. Azzo seized Parma in 1341, with Petrarch at his side.' },
  sanvitale: { name: 'Sanvitale', full: 'Sanvitale of Fontanellato', ruler: 'Giberto Sanvitale', uu: 'halberdier', perk: 'Towers and roccas +25% health and +1 range. Food gathered 10% faster.', col: 9, lore: 'Lords of Fontanellato, Noceto and Sala. Giberto became count of Fontanellato in the early 1400s.' },
  terzi: { name: 'Terzi', full: 'Terzi of Sissa', ruler: 'Ottobuono Terzi', uu: 'condottiere', perk: 'Soldiers train 25% faster.', col: 10, lore: 'Captains for hire. Ottobuono made himself lord of Parma in 1404 and was murdered in 1409.' },
  malaspina: { name: 'Malaspina', full: 'Malaspina of Lunigiana', ruler: 'Spinetta Malaspina', uu: 'raider', perk: 'Settlers and infantry walk 10% faster. Stone gathered 20% faster.', col: 11, lore: 'Lords beyond the Cisa pass. Spinetta was war captain of Parma against the Da Correggio in 1317.' },
};
// ultramarine, vermilion, saffron, madder purple
export const COLORS = [
  { base: '#2d55b0', dark: '#1c3676', light: '#6f92dc' },
  { base: '#c93a22', dark: '#852112', light: '#ec7a5c' },
  { base: '#e2a21c', dark: '#96660b', light: '#f6cc66' },
  { base: '#7b3a96', dark: '#4d2160', light: '#ad74c6' },
  // villages: green, white, brown, teal
  { base: '#4f8a3c', dark: '#2f5a22', light: '#86bd6d' },
  { base: '#ece4d2', dark: '#a89e88', light: '#ffffff' },
  { base: '#8a5a34', dark: '#573619', light: '#bd8a5e' },
  { base: '#2f8f8c', dark: '#1b5b5a', light: '#6cc2bd' },
  // more powers: sky, pink, black, orange
  { base: '#4fb0e2', dark: '#24708f', light: '#a5dcf6' },
  { base: '#d9578f', dark: '#8f2c58', light: '#f29cc0' },
  { base: '#40404c', dark: '#202028', light: '#80808f' },
  { base: '#e8752a', dark: '#9a4410', light: '#f8ac74' },
];

export const DIFFS = {
  squire: { name: 'Squire', settlers: 20, first: 780, every: 300, wave: 8, grow: 3, eff: 0.8, push: 2, camp: 540, desc: 'Gentle. Late, small attacks.' },
  knight: { name: 'Knight', settlers: 34, first: 560, every: 220, wave: 12, grow: 5, eff: 1, push: 6, camp: 420, desc: 'A fair fight.' },
  tyrant: { name: 'Tyrant', settlers: 46, first: 430, every: 170, wave: 16, grow: 7, eff: 1.15, push: 10, camp: 270, desc: 'Fast, relentless, gathers 15% faster.' },
};
export const MAPS = {
  greenwood: { name: 'Monte Penna', forest: 0.6, water: 0.0, desc: 'Beech forest of the upper Val Taro' },
  heath: { name: 'The Bassa', forest: 0.76, water: 0.0, desc: 'Open plain towards the Po' },
  province: { name: 'Province of Parma', view: 'province', n: 120, desc: 'The real land, from the Po to the Apennines. Each power starts near its own seat',
    villages: [ // same order as their places in geo.js
      { name: 'Colorno', calm: 1, col: 5, town: ['tower', 'mill', 'house', 'house', 'house', 'farm', 'farm', 'farm'], guard: [['spearman', 3], ['archer', 2]], pays: { food: 30, gold: 10 } },
      { name: 'Torrechiara', calm: 1, col: 6, town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 4], ['archer', 3]], pays: { food: 20, gold: 30 } },
      { name: 'Fornovo', calm: 1, col: 7, town: ['chapel', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 3], ['archer', 2]], pays: { wood: 20, gold: 20 } },
      { name: 'Borgo Val di Taro', calm: 1, col: 4, town: ['tower', 'barracks', 'lumber', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 3], ['archer', 3]], pays: { wood: 30, stone: 10 } },
      { name: 'Salsomaggiore', calm: 1, col: 5, town: ['tower', 'mine', 'mill', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 3], ['archer', 3]], pays: { gold: 35 } }, // the salt wells
    ] },
  meres: { name: 'Po Wetlands', forest: 0.68, water: 0.71, desc: 'Oxbow lakes and fords' },
};
export const SCENS = {
  borgo: { name: 'Borgo San Donnino', year: '1269', map: { view: 'borgo', n: 120, name: 'Borgo San Donnino', desc: 'Parma razes the town now called Fidenza' }, who: [{ name: 'Parma', lead: 'The podestà' }, { name: 'Borgo San Donnino', lead: 'The captain of the exiles' }, // then the villages, which want no part in it
      { name: 'Fontevivo', calm: 1, levy: [['mender', 1]], col: 5, town: ['chapel', 'mill', 'house', 'house', 'house', 'farm', 'farm', 'farm'], guard: [['spearman', 2]], pays: { food: 30 } }, // Cistercian abbey, 1142
      { name: 'Torre di Sinibaldo', calm: 1, side: 1, levy: [['archer', 1], ['spearman', 1]], col: 6, town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 4], ['archer', 4]], pays: { gold: 40, food: 10 } }, // Castelguelfo since 1407
      { name: 'Soragna', calm: 1, side: 1, levy: [['swordsman', 1], ['archer', 1]], col: 4, town: ['tower', 'barracks', 'mill', 'house', 'house', 'house', 'house', 'farm', 'farm', 'tower'], guard: [['swordsman', 3], ['archer', 3]], pays: { food: 20, gold: 20 } },
      { name: 'Collecchio', calm: 1, levy: [['spearman', 2]], col: 7, town: ['chapel', 'tower', 'mill', 'house', 'house', 'house', 'farm', 'farm', 'farm'], guard: [['spearman', 3], ['archer', 2]], pays: { food: 20, wood: 20 } }],
    desc: 'Parma razes the town now called Fidenza',
    brief: "Borgo San Donnino, today's Fidenza, shelters Parma's exiles. In 1268 Parma and its allies besieged it and had to withdraw. A year later they came back.", goal: 'Destroy every building in the town except the walls, towers, farms and the cathedral. If your podestà dies, you lose. Torre di Sinibaldo and Soragna send the town food, gold and soldiers: take them first, and they will send them to you.',
    razed: 'The town is levelled and its people are sent to live along the road to Parma. The cathedral still stands today.', lost: 'The podestà is dead and the army goes home. Borgo San Donnino stands.' },
  siege: { name: 'Siege of Parma', year: '1247–48', press: 110, min: 20, map: { view: 'siege', n: 160, name: 'Siege of Parma', desc: 'Hold the city against Emperor Frederick II' }, who: [{ name: 'Parma', lead: 'Gregorio da Montelongo' }, { name: 'The Empire', lead: 'Frederick II' },
      { name: 'Cornocchio', calm: 1, side: 0, boats: 1, col: 5, levy: [['spearman', 1], ['archer', 1]], town: ['chapel', 'mill', 'lumber', 'house', 'house', 'house', 'farm', 'farm', 'tower'], guard: [['spearman', 3], ['archer', 3]], pays: { food: 25, wood: 15 } }, // on the road to the Po
      { name: 'San Lazzaro', calm: 1, col: 4, levy: [['mender', 1]], town: ['chapel', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 3]], pays: { food: 35 } },
      { name: 'San Pancrazio', calm: 1, side: 1, col: 6, levy: [['spearman', 1], ['archer', 1]], town: ['chapel', 'barracks', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 3], ['archer', 3]], pays: { food: 20, gold: 20 } },
      { name: 'Valera', calm: 1, side: 1, col: 7, levy: [['swordsman', 1], ['spearman', 1]], town: ['chapel', 'mill', 'house', 'house', 'house', 'farm', 'farm', 'tower'], guard: [['spearman', 4], ['archer', 2]], pays: { food: 20, gold: 20 } }],
    desc: 'Hold the city against Emperor Frederick II',
    brief: 'Parma has turned against Emperor Frederick II. He has built a whole town outside, called Vittoria, and swears to stay until the city falls. The papal legate Gregorio da Montelongo leads the defence.', goal: 'Hold out for 20 minutes, or march out and burn Vittoria. If the legate dies, you lose. Keep Cornocchio, or the boats from the Po cannot reach you, and take the villages that feed his camp. Wait for your moment: Frederick loves to hunt.',
    razed: 'On 18 February 1248, while Frederick was out hunting, the people of Parma stormed Vittoria. They took his treasure and his crown, and he fled to Cremona.', held: 'The siege is broken and Parma is free. In 1248 its people did not wait: they stormed Vittoria while Frederick was out hunting.', lost: 'The legate is dead and the gates are open. Frederick has his victory.' },
  terzi: { name: 'Terzi of Parma', year: '1404–09', war: 1, press: 80, min: 18, map: { view: 'terzi', n: 150, name: 'Terzi of Parma', desc: 'Hold Parma as a hired captain, against everyone' }, who: [{ name: 'Terzi', lead: 'Ottobuono Terzi', civ: 'terzi', col: 10 }, { name: 'Rossi', lead: 'Pietro Rossi', civ: 'rossi', col: 0, team: 1, town0: 'Felino' }, { name: 'Pallavicino', lead: 'The Pallavicino lords', civ: 'pallavicino', col: 1, team: 1, town0: 'Scipione' }, { name: 'Este', lead: 'Muzio Attendolo Sforza', civ: 'correggio', col: 3, team: 1, field: 1 },
      { name: 'Guardasone', calm: 1, side: 0, col: 8, levy: [['swordsman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['swordsman', 3], ['archer', 3]], pays: { gold: 20, wood: 20 } },
      { name: 'Colorno', calm: 1, side: 0, col: 4, levy: [['spearman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 3], ['archer', 3]], pays: { gold: 20, food: 20 } },
      { name: 'Porporano', calm: 1, side: 1, col: 5, levy: [['spearman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 2], ['archer', 2]], pays: { food: 30 } },
      { name: 'San Secondo', calm: 1, side: 1, col: 6, levy: [['swordsman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['swordsman', 3], ['archer', 3]], pays: { gold: 25, food: 15 } },
      { name: 'Castelguelfo', calm: 1, side: 2, col: 7, levy: [['spearman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 3], ['archer', 3]], pays: { gold: 30 } },
      { name: 'Montechiarugolo', calm: 1, col: 5, levy: [['swordsman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['swordsman', 3], ['archer', 3]], pays: { gold: 20, food: 20 } }],
    desc: 'Hold Parma as a hired captain, against everyone',
    brief: 'In 1404 the captain Ottobuono Terzi seized Parma together with the Rossi, then threw them out. Now the Rossi and the Pallavicino want his head, and Niccolò d\'Este, marquis of Ferrara, is watching.', goal: 'Destroy the palazzo and rocca of the Rossi at Felino and of the Pallavicino at Scipione within 18 minutes. If you are too slow, the army of Este marches on Parma, and you must kill its captain, Sforza. If Ottobuono dies, you lose.',
    razed: 'The Rossi and the Pallavicino are broken, and Este stays at home. The real Ottobuono never got this far: he was killed in 1409 at a truce meeting in Rubiera.', held: 'Sforza is dead and the army of Este is scattered. The real Ottobuono was killed in 1409 at a truce meeting in Rubiera, and Parma passed to Este until 1420.', lost: 'Ottobuono is dead, as he was in 1409, killed at a truce meeting in Rubiera. Parma opens its gates to Niccolò d\'Este.' },
  rossi: { name: 'The Rossi War', year: '1482–83', war: 1, press: 90, min: 20, map: { view: 'rossi', n: 136, name: 'The Rossi War', desc: 'Keep the Rossi castles out of the hands of Milan' }, who: [{ name: 'Rossi', lead: 'Guido Rossi', civ: 'rossi', col: 0 }, { name: 'Milan', lead: 'Ludovico il Moro', civ: 'sanvitale', col: 1 },
      { name: 'Torrechiara', calm: 1, side: 0, tomb: 1, col: 4, levy: [['swordsman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['swordsman', 3], ['archer', 3]], pays: { gold: 25, food: 15 } },
      { name: 'Felino', calm: 1, side: 0, col: 5, levy: [['spearman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 3], ['archer', 3]], pays: { food: 35 } },
      { name: 'Roccabianca', calm: 1, side: 0, port: 1, col: 6, levy: [['spearman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 3], ['archer', 3]], pays: { gold: 30, food: 10 } },
      { name: 'Noceto', calm: 1, side: 1, col: 7, levy: [['spearman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 3], ['archer', 3]], pays: { food: 20, wood: 20 } },
      { name: 'Basilicanova', calm: 1, side: 1, col: 4, levy: [['spearman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 2], ['archer', 2]], pays: { food: 30 } },
      { name: 'Fontanellato', calm: 1, side: 1, col: 9, levy: [['swordsman', 1], ['archer', 1]], town: ['keep', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['swordsman', 3], ['archer', 3]], pays: { gold: 25, food: 15 } }],
    desc: 'Keep the Rossi castles out of the hands of Milan',
    brief: 'Pier Maria Rossi rules a small state of castles around Parma, and has defied Ludovico il Moro, who governs Milan. Milan has Parma, has taken Noceto, and holds Basilicanova through treason. Old Pier Maria is ill at Torrechiara, and his son Guido commands at San Secondo.', goal: 'Hold at least four of the six castles when peace comes, after 20 minutes, or destroy the palazzo and rocca of Milan in Parma. If Guido dies, you lose. While you hold Roccabianca, gold from Venice reaches you up the Po. Expect the great bombards of Milan near the end.',
    held: 'You kept enough castles to bargain, and the Rossi keep their state. In truth they lost it: San Secondo, the last castle, surrendered in June 1483 and Guido fled to Venice.', all: 'The Rossi hold Parma, and Milan asks for terms. In truth Guido lost every castle and died in exile.', few: 'Too few castles are left to bargain with. As in 1483, Milan takes everything and Guido flees to Venice.', lost: 'Guido is dead, and the state of the Rossi dies with him.' },
  fornovo: { name: 'Fornovo', year: '1495', war: 1, map: { view: 'fornovo', n: 124, name: 'Fornovo', desc: 'Stop the king of France on his way home' }, who: [{ name: 'The League', lead: 'Francesco Gonzaga', civ: 'terzi', col: 1, tent: 1 }, { name: 'France', lead: 'Charles VIII', civ: 'sanvitale', col: 0, field: 1 },
      { name: 'Collecchio', calm: 1, side: 0, col: 7, levy: [['spearman', 1], ['mender', 1]], town: ['chapel', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 3]], pays: { food: 30, wood: 10 } },
      { name: 'Ozzano', calm: 1, side: 0, col: 6, levy: [['spearman', 1], ['archer', 1]], town: ['chapel', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 2], ['archer', 2]], pays: { food: 20, gold: 10 } },
      { name: 'Medesano', calm: 1, col: 4, levy: [['spearman', 2]], town: ['chapel', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 2], ['archer', 1]], pays: { food: 20, gold: 20 } },
      { name: 'Felegara', calm: 1, col: 5, levy: [['archer', 2]], town: ['chapel', 'mill', 'house', 'house', 'house', 'farm', 'farm'], guard: [['spearman', 2]], pays: { food: 20, wood: 20 } }],
    desc: 'Stop the king of France on his way home',
    brief: 'On 6 July 1495 King Charles VIII of France is marching home from Naples, loaded with plunder. Venice, Milan and their allies wait for him by the Taro, under Francesco Gonzaga of Mantua. The French will cross to the far bank and hurry north.', goal: 'Take five of the eight baggage wagons, or kill King Charles, before the column leaves by the northern road. If Gonzaga dies, you lose. Strike the side of the column, not its head. A storm is coming: it will silence the French guns, but the river will slow anyone who wades it.',
    razed: 'King Charles is dead by the Taro, and Italy is rid of him. In truth he got away, with his army but without his baggage.', held: 'The plunder of Naples is yours, down to the helmet and sword of the king. It went that way in 1495 too: both sides claimed the victory, and Gonzaga had Mantegna paint him a Madonna in thanks.', few: 'The column is gone, with its king and its plunder. Francesco Gonzaga will call it a victory all the same.', lost: 'Francesco Gonzaga is dead and the League breaks up. The road to France lies open.' },
};
export const SAYS = { // what the messengers report in the later battles
  march: { desc: 'The French are crossing the Taro and marching north!' }, storm: { desc: 'The storm breaks. The French powder is wet and their guns are silent, but the Taro is rising.' }, loot: { desc: 'A wagon is yours! Your outriders carry the plunder to camp.' },
  piermaria: { desc: 'Pier Maria Rossi has died at Torrechiara. Guido fights on alone.' }, venice: { desc: 'Gold from Venice has come up the Po to Roccabianca' }, novenice: { desc: 'No gold from Venice: Roccabianca is not in our hands' }, bombards: { desc: 'The great bombards of Milan are on the road!' },
  rubiera: { desc: "Niccolò d'Este invites Ottobuono to talk peace at Rubiera. It smells of a trap: his army is two minutes away." }, este: { desc: 'The army of Este is coming up the Via Emilia, led by Sforza!' },
};
for (const k in SCENS) Object.defineProperty(MAPS, k, { value: SCENS[k].map }); // found by name, but not listed as a land to pick
export const WILD = {
  deer: { name: 'Deer', hp: 8, food: 140, run: 1.8, desc: 'Runs away. Settlers can hunt it for food.' },
  boar: { name: 'Wild boar', hp: 40, food: 260, atk: 5, run: 1.35, desc: 'Fights back. Hunt it with several settlers, or with soldiers.' },
  wolf: { name: 'Wolf', hp: 28, food: 0, atk: 4, run: 1.45, desc: 'Attacks settlers who come near. Soldiers drive it off.' },
};
export const RCODE = { wood: 1, food: 2, gold: 3, stone: 4 };
export const RNAME = [null, 'wood', 'food', 'gold', 'stone'];
export const RATE = { wood: 0.62, food: 0.56, gold: 0.58, stone: 0.55 };
