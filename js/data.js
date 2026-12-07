/* Hive Keeper – data: אויבים, בוסים, שלבים, משימות, שדרוגים, שדרוגי קבע והישגים */
'use strict';

// ---------------- אויבים ----------------
// ai: התנהגות · target: מטרה ראשית · knock: כמה הדיפה משפיעה
const ETYPES = {
  wasp:    { name: 'Wasp',         info: 'Flies straight for the hive.', hp: 22,  speed: 72,  r: 14, dmg: 9,  score: 10, honey: 1, target: 'hive', ai: 'basic',
             body: '#f2b705', stripe: '#1d1d1d', head: '#3a2a00', wing: 'rgba(220,235,255,0.55)', eye: '#c62828' },
  hornet:  { name: 'Hornet',       info: 'Hunts the bee. Circles, then lunges – dash away when it flashes!', hp: 16,  speed: 128, r: 12, dmg: 12, score: 15, honey: 1, target: 'bee', ai: 'hornet',
             body: '#e0452b', stripe: '#2a0e05', head: '#5a1608', wing: 'rgba(255,220,220,0.55)', eye: '#ffeb3b' },
  brute:   { name: 'Armored Wasp', info: 'Slow and tough. Slams the hive hard and goes berserk when wounded.', hp: 98,  speed: 42,  r: 22, dmg: 18, score: 40, honey: 4, target: 'hive', ai: 'brute', knock: 0.35,
             body: '#7a4a12', stripe: '#1a1a1a', head: '#2b1800', wing: 'rgba(200,200,200,0.5)', eye: '#ff7043' },
  spitter: { name: 'Spitter',      info: 'Keeps its distance and spits venom. Backs away when you get close.', hp: 34,  speed: 62,  r: 15, dmg: 8,  score: 25, honey: 2, target: 'hive', ai: 'spitter',
             body: '#7cb342', stripe: '#1b3a0b', head: '#2e4d12', wing: 'rgba(220,255,220,0.55)', eye: '#ff1744' },
  bomber:  { name: 'Bomb Wasp',    info: 'Explodes on the hive. Pop it early and the blast hurts other wasps.', hp: 30,  speed: 84,  r: 15, dmg: 22, score: 30, honey: 2, target: 'hive', ai: 'bomber', bomb: true,
             body: '#b71c1c', stripe: '#ffb300', head: '#2a0000', wing: 'rgba(255,200,180,0.55)', eye: '#ffffff' },
  splitter:{ name: 'Mother Wasp',  info: 'Splits into three little wasps when defeated.', hp: 62,  speed: 54,  r: 19, dmg: 12, score: 35, honey: 2, target: 'hive', ai: 'basic', split: 3,
             body: '#8e24aa', stripe: '#1a0d24', head: '#2c0a3a', wing: 'rgba(235,210,255,0.55)', eye: '#ffeb3b' },
  mini:    { name: 'Waspling',     info: 'Tiny and quick.', hp: 8,   speed: 125, r: 9,  dmg: 5,  score: 5,  honey: 0, target: 'hive', ai: 'basic', hidden: true,
             body: '#ba68c8', stripe: '#1a0d24', head: '#2c0a3a', wing: 'rgba(235,210,255,0.55)', eye: '#ffeb3b' },
  guard:   { name: 'Shield Wasp',  info: 'Its shield blocks stings from the front. Flank it, or break the shield with a buzz wave.', hp: 50,  speed: 56,  r: 17, dmg: 11, score: 40, honey: 3, target: 'hive', ai: 'guard', knock: 0.6,
             body: '#5c7fa3', stripe: '#16263a', head: '#22364d', wing: 'rgba(210,230,255,0.55)', eye: '#ffd54f' },
  nurse:   { name: 'Nurse Wasp',   info: 'Hangs back and heals the swarm. Take it out first!', hp: 38,  speed: 66,  r: 14, dmg: 6,  score: 45, honey: 3, target: 'hive', ai: 'nurse',
             body: '#f4f1e4', stripe: '#3aa655', head: '#2f6b3d', wing: 'rgba(225,255,235,0.6)', eye: '#1b5e20' },
  thief:   { name: 'Robber Wasp',  info: 'Steals honey and runs. Catch it before it escapes to get it all back.', hp: 26,  speed: 150, r: 12, dmg: 3,  score: 30, honey: 2, target: 'honey', ai: 'thief',
             body: '#3d3d46', stripe: '#c9a227', head: '#17171c', wing: 'rgba(215,215,235,0.5)', eye: '#ffffff' },
  digger:  { name: 'Digger Wasp',  info: 'Tunnels under the field where stings cannot reach it, and pops up right at the hive. A buzz wave digs it out and stuns it.', hp: 46,  speed: 80,  r: 15, dmg: 14, score: 40, honey: 3, target: 'hive', ai: 'digger', knock: 0.8,
             body: '#a98467', stripe: '#3e2723', head: '#4e342e', wing: 'rgba(235,220,200,0.5)', eye: '#ffd54f' },
  drummer: { name: 'War Drummer',  info: 'Its drum drives nearby wasps into a frenzy – faster and harder-hitting. Silence it first!', hp: 58,  speed: 60,  r: 16, dmg: 8,  score: 50, honey: 3, target: 'hive', ai: 'drummer', knock: 0.7,
             body: '#d84315', stripe: '#3b0d00', head: '#4a1a0a', wing: 'rgba(255,215,190,0.55)', eye: '#fff176' },
  lancer:  { name: 'Lancer Wasp',  info: 'Keeps far away and fires a long lance of light at the bee. Step off the red line – or dash through it.', hp: 32,  speed: 74,  r: 13, dmg: 14, score: 45, honey: 3, target: 'bee', ai: 'lancer',
             body: '#00897b', stripe: '#00251a', head: '#004d40', wing: 'rgba(200,255,245,0.55)', eye: '#ff5252' },
  phantom: { name: 'Phantom Wasp', info: 'Fades out of reach, then appears next to the bee and strikes. It can only be hurt while solid – a buzz wave forces it back.', hp: 42,  speed: 96,  r: 14, dmg: 13, score: 45, honey: 3, target: 'bee', ai: 'phantom',
             body: '#9575cd', stripe: '#311b92', head: '#4527a0', wing: 'rgba(225,215,255,0.5)', eye: '#b2ff59' },
  frost:   { name: 'Frost Wasp',   info: 'Throws ice shards at the bee. A hit chills her and slows her down for a moment – keep moving.', hp: 36,  speed: 70,  r: 15, dmg: 8,  score: 40, honey: 3, target: 'hive', ai: 'spitter', chill: true, shotColor: '#b3e5fc',
             body: '#81d4fa', stripe: '#0d3b66', head: '#0b2545', wing: 'rgba(225,245,255,0.6)', eye: '#ff4081' },
  builder: { name: 'Builder Wasp', info: 'Stops on the field to build a wax pod that hatches wasplings until it is broken. Sting it before it finishes building.', hp: 44,  speed: 64,  r: 16, dmg: 10, score: 40, honey: 3, target: 'hive', ai: 'builder',
             body: '#ffb74d', stripe: '#4e2a00', head: '#3e2100', wing: 'rgba(255,240,210,0.55)', eye: '#4fc3f7' },
  pod:     { name: 'Wasp Pod',     info: '', hp: 70, speed: 0, r: 18, dmg: 0, score: 25, honey: 2, target: 'hive', ai: 'pod', hidden: true, knock: 0,
             body: '#ce93d8', stripe: '#6a1b9a', head: '#4a148c', wing: 'rgba(255,255,255,0)', eye: '#ffffff' },
  warden:  { name: 'Nest Warden',  info: '', hp: 54, speed: 0, r: 13, dmg: 10, score: 20, honey: 1, target: 'bee', ai: 'warden', hidden: true, knock: 0,
             body: '#8d6e63', stripe: '#fff8e1', head: '#3e2723', wing: 'rgba(255,240,210,0.55)', eye: '#ffee58' },
  clone:   { name: 'Illusion',     info: '', hp: 1, speed: 80, r: 44, dmg: 10, score: 50, honey: 0, target: 'bee', ai: 'clone', hidden: true,
             body: '#6a3fb0', stripe: '#ffb300', head: '#1a0033', wing: 'rgba(210,190,255,0.4)', eye: '#ff1744' },
};
const GUIDE_ORDER = ['wasp', 'hornet', 'brute', 'spitter', 'thief', 'bomber', 'guard', 'splitter', 'nurse', 'digger', 'drummer', 'lancer', 'phantom', 'frost', 'builder'];

// ---------------- בוסים ----------------
const BOSSES = {
  queen:   { name: 'Wasp Queen',   title: 'Mother of the swarm', tip: 'Tip: sting her hard while she winds up a dive – she staggers', info: 'Charges at you, calls her guard and dives at the hive. Hit her hard while she winds up a dive to stagger her.',
             hp: 1500, r: 46, speed: 70, dmg: 18, score: 1000, honey: 25, phases: 2,
             body: '#d81b60', stripe: '#1a1a1a', head: '#4a0020', wing: 'rgba(255,200,230,0.55)', eye: '#ffeb3b', shot: '#f48fb1',
             orbitR: 250, atkCd: 3.6, chargeSpeed: 470 },
  general: { name: 'Wasp General', title: 'Commander of the siege', tip: 'Tip: his shield blocks stings – get behind him or break it with a buzz wave', info: 'Hides behind a shield, calls air strikes and squadrons. He is exposed right after a charge – or after a buzz wave.',
             hp: 2300, r: 50, speed: 75, dmg: 25, score: 2000, honey: 30, phases: 2,
             body: '#546e7a', stripe: '#c62828', head: '#1c262b', wing: 'rgba(200,230,255,0.55)', eye: '#ffca28', shot: '#90a4ae',
             orbitR: 260, atkCd: 3.1, chargeSpeed: 500 },
  nest:    { name: 'The Great Nest', title: 'Fortress of the swarm', tip: 'Tip: sting the wardens circling it – when they all fall, the shell cracks open', info: 'A flying fortress sealed inside a shell. Destroy its wardens to crack it open, then strike hard before they return.',
             hp: 2700, r: 54, speed: 40, dmg: 20, score: 2400, honey: 30, phases: 2,
             body: '#c9b79c', stripe: '#7b5e45', head: '#4e342e', wing: 'rgba(255,255,255,0)', eye: '#ffee58', shot: '#c5e1a5',
             orbitR: 270, atkCd: 3.4, chargeSpeed: 0 },
  tyrant:  { name: 'Tunnel Tyrant', title: 'Terror from below', tip: 'Tip: when the ground rumbles, keep moving – a buzz wave drags him out of his tunnel', info: 'Burrows where stings cannot reach, erupts under the bee and gnaws at the hive from below. Dodge an eruption and he is left dazed; a buzz wave digs him out.',
             hp: 5200, r: 50, speed: 85, dmg: 26, score: 2800, honey: 35, phases: 2,
             body: '#8d6e63', stripe: '#2b1a12', head: '#3e2723', wing: 'rgba(235,220,200,0.5)', eye: '#ff6d00', shot: '#d7b98a',
             orbitR: 245, atkCd: 2.9, chargeSpeed: 480 },
  crystal: { name: 'Crystal Hornet', title: 'Queen of the caves', tip: 'Tip: break her crystal pods first – they heal her', info: 'Throws ice shards that slow the bee and plants crystal pods that heal her and hatch wasplings. Break the pods, then strike.',
             hp: 4600, r: 50, speed: 80, dmg: 24, score: 2600, honey: 35, phases: 2, chill: true,
             body: '#4fc3f7', stripe: '#0d3b66', head: '#0b2545', wing: 'rgba(210,245,255,0.6)', eye: '#ff4081', shot: '#b3e5fc',
             orbitR: 255, atkCd: 3.0, chargeSpeed: 500 },
  emperor: { name: 'Wasp Emperor', title: 'Lord of the wasteland', tip: 'Tip: keep moving, and dash through the death ray', info: 'Three phases: bullet storms, teleports, a sweeping death ray and illusions.',
             hp: 6000, r: 56, speed: 80, dmg: 28, score: 3000, honey: 40, phases: 3,
             body: '#4a148c', stripe: '#ffb300', head: '#1a0033', wing: 'rgba(210,190,255,0.55)', eye: '#ff1744', shot: '#ce93d8',
             orbitR: 270, atkCd: 2.7, chargeSpeed: 520 },
};
// סדר ההתקפות בכל שלב של הבוס
const BOSS_SCRIPTS = {
  queen:   [['charge', 'summon', 'dive', 'burst'], ['charge3', 'summon', 'dive', 'burst', 'charge3']],
  general: [['aimed', 'strike', 'squad', 'charge', 'strike', 'aimed'], ['strike', 'aimed', 'charge', 'squad', 'strike', 'burst', 'charge']],
  nest:    [['larvae', 'spores', 'volley', 'drones'], ['spores', 'larvae', 'volley', 'bombs', 'spores', 'drones']],
  tyrant:  [['rocks', 'burrow', 'quake', 'rocks', 'burrow', 'diggers'], ['burrow', 'rocks', 'undermine', 'quake', 'burrow', 'diggers', 'rocks']],
  crystal: [['aimed', 'pods', 'charge', 'burst', 'summon', 'aimed'], ['pods', 'burst', 'charge3', 'aimed', 'summon', 'burst', 'charge3']],
  emperor: [['aimed', 'burst', 'spiral', 'charge', 'summon'],
            ['teleport', 'beam', 'burst', 'aimed', 'spiral', 'summon', 'teleport', 'charge'],
            ['clones', 'beam', 'teleport', 'spiral', 'strike', 'burst', 'teleport', 'beam', 'summon']],
};

// ---------------- נופים: כל כמה שלבים הרקע ומזג האוויר מתחלפים (למוזיקה יש רצועה לכל שלב – ראו audio.js) ----------------
const LEVEL_THEMES = ['meadow', 'meadow', 'golden', 'golden', 'sunset', 'autumn', 'autumn', 'storm', 'grove', 'grove', 'frost', 'frost', 'dunes', 'dunes', 'crystal', 'crystal', 'crystal', 'ember', 'ember', 'ember'];
const themeIdFor = (level) => LEVEL_THEMES[(Math.max(1, level) - 1) % LEVEL_THEMES.length];

const LEVEL_SUBTITLES = [
  'The first wasps arrive',
  'Hornets hunt the bee – dash when they flash!',
  'Armored wasps incoming',
  'Spitters and honey robbers',
  'Boss: the Wasp Queen!',
  'Bomb wasps and shield wasps',
  'Mother wasps and their nurses',
  'Boss: the Wasp General!',
  'Diggers below, war drums above',
  'Boss: the Great Nest!',
  'Lancers and phantoms in the dark',
  'The elite swarm',
  'Boss: the Tunnel Tyrant!',
  'A wild mix of everything',
  'Into the crystal caves: frost wasps chill the bee!',
  'Builder wasps plant pods – break them before they hatch',
  'Boss: the Crystal Hornet!',
  'The road to the wasteland',
  'Everything the swarm has left',
  'Final boss: the Wasp Emperor!',
];
const BOSS_AT = { 5: 'queen', 8: 'general', 10: 'nest', 13: 'tyrant', 17: 'crystal', 20: 'emperor' };
const BOSS_ORDER = ['queen', 'general', 'nest', 'tyrant', 'crystal', 'emperor'];
const BOSS_ICON = { queen: '👑', general: '🎖️', nest: '🏯', tyrant: '⛏️', crystal: '💎', emperor: '🏆' };
// באיזה שלב כל סוג צרעה מופיע לראשונה
const INTRO_AT = { 2: ['hornet'], 3: ['brute'], 4: ['spitter', 'thief'], 6: ['bomber', 'guard'], 7: ['splitter', 'nurse'], 9: ['digger', 'drummer'], 11: ['lancer', 'phantom'], 15: ['frost'], 16: ['builder'] };
const bossFor = (n) => (n <= MAX_LEVEL ? (BOSS_AT[n] || null) : (n % 5 === 0 ? BOSS_ORDER[((n - MAX_LEVEL) / 5 - 1) % BOSS_ORDER.length] : null));
// "עוצמת" השלב: שלבים 1–8 כמו תמיד; 9–15 עולים לאט יותר (יש יותר שדרוגים ויותר סוגי אויבים); 16–20 לאט עוד יותר; במצב האינסופי ממשיך לעלות
const LATE_SLOPE = 0.8, CAVE_SLOPE = 0.5;
const levelPower = (n) => (n <= 8 ? n : n <= 15 ? 8 + (n - 8) * LATE_SLOPE
  : n <= MAX_LEVEL ? 8 + 7 * LATE_SLOPE + (n - 15) * CAVE_SLOPE : 8 + 7 * LATE_SLOPE + (MAX_LEVEL - 15) * CAVE_SLOPE + (n - MAX_LEVEL));

function levelPlan(n) {
  // אחרי השלב האחרון (מצב אינסופי): בוס כל 5 שלבים, בסבב
  const boss = bossFor(n);
  const realN = n;
  const q = levelPower(n);
  let total = Math.min(96, Math.round(10 + q * 5));
  const m = Math.min(q, 12); // תמהיל הסוגים מתייצב
  if (boss) total = Math.round(total * 0.45);
  const w = {
    wasp: 1,
    hornet: n >= 2 ? 0.2 + 0.045 * m : 0,
    brute: n >= 3 ? 0.08 + 0.028 * m : 0,
    spitter: n >= 4 ? 0.12 + 0.028 * m : 0,
    thief: n >= 4 ? 0.07 + 0.008 * m : 0,
    bomber: n >= 6 ? 0.08 + 0.02 * m : 0,
    guard: n >= 6 ? 0.05 + 0.013 * m : 0,
    splitter: n >= 7 ? 0.06 + 0.02 * m : 0,
    nurse: n >= 7 ? 0.05 + 0.01 * m : 0,
    digger: n >= 9 ? 0.24 : 0,
    drummer: n >= 9 ? 0.085 : 0,
    lancer: n >= 11 ? 0.2 : 0,
    phantom: n >= 11 ? 0.2 : 0,
    frost: n >= 15 ? 0.16 : 0,
    builder: n >= 16 ? 0.07 : 0,
  };
  // בשלב שבו סוג חדש מופיע הוא נפוץ יותר, כדי שיהיה זמן ללמוד אותו
  const intro = INTRO_AT[realN] || [];
  for (const t of intro) w[t] *= 1.6;
  let sum = 0;
  for (const k in w) sum += w[k];
  const list = [];
  for (let i = 0; i < total; i++) {
    if (i < 3) { list.push('wasp'); continue; }
    let r = Math.random() * sum, got = 'wasp';
    for (const k in w) { r -= w[k]; if (r <= 0) { got = k; break; } }
    list.push(got);
  }
  // הסוגים החדשים של השלב מופיעים בוודאות, מוקדם – ולפחות ארבע פעמים בשלב (המשימות נשענות על זה)
  intro.forEach((t, i) => { list[3 + i * 2] = t; if (list.length > 8 + i) list[7 + i * 3] = t; });
  for (const t of intro) {
    let have = list.filter((x) => x === t).length, tries = 0;
    while (have < 4 && tries++ < 100) {
      const i = 9 + Math.floor(Math.random() * Math.max(1, list.length - 9));
      if (list[i] === 'wasp') { list[i] = t; have++; }
    }
  }
  // שלב העילית: כמה צרעות עילית מובטחות (מסומנות בכוכבית)
  if (realN === 12) {
    let left = 5, tries = 0;
    while (left > 0 && tries++ < 200) {
      const i = 5 + Math.floor(Math.random() * (list.length - 5));
      if (list[i].endsWith('*') || list[i] === 'thief') continue;
      list[i] += '*'; left--;
    }
  }
  // מחלקים לגלים: קבוצות שמגיעות יחד במבנה
  const maxGroup = realN <= 3 ? 2 : realN <= 6 ? 4 : 5; // גם בשלב 1 מגיעים לפעמים זוגות – אחרי ההדרכה שלב של צרעה-צרעה היה איטי מדי
  const interval = Math.max(realN > MAX_LEVEL ? 0.6 : 0.75, 1.65 - m * 0.09) * D().spawn;
  const waves = [];
  let i = 0;
  const finalAt = Math.floor(total * 0.82);
  while (i < list.length) {
    const rush = !boss && realN >= 2 && i >= finalAt;
    let size = 1;
    if (i >= 3 && maxGroup > 1) size = Math.random() < 0.45 ? 1 : 1 + Math.floor(Math.random() * maxGroup);
    if (rush) size = Math.min(maxGroup + 1, 2 + Math.floor(Math.random() * maxGroup));
    size = Math.min(size, list.length - i, rush || i >= finalAt ? 99 : Math.max(1, finalAt - i));
    const types = list.slice(i, i + size);
    let form = 'line';
    if (size >= 4 && realN >= 5 && Math.random() < 0.35) form = 'ring';
    else if (size >= 2 && realN >= 3 && Math.random() < 0.4) form = 'pincer';
    else if (size >= 3 && Math.random() < 0.5) form = 'vee';
    waves.push({ types, form, rush: rush && waves.every((x) => !x.rush), gap: interval * (0.5 + 0.5 * size) * rand(0.8, 1.2) * (rush ? 0.7 : 1) });
    i += size;
  }
  const baseElite = realN >= 12 ? Math.min(0.25, 0.07 + 0.012 * (realN - 12)) : 0;
  return {
    waves, total: list.length,
    interval,
    power: q,
    hpMul: (1 + 0.085 * (q - 1)) * D().hp,
    speedMul: 1 + 0.035 * (Math.min(q, 14) - 1),
    eliteChance: Math.max(baseElite, realN >= 4 ? (D().elite || 0) : 0),
    boss,
    bossMul: realN > MAX_LEVEL ? 1 + (realN - MAX_LEVEL) * 0.12 : 1,
  };
}

// ---------------- משימות: לכל שלב במסע יש משימת בונוס אחת, ששווה כוכב ----------------
// כוכב 1: השלב נוקה · כוכב 2: הכוורת כמעט לא נפגעה בשלב · כוכב 3: המשימה הושלמה
const SAFE_HIVE_FRAC = 0.12; // כוכב "כוורת מוגנת": הכוורת איבדה בשלב פחות מ-12% מהחיים המרביים
const MISSIONS = {
  1:  { kind: 'honey',   n: 8,  text: 'Collect 8 honey' },
  2:  { kind: 'hits',    n: 1,  text: 'Get hit at most once' },
  3:  { kind: 'combo',   n: 10, text: 'Reach a combo of 10' },
  4:  { kind: 'thief',   n: 0,  text: 'Let no robber escape with honey' },
  5:  { kind: 'stagger', n: 1,  text: 'Stagger the Queen while she winds up a dive' },
  6:  { kind: 'bombs',   n: 3,  text: 'Pop 3 bomb wasps before they reach the hive' },
  7:  { kind: 'pulse',   n: 5,  text: 'Hit 5 wasps with a single buzz wave' },
  8:  { kind: 'shield',  n: 2,  text: "Break the General's shield twice with a buzz wave" },
  9:  { kind: 'dugout',  n: 3,  text: 'Dig out 3 diggers with a buzz wave' },
  10: { kind: 'cracks',  n: 3,  text: 'Destroy the Nest within 3 shell openings' },
  11: { kind: 'hits',    n: 2,  text: 'Get hit at most twice' },
  12: { kind: 'time',    n: 75, text: 'Clear the level within 75 seconds' },
  13: { kind: 'erupt',   n: 0,  text: "Never get caught in the Tyrant's eruption" },
  14: { kind: 'combo',   n: 30, text: 'Reach a combo of 30' },
  15: { kind: 'chill',   n: 0,  text: 'Never get chilled by an ice shard' },
  16: { kind: 'pods',    n: 4,  text: 'Break 4 wasp pods' },
  17: { kind: 'pods',    n: 6,  text: 'Break 6 crystal pods' },
  18: { kind: 'combo',   n: 40, text: 'Reach a combo of 40' },
  19: { kind: 'hits',    n: 3,  text: 'Get hit at most three times' },
  20: { kind: 'hive',    n: 50, text: 'Keep the hive above 50% health' },
};

// ---------------- שדרוגים ----------------
// rarity: c רגיל · r נדיר · e אפי · l אגדי
const RARITY = {
  c: { name: 'Common', weight: 100, bossWeight: 45 },
  r: { name: 'Rare', weight: 46, bossWeight: 60 },
  e: { name: 'Epic', weight: 17, bossWeight: 40 },
  l: { name: 'Legendary', weight: 4, bossWeight: 15 },
};
const UPGRADES = [
  { id: 'dmg',    rarity: 'c', icon: '🗡️', name: 'Sharp Stinger',  desc: 'Sting damage +25%', max: 6, apply: (s) => { s.damage *= 1.25; } },
  { id: 'rate',   rarity: 'c', icon: '⚡', name: 'Quick Buzz',     desc: 'Sting rate +20%', max: 6, apply: (s) => { s.fireRate *= 1.2; } },
  { id: 'speed',  rarity: 'c', icon: '🪽', name: 'Strong Wings',   desc: 'Flight speed +15%', max: 4, apply: (s) => { s.speed *= 1.15; } },
  { id: 'armor',  rarity: 'c', icon: '🛡️', name: 'Wax Armor',      desc: 'Bee health +25 and a full heal', max: 5, apply: (s, g) => { s.maxHp += 25; g.player.hp = s.maxHp; } },
  { id: 'walls',  rarity: 'c', icon: '🏰', name: 'Wax Walls',      desc: 'Hive health +60 and a full repair', max: 5, apply: (s, g) => { g.hive.maxHp += 60; g.hive.hp = g.hive.maxHp; } },
  { id: 'magnet', rarity: 'c', icon: '🧲', name: 'Keen Nose',      desc: 'Collect honey from farther away', max: 3, apply: (s) => { s.magnet *= 1.6; } },
  { id: 'range',  rarity: 'c', icon: '🔭', name: 'Sharp Eye',      desc: 'Range +20% and faster stingers', max: 3, apply: (s) => { s.range *= 1.2; s.shotSpeed *= 1.15; } },
  { id: 'dash',   rarity: 'c', icon: '💨', name: 'Swift Dash',     desc: 'Dash recharges 25% faster', max: 3, apply: (s) => { s.dashCd *= 0.75; } },
  { id: 'regen',  rarity: 'c', icon: '🌼', name: 'Healing Nectar', desc: 'The bee heals 1.5 health per second', max: 3, apply: (s) => { s.regen += 1.5; } },

  { id: 'multi',  rarity: 'r', icon: '🔱', name: 'Extra Stinger',  desc: 'One more stinger per shot', max: 4, apply: (s) => { s.multishot++; } },
  { id: 'pierce', rarity: 'r', icon: '🎯', name: 'Piercing Sting', desc: 'Stingers pass through one more wasp', max: 3, apply: (s) => { s.pierce++; } },
  { id: 'crit',   rarity: 'r', icon: '☠️', name: 'Deadly Sting',   desc: '+12% chance of a critical hit (double damage)', max: 4, apply: (s) => { s.crit += 0.12; } },
  { id: 'pulse',  rarity: 'r', icon: '💥', name: 'Mighty Buzz',    desc: 'Buzz wave is stronger, wider and recharges faster', max: 4, apply: (s) => { s.pulseDmg *= 1.35; s.pulseRadius *= 1.12; s.pulseCd *= 0.85; } },
  { id: 'helper', rarity: 'r', icon: '🐝', name: 'Helper Bee',     desc: 'A worker bee that circles the hive and stings', max: 3, apply: (s) => { s.helpers++; } },
  { id: 'venom',  rarity: 'r', icon: '🧪', name: 'Venom Sting',    desc: 'Stings poison wasps for 3 seconds', max: 3, apply: (s) => { s.venom++; } },
  { id: 'frost',  rarity: 'r', icon: '❄️', name: 'Frost Sting',    desc: '+18% chance to chill a wasp and slow it down', max: 3, apply: (s) => { s.frost++; } },
  { id: 'thorns', rarity: 'r', icon: '🍯', name: 'Sticky Honey',   desc: 'Wasps near the hive are slowed and burned by hot wax', max: 3, apply: (s) => { s.thorns++; } },
  { id: 'turret', rarity: 'r', icon: '🏹', name: 'Guardian Hive',  desc: 'The hive itself shoots stingers at nearby wasps', max: 3, apply: (s) => { s.turret++; } },
  { id: 'dashdmg', rarity: 'r', icon: '🌪️', name: 'Stinger Dash',  desc: 'Dashing through wasps damages and scatters them', max: 3, apply: (s) => { s.dashDmg++; } },
  { id: 'sweet',  rarity: 'r', icon: '🍬', name: 'Sweet Tooth',    desc: 'Every honey drop heals the bee and the hive a little', max: 2, apply: (s) => { s.sweet++; } },
  { id: 'luck',   rarity: 'r', icon: '🍀', name: 'Lucky Clover',   desc: 'Power-ups and hearts drop 50% more often', max: 2, apply: (s) => { s.luck += 0.5; } },
  { id: 'mine',   rarity: 'r', icon: '💣', name: 'Honey Mines',    desc: 'Every dash leaves a honey mine that blasts the wasps who touch it', max: 3, apply: (s) => { s.mines++; } },
  { id: 'steady', rarity: 'r', icon: '🧘', name: 'Steady Aim',     desc: 'While hovering in place: sting damage +35% and range +15%', max: 2, apply: (s) => { s.steady++; } },
  { id: 'wind',   rarity: 'r', icon: '🍃', name: 'Tailwind',       desc: 'Keep flying without stopping to build up speed and sting rate (up to +25%)', max: 2, apply: (s) => { s.tailwind++; } },
  { id: 'bubble', rarity: 'r', icon: '🔮', name: 'Wax Bubble',     desc: 'Every few seconds the bee grows a bubble that absorbs one hit', max: 2, apply: (s) => { s.bubble++; } },

  { id: 'chain',  rarity: 'e', icon: '🌩️', name: 'Chain Lightning', desc: 'Each sting arcs to one more nearby wasp', max: 3, apply: (s) => { s.chain++; } },
  { id: 'burst',  rarity: 'e', icon: '🌻', name: 'Pollen Burst',   desc: 'Defeated wasps may burst and damage wasps around them', max: 3, apply: (s) => { s.burst++; } },
  { id: 'rico',   rarity: 'e', icon: '🪃', name: 'Ricochet',       desc: 'Stingers bounce to another wasp', max: 2, apply: (s) => { s.ricochet++; } },
  { id: 'orbit',  rarity: 'e', icon: '🌀', name: 'Stinger Ring',   desc: 'A spinning blade circles the bee and cuts wasps', max: 3, apply: (s) => { s.orbit++; } },
  { id: 'homing', rarity: 'e', icon: '🧭', name: 'Seeker Stings',  desc: 'Stingers curve toward their target', max: 1, apply: (s) => { s.homing = 1; } },
  { id: 'echo',   rarity: 'e', icon: '🔔', name: 'Echo Buzz',      desc: 'The buzz wave rings a second time', max: 1, apply: (s) => { s.echo = 1; } },
  { id: 'stun',   rarity: 'e', icon: '💫', name: 'Stunning Buzz',  desc: 'The buzz wave stuns wasps for a moment', max: 2, apply: (s) => { s.stun++; } },
  { id: 'rush',   rarity: 'e', icon: '🔥', name: 'Honey Rush',     desc: 'The higher your combo, the faster you sting', max: 2, apply: (s) => { s.rush++; } },
  { id: 'thirst', rarity: 'e', icon: '🌺', name: 'Nectar Thirst',  desc: 'Every defeated wasp heals the bee and the hive a little', max: 2, apply: (s) => { s.lifesteal++; } },
  { id: 'scatter', rarity: 'e', icon: '🎇', name: 'Scatter Sting',  desc: 'Three extra stingers in a wide fan – but sting range is 30% shorter', max: 1, apply: (s) => { s.scatter = 1; s.range *= 0.7; } },
  { id: 'giant',  rarity: 'e', icon: '📌', name: 'Giant Stinger',  desc: 'Huge stingers: damage +80% and they pierce one more wasp – but you sting 35% slower', max: 1, apply: (s) => { s.giant = 1; s.damage *= 1.8; s.pierce++; s.fireRate *= 0.65; } },
  { id: 'over',   rarity: 'e', icon: '🔋', name: 'Overcharge',     desc: 'Buzz wave recharges 45% faster – but is 20% smaller', max: 1, apply: (s) => { s.pulseCd *= 0.55; s.pulseRadius *= 0.8; } },
  { id: 'nova',   rarity: 'e', icon: '✴️', name: 'Sting Nova',     desc: 'Every 8th sting also bursts into a ring of stingers around the bee', max: 2, apply: (s) => { s.nova++; } },
  { id: 'escort', rarity: 'e', icon: '🚁', name: 'Escort Wing',    desc: 'One more helper bee – and all helpers fly with you instead of circling the hive', max: 1, apply: (s) => { s.escort = 1; s.helpers++; } },
  { id: 'beat',   rarity: 'e', icon: '💓', name: 'Hive Heartbeat', desc: 'The hive sends out its own buzz wave every few seconds', max: 2, apply: (s) => { s.heartbeat++; } },
  { id: 'berserk', rarity: 'e', icon: '😤', name: 'Berserker',     desc: 'Sting damage +50%, but bee health -25', max: 1, apply: (s, g) => { s.damage *= 1.5; s.maxHp = Math.max(30, s.maxHp - 25); g.player.hp = Math.min(g.player.hp, s.maxHp); } },

  { id: 'revive', rarity: 'l', icon: '🕊️', name: 'Second Wind',    desc: 'Once per run, the bee comes back to life with a shockwave', max: 1, apply: (s) => { s.revive = 1; } },
  { id: 'bless',  rarity: 'l', icon: '👑', name: "Queen's Blessing", desc: 'Damage +30%, sting rate +15%, speed +10%', max: 1, apply: (s) => { s.damage *= 1.3; s.fireRate *= 1.15; s.speed *= 1.1; } },
  { id: 'swarm',  rarity: 'l', icon: '🐝', name: 'Royal Swarm',    desc: 'Two more helper bees, and all helpers sting faster', max: 1, apply: (s) => { s.helpers += 2; s.helperRate *= 1.5; } },
  { id: 'time',   rarity: 'l', icon: '⏳', name: 'Slow Nectar',    desc: 'A dash slows time for the wasps for 1.5 seconds (recharges in 4 seconds)', max: 1, apply: (s) => { s.slowDash = 1; } },
  { id: 'golden', rarity: 'l', icon: '🏆', name: 'Liquid Gold',    desc: 'Honey is worth double and the shop is 25% cheaper', max: 1, apply: (s) => { s.honeyMul *= 2; s.shopMul *= 0.75; } },
];
const UPGRADE_BY_ID = {};
UPGRADES.forEach((u) => { UPGRADE_BY_ID[u.id] = u; });
const JAR = { id: 'jar', rarity: 'c', icon: '🍯', name: 'Honey Jar', desc: '+15 honey for the shop', max: Infinity, apply: (st, g) => { g.honey += 15; } };

// בוחרים n קלפים שונים, לפי משקל הנדירות
function rollUpgrades(taken, n, afterBoss) {
  const pool = UPGRADES.filter((u) => (taken[u.id] || 0) < u.max);
  const out = [];
  const lucky = 1 + 0.1 * perkLv('cards'); // שדרוג קבע: קלפים נדירים מופיעים יותר
  const wt = (u) => (afterBoss ? RARITY[u.rarity].bossWeight : RARITY[u.rarity].weight) * (u.rarity === 'c' ? 1 : lucky);
  while (out.length < n && pool.length) {
    let sum = 0;
    for (const u of pool) sum += wt(u);
    let r = Math.random() * sum, idx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) { r -= wt(pool[i]); if (r <= 0) { idx = i; break; } }
    out.push(pool.splice(idx, 1)[0]);
  }
  while (out.length < n) out.push(JAR);
  return out;
}

// ---------------- שדרוגי קבע (נקנים בג׳לי מלכות, נשמרים בין משחקים) ----------------
const PERKS = [
  { id: 'hive',   icon: '🏰', name: 'Thick Wax',      desc: 'Hive starts with +20 health', max: 5 },
  { id: 'bee',    icon: '💛', name: 'Hardy Bee',      desc: 'Bee starts with +8 health', max: 5 },
  { id: 'dmg',    icon: '🗡️', name: 'Honed Stinger',  desc: 'Sting damage +4%', max: 5 },
  { id: 'honey',  icon: '🍯', name: 'Pantry',         desc: 'Start each run with +6 honey', max: 3 },
  { id: 'luck',   icon: '🍀', name: 'Clover Patch',   desc: 'Power-ups drop 10% more often', max: 3 },
  { id: 'pulse',  icon: '💥', name: 'Deep Breath',    desc: 'Buzz wave recharges 5% faster', max: 3 },
  { id: 'magnet', icon: '🧲', name: 'Sweet Scent',    desc: 'Honey pickup range +12%', max: 3 },
  { id: 'reroll', icon: '🎲', name: 'Second Opinion', desc: 'One free card reroll in every shop', max: 2 },
  { id: 'dash',   icon: '💨', name: 'Quick Wings',    desc: 'Dash recharges 6% faster', max: 3 },
  { id: 'cards',  icon: '🃏', name: 'Lucky Draw',     desc: 'Rare, epic and legendary cards appear 10% more often', max: 3 },
  { id: 'start',  icon: '🎁', name: 'Head Start',     desc: 'Begin every run with one random common upgrade', max: 1, cost: [50] },
];
const PERK_COST = [8, 15, 25, 40, 60];
const perkCost = (p, lv) => (p.cost || PERK_COST)[lv];
const perkLv = (id) => Math.max(0, Math.floor(Number(profile.perks[id]) || 0));
function applyPerks(g) {
  const s = g.stats;
  g.hive.maxHp += 20 * perkLv('hive'); g.hive.hp = g.hive.maxHp;
  s.maxHp += 8 * perkLv('bee'); g.player.hp = s.maxHp;
  s.damage *= 1 + 0.04 * perkLv('dmg');
  g.honey += 6 * perkLv('honey');
  s.luck += 0.1 * perkLv('luck');
  s.pulseCd *= 1 - 0.05 * perkLv('pulse');
  s.magnet *= 1 + 0.12 * perkLv('magnet');
  s.freeRerolls = perkLv('reroll');
  s.dashCd *= 1 - 0.06 * perkLv('dash');
  if (perkLv('start') > 0) {
    // "פתיחה טובה": שדרוג רגיל אקראי כבר בתחילת הריצה
    const u = pick(UPGRADES.filter((x) => x.rarity === 'c'));
    u.apply(s, g);
    g.taken[u.id] = 1;
    g.headStart = u.id;
  }
}

// ---------------- הישגים ----------------
const ACHIEVEMENTS = [
  { id: 'first',    icon: '🐝', name: 'First Sting',      desc: 'Defeat your first wasp' },
  { id: 'queen',    icon: '👑', name: 'Regicide',         desc: 'Defeat the Wasp Queen' },
  { id: 'general',  icon: '🎖️', name: 'Outmaneuvered',    desc: 'Defeat the Wasp General' },
  { id: 'emperor',  icon: '🏆', name: 'Hive Keeper',      desc: 'Defeat the Wasp Emperor and save the hive' },
  { id: 'hard',     icon: '🔥', name: 'Iron Wings',       desc: 'Win the game on Hard' },
  { id: 'combo25',  icon: '⚡', name: 'Unstoppable',      desc: 'Reach a combo of 25' },
  { id: 'clean',    icon: '✨', name: 'Not a Scratch',    desc: 'Finish level 3 or later without the hive taking damage' },
  { id: 'dancer',   icon: '💃', name: 'Royal Dancer',     desc: 'Defeat a boss without the bee getting hit' },
  { id: 'honey150', icon: '🍯', name: 'Honey Baron',      desc: 'Collect 150 honey in one run' },
  { id: 'thief',    icon: '🕵️', name: 'Stop, Thief!',     desc: 'Catch 5 robber wasps carrying honey' },
  { id: 'pulse8',   icon: '💥', name: 'Shockwave',        desc: 'Hit 8 wasps with a single buzz wave' },
  { id: 'legend',   icon: '🌟', name: 'Stuff of Legend',  desc: 'Pick a legendary upgrade' },
  { id: 'revived',  icon: '🕊️', name: 'Not Today',        desc: 'Come back to life with Second Wind' },
  { id: 'endless15', icon: '♾️', name: 'Into the Storm',  desc: 'Reach level 25 in endless mode' },
  { id: 'kills1000', icon: '☠️', name: 'Exterminator',    desc: 'Defeat 1,000 wasps in total' },
  { id: 'nest',     icon: '🏯', name: 'Home Wrecker',     desc: 'Destroy the Great Nest' },
  { id: 'tyrant',   icon: '⛏️', name: 'Earthshaker',      desc: 'Defeat the Tunnel Tyrant' },
  { id: 'nightmare', icon: '💀', name: 'Fearless',        desc: 'Win the game on Nightmare', reward: 20 },
  { id: 'stars15',  icon: '⭐', name: 'Rising Star',      desc: 'Earn 15 stars on the journey map', reward: 10 },
  { id: 'stars30',  icon: '🌠', name: 'Star Collector',   desc: 'Earn 30 stars on the journey map', reward: 15 },
  { id: 'stars45',  icon: '🌌', name: 'Constellation',    desc: 'Earn all 60 stars', reward: 30 },
  { id: 'perfect',  icon: '💎', name: 'Flawless',         desc: 'Earn 3 stars on a boss level' },
  { id: 'mission10', icon: '🎯', name: 'On a Mission',    desc: 'Complete 10 level missions in total' },
  { id: 'dugout',   icon: '🕳️', name: 'Whack-a-Wasp',     desc: 'Dig out 10 diggers with buzz waves' },
  { id: 'mines',    icon: '💣', name: 'Sticky Situation', desc: 'Defeat 15 wasps with honey mines' },
  { id: 'combo50',  icon: '🌪️', name: 'Frenzy',           desc: 'Reach a combo of 50' },
  { id: 'thread',   icon: '🧵', name: 'By a Thread',      desc: 'Finish a level with the hive below 10% health' },
  { id: 'collector', icon: '🃏', name: 'Card Collector',  desc: 'Pick 30 different upgrades across all your runs' },
  { id: 'speedrun', icon: '⏱️', name: 'Swift Keeper',     desc: 'Win the game in under 20 minutes' },
  { id: 'crystal',  icon: '💎', name: 'Ice Breaker',      desc: 'Defeat the Crystal Hornet' },
];
const ACH_REWARD = 5;
const achReward = (a) => a.reward || ACH_REWARD;
