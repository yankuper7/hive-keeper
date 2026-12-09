/* Honeyshield – game: מצב המשחק, שחקנית, גלים ואויבים */
'use strict';

// ---------------- מצב המשחק ----------------
let G = null;
let state = 'menu'; // menu | playing | paused | upgrade | clear | dying | over
let stateTimer = 0;
let lastTime = 0;
let shake = 0;
let animT = 0;
let timeScale = 1; // לבדיקות אוטומטיות בלבד
let slowMo = 0;    // הילוך איטי קצר כשבוס נופל
let victoryOpen = false; // מסך הניצחון פתוח (מוזיקת ניצחון וזיקוקים)
let hitStop = 0;   // "עצירת מכה": המשחק קופא לחלקיק שנייה במכות גדולות
let screenFlash = 0, screenFlashCol = '255,255,255'; // הבזק מסך קצר
let camPunch = 0;  // "אגרוף מצלמה": זום קטן שנרגע מהר
let pausedFrom = null;   // המצב שממנו הושהה המשחק (playing / clear / dying) והטיימר שלו
let resumeEase = 0;      // אחרי חזרה מהשהיה המשחק מאיץ בהדרגה במשך חצי שנייה

function addShake(v) { if (settings.shake) shake = Math.max(shake, Math.min(26, v)); }
function addHitStop(sec) { if (settings.shake && timeScale === 1) hitStop = Math.max(hitStop, sec); }
function flashScreen(alpha, col) { if (!settings.flash) return; if (alpha > screenFlash) { screenFlash = alpha; screenFlashCol = col || '255,255,255'; } }
function punchCam(v) { if (settings.shake) camPunch = Math.max(camPunch, v); }

// מונים של השלב הנוכחי – למשימות, לכוכבים ולהישגים
function newLevelStats(total) {
  return { hiveDmg: 0, beeHits: 0, spawned: 0, total, time: 0, honey: 0, maxCombo: 0, pulseBest: 0, bombs: 0, thiefEscaped: 0,
           staggers: 0, shieldBreaks: 0, dugOut: 0, cracks: 0, elites: 0, eruptHits: 0, minHive: 1, bossTime: 0, pods: 0, chills: 0 };
}

function newGame() {
  return {
    level: 1, score: 0, honey: 0, honeyTotal: 0, kills: 0, time: 0,
    combo: 0, comboT: 0, maxCombo: 0, buffs: { rapid: 0, shield: 0, freeze: 0, swarm: 0 }, hurtFlash: 0,
    diff: diffKey, endless: false, beat: false, savedId: null,
    rerolls: 0, reviveUsed: false, bossKills: 0, thiefCaught: 0, eliteSeen: false,
    runStars: {}, bestTold: false, slowT: 0,
    fort: { hive: 0, bee: 0 },
    paid: { jelly: 0, kills: 0, honey: 0, time: 0 },
    hive: { x: W / 2, y: H / 2, r: 46, hp: 300, maxHp: 300, hitT: 0, turretCd: 0, aim: -Math.PI / 2, beatCd: 6 },
    player: { x: W / 2, y: H / 2 + 110, r: 14, hp: 100, inv: 0, fireCd: 0, pulseCd: 0, ang: -Math.PI / 2, da: -Math.PI / 2, vx: 0, vy: 0, sx: 0, sy: 0,
              dashT: 0, dashCd: 0, dvx: 0, dvy: 0, mx: 0, my: -1, echoT: 0, dashId: 0, target: null, ghostT: 0,
              shotN: 0, stillT: 0, windT: 0, bubble: false, bubbleCd: 6 },
    stats: {
      speed: 270, maxHp: 100, damage: 12, fireRate: 3.2, multishot: 1, pierce: 0,
      shotSpeed: 620, range: 380, magnet: 70, regen: 0,
      pulseDmg: 45, pulseRadius: 170, pulseCd: 9, helpers: 0, helperRate: 1, crit: 0.08, dashCd: 2.6,
      venom: 0, frost: 0, thorns: 0, turret: 0, dashDmg: 0, sweet: 0, luck: 0,
      chain: 0, burst: 0, ricochet: 0, orbit: 0, homing: 0, echo: 0, stun: 0, rush: 0, lifesteal: 0,
      revive: 0, honeyMul: 1, shopMul: 1, freeRerolls: 0,
      mines: 0, steady: 0, tailwind: 0, bubble: 0, scatter: 0, giant: 0, nova: 0, escort: 0, heartbeat: 0, slowDash: 0,
    },
    taken: {},
    enemies: [], stingers: [], shots: [], pickups: [], particles: [], floaters: [], rings: [], helpers: [],
    decals: [], corpses: [], marks: [], arcs: [], ghosts: [], mines: [], timers: [],
    plan: null, waveT: 0, introT: 0, bossT: 0, crowd: 1, crowdN: 0, alarmT: 0, bossSpawned: false, boss: null, deathReason: '', deathBy: '',
    lvl: newLevelStats(0),
  };
}

// instant: בלי מעבר מסך (אחרי ההדרכה ממשיכים ישר לשלב 1)
function startGame(instant) {
  Sound.init();
  if (DIFFS[diffKey].locked && !nightmareUnlocked()) { diffKey = 'normal'; updateDiffButtons(); }
  hideScreens();
  (instant === true ? (fn) => fn() : wipe)(() => {
    G = newGame();
    applyPerks(G);
    // בפעם הראשונה: הדרכה קצרה לפני השלב הראשון
    if (!store.get(TUT_KEY, false)) { startTutorial(); return; }
    profile.stats.runs++;
    saveProfile();
    startLevel(1);
    if (G.headStart) toast('🎁', 'Head Start', 'You begin with ' + UPGRADE_BY_ID[G.headStart].name + '.');
  });
}

// ---------------- הדרכה ----------------
// שישה צעדים קצרים; כל צעד מסתיים כשהשחקן מבצע את הפעולה. בהדרכה אי אפשר להיפגע, ואפשר לדלג בכל רגע
const TUT_STEPS = [
  { id: 'move',  title: 'Fly',            touch: 'Drag a finger anywhere on the screen to fly.', keys: 'Fly with the arrow keys or W A S D.' },
  { id: 'sting', title: 'Sting',          text: 'Your bee stings all by herself. Fly close to the wasp!' },
  { id: 'honey', title: 'Collect honey',  text: 'Wasps drop honey 🍯. Fly over it – you spend it between levels.' },
  { id: 'pulse', title: 'Buzz wave',      touch: 'Surrounded! Tap the big BUZZ WAVE button.', keys: 'Surrounded! Press SPACE for a buzz wave.' },
  { id: 'dash',  title: 'Dash',           touch: 'Tap DASH to zip out of danger. Nothing can hurt you mid-dash.', keys: 'Press SHIFT to dash out of danger. Nothing can hurt you mid-dash.' },
  { id: 'goal',  title: 'Guard the hive', text: 'Keep the wasps away from the hive 🏠. If the hive or the bee runs out of health, the game is over. Good luck!' },
];
// replay: ההדרכה הופעלה מהתפריט ("How to play") – בסופה חוזרים לתפריט ולא מתחילים ריצה חדשה (כדי לא לדרוס ריצה שמורה)
function startTutorial(replay) {
  Sound.init();
  if (!G) { G = newGame(); applyPerks(G); }
  hideScreens();
  G.tut = { replay: replay === true, step: -1, t: 0, wait: 0, moved: 0, lx: 0, ly: 0, dash0: 0, honey0: 0, mark: null };
  G.level = 1;
  G.plan = { waves: [], total: 1, interval: 1, hpMul: 0.6, speedMul: 0.55, eliteChance: 0, boss: null, bossMul: 1 };
  G.introT = 0; G.bossSpawned = false; G.boss = null; G.bossT = 0;
  G.enemies = []; G.stingers = []; G.shots = []; G.pickups = []; G.marks = []; G.mines = []; G.timers = [];
  G.lvl = newLevelStats(1);
  setTheme(themeIdFor(1));
  const fade = $('fade'); fade.classList.remove('go'); void fade.offsetWidth; fade.classList.add('go');
  G.hive.x = W / 2; G.hive.y = H / 2;
  G.player.x = W / 2; G.player.y = H / 2 + 110;
  hideBossBar();
  $('banner').classList.add('hidden');
  setState('playing');
  Sound.play('start');
  tutNext();
}
function tutNext() {
  const T = G.tut, P = G.player, Hv = G.hive;
  T.step++; T.t = 0; T.wait = 0; T.mark = null;
  G.noFire = false;
  if (T.step >= TUT_STEPS.length) { T.finished = true; return; } // הסיום עצמו קורה ב-tick, אחרי שעדכון הפריים הסתיים
  const inField = (x, y) => ({ x: clamp(x, 40, W - 40), y: clamp(y, hudSafe + 40, H - 40) });
  switch (TUT_STEPS[T.step].id) {
    case 'move': T.moved = 0; T.lx = P.x; T.ly = P.y; break;
    case 'sting': {
      // צרעת אימון איטית בצד השני של הכוורת
      const side = P.x > Hv.x ? -1 : 1;
      const pt = inField(Hv.x + side * Math.min(250, W / 2 - 50), Hv.y + 50); // מתחת לקו האמצע, כדי שכרטיס ההדרכה לא יסתיר אותה
      const e = spawnEnemy('wasp', pt.x, pt.y, true);
      e.hp = e.maxHp = 40;
      T.mark = e;
      break;
    }
    case 'honey': {
      T.honey0 = G.honeyTotal;
      // כמה טיפות דבש במרחק קצר, כדי שיהיה צריך לעוף אליהן
      let dx = Hv.x - P.x, dy = Hv.y + 150 - P.y;
      const l = Math.hypot(dx, dy) || 1;
      if (l < 60) { dx = 1; dy = 0; } else { dx /= l; dy /= l; }
      const pt = inField(P.x + dx * 150, P.y + dy * 150);
      for (let i = 0; i < 3; i++) dropPickup('honey', pt.x + (i - 1) * 22, pt.y, false);
      T.mark = G.pickups[G.pickups.length - 2];
      Sound.play('drop', pt.x);
      break;
    }
    case 'pulse': {
      // טבעת צרעות קפואות סביב הדבורה; העקיצה האוטומטית מושבתת כדי שגל הזמזום יעשה את העבודה
      G.noFire = true;
      P.pulseCd = 0;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + 0.3;
        const pt = inField(P.x + Math.cos(a) * 105, P.y + Math.sin(a) * 105);
        const e = spawnEnemy('wasp', pt.x, pt.y, true);
        e.stun = 1e9; e.spawnT = 0.3;
      }
      Sound.play('warn');
      break;
    }
    case 'dash': P.dashCd = 0; T.dash0 = P.dashId; break;
    case 'goal': T.mark = Hv; break;
  }
  renderTutorial();
}
function updateTutorial(dt) {
  const T = G.tut, P = G.player;
  if (T.finished) return;
  T.t += dt;
  if (T.wait > 0) {
    T.wait -= dt;
    if (T.wait <= 0) tutNext();
    return;
  }
  const done = (delay) => {
    T.wait = delay;
    if (TUT_STEPS[T.step].id !== 'goal') {
      Sound.play('tutStep');
      addFloater(P.x, P.y - 34, '✔ Nice!', '#b9f6ca', 22);
      burst(P.x, P.y, 10, '#b9f6ca', 150, 'star');
    }
    tutorialStepDone();
  };
  switch (TUT_STEPS[T.step].id) {
    case 'move':
      T.moved += Math.hypot(P.x - T.lx, P.y - T.ly); T.lx = P.x; T.ly = P.y;
      if (T.moved > 320) done(0.7);
      break;
    case 'sting':
      if (!T.mark || T.mark.hp <= 0) done(0.8);
      break;
    case 'honey':
      if (G.honeyTotal >= T.honey0 + 2) done(0.7);
      else {
        if (T.mark && T.mark.life <= 0) T.mark = G.pickups.find((p) => p.kind === 'honey' && p.life > 0) || null;
        // הדבש נעלם לפני שנאסף? מפזרים שוב
        if (!G.pickups.some((p) => p.kind === 'honey' && p.life > 0.5)) { T.step--; tutNext(); }
      }
      break;
    case 'pulse':
      if (P.pulseCd > 0) {
        done(1.1);
        G.noFire = false;
        for (const e of G.enemies) { e.stun = 0; }
      }
      break;
    case 'dash':
      if (P.dashId > T.dash0) done(0.8);
      break;
    case 'goal':
      if (T.t > 4.2) done(0.01);
      break;
  }
}
function finishTutorial() {
  const replay = !!(G && G.tut && G.tut.replay);
  store.set(TUT_KEY, true);
  if (G) { G.tut = null; G.noFire = false; }
  $('tutorial').classList.add('hidden');
  Sound.play('tutDone');
  if (replay) { toMenu(); toast('🎓', 'Tutorial complete', 'You are ready to guard the hive.'); }
  else startGame(true);
}

const BOSS_PRELUDE = 8; // שניות של צרעות רגילות לפני שהבוס נכנס
const ERUPT_R = 96;     // רדיוס ההתפרצות של עריץ המנהרות

function startLevel(n) {
  G.level = n;
  G.plan = levelPlan(n);
  G.waveT = 0;
  G.introT = 2.2;
  G.bossSpawned = false;
  G.bossT = G.plan.boss ? BOSS_PRELUDE : 0;
  G.bossWarned = false;
  G.boss = null;
  G.enemies = []; G.stingers = []; G.shots = []; G.rings = []; G.corpses = []; G.marks = []; G.arcs = []; G.ghosts = []; G.mines = []; G.timers = [];
  G.lvl = newLevelStats(G.plan.total);
  G.lvl.minHive = G.hive.hp / G.hive.maxHp;
  G.mission = missionFor(n);
  G.missionShown = null;
  const theme = setTheme(themeIdFor(n));
  const fade = $('fade'); fade.classList.remove('go'); void fade.offsetWidth; fade.classList.add('go');
  G.hive.x = W / 2; G.hive.y = H / 2;
  G.player.x = W / 2; G.player.y = H / 2 + 110;
  G.player.sx = G.player.sy = 0;
  G.player.inv = 1;
  G.player.pulseCd = Math.min(G.player.pulseCd, 2);
  G.player.dashT = 0; G.player.dashCd = 0; G.player.echoT = 0; G.player.target = null;
  G.player.stillT = 0; G.player.windT = 0;
  G.buffs.rapid = G.buffs.shield = G.buffs.freeze = G.buffs.swarm = 0;
  G.combo = 0; G.comboT = 0; G.slowT = 0; G.slowCd = 0;
  slowMo = 0; hitStop = 0;
  syncHelpers();
  hideBossBar();
  let sub = (!G.endless && LEVEL_SUBTITLES[n - 1]) || (G.plan.boss ? 'Boss: ' + BOSSES[G.plan.boss].name.replace(/^The /, 'the ') + ' returns, stronger!' : 'Endless mode – how long can you last?');
  if (n === 1) sub = isTouch() ? 'Drag a finger to fly · stinging is automatic' : 'Arrow keys or WASD to fly · stinging is automatic';
  showBanner('Level ' + n, sub, n === 1 ? 3.2 : 2.4, theme.name);
  saveRun();
  setState('playing');
  Sound.play('level');
  renderMission();
  if (n === 1 && G.mission && profile.stats.missions === 0 && totalStars() === 0) {
    // פעם ראשונה: מסבירים מה התווית החדשה מתחת לפסי החיים
    setTimeout(() => { if (G && G.level === 1 && state === 'playing') toast('🎯', 'Level mission', 'Finish the mission shown under the health bars to earn a third star.', 6000); }, 3400);
  }
  if (G.endless && n >= MAX_LEVEL + 5) unlock('endless15');
}

// ---------------- שמירה והמשך ----------------
// נשמרת נקודת פתיחת השלב, כדי שאפשר יהיה לסגור את הדפדפן ולהמשיך אחר כך
function saveRun() {
  store.set(SAVE_KEY, {
    v: SAVE_VERSION, level: G.level, score: G.score, honey: G.honey, honeyTotal: G.honeyTotal, kills: G.kills, time: G.time,
    maxCombo: G.maxCombo, diff: G.diff, endless: G.endless, beat: G.beat, savedId: G.savedId, runStars: G.runStars,
    hive: { hp: G.hive.hp, maxHp: G.hive.maxHp }, php: G.player.hp, stats: G.stats, taken: G.taken,
    rerolls: G.rerolls, reviveUsed: G.reviveUsed, bossKills: G.bossKills, thiefCaught: G.thiefCaught, paid: G.paid, fort: G.fort,
  });
}
function loadRun() {
  const sv = store.get(SAVE_KEY, null);
  if (!sv || typeof sv !== 'object' || !(sv.level >= 1) || !sv.stats || typeof sv.stats !== 'object' || !sv.hive || typeof sv.hive !== 'object' || !DIFFS[sv.diff]) return null;
  return sv;
}
function clearRun() { store.set(SAVE_KEY, null); }
function continueRun() {
  const sv = loadRun();
  if (!sv) { startGame(); return; }
  Sound.init();
  diffKey = sv.diff; store.set(DIFF_KEY, diffKey); updateDiffButtons();
  G = newGame();
  for (const k of ['score', 'honey', 'honeyTotal', 'kills', 'time', 'maxCombo', 'rerolls', 'bossKills', 'thiefCaught']) G[k] = Number(sv[k]) || 0;
  G.endless = !!sv.endless; G.beat = !!sv.beat; G.savedId = sv.savedId || null; G.reviveUsed = !!sv.reviveUsed;
  // שמירות ישנות חסרות את השדות החדשים – ברירות המחדל נשארות
  for (const k in G.stats) if (typeof sv.stats[k] === 'number' && isFinite(sv.stats[k])) G.stats[k] = sv.stats[k];
  if (sv.runStars && typeof sv.runStars === 'object') G.runStars = sv.runStars;
  G.bestTold = true;
  if (sv.paid && typeof sv.paid === 'object') for (const k in G.paid) G.paid[k] = Number(sv.paid[k]) || 0;
  G.taken = (sv.taken && typeof sv.taken === 'object') ? sv.taken : {};
  if (sv.fort && typeof sv.fort === 'object') { G.fort.hive = Math.max(0, Math.floor(Number(sv.fort.hive) || 0)); G.fort.bee = Math.max(0, Math.floor(Number(sv.fort.bee) || 0)); }
  G.hive.maxHp = Number(sv.hive.maxHp) || G.hive.maxHp;
  G.hive.hp = clamp(Number(sv.hive.hp) || 1, 1, G.hive.maxHp);
  G.player.hp = clamp(Number(sv.php) || 1, 1, G.stats.maxHp);
  hideScreens();
  wipe(() => startLevel(Math.floor(sv.level)));
}
function continueEndless() {
  if (!G || state !== 'over' || !G.beat || G.endless) return;
  G.endless = true;
  G.hive.hp = Math.min(G.hive.maxHp, G.hive.hp + G.hive.maxHp * 0.1);
  G.player.hp = Math.min(G.stats.maxHp, G.player.hp + G.stats.maxHp * 0.2);
  G.lastBonus = G.lastBonus || 0;
  openUpgrade();
}

function syncHelpers() {
  // דבורות העזר הקבועות + שלוש זמניות כשכוח "נחיל" פעיל
  const want = G.stats.helpers + (G.buffs.swarm > 0 ? 3 : 0);
  while (G.helpers.length < want) G.helpers.push({ x: G.player.x, y: G.player.y, ang: 0, cd: 0, aim: 0 });
  if (G.helpers.length > want) G.helpers.length = want;
  G.helpers.forEach((h, i) => { h.ang = (i / G.helpers.length) * TAU; });
}

function setState(s) {
  state = s;
  stateTimer = 0;
  onStateChange(s);
}

// כשגודל המסך משתנה, מזיזים את כל העולם כך שהכוורת נשארת במרכז
function shiftWorld(dx, dy) {
  if (!G) return;
  const all = [G.enemies, G.stingers, G.shots, G.pickups, G.particles, G.floaters, G.rings, G.decals, G.corpses, G.marks, G.ghosts, G.mines, G.timers];
  all.forEach((arr) => arr.forEach((o) => { o.x += dx; o.y += dy; }));
  G.arcs.forEach((a) => { a.x1 += dx; a.y1 += dy; a.x2 += dx; a.y2 += dy; });
  G.player.x = clamp(G.player.x + dx, 20, W - 20);
  G.player.y = clamp(G.player.y + dy, 20, H - 20);
  G.hive.x = W / 2; G.hive.y = H / 2;
}

// ---------------- הישגים ----------------
function unlock(id) {
  if (profile.ach[id] || (G && G.tut)) return;
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) return;
  profile.ach[id] = Date.now();
  profile.jelly += achReward(a); profile.jellyTotal += achReward(a);
  saveProfile();
  toast(a.icon, 'Award unlocked!', `${a.name} · +${achReward(a)} royal jelly`);
  Sound.play('achieve');
}

// ---------------- יצירת אויבים ----------------
const onScreen = (e, m = 0) => e.x >= -m && e.x <= W + m && e.y >= -m && e.y <= H + m;

// מרחק מינימלי בין נקודת כניסה לכוורת. בטלפון המסך צר, ובלי זה צרעות מהצד מגיעות לכוורת בחצי מהזמן
const MIN_SPAWN_DIST = 400;
function edgePoint(m = 40) {
  let p;
  switch (Math.floor(Math.random() * 4)) {
    case 0: p = { x: rand(0, W), y: -m }; break;
    case 1: p = { x: W + m, y: rand(0, H) }; break;
    case 2: p = { x: rand(0, W), y: H + m }; break;
    default: p = { x: -m, y: rand(0, H) };
  }
  const hx = G ? G.hive.x : W / 2, hy = G ? G.hive.y : H / 2;
  const dx = p.x - hx, dy = p.y - hy, d = Math.hypot(dx, dy) || 1;
  if (d < MIN_SPAWN_DIST) { p.x = hx + (dx / d) * MIN_SPAWN_DIST; p.y = hy + (dy / d) * MIN_SPAWN_DIST; }
  return p;
}
// נקודת כניסה "חכמה": הרחק מהדבורה
function farEdgePoint() {
  let best = edgePoint(), bd = -1;
  for (let i = 0; i < 4; i++) {
    const p = edgePoint();
    const d = Math.hypot(p.x - G.player.x, p.y - G.player.y);
    if (d > bd) { bd = d; best = p; }
  }
  return best;
}

function spawnEnemy(type, x, y, noElite, forceElite) {
  const d = ETYPES[type];
  const p = G.plan;
  const hp = d.hp * p.hpMul;
  const e = {
    type, x, y, r: d.r, hp, maxHp: hp, speed: d.speed * p.speedMul * rand(0.9, 1.1),
    dmg: d.dmg * D().dmg, def: d, t: rand(0, 10), age: 0, flash: 0, kx: 0, ky: 0, ang: Math.atan2(G.hive.y - y, G.hive.x - x),
    shootCd: rand(1.5, 2.5), seed: Math.random() * TAU, stinging: false,
    st: 'go', stT: 0, cd: rand(0.5, 1.3), stun: 0, chill: 0, poison: 0, poisonDps: 0,
    spawnT: 0.4, loot: 0, tries: 0, orbT: 0, dashHit: -1, hitS: 0, elite: false,
    shield: type === 'guard', shieldDown: 0, shieldArc: 1.0, blockT: 0, lonely: 0,
    under: false, ghost: false, invuln: false, fury: 0, beat: 0, orbDir: Math.random() < 0.5 ? 1 : -1, la: 0, ga: 1,
  };
  if (forceElite || (!noElite && !d.hidden && type !== 'thief' && Math.random() < p.eliteChance)) {
    e.elite = true;
    e.hp = e.maxHp = hp * 2.4; e.r = d.r * 1.22; e.speed *= 1.1; e.dmg *= 1.3;
    if (!G.eliteSeen) { G.eliteSeen = true; G.eliteNote = e; }
  }
  G.enemies.push(e);
  if (!d.hidden && !profile.seen[type]) {
    profile.seen[type] = 1; G.seenDirty = true;
    if (!G.tut && type !== 'wasp') G.newNote = e; // פגישה ראשונה עם סוג חדש: מציגים מי זו ומה עושים נגדה
  }
  return e;
}

// כמה צרעות יכולות להיות בשדה בו-זמנית. כשהשדה מלא, הגל הבא מחכה – כך הלחץ עולה בהדרגה ולא בבת אחת
const maxOnField = () => Math.round((10 + Math.min(G.plan.power || G.level, 18) * 1.3) * (G.diff === 'nightmare' ? 1.35 : G.diff === 'hard' ? 1.25 : G.diff === 'easy' ? 0.9 : 1));

// גל: קבוצת צרעות שנכנסת במבנה
function spawnWave(wave) {
  const Hv = G.hive;
  const types = wave.types.slice().sort((a, b) => b.startsWith('guard') - a.startsWith('guard')); // מגינות בחזית
  const n = types.length;
  const smart = G.level >= 5 && Math.random() < 0.5;
  const pt = smart ? farEdgePoint() : edgePoint();
  const place = (type, bx, by, i, k) => {
    const ux = Hv.x - bx, uy = Hv.y - by, l = Math.hypot(ux, uy) || 1;
    const dx = ux / l, dy = uy / l, px = -dy, py = dx;
    let side = 0, back = 0;
    if (wave.form === 'vee') { const rk = Math.ceil(i / 2); side = (i % 2 ? 1 : -1) * rk * 30; back = rk * 30; }
    else { side = (i - (k - 1) / 2) * 34; back = (i % 2) * 24; }
    spawnOne(type, bx + px * side - dx * back + rand(-5, 5), by + py * side - dy * back + rand(-5, 5));
  };
  // כוכבית בסוף השם = צרעת עילית מובטחת
  const spawnOne = (t, x, y) => (t.endsWith('*') ? spawnEnemy(t.slice(0, -1), x, y, false, true) : spawnEnemy(t, x, y));
  if (wave.form === 'ring' && n >= 4) {
    const R = Math.hypot(W, H) / 2 + 40, a0 = Math.random() * TAU;
    types.forEach((t, i) => { const a = a0 + (i / n) * TAU; spawnOne(t, Hv.x + Math.cos(a) * R, Hv.y + Math.sin(a) * R); });
  } else if (wave.form === 'pincer' && n >= 2) {
    const h = Math.ceil(n / 2);
    types.forEach((t, i) => {
      if (i < h) place(t, pt.x, pt.y, i, h);
      else place(t, W - pt.x, H - pt.y, i - h, n - h);
    });
  } else {
    types.forEach((t, i) => place(t, pt.x, pt.y, i, n));
  }
  G.lvl.spawned += n;
  if (wave.rush) { showBanner('Final wave!', 'Hold the line', 1.6); Sound.play('warn'); }
  else if (n >= 2) Sound.play('wave', clamp(pt.x, 0, W));
}

function spawnBoss(kind) {
  const d = BOSSES[kind];
  const hp = d.hp * D().hp * G.plan.bossMul;
  const e = {
    type: 'boss', kind, boss: true, x: W / 2, y: -90, r: d.r, hp, maxHp: hp,
    speed: d.speed, dmg: d.dmg * D().dmg, def: d, t: 0, age: 0, flash: 0, kx: 0, ky: 0, ang: Math.PI / 2,
    mode: 'enter', modeT: 0, orbitA: -Math.PI / 2, orbDir: Math.random() < 0.5 ? 1 : -1, atkCd: 2.6, cvx: 0, cvy: 0,
    atkIdx: 0, spiralA: 0, spiralCd: 0, phase: 0, phase2: false,
    stun: 0, chill: 0, poison: 0, poisonDps: 0, spawnT: 0, orbT: 0, dashHit: -1, hitS: 0,
    shield: false, shieldDown: 0, shieldArc: 1.25, blockT: 0, exposed: 0, stagger: false, invuln: false,
    windDmg: 0, windT: 0.75, charges: 0, beamA: 0, beamDir: 1, beam: null, fade: 1,
    under: false, bubble: false, wardens: 0, erupts: 0, eruptN: 0, toHive: false, hinted: false, fury: 0, age2: 0,
  };
  G.enemies.push(e);
  G.boss = e;
  G.bossSpawned = true;
  if (!profile.seen[kind]) { profile.seen[kind] = 1; G.seenDirty = true; }
  showBossBar(d);
  addShake(12);
  Sound.play('boss');
  showBanner(d.name, d.title, 2.2, '⚠ Boss ⚠');
}

// ---------------- פעולות שחקן ----------------
function doDash() {
  const P = G.player;
  if (P.dashCd > 0 || P.dashT > 0) { if (P.dashT <= 0) Sound.play('dashFail'); return; }
  const v = inputVector();
  let dx = v.x, dy = v.y;
  if (!dx && !dy) { dx = P.mx || 0; dy = P.my || -1; } // בלי קלט – לכיוון התנועה האחרון
  const l = Math.hypot(dx, dy) || 1;
  P.dvx = (dx / l) * 880; P.dvy = (dy / l) * 880;
  P.dashT = 0.17;
  P.dashCd = G.stats.dashCd;
  P.dashId++;
  P.inv = Math.max(P.inv, 0.3);
  Sound.play('dash', P.x);
  burst(P.x, P.y, 8, '#fff6c4', 160, 'spark');
  const S = G.stats;
  if (S.mines) {
    // מוקש דבש נשאר מאחור
    if (G.mines.length >= 6) G.mines.shift();
    G.mines.push({ x: P.x, y: P.y, t: 0, life: 14 });
    Sound.play('mineDrop', P.x);
  }
  if (S.slowDash && !(G.slowCd > 0)) { G.slowT = 1.5; G.slowCd = 4; Sound.play('slowTime'); } // פעם בארבע שניות, כדי שזינוקים מהירים לא יקפיאו את המשחק לתמיד
}

function addDecal(x, y, r, kind, color) {
  if (G.decals.length > 45) G.decals.shift();
  G.decals.push({ x, y, r, kind, color: color || '#000000', life: 10, rot: Math.random() * TAU });
}

const comboMult = () => 1 + Math.min(4, Math.floor(G.combo / 5)) * 0.5;
function bestFor(diff) {
  const b = profile.best[diff];
  if (b && typeof b === 'object') { b.score = Number(b.score) || 0; b.level = Number(b.level) || 0; b.time = Number(b.time) || 0; return b; }
  return (profile.best[diff] = { score: 0, level: 0, time: 0 });
}

function explode(x, y, radius, dmg, color) {
  G.rings.push({ x, y, r: 10, max: radius, life: 0.3, t: 0, color: color || '255,120,40' });
  burst(x, y, 22, '#ff7a1a', 260, 'spark');
  burst(x, y, 12, '#ffe082', 170);
  for (let i = 0; i < 8 * FX; i++) {
    addParticle({ x: x + rand(-18, 18), y: y + rand(-18, 18), vx: rand(-40, 40), vy: rand(-70, -20), life: rand(0.7, 1.3), max: 1.3, r: rand(7, 12), grow: 26, a: 0.5, color: '#4a4a4a', kind: 'smoke' });
  }
  addParticle({ x, y, vx: 0, vy: 0, life: 0.16, max: 0.16, r: radius * 0.9, color: '#fff3c0', kind: 'flash' });
  addDecal(x, y, radius * 0.55, 'scorch');
  addShake(6 + radius * 0.04);
  flashScreen(0.1, '255,220,150');
  Sound.play('boom', x);
  if (!dmg) return;
  for (const o of G.enemies) {
    if (o.hp <= 0) continue;
    const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) || 1;
    if (d < radius + o.r) damageEnemy(o, dmg, dx / d, dy / d, 300, false, true);
  }
}

// גל הזמזום
function firePulse() {
  const P = G.player, S = G.stats;
  if (P.pulseCd > 0) { Sound.play('denied'); return; }
  P.pulseCd = S.pulseCd;
  if (S.echo) P.echoT = 0.45;
  doPulse(1);
}
function doPulse(mul) {
  const P = G.player, S = G.stats;
  const R = S.pulseRadius * (mul > 1 ? 1.25 : 1);
  Sound.play('pulse', P.x);
  addShake(5 * Math.min(1.5, mul + 0.2));
  punchCam(0.012);
  vibrate(18);
  const hits = pulseAt(P.x, P.y, R, S.pulseDmg * mul, true);
  if (hits > G.lvl.pulseBest) G.lvl.pulseBest = hits;
  if (hits >= 8) unlock('pulse8');
}
// גל הדף במקום נתון: דוחף ופוגע, שובר מגנים, מנקה יריקות, וחושף את מי שמתחבא (חופרות, רוחות, העריץ)
function pulseAt(x, y, R, dmg, fromBee) {
  const S = G.stats;
  G.rings.push({ x, y, r: 10, max: R, life: 0.45, t: 0 });
  G.rings.push({ x, y, r: 10, max: R * 0.7, life: 0.55, t: 0 });
  let hits = 0, broke = false;
  for (const e of G.enemies) {
    if (e.hp <= 0) continue;
    const dx = e.x - x, dy = e.y - y;
    const d = Math.hypot(dx, dy) || 1;
    if (d >= R + e.r) continue;
    if (e.type === 'digger' && e.under) surfaceDigger(e, true);
    else if (e.type === 'phantom' && (e.ghost || e.st === 'fade' || e.st === 'appear')) revealPhantom(e);
    else if (e.kind === 'tyrant' && e.under) digOutTyrant(e);
    else if (e.invuln) continue;
    hits++;
    if ((e.type === 'guard' || e.kind === 'general') && e.shieldDown <= 0) {
      e.shieldDown = 5; broke = true; burst(e.x, e.y, 10, '#b3e5fc', 200, 'shard');
      if (e.kind === 'general') G.lvl.shieldBreaks++;
    }
    damageEnemy(e, dmg, dx / d, dy / d, 420, false, true);
    if (S.stun && fromBee && e.hp > 0) { if (e.boss) e.chill = Math.max(e.chill, 1.2 * S.stun); else e.stun = Math.max(e.stun, 0.9 * S.stun); }
  }
  if (broke) Sound.play('shieldBreak', x);
  // גל הזמזום גם מנקה יריקות
  compact(G.shots, (s) => {
    if (Math.hypot(s.x - x, s.y - y) > R) return true;
    burst(s.x, s.y, 3, s.color, 80);
    return false;
  });
  return hits;
}
function surfaceDigger(e, forced) {
  e.under = false; e.invuln = false; e.st = 'up'; e.stT = 0; e.spawnT = 0;
  burst(e.x, e.y, 12, '#8d6e63', 190);
  burst(e.x, e.y, 6, '#d7ccc8', 120, 'shard');
  addDecal(e.x, e.y, e.r * 1.3, 'scorch');
  if (forced) {
    e.stun = Math.max(e.stun, 1.6);
    addFloater(e.x, e.y - e.r - 14, 'Dug out!', '#ffe082', 17);
    G.lvl.dugOut++;
    if (!G.tut && ++profile.stats.dugOut >= 10) unlock('dugout');
    Sound.play('dugOut', e.x);
  } else {
    G.rings.push({ x: e.x, y: e.y, r: 6, max: 44, life: 0.25, t: 0, color: '190,150,110' });
    Sound.play('emerge', e.x);
  }
}
function revealPhantom(e) {
  e.ghost = false; e.invuln = false; e.st = 'go'; e.stT = 0; e.cd = rand(2.6, 3.4); e.ga = 1;
  e.stun = Math.max(e.stun, 1.1);
  burst(e.x, e.y, 8, '#d1c4e9', 150, 'star');
  addFloater(e.x, e.y - e.r - 14, 'Revealed!', '#d1c4e9', 16);
}
function digOutTyrant(e) {
  e.under = false; e.invuln = false; e.erupts = 0; e.toHive = false;
  { // יוצא החוצה ליד הכוורת, לא בתוכה
    const Hv = G.hive, hx = e.x - Hv.x, hy = e.y - Hv.y, hd = Math.hypot(hx, hy) || 1, min = Hv.r + e.r + 26;
    if (hd < min) { e.x = Hv.x + (hx / hd) * min; e.y = Hv.y + (hy / hd) * min; }
  }
  e.mode = 'dazed'; e.modeT = 0; e.dazeT = 3; e.stagger = true; e.fade = 1;
  addFloater(e.x, e.y - e.r - 22, 'Dug out!', '#fff59d', 24);
  burst(e.x, e.y, 26, '#8d6e63', 260);
  burst(e.x, e.y, 14, '#fff59d', 220, 'star');
  addShake(10); addHitStop(0.08);
  Sound.play('dugOut', e.x); Sound.play('shieldBreak', e.x);
}

// בחירת מטרה: הקרובה ביותר, אבל מעדיפים מי שלא מוגנת במגן ואת האחיות
function pickTarget(x, y, range, smart) {
  let best = null, bs = Infinity;
  const r2 = range * range;
  for (const e of G.enemies) {
    if (e.hp <= 0 || e.invuln) continue;
    if (e.y < -e.r || e.y > H + e.r || e.x < -e.r || e.x > W + e.r) continue; // רק אויבים על המסך
    const dx = e.x - x, dy = e.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > r2) continue;
    let sc = Math.sqrt(d2);
    if (smart) {
      if (e.shield && e.shieldDown <= 0 && Math.abs(angDiff(Math.atan2(-dy, -dx), e.ang)) < e.shieldArc) sc += 240;
      if (e.bubble) sc += 600; // הקן אטום כל עוד השומרים שלו חיים – קודם הם
      if (e.type === 'nurse' || e.type === 'drummer') sc -= 50;
      // מי שעוקצת את הכוורת עכשיו קודמת; הבוס הגדול לא "בולע" את הכיוון כשיש צרעות על הכוורת
      if (e.stinging) sc -= 70;
      else if (e.boss && G.crowdN > 0) sc += 60;
    }
    if (sc < bs) { bs = sc; best = e; }
  }
  return best;
}

function shoot(x, y, ang, dmg, count, speed, pierce, small, fromPlayer, spread) {
  spread = spread || 0.13;
  const S = G.stats;
  if (G.stingers.length > 260) return; // תקרה, כדי שגם מבנה מטורף במצב האינסופי לא יאט את המשחק
  for (let i = 0; i < count; i++) {
    const a = ang + (i - (count - 1) / 2) * spread;
    G.stingers.push({
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, ang: a, dmg, pierce, life: 1.1, hit: [], small,
      p: !!fromPlayer, bounce: fromPlayer ? S.ricochet : 0, home: fromPlayer ? S.homing : 0, sp: speed, big: !!(fromPlayer && S.giant), tg: null,
    });
  }
}
// טבעת עוקצים לכל הכיוונים (נובה)
function stingRing(x, y, n, dmg, speed) {
  const off = Math.random() * TAU;
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * TAU;
    G.stingers.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, ang: a, dmg, pierce: 0, life: 0.55, hit: [], small: true, p: true, bounce: 0, home: 0, sp: speed, big: false, tg: null });
  }
}

function damageEnemy(e, dmg, nx, ny, knock, crit, quiet) {
  if (e.hp <= 0 || e.invuln) return;
  if (e.bubble) { // הקן בתוך הקליפה: שום דבר לא חודר
    if (e.blockT <= 0) { e.blockT = 0.18; Sound.play('tink', e.x); }
    return;
  }
  if (e.stagger) dmg *= 1.3;
  if (crit) {
    dmg *= 2;
    if (settings.numbers) addFloater(e.x + rand(-6, 6), e.y - e.r - 6, Math.round(dmg) + '!', '#ffe14d', 20);
    Sound.play('crit', e.x);
  }
  e.hp -= dmg;
  e.flash = 0.1;
  e.hitS = 1;
  if (e.boss) e.windDmg += dmg;
  else if (knock) { const k = knock * (e.def.knock == null ? 1 : e.def.knock) * (e.elite ? 0.6 : 1); e.kx += nx * k; e.ky += ny * k; }
  if (e.hp <= 0) killEnemy(e);
  else if (!quiet) Sound.play('hit', e.x);
}

// אפקטים מיוחדים של עקיצת השחקנית: רעל, קור, ברק
function stingFx(e, dmg) {
  const S = G.stats;
  if (S.venom && e.hp > 0) {
    if (e.poison <= 0) Sound.play('poison', e.x);
    e.poison = 3; e.poisonDps = Math.max(e.poisonDps, dmg * 0.3 * S.venom);
  }
  if (S.frost && e.hp > 0 && Math.random() < 0.18 * S.frost) {
    e.chill = Math.max(e.chill, 2.2);
    burst(e.x, e.y, 5, '#cfefff', 90, 'shard');
    Sound.play('chill', e.x);
  }
  if (S.chain) {
    let from = e, any = false;
    const done = [e];
    for (let k = 0; k < S.chain; k++) {
      let best = null, bd = 150 * 150;
      for (const o of G.enemies) {
        if (o.hp <= 0 || o.invuln || done.includes(o)) continue;
        const d2 = (o.x - from.x) ** 2 + (o.y - from.y) ** 2;
        if (d2 < bd) { bd = d2; best = o; }
      }
      if (!best) break;
      G.arcs.push({ x1: from.x, y1: from.y, x2: best.x, y2: best.y, life: 0.16, max: 0.16, seed: Math.random() * 99, kind: 'zap' });
      damageEnemy(best, dmg * 0.5, 0, 0, 0, false, true);
      burst(best.x, best.y, 3, '#bfe9ff', 110, 'spark');
      done.push(best); from = best; any = true;
    }
    if (any) Sound.play('zap', e.x);
  }
}

function dropPickup(kind, x, y, scatter) {
  // תמיד בתוך אזור המשחק, כדי שאפשר יהיה להגיע לאסוף (לא מתחת ל-HUD ולא מחוץ למסך)
  x = clamp(x + (scatter ? rand(-12, 12) : 0), 16, W - 16);
  y = clamp(y + (scatter ? rand(-12, 12) : 0), hudSafe + 18, H - 16);
  G.pickups.push({ kind, x, y, vx: scatter ? rand(-60, 60) : 0, vy: scatter ? rand(-60, 60) : 0, life: kind === 'honey' ? 14 : 12, t: rand(0, 5) });
}

function killEnemy(e) {
  const P = G.player, S = G.stats, d = e.def;
  const isClone = e.type === 'clone';
  if (!isClone) {
    G.kills++;
    G.combo++; G.comboT = 2.6;
    if (G.combo > G.maxCombo) G.maxCombo = G.combo;
    if (G.combo % 5 === 0 && G.combo <= 20) {
      addFloater(P.x, P.y - 34, 'x' + comboMult() + ' 🔥', '#ffab40', 22);
      Sound.play('combo');
    }
    if (G.combo > G.lvl.maxCombo) G.lvl.maxCombo = G.combo;
    if (G.combo >= 25) unlock('combo25');
    if (G.combo >= 50) unlock('combo50');
    if (G.kills === 1) unlock('first');
    if (e.elite) G.lvl.elites++;
    if (d.bomb && Math.hypot(e.x - G.hive.x, e.y - G.hive.y) > G.hive.r + e.r + 24) G.lvl.bombs++;
    if (G.mineBlast && !G.tut && ++profile.stats.mineKills >= 15) unlock('mines');
  }
  const pts = Math.round(d.score * (e.elite ? 3 : 1) * comboMult() * D().score);
  G.score += pts;
  if (!G.bestTold && !G.tut) {
    const pb = bestFor(G.diff).score;
    if (pb > 0 && G.score > pb) { G.bestTold = true; toast('🏅', 'New personal best!', `You passed your ${DIFFS[G.diff].name} record of ${fmt(pb)}`); Sound.play('achieve'); }
    else if (pb <= 0) G.bestTold = true;
  }
  addFloater(e.x, e.y - e.r, '+' + pts, e.elite ? '#ffd54f' : '#fff6a0', e.elite ? 20 : 16);
  // התפרקות: רסיסים, ניצוצות, כתם
  burst(e.x, e.y, e.boss ? 70 : 10, d.body, e.boss ? 280 : 170);
  burst(e.x, e.y, e.boss ? 30 : 5, '#fff3b0', e.boss ? 340 : 130, 'spark');
  burst(e.x, e.y, e.boss ? 16 : 3, d.wing, 150, 'shard');
  if (e.boss || e.elite) addParticle({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.2, max: 0.2, r: e.r * 2.6, color: '#ffffff', kind: 'flash' });
  else addParticle({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.12, max: 0.12, r: e.r * 1.5, color: '#fff3b0', kind: 'flash' });
  const cl = e.boss ? 1.1 : 0.45;
  if (e.type === 'pod') G.lvl.pods++; // תרמיל אינו חרק – בלי גופה נופלת
  else G.corpses.push({ x: e.x, y: e.y, ang: e.ang, r: e.r, def: d, boss: !!e.boss, kind: e.kind, type: e.type, spin: rand(-14, 14), vx: e.kx * 0.4, vy: e.ky * 0.4, life: cl, max: cl });
  if (!isClone) addDecal(e.x, e.y, e.r * (e.boss ? 1.6 : 1.1), 'goo', d.body);
  // שלל
  const hn = d.honey * (e.elite ? 3 : 1) + (e.loot || 0);
  for (let i = 0; i < hn; i++) dropPickup('honey', e.x, e.y, true);
  if (e.type === 'thief' && e.loot > 0) {
    addFloater(e.x, e.y - 26, 'Honey recovered!', '#ffe082', 16);
    if (++G.thiefCaught >= 5) unlock('thief');
  }
  if (!e.boss && e.type !== 'mini' && !isClone) {
    const luck = 1 + S.luck;
    const r = Math.random();
    const heartCh = (0.035 + (P.hp < S.maxHp * 0.4 ? 0.05 : 0)) * luck * (DIFFS[G.diff].hearts || 1);
    const powCh = (e.elite ? 0.5 : 0.045) * luck;
    if (r < heartCh) { dropPickup('heart', e.x, e.y); Sound.play('drop', e.x); }
    else if (r < heartCh + powCh) { dropPickup(pick(G.level >= 4 ? POWER_KINDS : POWER_KINDS_EARLY), e.x, e.y); Sound.play('drop', e.x); }
  }
  if (S.lifesteal && !isClone) {
    P.hp = Math.min(S.maxHp, P.hp + 0.6 * S.lifesteal);
    G.hive.hp = Math.min(G.hive.maxHp, G.hive.hp + 0.5 * S.lifesteal);
  }
  if (d.bomb) explode(e.x, e.y, 95, 45);
  if (S.burst && !e.boss && !isClone && Math.random() < 0.22 * S.burst) {
    // פרץ אבקה: פוגע בצרעות שמסביב
    const R = 85;
    G.rings.push({ x: e.x, y: e.y, r: 8, max: R, life: 0.28, t: 0, color: '255,214,60' });
    burst(e.x, e.y, 14, '#ffd740', 220);
    Sound.play('boom', e.x);
    for (const o of G.enemies) {
      if (o.hp <= 0 || o === e) continue;
      const dx = o.x - e.x, dy = o.y - e.y, dd = Math.hypot(dx, dy) || 1;
      if (dd < R + o.r) damageEnemy(o, 14 + S.damage * 1.2, dx / dd, dy / dd, 200, false, true);
    }
  }
  if (d.split) {
    Sound.play('split', e.x);
    for (let i = 0; i < d.split; i++) {
      const a = (i / d.split) * TAU + Math.random();
      const m = spawnEnemy('mini', e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, true);
      m.kx = Math.cos(a) * 220; m.ky = Math.sin(a) * 220; m.spawnT = 0;
    }
  }
  if (e.boss) {
    Sound.play('bossDie');
    addShake(24);
    addHitStop(0.16);
    flashScreen(0.55);
    punchCam(0.05);
    vibrate(120);
    slowMo = 1.3;
    G.boss = null;
    G.bossKills++;
    G.lvl.bossTime = e.age;
    profile.stats.bosses++;
    hideBossBar();
    unlock(e.kind);
    if (G.lvl.beeHits === 0) unlock('dancer');
    for (let i = 0; i < 5; i++) G.rings.push({ x: e.x, y: e.y, r: 10, max: 120 + i * 70, life: 0.4 + i * 0.12, t: 0, color: '255,255,255' });
    // שרשרת פיצוצים על הגופה, ובסוף פיצוץ גדול
    for (let i = 0; i < 7; i++) G.timers.push({ t: 0.12 + i * 0.13, kind: 'boom', x: e.x + rand(-e.r, e.r), y: e.y + rand(-e.r, e.r), r: rand(40, 70) });
    G.timers.push({ t: 1.1, kind: 'bigboom', x: e.x, y: e.y, r: 150 });
    // הבוס מת – כל הצרעות הקטנות בורחות/נעלמות
    for (const o of G.enemies) if (o !== e && o.hp > 0) { o.hp = 0; burst(o.x, o.y, 8, o.def.body, 120); }
    G.enemies = G.enemies.filter((o) => o === e);
    G.shots = []; G.marks = [];
    G.plan.waves.length = 0;
  } else {
    Sound.play('kill', e.x);
    if (e.elite) { addShake(6); addHitStop(0.05); }
    else if (e.r >= 19) addShake(2.5);
  }
}
const POWER_KINDS_EARLY = ['rapid', 'shield', 'freeze'];
const POWER_KINDS = ['rapid', 'shield', 'freeze', 'nova', 'swarm'];

function hurtPlayer(dmg) {
  const P = G.player, S = G.stats;
  if (P.inv > 0 || state !== 'playing' || G.tut) return;
  if (G.buffs.shield > 0) { P.inv = 0.25; burst(P.x, P.y, 6, '#80deea', 120, 'shard'); Sound.play('tink', P.x); return; }
  if (P.bubble) { // בועת שעווה: סופגת מכה אחת
    P.bubble = false; P.bubbleCd = bubbleTime(S); P.inv = 0.6;
    burst(P.x, P.y, 14, '#fff8e1', 190, 'shard');
    G.rings.push({ x: P.x, y: P.y, r: 8, max: 46, life: 0.25, t: 0, color: '255,248,225' });
    addFloater(P.x, P.y - 26, 'Bubble popped!', '#fff8e1', 16);
    Sound.play('bubblePop', P.x);
    return;
  }
  P.hp -= dmg;
  P.inv = 0.8;
  P.windT = 0;
  addHitStop(0.07);
  if (G.combo >= 5) Sound.play('comboBreak');
  G.combo = 0;
  G.hurtFlash = 0.4;
  G.lvl.beeHits++;
  vibrate(40);
  addShake(7);
  Sound.play('hurt', P.x);
  burst(P.x, P.y, 10, '#ffd23f', 140);
  if (P.hp <= 0) {
    if (S.revive && !G.reviveUsed) {
      // רוח שנייה: חוזרת לחיים עם גל הדף
      G.reviveUsed = true;
      P.hp = S.maxHp * 0.5; P.inv = 2.4;
      flashScreen(0.5);
      doPulse(1.6);
      burst(P.x, P.y, 40, '#ffffff', 260, 'star');
      showBanner('Second Wind!', 'The bee refuses to fall', 1.6);
      Sound.play('revive');
      unlock('revived');
      return;
    }
    P.hp = 0; gameOver('bee');
  }
}

// רסיס קרח: הדבורה עפה לאט יותר לכמה רגעים
function chillBee() {
  const P = G.player;
  if (!(P.chillT > 0)) addFloater(P.x, P.y - 30, '❄️ Chilled!', '#b3e5fc', 16);
  P.chillT = 2.2;
  G.lvl.chills++;
  burst(P.x, P.y, 8, '#e1f5fe', 120, 'shard');
}

function hurtHive(dmg) {
  const Hv = G.hive;
  if (state !== 'playing' || G.tut) return;
  Hv.hp -= dmg;
  Hv.hitT = 0.15;
  G.lvl.hiveDmg += dmg;
  if (dmg >= 10) addShake(3 + dmg * 0.15); // מכה כבדה בכוורת מורגשת
  const f = Hv.hp / Hv.maxHp;
  if (f < G.lvl.minHive) G.lvl.minHive = f;
  Sound.play('hive', Hv.x);
  if (Hv.hp <= 0) { Hv.hp = 0; gameOver('hive'); }
}

const bubbleTime = (S) => (S.bubble >= 2 ? 9 : 14);

// ---------------- אפקטים ----------------
// כשהמאגר מלא, חלקיק חדש דורס חלקיק ישן (במקום להזיז את כל המערך)
let particleCursor = 0;
function addParticle(p) {
  const arr = G.particles;
  if (arr.length >= PARTICLE_CAP) { particleCursor = (particleCursor + 1) % arr.length; arr[particleCursor] = p; return; }
  arr.push(p);
}
function burst(x, y, n, color, spd, kind) {
  n = Math.max(1, Math.round(n * FX));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = rand(spd * 0.3, spd);
    addParticle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.35, 0.8), max: 0.8, r: kind === 'shard' ? rand(3, 6) : rand(2, 4.5), color, kind, rot: a, vr: rand(-10, 10) });
  }
}
function addFloater(x, y, text, color, size) {
  if (G.floaters.length > 40) G.floaters.shift();
  G.floaters.push({ x, y, text, color, life: 0.9, size: size || 16 });
}

// ---------------- עדכון ----------------
function update(dt) {
  G.time += dt;
  const P = G.player, S = G.stats, Hv = G.hive, plan = G.plan;

  // --- שחקנית ---
  if (state === 'playing') G.lvl.time += dt;
  for (const k in G.buffs) if (G.buffs[k] > 0) { G.buffs[k] = Math.max(0, G.buffs[k] - dt); if (G.buffs[k] <= 0) Sound.play('buffEnd'); }
  if (G.combo > 0) { G.comboT -= dt; if (G.comboT <= 0) { if (G.combo >= 5) Sound.play('comboBreak'); G.combo = 0; } }
  // אזעקות: כוורת או דבורה במצב קשה
  G.alarmT -= dt;
  if (G.alarmT <= 0 && state === 'playing') {
    if (G.hive.hp / G.hive.maxHp < 0.3) { Sound.play('hiveAlarm', G.hive.x); G.alarmT = 1.5; }
    else if (G.player.hp / G.stats.maxHp < 0.3) { Sound.play('beeAlarm'); G.alarmT = 1.0; }
    else G.alarmT = 0.3;
  }
  if (G.hurtFlash > 0) G.hurtFlash -= dt;
  if (G.slowT > 0) G.slowT -= dt;
  if (G.slowCd > 0) G.slowCd -= dt;
  const freeze = G.buffs.freeze > 0 ? 0.35 : G.slowT > 0 ? 0.4 : 1;

  const v = inputVector();
  const moving = Math.abs(v.x) + Math.abs(v.y) > 0.25;
  if (v.x || v.y) { P.mx = v.x; P.my = v.y; }
  // רוח גבית נבנית כשממשיכים לעוף; כיוון יציב נכנס לפעולה כשמרחפים במקום
  if (moving) { P.stillT = 0; P.windT = Math.min(2.5, P.windT + dt); } else { P.stillT += dt; if (P.stillT > 0.3) P.windT = 0; }
  const wind = S.tailwind ? (P.windT / 2.5) * S.tailwind : 0;
  const steady = S.steady && P.stillT > 0.35 && P.dashT <= 0 ? S.steady : 0;
  P.steadyOn = steady > 0; P.windOn = wind > 0.6;
  if (P.chillT > 0) {
    P.chillT -= dt;
    if (Math.random() < dt * 18 * FX) addParticle({ x: P.x + rand(-10, 10), y: P.y + rand(-10, 10), vx: rand(-15, 15), vy: rand(-30, -5), life: 0.5, max: 0.5, r: rand(1.5, 2.5), color: '#e1f5fe' });
  }
  const speed = S.speed * (1 + 0.1 * wind) * (P.chillT > 0 ? 0.6 : 1);
  // התנועה מוחלקת מעט (האצה ובלימה של כמה אלפיות שנייה), כדי שהדבורה לא "תקפוץ" בין כיוונים
  const sk = 1 - Math.exp(-dt / 0.04);
  P.sx += (v.x * speed - P.sx) * sk; P.sy += (v.y * speed - P.sy) * sk;
  P.vx = P.sx; P.vy = P.sy;
  if (moving && Math.random() < dt * (P.windOn ? 40 : 22) * FX) {
    addParticle({ x: P.x - v.x * 14 + rand(-4, 4), y: P.y - v.y * 14 + rand(-4, 4), vx: -v.x * 30, vy: -v.y * 30, life: 0.45, max: 0.45, r: rand(1.5, 2.6), color: P.windOn ? '#d8ffd0' : '#fff6c4' });
  }
  if (P.dashCd > 0) { P.dashCd = Math.max(0, P.dashCd - dt); if (P.dashCd <= 0) Sound.play('dashReady'); }
  if (P.dashT > 0) {
    P.dashT -= dt;
    P.vx = P.dvx; P.vy = P.dvy;
    P.ghostT -= dt;
    if (P.ghostT <= 0) { P.ghostT = 0.028; G.ghosts.push({ x: P.x, y: P.y, ang: P.ang, life: 0.26, max: 0.26 }); }
  }
  P.x = clamp(P.x + P.vx * dt, P.r, W - P.r);
  P.y = clamp(P.y + P.vy * dt, P.r + hudSafe, H - P.r);
  if (P.inv > 0) P.inv -= dt;
  if (P.pulseCd > 0) { P.pulseCd = Math.max(0, P.pulseCd - dt); if (P.pulseCd <= 0) Sound.play('pulseReady'); }
  if (P.echoT > 0) { P.echoT -= dt; if (P.echoT <= 0) doPulse(0.6); }
  if (S.regen) P.hp = Math.min(S.maxHp, P.hp + S.regen * dt);
  if (S.bubble && !P.bubble) { P.bubbleCd -= dt; if (P.bubbleCd <= 0) { P.bubble = true; Sound.play('bubbleUp', P.x); } }
  // לא נכנסים לתוך הכוורת
  {
    const dx = P.x - Hv.x, dy = P.y - Hv.y, d = Math.hypot(dx, dy) || 1, min = Hv.r + P.r;
    if (d < min) { P.x = Hv.x + (dx / d) * min; P.y = Hv.y + (dy / d) * min; }
  }

  P.fireCd -= dt;
  const target = pickTarget(P.x, P.y, S.range * (1 + 0.15 * steady), true);
  P.target = target;
  if (target) {
    P.ang = Math.atan2(target.y - P.y, target.x - P.x);
    if (P.fireCd <= 0 && !G.noFire) {
      let rate = S.fireRate * (G.buffs.rapid > 0 ? 2 : 1) * (1 + 0.125 * wind);
      if (S.rush) rate *= 1 + Math.min(20, G.combo) * 0.015 * S.rush;
      P.fireCd = 1 / rate;
      const dmg = S.damage * (1 + 0.35 * steady);
      shoot(P.x, P.y, P.ang, dmg, S.multishot + (S.scatter ? 3 : 0), S.shotSpeed, S.pierce, false, true, S.scatter ? 0.2 : 0.13);
      Sound.play(S.giant ? 'shootBig' : 'shoot', P.x);
      P.shotN++;
      if (S.nova && P.shotN % (11 - 3 * S.nova) === 0) { stingRing(P.x, P.y, 10, dmg * 0.6, 480); Sound.play('nova', P.x); }
    }
  } else if (v.x || v.y) {
    P.ang = Math.atan2(v.y, v.x);
  }
  P.da += angDiff(P.ang, P.da) * Math.min(1, dt * 18); // הזווית שמציירים – מסתובבת חלק

  // --- דבורות עזר (סביב הכוורת; עם "כנף ליווי" או כוח "נחיל" – סביב הדבורה) ---
  if (G.helpers.length !== S.helpers + (G.buffs.swarm > 0 ? 3 : 0)) syncHelpers();
  for (let i = 0; i < G.helpers.length; i++) {
    const h = G.helpers[i];
    const withBee = S.escort || i >= S.helpers;
    h.ang += dt * (withBee ? 2.2 : 1.3);
    const R = withBee ? 44 + (i % 2) * 16 : 78;
    const tx = (withBee ? P.x : Hv.x) + Math.cos(h.ang) * R, ty = (withBee ? P.y : Hv.y) + Math.sin(h.ang) * R;
    const hk = withBee ? Math.min(1, dt * 10) : 1;
    h.x += (tx - h.x) * hk; h.y += (ty - h.y) * hk;
    h.cd -= dt;
    const t = pickTarget(h.x, h.y, 300, true);
    if (t) {
      h.aim = Math.atan2(t.y - h.y, t.x - h.x);
      if (h.cd <= 0) { h.cd = 0.75 / S.helperRate; shoot(h.x, h.y, h.aim, S.damage * 0.7, 1, 520, 0, true, false); Sound.play('helperShot', h.x); }
    } else h.aim = h.ang + Math.PI / 2;
  }
  // --- כוורת שומרת: הכוורת עצמה יורה ---
  if (S.turret) {
    Hv.turretCd -= dt;
    const t = pickTarget(Hv.x, Hv.y, 255, true);
    if (t) {
      Hv.aim = Math.atan2(t.y - Hv.y, t.x - Hv.x);
      if (Hv.turretCd <= 0) {
        Hv.turretCd = 1.25 - 0.25 * S.turret;
        shoot(Hv.x + Math.cos(Hv.aim) * 44, Hv.y + Math.sin(Hv.aim) * 44, Hv.aim, S.damage * 0.8, 1, 540, 0, true, false);
        Sound.play('helperShot', Hv.x);
      }
    }
  }
  // --- טבעת עוקצים שמסתובבת סביב הדבורה ---
  if (S.orbit) {
    for (let i = 0; i < S.orbit; i++) {
      const a = G.time * 3.4 + (i / S.orbit) * TAU;
      const bx = P.x + Math.cos(a) * 50, by = P.y + Math.sin(a) * 50;
      for (const e of G.enemies) {
        if (e.hp <= 0 || e.orbT > 0 || e.invuln) continue;
        const rr = e.r + 10;
        if ((e.x - bx) ** 2 + (e.y - by) ** 2 < rr * rr) {
          e.orbT = 0.3;
          damageEnemy(e, S.damage * 0.7, -Math.sin(a), Math.cos(a), 60);
          burst(bx, by, 3, '#fff3b0', 100, 'spark');
        }
      }
    }
  }

  // --- פעימת הכוורת: גל הדף משלה, רק כשיש צרעות בקרבתה ---
  if (S.heartbeat) {
    Hv.beatCd -= dt;
    if (Hv.beatCd <= 0) {
      let near = false;
      for (const e of G.enemies) if (e.hp > 0 && (e.x - Hv.x) ** 2 + (e.y - Hv.y) ** 2 < 180 * 180) { near = true; break; }
      if (near) {
        Hv.beatCd = S.heartbeat >= 2 ? 8 : 12;
        pulseAt(Hv.x, Hv.y, 175, 26 + S.pulseDmg * 0.5, false);
        addShake(3);
        Sound.play('heartbeat', Hv.x);
      } else Hv.beatCd = 0.3;
    }
  }
  // --- מוקשי דבש ---
  if (G.mines.length) {
    for (const m of G.mines) {
      m.t += dt; m.life -= dt;
      if (m.t < 0.4 || m.life <= 0) continue;
      for (const e of G.enemies) {
        if (e.hp <= 0 || e.invuln) continue;
        const rr = e.r + 20;
        if ((e.x - m.x) ** 2 + (e.y - m.y) ** 2 < rr * rr) {
          m.life = 0;
          G.mineBlast = true;
          explode(m.x, m.y, 92, 30 + 22 * S.mines + S.damage * 1.5, '255,190,60');
          G.mineBlast = false;
          break;
        }
      }
    }
    compact(G.mines, (m) => m.life > 0);
  }

  if (G.tut) updateTutorial(dt);

  // --- גלים ---
  if (G.introT > 0) G.introT -= dt;
  else {
    if (plan.boss && !G.bossSpawned) {
      G.bossT -= dt;
      if (G.bossT <= 0) spawnBoss(plan.boss);
      else if (G.bossT < 2.2 && !G.bossWarned) { G.bossWarned = true; showBanner('Something big is coming…', '', 1.8, '⚠ Warning ⚠'); Sound.play('bossNear'); }
    }
    if (plan.waves.length) {
      G.waveT -= dt;
      if (!G.enemies.length && G.waveT > 0.5) G.waveT = 0.5; // שדה ריק – הגל הבא ממהר
      if (G.waveT <= 0 && G.enemies.length < maxOnField()) {
        const w = plan.waves.shift();
        spawnWave(w);
        G.waveT = w.gap;
      }
    }
  }

  // --- אויבים ---
  let allies = 0, stingers = 0;
  for (const e of G.enemies) {
    if (!e.boss && e.hp > 0 && !SUPPORT_TYPES[e.type]) allies++; // "לוחמות": בלי אחיות, מתופפות, רומחניות ושומרי הקן
    if (e.stinging && e.hp > 0) stingers++;
  }
  // צפיפות סביב הכוורת: שלוש הראשונות עוקצות במלוא הכוח, כל צרעה נוספת מוסיפה רק חלק.
  // כך הכוורת לא קורסת בתוך שניות כשנוצר גוש צרעות, ועדיין מסוכן להזניח אותה
  G.crowd = stingers <= 3 ? 1 : (3 + (stingers - 3) * 0.3) / stingers;
  G.crowdN = stingers;
  if (G.newNote && (G.newNote.hp <= 0 || onScreen(G.newNote, -20))) {
    const n = G.newNote; G.newNote = null;
    if (n.hp > 0) {
      addFloater(n.x, n.y - n.r - 16, 'New: ' + n.def.name + '!', '#ffffff', 18);
      toast('🆕', 'New wasp: ' + n.def.name, n.def.info, 7000);
      Sound.play('elite', n.x);
    }
  }
  if (G.eliteNote && onScreen(G.eliteNote)) {
    addFloater(G.eliteNote.x, G.eliteNote.y - 34, '★ Elite wasp!', '#ffd54f', 20);
    Sound.play('elite', G.eliteNote.x);
    G.eliteNote = null;
  }
  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    if (e.hp <= 0) continue;
    e.t += dt; e.age += dt;
    if (e.flash > 0) e.flash -= dt;
    if (e.hitS > 0) e.hitS = Math.max(0, e.hitS - dt * 7);
    if (e.spawnT > 0) e.spawnT -= dt;
    if (e.orbT > 0) e.orbT -= dt;
    if (e.blockT > 0) e.blockT -= dt;
    if (e.shieldDown > 0) e.shieldDown -= dt;
    if (e.poison > 0) {
      e.poison -= dt;
      if (!e.bubble) e.hp -= e.poisonDps * dt * (e.boss ? 0.5 : 1);
      if (Math.random() < dt * 7 * FX) addParticle({ x: e.x + rand(-e.r, e.r) * 0.6, y: e.y + rand(-e.r, e.r) * 0.6, vx: rand(-10, 10), vy: rand(-45, -20), life: 0.6, max: 0.6, r: rand(1.5, 3), color: '#8bdc4a' });
      if (e.poison <= 0) e.poisonDps = 0;
      if (e.hp <= 0 && !e.invuln) { killEnemy(e); continue; }
      if (e.hp <= 0) e.hp = 1;
    }
    let slow = freeze;
    if (e.chill > 0) { e.chill -= dt; slow *= e.boss ? 0.8 : 0.55; }
    if (e.boss) { updateBoss(e, dt * (freeze < 1 ? 0.5 : 1) * (e.chill > 0 ? 0.8 : 1)); continue; }
    updateEnemy(e, dt, slow, allies);
  }

  // --- עוקצים ---
  for (const s of G.stingers) {
    if (s.home) {
      // עוקצים מתבייתים
      if (!s.tg || s.tg.hp <= 0 || s.tg.invuln || s.hit.includes(s.tg)) {
        s.tg = null;
        let bd = 280 * 280;
        for (const e of G.enemies) {
          if (e.hp <= 0 || e.invuln || s.hit.includes(e)) continue;
          const d2 = (e.x - s.x) ** 2 + (e.y - s.y) ** 2;
          if (d2 < bd) { bd = d2; s.tg = e; }
        }
      }
      if (s.tg) {
        const want = Math.atan2(s.tg.y - s.y, s.tg.x - s.x);
        s.ang += clamp(angDiff(want, s.ang), -5.5 * dt, 5.5 * dt);
        s.vx = Math.cos(s.ang) * s.sp; s.vy = Math.sin(s.ang) * s.sp;
      }
    }
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (s.x < -30 || s.x > W + 30 || s.y < -30 || s.y > H + 30) s.life = 0;
    if (s.life <= 0) continue;
    for (const e of G.enemies) {
      if (e.hp <= 0 || e.invuln || s.hit.includes(e)) continue;
      const rr = e.r + (s.big ? 9 : 4);
      if ((e.x - s.x) ** 2 + (e.y - s.y) ** 2 < rr * rr) {
        s.hit.push(e);
        // מגן חוסם עקיצות מלפנים; הקליפה של הקן חוסמת מכל כיוון
        if (e.bubble || (e.shield && e.shieldDown <= 0 && Math.abs(angDiff(Math.atan2(-s.vy, -s.vx), e.ang)) < e.shieldArc)) {
          e.blockT = 0.18;
          burst(s.x, s.y, 4, '#d6efff', 150, 'spark');
          Sound.play('tink', s.x);
          s.life = 0;
          break;
        }
        const l = Math.hypot(s.vx, s.vy) || 1;
        damageEnemy(e, s.dmg, s.vx / l, s.vy / l, 70, s.p && Math.random() < S.crit);
        burst(s.x, s.y, 3, '#fff3b0', 90, 'spark');
        if (s.p) stingFx(e, s.dmg);
        if (s.pierce-- <= 0) {
          s.life = 0;
          if (s.bounce > 0) {
            // ריקושט: קופץ לצרעה אחרת
            let nb = null, bd = 250 * 250;
            for (const o of G.enemies) {
              if (o.hp <= 0 || o.invuln || s.hit.includes(o)) continue;
              const d2 = (o.x - s.x) ** 2 + (o.y - s.y) ** 2;
              if (d2 < bd) { bd = d2; nb = o; }
            }
            if (nb) {
              s.bounce--; s.pierce = 0; s.life = 0.6;
              s.ang = Math.atan2(nb.y - s.y, nb.x - s.x);
              s.vx = Math.cos(s.ang) * s.sp; s.vy = Math.sin(s.ang) * s.sp;
              s.tg = nb;
            }
          }
          break;
        }
      }
    }
  }
  compact(G.stingers, (s) => s.life > 0);
  compact(G.enemies, (e) => e.hp > 0);
  if (P.target && P.target.hp <= 0) P.target = null;

  // --- יריות אויב ---
  for (const s of G.shots) {
    s.x += s.vx * dt * freeze; s.y += s.vy * dt * freeze; s.life -= dt * freeze;
    if (Math.hypot(s.x - P.x, s.y - P.y) < s.r + P.r - 2 && P.inv <= 0) {
      const before = G.lvl.beeHits;
      hurtPlayer(s.dmg); s.life = 0;
      if (s.chill && G.lvl.beeHits > before) chillBee(); // מגן או בועה שספגו את המכה – בלי קור
    }
    else if (Math.hypot(s.x - Hv.x, s.y - Hv.y) < s.r + Hv.r) {
      hurtHive(s.dmg * (s.hm || 0.7)); burst(s.x, s.y, 5, s.color, 80); s.life = 0;
    }
    if (s.x < -60 || s.x > W + 60 || s.y < -60 || s.y > H + 60) s.life = 0;
  }
  compact(G.shots, (s) => s.life > 0);

  // --- סימוני הפצצה על הקרקע ---
  for (const m of G.marks) {
    m.t += dt * freeze;
    if (m.t >= m.delay) {
      m.done = true;
      explode(m.x, m.y, m.r, 0, m.color || '255,80,60');
      if (Math.hypot(P.x - m.x, P.y - m.y) < m.r + P.r * 0.4) hurtPlayer(m.dmg);
      if (Math.hypot(Hv.x - m.x, Hv.y - m.y) < m.r + Hv.r * 0.5) hurtHive(m.dmg * 0.5);
    }
  }
  compact(G.marks, (m) => !m.done);

  // --- איסוף ---
  for (const p of G.pickups) {
    p.t += dt; p.life -= dt;
    const dx = P.x - p.x, dy = P.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d < S.magnet || state === 'clear') {
      const sp = state === 'clear' ? 700 : 420;
      p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
    } else {
      p.vx *= Math.pow(0.05, dt); p.vy *= Math.pow(0.05, dt);
    }
    p.x = clamp(p.x + p.vx * dt, 12, W - 12);
    p.y = clamp(p.y + p.vy * dt, hudSafe + 12, H - 12);
    if (d < P.r + 10) {
      p.life = 0;
      if (p.kind === 'honey') {
        collectHoney(1);
        Sound.play('pickup', P.x);
      } else if (p.kind !== 'heart') {
        const info = POWER_INFO[p.kind];
        if (p.kind === 'nova') {
          // סערת עוקצים: גל הדף חינם וטבעת עוקצים
          pulseAt(P.x, P.y, S.pulseRadius * 1.15, S.pulseDmg * 0.8, true);
          stingRing(P.x, P.y, 18, S.damage * 1.2, 520);
          addShake(8); flashScreen(0.22, '255,240,170');
          Sound.play('pulse', P.x);
        } else G.buffs[p.kind] = info.secs;
        addFloater(P.x, P.y - 24, info.label, '#ffffff', 22);
        burst(P.x, P.y, 12, info.color, 180, 'star');
        Sound.play('power', P.x);
      } else {
        P.hp = Math.min(S.maxHp, P.hp + 25);
        addFloater(P.x, P.y - 20, '+25 ❤', '#ff9eb5');
        burst(P.x, P.y, 8, '#ff9eb5', 120, 'star');
        Sound.play('heart', P.x);
      }
    }
  }
  compact(G.pickups, (p) => p.life > 0);

  if (Hv.hitT > 0) Hv.hitT -= dt;
  if (!G.tut && G.mission && state === 'playing') checkMission();

  // --- סוף שלב? ---
  if (state === 'playing' && !G.tut && G.introT <= 0 && !plan.waves.length && !G.enemies.length && (!plan.boss || G.bossSpawned)) {
    levelClear();
  }
}

// כוחות זמניים שנופלים מצרעות
const POWER_INFO = {
  rapid:  { icon: '⚡', color: '#ffd54f', secs: 7.5, label: '⚡ Rapid sting!' },
  shield: { icon: '🛡️', color: '#4dd0e1', secs: 7.5, label: '🛡️ Shield!' },
  freeze: { icon: '❄️', color: '#bbdefb', secs: 7.5, label: '❄️ Wasps frozen!' },
  nova:   { icon: '💥', color: '#ffab40', secs: 0,   label: '💥 Sting storm!' },
  swarm:  { icon: '🐝', color: '#ffe066', secs: 10,  label: '🐝 The swarm is with you!' },
};
const SUPPORT_TYPES = { nurse: 1, clone: 1, drummer: 1, lancer: 1, warden: 1 };

function collectHoney(n) {
  const S = G.stats, P = G.player;
  const v = n * S.honeyMul;
  if (state === 'playing') G.lvl.honey += n;
  G.honey += v; G.honeyTotal += v; G.score += 5 * n;
  if (S.sweet) {
    P.hp = Math.min(S.maxHp, P.hp + 1 * S.sweet * n);
    G.hive.hp = Math.min(G.hive.maxHp, G.hive.hp + 0.6 * S.sweet * n);
  }
  if (G.honeyTotal >= 150) unlock('honey150');
}

// ---------------- התנהגות אויבים ----------------
function updateEnemy(e, dt, slow, allies) {
  const P = G.player, Hv = G.hive, S = G.stats, d = e.def;
  const hx = Hv.x - e.x, hy = Hv.y - e.y, hd = Math.hypot(hx, hy) || 1;
  const pdx = P.x - e.x, pdy = P.y - e.y, pd = Math.hypot(pdx, pdy) || 1;
  const vis = onScreen(e);
  if (d.ai === 'warden') { updateWarden(e, dt, slow); return; }
  if (d.ai === 'pod') { updatePod(e, dt, slow); return; }
  let wx = hx / hd, wy = hy / hd;   // כיוון התנועה הרצוי
  let spd = e.speed * slow;
  let face = null;
  const touch = hd < Hv.r + e.r - 2;
  e.stinging = false;
  e.windup = 0;
  // תוף המלחמה: צרעות בטירוף מהירות יותר ומכות חזק יותר
  const fury = e.fury > 0;
  if (fury) { e.fury -= dt; spd *= 1.3; }
  const dmg = fury ? e.dmg * 1.25 : e.dmg;
  if (e.beat > 0) e.beat -= dt;

  // דבש דביק: האטה ונזק ליד הכוורת
  if (S.thorns && !e.under && hd < Hv.r + e.r + 46) {
    spd *= 1 - 0.14 * S.thorns;
    e.hp -= 5 * S.thorns * dt;
    if (Math.random() < dt * 5 * FX) addParticle({ x: e.x + rand(-8, 8), y: e.y + rand(-8, 8), vx: 0, vy: 20, life: 0.5, max: 0.5, r: 2.2, color: '#ffb300' });
    if (e.hp <= 0) { killEnemy(e); return; }
  }

  if (e.stun > 0) {
    e.stun -= dt;
    spd = 0;
  } else switch (d.ai) {
    case 'hornet': {
      // רודפת אחרי הדבורה: מתקרבת, מכוונת (מהבהבת) ואז מזנקת
      wx = pdx / pd; wy = pdy / pd;
      if (e.st === 'go') {
        const wob = Math.sin(e.t * 4 + e.seed) * 0.6;
        const ox = wx, oy = wy; wx = ox - oy * wob; wy = oy + ox * wob;
        e.cd -= dt * slow;
        if (pd < 180 && e.cd <= 0 && vis) { e.st = 'aim'; e.stT = 0.42; Sound.play('aim', e.x); }
      } else if (e.st === 'aim') {
        const ax = P.x + P.vx * 0.2 - e.x, ay = P.y + P.vy * 0.2 - e.y;
        e.la = Math.atan2(ay, ax); face = e.la;
        wx = -wx; wy = -wy; spd *= 0.18;
        e.windup = 1 - e.stT / 0.42;
        e.stT -= dt * (slow > 0 ? Math.max(0.5, slow) : 0);
        if (e.stT <= 0) { e.st = 'lunge'; e.stT = 0.34; Sound.play('lunge', e.x); }
      } else if (e.st === 'lunge') {
        wx = Math.cos(e.la); wy = Math.sin(e.la); face = e.la;
        spd = e.speed * 3.3 * slow;
        if (Math.random() < dt * 40 * FX) addParticle({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.25, max: 0.25, r: e.r * 0.6, color: 'rgba(255,120,80,0.5)' });
        e.stT -= dt;
        if (e.stT <= 0) { e.st = 'rest'; e.stT = 0.55; e.cd = rand(1.3, 2.3); }
      } else {
        spd *= 0.3;
        e.stT -= dt;
        if (e.stT <= 0) e.st = 'go';
      }
      break;
    }
    case 'spitter': {
      const stop = Math.min(250, Math.min(W, H) / 2 - 30);
      const wob = Math.sin(e.t * 3 + e.seed) * 0.45;
      const mx = wx, my = wy;
      wx = mx - my * wob; wy = my + mx * wob;
      if (hd < stop) {
        // מקיפה את הכוורת ויורקת
        wx = -my * 0.8 + (hd < stop - 30 ? -mx * 0.6 : 0);
        wy = mx * 0.8 + (hd < stop - 30 ? -my * 0.6 : 0);
        spd *= 0.6;
      }
      if (pd < 125) { // נסוגה מהדבורה
        wx += (-pdx / pd) * 1.3; wy += (-pdy / pd) * 1.3;
        const l = Math.hypot(wx, wy) || 1; wx /= l; wy /= l;
        spd = e.speed * slow * 0.9;
      }
      e.shootCd -= dt * slow;
      if (e.shootCd <= 0 && hd < stop + 60 && vis) {
        e.shootCd = rand(2, 2.8);
        const toBee = pd < (d.chill ? 420 : 270); // צרעת הכפור מכוונת קודם לדבורה
        // מכוונת לאן שהדבורה תהיה
        const lead = toBee ? (pd / 230) * 0.55 : 0;
        const ax = toBee ? P.x + P.vx * lead : Hv.x, ay = toBee ? P.y + P.vy * lead : Hv.y;
        const a = Math.atan2(ay - e.y, ax - e.x);
        const n = e.elite ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const aa = a + (i - (n - 1) / 2) * 0.22;
          G.shots.push({ x: e.x, y: e.y, vx: Math.cos(aa) * 230, vy: Math.sin(aa) * 230, r: 6, dmg: 9 * D().dmg, life: 4, color: d.shotColor || '#9ccc65', chill: d.chill });
        }
        Sound.play('spit', e.x);
      }
      if (touch) { e.stinging = true; hurtHive(dmg * dt * G.crowd); }
      break;
    }
    case 'nurse': {
      // נשארת מאחור ומרפאת. כשנשארה לבד – תוקפת בעצמה
      e.lonely = allies > 0 ? 0 : e.lonely + dt;
      if (e.lonely > 4) {
        if (touch) { e.stinging = true; spd = 0; hurtHive(dmg * dt * G.crowd); }
        break;
      }
      const ringR = Math.min(300, Math.min(W, H) / 2 - 36);
      const rad = clamp((hd - ringR) / 60, -1, 1);
      const mx = wx, my = wy;
      wx = -my * 0.75 + mx * rad; wy = mx * 0.75 + my * rad;
      spd *= 0.75;
      if (pd < 150) { wx += (-pdx / pd) * 1.2; wy += (-pdy / pd) * 1.2; spd = e.speed * slow; }
      { const l = Math.hypot(wx, wy) || 1; wx /= l; wy /= l; }
      e.cd -= dt * slow;
      if (e.cd <= 0 && vis) {
        e.cd = 3.2;
        let healed = 0;
        for (const o of G.enemies) {
          if (o === e || o.hp <= 0 || o.hp >= o.maxHp || o.type === 'clone') continue;
          if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 > 165 * 165) continue;
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * (o.boss ? 0.006 : 0.15));
          G.arcs.push({ x1: e.x, y1: e.y, x2: o.x, y2: o.y, life: 0.4, max: 0.4, seed: 0, kind: 'heal' });
          burst(o.x, o.y, 3, '#7dff9a', 60, 'star');
          if (++healed >= 6) break;
        }
        if (healed) { G.rings.push({ x: e.x, y: e.y, r: 8, max: 165, life: 0.4, t: 0, color: '110,255,150' }); Sound.play('heal', e.x); }
      }
      break;
    }
    case 'thief': {
      const wob = Math.sin(e.t * 6 + e.seed) * 0.7;
      if (e.st === 'go') {
        // הולכת על הדבש שעל הקרקע; אם אין – גונבת מהמלאי בכוורת
        let best = null, bd = 1e12;
        for (const p of G.pickups) {
          if (p.kind !== 'honey' || p.life <= 0) continue;
          const d2 = (p.x - e.x) ** 2 + (p.y - e.y) ** 2;
          if (d2 < bd) { bd = d2; best = p; }
        }
        if (best) {
          const l = Math.sqrt(bd) || 1;
          wx = (best.x - e.x) / l; wy = (best.y - e.y) / l;
          if (l < e.r + 8) {
            best.life = 0; e.loot++;
            burst(e.x, e.y, 3, '#ffb300', 80);
            Sound.play('steal', e.x);
            if (e.loot >= 3) e.st = 'flee';
          }
        } else if (touch) {
          spd = 0;
          e.stT += dt * slow;
          if (e.stT > 0.8) {
            e.stT = 0; e.tries++;
            if (G.honey > 0) { G.honey--; e.loot++; addFloater(Hv.x, Hv.y - 60, '-1 🍯', '#ff8a65', 18); Sound.play('steal', e.x); }
            else hurtHive(dmg);
            if (e.loot >= 3 || e.tries >= 3) e.st = 'flee';
          }
        }
        if (e.age > 14 && e.loot > 0) e.st = 'flee';
      }
      if (e.st === 'flee') {
        if (e.ex == null) {
          // בורחת לקצה הקרוב
          const opts = [[e.x, -60], [e.x, H + 60], [-60, e.y], [W + 60, e.y]];
          let b = opts[0], bd = 1e9;
          for (const o of opts) { const dd = Math.hypot(o[0] - e.x, o[1] - e.y); if (dd < bd) { bd = dd; b = o; } }
          e.ex = b[0]; e.ey = b[1];
        }
        const fx = e.ex - e.x, fy = e.ey - e.y, l = Math.hypot(fx, fy) || 1;
        wx = fx / l; wy = fy / l; spd *= 1.1;
        if (!onScreen(e, 34)) {
          if (e.loot > 0) { G.lvl.thiefEscaped++; addFloater(clamp(e.x, 60, W - 60), clamp(e.y, hudSafe + 30, H - 30), `Stolen: -${e.loot} 🍯`, '#ff8a65', 18); Sound.play('escape', clamp(e.x, 0, W)); }
          e.hp = 0; // ברחה – בלי ניקוד
          return;
        }
      }
      if (spd > 0) { const ox = wx, oy = wy; wx = ox - oy * wob * 0.5; wy = oy + ox * wob * 0.5; }
      break;
    }
    case 'digger': {
      // עפה פנימה, נעלמת מתחת לאדמה (עקיצות לא מגיעות אליה) וצצה ממש ליד הכוורת. גל זמזום מוציא אותה החוצה
      if (e.st === 'go') {
        e.stT += dt;
        if (hd < 190) e.st = 'up';
        else if (e.stT > 0.8 && vis) {
          e.st = 'dig'; e.stT = 0; e.under = true; e.invuln = true;
          burst(e.x, e.y, 10, '#8d6e63', 150);
          Sound.play('dig', e.x);
        }
      }
      if (e.st === 'dig') {
        spd *= 1.2;
        if (Math.random() < dt * 16 * FX) addParticle({ x: e.x + rand(-9, 9), y: e.y + rand(-9, 9), vx: rand(-25, 25), vy: rand(-45, -10), life: 0.5, max: 0.5, r: rand(2, 4), color: '#8d6e63' });
        if (hd < Hv.r + e.r + 30) { e.st = 'rise'; e.stT = 0; Sound.play('rumble', e.x); }
      } else if (e.st === 'rise') {
        spd = 0;
        e.stT += dt * (slow > 0 ? Math.max(0.5, slow) : 0);
        e.windup = Math.min(1, e.stT / 0.6);
        if (e.stT >= 0.6) surfaceDigger(e, false);
      } else if (e.st === 'up') {
        const wob = Math.sin(e.t * 3 + e.seed) * 0.3;
        const mx = wx, my = wy;
        wx = mx - my * wob; wy = my + mx * wob;
        if (touch) { e.stinging = true; spd = 0; hurtHive(dmg * 1.25 * dt * (slow > 0 ? 1 : 0) * G.crowd); }
      }
      break;
    }
    case 'drummer': {
      // נשארת בטבעת סביב הכוורת ומתופפת: הצרעות שלידה נכנסות לטירוף. כשנשארה בלי לוחמות – תוקפת בעצמה
      e.lonely = allies > 0 ? 0 : e.lonely + dt;
      if (e.lonely > 4) {
        if (touch) { e.stinging = true; spd = 0; hurtHive(dmg * dt * G.crowd); }
        break;
      }
      const ringR = Math.min(220, Math.min(W, H) / 2 - 70);
      const rad = clamp((hd - ringR) / 60, -1, 1);
      const mx = wx, my = wy;
      wx = -my * 0.6 * e.orbDir + mx * rad; wy = mx * 0.6 * e.orbDir + my * rad;
      spd *= 0.7;
      { const l = Math.hypot(wx, wy) || 1; wx /= l; wy /= l; }
      e.cd -= dt * slow;
      if (e.cd <= 0 && vis) {
        e.cd = 0.62; e.beat = 0.3;
        let any = false;
        for (const o of G.enemies) {
          if (o === e || o.boss || o.hp <= 0 || o.type === 'drummer' || o.type === 'warden') continue;
          if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 190 * 190) { o.fury = 1; any = true; }
        }
        Sound.play(any ? 'drum' : 'drumSoft', e.x);
      }
      break;
    }
    case 'builder': {
      // עוצרת בשדה ובונה תרמיל שעווה שבוקעות ממנו צרעונות, ואז ממשיכה אל הכוורת
      if (!e.built) {
        if (e.buildAt == null) e.buildAt = rand(210, 300);
        if (e.st === 'go' && vis && hd < e.buildAt) { e.st = 'build'; e.stT = 0; Sound.play('dig', e.x); }
        if (e.st === 'build') {
          spd = 0;
          e.stT += dt * (slow > 0 ? Math.max(0.5, slow) : 0);
          e.windup = Math.min(1, e.stT / 1.4);
          if (Math.random() < dt * 14 * FX) addParticle({ x: e.x + rand(-12, 12), y: e.y + rand(-12, 12), vx: rand(-20, 20), vy: rand(-40, -10), life: 0.5, max: 0.5, r: rand(2, 3.5), color: '#ffcc80' });
          if (e.stT >= 1.4) {
            e.built = true; e.st = 'go';
            const pod = spawnEnemy('pod', clamp(e.x - wx * 30, 30, W - 30), clamp(e.y - wy * 30, hudSafe + 30, H - 30), true);
            pod.cd = 3;
            burst(pod.x, pod.y, 12, '#ce93d8', 140);
            Sound.play('summon', e.x);
          }
          break;
        }
      }
      if (touch) { e.stinging = true; spd = 0; hurtHive(dmg * dt * (slow > 0 ? 1 : 0) * G.crowd); }
      break;
    }
    case 'lancer': {
      // שומרת מרחק מהדבורה, מכוונת קו אדום ויורה רומח אור ארוך. הכוורת חוסמת את הרומח
      e.lonely = allies > 0 ? 0 : e.lonely + dt;
      if (e.lonely > 5 && e.st === 'go') {
        if (touch) { e.stinging = true; spd = 0; hurtHive(dmg * 0.7 * dt * G.crowd); }
        break;
      }
      const want = Math.min(330, Math.min(W, H) * 0.42);
      if (pd < want - 50) { wx = -pdx / pd; wy = -pdy / pd; }
      else if (pd > want + 60) { wx = pdx / pd; wy = pdy / pd; }
      else { wx = (-pdy / pd) * e.orbDir; wy = (pdx / pd) * e.orbDir; spd *= 0.55; }
      // נשארת בתוך המסך
      if (e.x < 46) wx += 1.6; else if (e.x > W - 46) wx -= 1.6;
      if (e.y < hudSafe + 46) wy += 1.6; else if (e.y > H - 46) wy -= 1.6;
      { const l = Math.hypot(wx, wy) || 1; wx /= l; wy /= l; }
      if (e.st === 'go') {
        e.cd -= dt * slow;
        if (e.cd <= 0 && vis && e.spawnT <= 0) { e.st = 'aim'; e.stT = 0; e.la = Math.atan2(pdy, pdx); Sound.play('lanceAim', e.x); }
      } else if (e.st === 'aim') {
        spd = 0;
        e.stT += dt * (slow > 0 ? Math.max(0.5, slow) : 0);
        // עוקבת אחרי הדבורה, ואז "ננעלת" לרגע לפני הירי – זה הזמן לזוז
        if (e.stT < 0.75) e.la += clamp(angDiff(Math.atan2(pdy, pdx), e.la), -2.4 * dt, 2.4 * dt);
        face = e.la;
        e.windup = Math.min(1, e.stT / 1.1);
        if (e.stT >= 1.1) { fireLance(e, dmg); e.st = 'go'; e.cd = rand(2.6, 3.6); }
      } else e.st = 'go';
      break;
    }
    case 'phantom': {
      // רודפת אחרי הדבורה; מדי פעם מתפוגגת (אי אפשר לפגוע בה), מופיעה לידה ומזנקת
      wx = pdx / pd; wy = pdy / pd;
      if (e.st === 'go') {
        const wob = Math.sin(e.t * 4 + e.seed) * 0.5;
        const ox = wx, oy = wy; wx = ox - oy * wob; wy = oy + ox * wob;
        e.ga = Math.min(1, e.ga + dt * 4);
        e.cd -= dt * slow;
        if (e.cd <= 0 && vis) { e.st = 'fade'; e.stT = 0; Sound.play('phase', e.x); }
      } else if (e.st === 'fade') {
        e.stT += dt; spd *= 0.4;
        e.ga = Math.max(0.22, 1 - (e.stT / 0.4) * 0.78);
        if (e.stT >= 0.4) { e.st = 'ghost'; e.stT = 0; e.ghost = true; e.invuln = true; }
      } else if (e.st === 'ghost') {
        e.ga = 0.22;
        const a = e.seed + G.time * 0.9;
        const tx = clamp(P.x + Math.cos(a) * 84, 30, W - 30), ty = clamp(P.y + Math.sin(a) * 84, hudSafe + 30, H - 30);
        const l = Math.hypot(tx - e.x, ty - e.y) || 1;
        wx = (tx - e.x) / l; wy = (ty - e.y) / l;
        spd = Math.min(e.speed * 2.6, l * 5) * slow;
        e.stT += dt * (slow > 0 ? Math.max(0.5, slow) : 0);
        if (e.stT > 1.6 || (l < 16 && e.stT > 0.7)) { e.st = 'appear'; e.stT = 0; Sound.play('aim', e.x); }
      } else if (e.st === 'appear') {
        spd = 0;
        e.stT += dt * (slow > 0 ? Math.max(0.5, slow) : 0);
        e.windup = Math.min(1, e.stT / 0.55);
        e.ga = 0.22 + 0.78 * e.windup;
        face = Math.atan2(pdy, pdx);
        if (e.stT >= 0.55) { e.ghost = false; e.invuln = false; e.st = 'strike'; e.stT = 0; e.la = face; e.ga = 1; Sound.play('lunge', e.x); }
      } else if (e.st === 'strike') {
        wx = Math.cos(e.la); wy = Math.sin(e.la); face = e.la;
        spd = e.speed * 3 * slow;
        e.stT += dt;
        if (e.stT > 0.3) { e.st = 'go'; e.cd = rand(2.6, 3.6); }
      } else e.st = 'go';
      break;
    }
    case 'clone': {
      // אשליה של הקיסר: חגה ויורה
      e.life -= dt;
      if (e.life <= 0 || !G.boss) { burst(e.x, e.y, 14, d.body, 160); e.hp = 0; return; }
      const R = Math.min(230, Math.min(W, H) / 2 - 60);
      e.orbitA += dt * 0.5 * e.orbDir * slow;
      const tx = Hv.x + Math.cos(e.orbitA) * R, ty = Hv.y + Math.sin(e.orbitA) * R;
      const l = Math.hypot(tx - e.x, ty - e.y) || 1;
      wx = (tx - e.x) / l; wy = (ty - e.y) / l; spd = Math.min(170, l * 3) * slow;
      face = Math.atan2(pdy, pdx);
      e.cd -= dt * slow;
      if (e.cd <= 0) {
        e.cd = 2.4;
        for (let i = -1; i <= 1; i++) { const a = face + i * 0.2; G.shots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 6, dmg: 8 * D().dmg, life: 5, color: '#b388ff' }); }
        Sound.play('spit', e.x);
      }
      break;
    }
    default: {
      // צרעה רגילה / משוריינת / נפץ / מגינה: אל הכוורת
      const heavy = d.ai === 'brute' || d.ai === 'guard';
      const wob = Math.sin(e.t * 3 + e.seed) * (heavy ? 0.15 : 0.45);
      const mx = wx, my = wy;
      wx = mx - my * wob; wy = my + mx * wob;
      if (d.ai === 'bomber') {
        spd *= 1 + Math.min(1, e.age / 9) * 0.45; // הפתיל בוער – היא מאיצה
        e.fuseT = (e.fuseT || 0) - dt;
        if (hd < 260 && vis && e.fuseT <= 0) { e.fuseT = 0.14 + hd / 520; Sound.play('fuse', e.x); } // מתקתק מהר יותר ככל שהיא מתקרבת
      }
      if (d.ai === 'brute') { e.rage = e.hp < e.maxHp * 0.35; if (e.rage) spd *= 1.5; }
      if (touch) {
        e.stinging = true;
        if (d.bomb) {
          // צרעת נפץ הגיעה לכוורת
          explode(e.x, e.y, 80, 0);
          hurtHive(dmg);
          e.hp = 0;
          return;
        }
        spd = 0;
        if (d.ai === 'brute') {
          // מהלומה כבדה כל כמה רגעים
          const period = e.rage ? 1.1 : 1.5;
          e.stT += dt * slow;
          e.windup = clamp((e.stT / period - 0.6) / 0.4, 0, 1);
          if (e.stT >= period) {
            e.stT = 0;
            hurtHive(dmg * 1.25 * G.crowd);
            addShake(5);
            G.rings.push({ x: e.x + wx * e.r, y: e.y + wy * e.r, r: 6, max: 46, life: 0.22, t: 0, color: '255,200,120' });
            burst(e.x + mx * e.r, e.y + my * e.r, 8, '#ffcf33', 160, 'spark');
            Sound.play('slam', e.x);
          }
        } else {
          hurtHive(dmg * dt * (slow > 0 ? 1 : 0) * G.crowd);
          if (Math.random() < dt * 4 * FX) burst(e.x + hx * 0.3, e.y + hy * 0.3, 2, '#ffcf33', 60);
        }
      }
    }
  }

  // הפרדה בין צרעות
  let sx = 0, sy = 0;
  if (!e.under && !e.ghost) for (const o of G.enemies) {
    if (o === e || o.boss || o.hp <= 0 || o.under || o.ghost || o.type === 'warden') continue;
    const ox = e.x - o.x, oy = e.y - o.y, od = ox * ox + oy * oy, rr = (e.r + o.r) * 0.9;
    if (od < rr * rr && od > 0.01) { const l = Math.sqrt(od); sx += (ox / l) * (rr - l); sy += (oy / l) * (rr - l); }
  }

  e.x += (wx * spd + e.kx) * dt + sx * 0.5;
  e.y += (wy * spd + e.ky) * dt + sy * 0.5;
  const decay = Math.pow(0.02, dt);
  e.kx *= decay; e.ky *= decay;
  if (face != null) e.ang = face;
  else if (e.stinging) e.ang = Math.atan2(hy, hx);
  else if (spd > 1) e.ang += clamp(angDiff(Math.atan2(wy, wx), e.ang), -8 * dt, 8 * dt);
  // לא חודרות לתוך הכוורת
  const hd2 = Math.hypot(e.x - Hv.x, e.y - Hv.y) || 1;
  if (hd2 < Hv.r + e.r - 4) { e.x = Hv.x + ((e.x - Hv.x) / hd2) * (Hv.r + e.r - 4); e.y = Hv.y + ((e.y - Hv.y) / hd2) * (Hv.r + e.r - 4); }

  // מגע בדבורה (לא כשהצרעה מתחת לאדמה או מפוגגת)
  if (e.under || e.ghost) return;
  const cd = Math.hypot(e.x - P.x, e.y - P.y);
  if (cd < e.r + P.r - 2) {
    const nx = (e.x - P.x) / (cd || 1), ny = (e.y - P.y) / (cd || 1);
    if (P.dashT > 0 && S.dashDmg) {
      if (e.dashHit !== P.dashId) {
        e.dashHit = P.dashId;
        damageEnemy(e, 30 * S.dashDmg + S.damage, nx, ny, 380);
        burst(e.x, e.y, 6, '#fff6c4', 200, 'spark');
      }
    } else if (P.inv <= 0) {
      hurtPlayer(dmg);
      e.kx += nx * 320; e.ky += ny * 320;
    }
  }
}

// תרמיל צרעות: עומד במקום ומבקיע צרעונת כל כמה שניות (עד חמש), עד שהוא נשבר
function updatePod(e, dt, slow) {
  e.cd -= dt * slow;
  if (e.cd <= 0 && e.tries < 5) {
    e.cd = 4.2; e.tries++;
    if (G.enemies.length < 40) {
      const m = spawnEnemy('mini', e.x + rand(-12, 12), e.y + rand(-12, 12), true);
      m.spawnT = 0.3;
      burst(e.x, e.y, 8, e.def.body, 110);
      Sound.play('split', e.x);
    }
  }
}

// שומר הקן: צמוד לקן וחג סביבו. כל עוד שומר אחד חי – הקליפה של הקן אטומה
function updateWarden(e, dt, slow) {
  const b = G.boss, P = G.player;
  if (!b || b.kind !== 'nest' || b.hp <= 0) { burst(e.x, e.y, 8, e.def.body, 120); e.hp = 0; return; }
  if (e.stun > 0) e.stun -= dt;
  else e.orbitA += dt * (b.phase ? 1.45 : 1.15) * slow;
  const R = b.r + 42;
  e.x = b.x + Math.cos(e.orbitA) * R; e.y = b.y + Math.sin(e.orbitA) * R;
  e.ang = e.orbitA + Math.PI / 2;
  e.kx = e.ky = 0; e.stinging = false; e.windup = 0;
  const cd = Math.hypot(e.x - P.x, e.y - P.y);
  if (cd < e.r + P.r - 2) {
    if (P.dashT > 0 && G.stats.dashDmg) {
      if (e.dashHit !== P.dashId) { e.dashHit = P.dashId; damageEnemy(e, 30 * G.stats.dashDmg + G.stats.damage, 0, 0, 0); }
    } else if (P.inv <= 0) hurtPlayer(e.dmg);
  }
}
function spawnWardens(e, n) {
  const hp = ETYPES.warden.hp * G.plan.hpMul * G.plan.bossMul;
  for (let i = 0; i < n; i++) {
    const w = spawnEnemy('warden', e.x, e.y, true);
    w.hp = w.maxHp = hp;
    w.orbitA = (i / n) * TAU + e.modeT;
    w.spawnT = 0.35;
  }
  e.wardens = n;
  burst(e.x, e.y, 18, '#ffee58', 220, 'star');
  G.rings.push({ x: e.x, y: e.y, r: 10, max: e.r + 60, life: 0.35, t: 0, color: '255,238,88' });
  Sound.play('summon', e.x);
}
// רומח האור של הרומחנית: פוגע מיד לאורך הקו. הכוורת עוצרת אותו (וסופגת חלק מהנזק)
function fireLance(e, dmg) {
  const P = G.player, Hv = G.hive;
  const dx = Math.cos(e.la), dy = Math.sin(e.la);
  let len = 1100;
  const th = (Hv.x - e.x) * dx + (Hv.y - e.y) * dy;
  if (th > 0) {
    const perp = Math.abs((Hv.x - e.x) * dy - (Hv.y - e.y) * dx), R = Hv.r + 2;
    if (perp < R) { len = th - Math.sqrt(R * R - perp * perp); hurtHive(dmg * 0.4); burst(e.x + dx * len, e.y + dy * len, 6, '#80ffea', 150, 'spark'); }
  }
  const tb = (P.x - e.x) * dx + (P.y - e.y) * dy;
  if (tb > 0 && tb < len && Math.abs((P.x - e.x) * dy - (P.y - e.y) * dx) < 9 + P.r * 0.7) hurtPlayer(dmg);
  G.arcs.push({ x1: e.x + dx * e.r, y1: e.y + dy * e.r, x2: e.x + dx * len, y2: e.y + dy * len, life: 0.24, max: 0.24, seed: 0, kind: 'lance' });
  e.kx -= dx * 160; e.ky -= dy * 160;
  Sound.play('lance', e.x);
}

// ---------------- בוסים ----------------
function bossPhase(e) {
  const f = e.hp / e.maxHp;
  return e.def.phases === 3 ? (f < 0.34 ? 2 : f < 0.67 ? 1 : 0) : (f < 0.5 ? 1 : 0);
}
function bossShot(e, a, sp, dmg) {
  G.shots.push({ x: e.x + Math.cos(a) * e.r * 0.6, y: e.y + Math.sin(a) * e.r * 0.6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 7, dmg: (dmg || 10) * D().dmg, life: 6, color: e.def.shot, hm: 0.5, chill: e.def.chill });
}
function bossRing(e, n, sp) {
  const off = Math.random() * TAU;
  for (let i = 0; i < n; i++) bossShot(e, off + (i / n) * TAU, sp);
  Sound.play('spit', e.x);
}
function bossFan(e, n, sp) {
  const P = G.player;
  const d = Math.hypot(P.x - e.x, P.y - e.y);
  const lead = Math.min(0.6, d / sp * 0.5); // מכוון לאן שהדבורה תהיה
  const base = Math.atan2(P.y + P.vy * lead - e.y, P.x + P.vx * lead - e.x);
  for (let i = 0; i < n; i++) bossShot(e, base + (i - (n - 1) / 2) * 0.17, sp);
  Sound.play('spit', e.x);
}
function airstrike(n, color) {
  const P = G.player, Hv = G.hive;
  const pts = [[P.x, P.y, 1.0], [P.x + P.vx * 0.7, P.y + P.vy * 0.7, 1.15]];
  for (let i = 0; i < n; i++) pts.push([P.x + rand(-180, 180), P.y + rand(-180, 180), rand(1.2, 1.7)]);
  for (const p of pts) {
    let x = clamp(p[0], 40, W - 40), y = clamp(p[1], hudSafe + 40, H - 40);
    const dx = x - Hv.x, dy = y - Hv.y, d = Math.hypot(dx, dy) || 1, min = Hv.r + 52;
    if (d < min) { x = Hv.x + (dx / d) * min; y = Hv.y + (dy / d) * min; }
    G.marks.push({ x, y, r: 60, t: 0, delay: p[2], dmg: 16 * D().dmg, color });
  }
  Sound.play('mark');
}
// מה הבוס עושה עכשיו ומה כדאי לעשות – שורה קצרה מתחת לפס החיים שלו
function bossStatus(e) {
  switch (e.kind) {
    case 'queen': return e.mode === 'windupHive' ? '⚠ Diving at the hive – sting her to stagger!' : e.stagger ? '💫 Staggered – strike now!' : '';
    case 'general': return e.exposed > 0 || e.shieldDown > 0 ? '💥 Shield down – strike now!' : e.shield ? '🛡 Shield up – flank him or use a buzz wave' : '';
    case 'nest': return e.mode === 'cracked' ? '💥 The shell is open – strike now!' : e.wardens > 0 ? `🛡 Sealed – destroy the wardens (${e.wardens} left)` : '🛡 Sealed';
    case 'tyrant': return e.mode === 'gnaw' ? '⚠ He is under the hive – buzz wave next to it!' : e.under ? '⛏ Underground – keep moving!' : e.stagger ? '💫 Dazed – strike now!' : '';
    case 'crystal': return e.pods > 0 ? `💎 Her pods heal her – break them (${e.pods} left)` : '';
    case 'emperor': return e.mode === 'beamCharge' || e.mode === 'beam' ? '⚠ Death ray – dash through it!' : '';
  }
  return '';
}
function bossSummon(e, kinds) {
  if (G.enemies.length >= 40) return;
  for (const k of kinds) { const m = spawnEnemy(k, e.x + rand(-34, 34), e.y + rand(-34, 34), true); m.spawnT = 0.3; }
  burst(e.x, e.y, 12, e.def.body, 130);
  Sound.play('summon', e.x);
}

function bossAttack(e, a, ph) {
  const def = e.def, P = G.player, Hv = G.hive;
  e.atkCd = def.atkCd;
  switch (a) {
    case 'charge': e.mode = 'windup'; e.modeT = 0; e.windT = 0.75; e.charges = e.kind === 'emperor' && ph === 2 ? 2 : 1; Sound.play('warn', e.x); break;
    case 'charge3': e.mode = 'windup'; e.modeT = 0; e.windT = 0.55; e.charges = 3; Sound.play('warn', e.x); break;
    case 'dive': e.mode = 'windupHive'; e.modeT = 0; e.windDmg = 0; Sound.play('warn', e.x); addFloater(e.x, e.y - e.r - 20, 'Diving at the hive!', '#ffab91', 18); break;
    case 'summon':
      if (e.kind === 'queen') bossSummon(e, ph ? ['wasp', 'wasp', 'hornet', 'hornet'] : ['wasp', 'wasp', 'wasp']);
      else if (e.kind === 'crystal') bossSummon(e, ph ? ['frost', 'frost', 'builder'] : ['frost', 'frost']);
      else bossSummon(e, ph === 2 ? ['hornet', 'hornet', 'nurse', 'spitter'] : ph === 1 ? ['hornet', 'spitter', 'guard'] : ['hornet', 'hornet']);
      e.atkCd = def.atkCd * 0.6;
      break;
    case 'burst': bossRing(e, (e.kind === 'queen' ? 10 : 16) + ph * 5, 190); break;
    case 'aimed': bossFan(e, 5 + ph, 280); break;
    case 'spiral': e.mode = 'spiral'; e.modeT = 0; break;
    case 'strike': airstrike(ph ? 4 : 2); e.atkCd = def.atkCd * 0.8; break;
    case 'squad': {
      if (G.enemies.length < 36) {
        const pt = farEdgePoint();
        const types = ph ? ['guard', 'brute', 'bomber', 'bomber'] : ['guard', 'bomber', 'bomber'];
        types.forEach((t, i) => {
          const ux = Hv.x - pt.x, uy = Hv.y - pt.y, l = Math.hypot(ux, uy) || 1, rk = Math.ceil(i / 2);
          spawnEnemy(t, pt.x + (-uy / l) * (i % 2 ? 1 : -1) * rk * 32 - (ux / l) * rk * 30, pt.y + (ux / l) * (i % 2 ? 1 : -1) * rk * 32 - (uy / l) * rk * 30, true);
        });
        addFloater(clamp(pt.x, 80, W - 80), clamp(pt.y, hudSafe + 30, H - 30), 'Squadron!', '#ffab91', 18);
        Sound.play('warn');
      }
      break;
    }
    // --- הקן הגדול ---
    case 'larvae': bossSummon(e, ph ? ['mini', 'mini', 'mini', 'mini', 'mini', 'mini'] : ['mini', 'mini', 'mini', 'mini']); e.atkCd = def.atkCd * 0.7; break;
    case 'spores': airstrike(ph ? 3 : 2, '150,220,90'); e.atkCd = def.atkCd * 0.8; break;
    case 'volley': {
      // כל שומר יורה לעבר הדבורה
      let any = false;
      for (const o of G.enemies) {
        if (o.type !== 'warden' || o.hp <= 0) continue;
        any = true; o.flash = 0.1;
        const a = Math.atan2(P.y - o.y, P.x - o.x);
        for (let i = 0; i <= ph; i++) {
          const aa = a + (i - ph / 2) * 0.18;
          G.shots.push({ x: o.x, y: o.y, vx: Math.cos(aa) * 250, vy: Math.sin(aa) * 250, r: 6, dmg: 9 * D().dmg, life: 5, color: def.shot, hm: 0.5 });
        }
      }
      if (any) Sound.play('spit', e.x); else bossFan(e, 3, 240);
      break;
    }
    case 'drones': bossSummon(e, ph ? ['hornet', 'hornet', 'spitter'] : ['hornet', 'hornet']); break;
    case 'bombs': bossSummon(e, ['bomber', 'bomber']); break;
    // --- צרעת הבדולח: תרמילים שמרפאים אותה ---
    case 'pods': {
      let have = 0;
      for (const o of G.enemies) if (o.type === 'pod' && o.hp > 0) have++;
      const n = Math.min(ph ? 3 : 2, 5 - have);
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU), R = rand(150, Math.min(W, H) / 2 - 40);
        const pod = spawnEnemy('pod', clamp(Hv.x + Math.cos(a) * R, 40, W - 40), clamp(Hv.y + Math.sin(a) * R, hudSafe + 40, H - 40), true);
        pod.cd = 3.5;
        G.arcs.push({ x1: e.x, y1: e.y, x2: pod.x, y2: pod.y, life: 0.5, max: 0.5, seed: 0, kind: 'heal' });
      }
      if (n > 0) { addFloater(e.x, e.y - e.r - 20, 'Crystal pods!', '#b3e5fc', 18); Sound.play('summon', e.x); }
      break;
    }
    // --- עריץ המנהרות ---
    case 'rocks': bossFan(e, 5 + ph * 2, 265); break;
    case 'quake': {
      // טבעת של התפרצויות סביבו, ועוד אחת מתחת לדבורה
      for (let i = 0; i < 7; i++) {
        const a = (i / 6) * TAU + e.orbitA;
        const x = clamp(i === 6 ? P.x : e.x + Math.cos(a) * 128, 40, W - 40), y = clamp(i === 6 ? P.y : e.y + Math.sin(a) * 128, hudSafe + 40, H - 40);
        if (Math.hypot(x - Hv.x, y - Hv.y) < Hv.r + 50) continue;
        G.marks.push({ x, y, r: 54, t: 0, delay: 0.95 + i * 0.06, dmg: 16 * D().dmg, color: '205,160,100' });
      }
      addShake(6);
      Sound.play('rumble', e.x);
      break;
    }
    case 'diggers': bossSummon(e, ph ? ['digger', 'digger', 'digger'] : ['digger', 'digger']); e.atkCd = def.atkCd * 0.7; break;
    case 'burrow': e.mode = 'burrowDown'; e.modeT = 0; e.erupts = ph ? 3 : 1; e.eruptN = 0; e.toHive = false; Sound.play('dig', e.x); break;
    case 'undermine': e.mode = 'burrowDown'; e.modeT = 0; e.erupts = 0; e.eruptN = 0; e.toHive = true; Sound.play('dig', e.x); break;
    case 'teleport': e.mode = 'tpOut'; e.modeT = 0; Sound.play('teleport', e.x); break;
    case 'beam': e.mode = 'beamCharge'; e.modeT = 0; e.beamA = Math.atan2(P.y - e.y, P.x - e.x); e.beam = { on: false, len: 1400 }; Sound.play('beamCharge', e.x); break;
    case 'clones': {
      for (let i = 0; i < 2; i++) {
        const c = spawnEnemy('clone', e.x, e.y, true);
        c.hp = c.maxHp = e.maxHp * 0.035; c.dmg = 8 * D().dmg; c.speed = 170;
        c.orbitA = e.orbitA + (i ? 2.1 : -2.1); c.orbDir = i ? 1 : -1; c.life = 13; c.cd = 1 + i * 0.8; c.spawnT = 0.4;
      }
      burst(e.x, e.y, 20, '#b388ff', 220, 'star');
      Sound.play('teleport', e.x);
      break;
    }
  }
}

function updateBoss(e, dt) {
  const P = G.player, Hv = G.hive, def = e.def;
  const ph = bossPhase(e);
  const orbitR = Math.min(def.orbitR, Math.min(W, H) / 2 - e.r - 10);
  const toBee = Math.atan2(P.y - e.y, P.x - e.x);
  const moveTo = (tx, ty, spd) => {
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
    if (d > 1) { const s = Math.min(d, spd * dt); e.x += (dx / d) * s; e.y += (dy / d) * s; }
    return d;
  };
  const toOrbit = () => { e.mode = 'return'; e.modeT = 0; e.orbitA = Math.atan2(e.y - Hv.y, e.x - Hv.x); };

  // מעבר שלב: שאגה קצרה, ואז סדרת התקפות חדשה
  if (ph !== e.phase && e.mode !== 'enter') {
    e.phase = ph; e.phase2 = true; e.atkIdx = 0;
    e.mode = 'roar'; e.modeT = 0; e.beam = null; e.stagger = false;
    for (let i = 0; i < 3; i++) G.rings.push({ x: e.x, y: e.y, r: 10, max: 150 + i * 80, life: 0.35 + i * 0.12, t: 0, color: '255,70,70' });
    addShake(12);
    Sound.play('boss');
    addHitStop(0.1); flashScreen(0.3, '255,90,90');
    e.erupts = 0; e.toHive = false;
    const msg = { queen: 'The Queen is furious!', general: 'The General orders an all-out attack!', nest: 'The Nest wakes every last warden!', tyrant: 'The Tyrant tears the ground apart!', crystal: 'The Crystal Hornet shatters the sky!' }[e.kind] || (ph === 1 ? 'The Emperor bends space itself!' : 'The Emperor unleashes everything!');
    showBanner(msg, '', 1.5);
  }
  const rate = 1 + ph * 0.35;
  e.modeT += dt;
  if (e.exposed > 0) e.exposed -= dt;
  e.shield = false; e.invuln = false; e.fade = 1; e.windup = 0; e.under = false; e.bubble = false;
  if (e.kind === 'nest') {
    // הקליפה אטומה כל עוד יש שומרים; כשכולם נופלים היא נסדקת לכמה שניות
    let alive = 0;
    for (const o of G.enemies) if (o.type === 'warden' && o.hp > 0) alive++;
    e.wardens = alive;
    if (e.mode === 'orbit' && alive === 0) {
      e.mode = 'cracked'; e.modeT = 0; e.atkCd = 2.2;
      G.lvl.cracks++;
      addFloater(e.x, e.y - e.r - 22, 'The shell cracks open!', '#fff59d', 22);
      burst(e.x, e.y, 22, '#d7ccc8', 240, 'shard');
      G.rings.push({ x: e.x, y: e.y, r: 10, max: e.r + 70, life: 0.4, t: 0, color: '255,245,157' });
      addShake(8); addHitStop(0.06);
      Sound.play('shieldBreak', e.x); Sound.play('crack', e.x);
    }
    e.bubble = e.mode !== 'cracked';
  }

  if (e.kind === 'crystal') {
    // כל תרמיל שעומד מרפא אותה; הריפוי לא מחזיר אותה לשלב הקודם
    let pods = 0;
    for (const o of G.enemies) {
      if (o.type !== 'pod' || o.hp <= 0) continue;
      pods++;
      if (Math.random() < dt * 2.5) G.arcs.push({ x1: o.x, y1: o.y, x2: e.x, y2: e.y, life: 0.4, max: 0.4, seed: 0, kind: 'heal' });
    }
    e.pods = pods;
    if (pods && e.mode !== 'enter') e.hp = Math.min(ph ? e.maxHp * 0.49 : e.maxHp, e.hp + e.maxHp * 0.006 * pods * dt);
  }
  switch (e.mode) {
    case 'enter': {
      const tx = Hv.x + Math.cos(e.orbitA) * orbitR, ty = Hv.y + Math.sin(e.orbitA) * orbitR;
      e.ang = Math.atan2(ty - e.y, tx - e.x);
      if (moveTo(tx, ty, 130) < 4) { e.mode = e.kind === 'nest' ? 'regrow' : 'orbit'; e.modeT = 0; }
      break;
    }
    case 'roar':
      e.invuln = true;
      e.ang = toBee;
      e.x += Math.sin(e.modeT * 70) * 1.5;
      if (e.modeT > 0.9) { e.mode = e.kind === 'nest' && e.wardens === 0 ? 'regrow' : 'orbit'; e.modeT = 0; e.atkCd = 1.1; }
      break;
    // --- הקן הגדול: שומרים חדשים / קליפה סדוקה ---
    case 'regrow':
      e.x += Math.sin(e.modeT * 50) * 1.2;
      if (e.modeT > 0.8) { spawnWardens(e, ph ? 4 : 3); e.mode = 'orbit'; e.modeT = 0; e.atkCd = 1.8; }
      break;
    case 'cracked':
      e.x += Math.sin(e.modeT * 40) * 0.8;
      e.atkCd -= dt;
      if (e.atkCd <= 0) { e.atkCd = 2.6; bossSummon(e, ['mini', 'mini', 'mini']); }
      if (e.modeT > (ph ? 6 : 7)) {
        e.mode = 'regrow'; e.modeT = 0;
        addFloater(e.x, e.y - e.r - 22, 'The shell closes…', '#d7ccc8', 18);
      }
      break;
    // --- עריץ המנהרות: צלילה, מנהרה, התפרצות ---
    case 'burrowDown':
      e.fade = Math.max(0, 1 - e.modeT / 0.5);
      e.invuln = e.modeT > 0.2;
      e.ang += dt * 9;
      if (Math.random() < 0.7 * FX) burst(e.x, e.y, 1, '#8d6e63', 150);
      if (e.modeT > 0.5) { e.mode = e.toHive ? 'tunnelHive' : 'tunnel'; e.modeT = 0; addDecal(e.x, e.y, e.r, 'scorch'); }
      break;
    case 'tunnel': {
      // מתחת לאדמה, רודף אחרי הדבורה. רואים רק את תלולית העפר
      e.invuln = true; e.under = true; e.fade = 0;
      moveTo(P.x, P.y, 205 + ph * 30);
      { // לא חופר אל מתחת לכוורת (זה שמור להתקפת הכרסום) – כך ההתפרצות לא נוחתת עליה
        const hx = e.x - Hv.x, hy = e.y - Hv.y, hd0 = Math.hypot(hx, hy) || 1, min = Hv.r + e.r + 34;
        if (hd0 < min) { e.x = Hv.x + (hx / hd0) * min; e.y = Hv.y + (hy / hd0) * min; }
      }
      if (Math.random() < 0.8 * FX) addParticle({ x: e.x + rand(-22, 22), y: e.y + rand(-22, 22), vx: rand(-30, 30), vy: rand(-60, -15), life: 0.55, max: 0.55, r: rand(2.5, 5), color: '#8d6e63' });
      if (e.modeT > (e.eruptN ? 1.0 : 1.8)) { e.mode = 'eruptWarn'; e.modeT = 0; Sound.play('rumble', e.x); addShake(4); }
      break;
    }
    case 'eruptWarn': {
      // נעצר: עיגול אדום מסמן איפה הוא עומד לפרוץ החוצה
      e.invuln = true; e.under = true; e.fade = 0;
      const warn = ph ? 0.62 : 0.8;
      e.windup = Math.min(1, e.modeT / warn);
      if (e.modeT > warn) {
        e.eruptN++;
        explode(e.x, e.y, ERUPT_R, 0, '205,160,100');
        burst(e.x, e.y, 30, '#8d6e63', 320);
        burst(e.x, e.y, 12, '#d7ccc8', 260, 'shard');
        addShake(13); addHitStop(0.05);
        if (Math.hypot(P.x - e.x, P.y - e.y) < ERUPT_R + P.r * 0.4 && P.inv <= 0) {
          const before = G.lvl.beeHits;
          hurtPlayer(e.dmg);
          if (G.lvl.beeHits > before) G.lvl.eruptHits++; // מגן או בועה שספגו את המכה לא נחשבים
        }
        bossRing(e, 10 + ph * 4, 215);
        if (--e.erupts > 0) { e.mode = 'tunnel'; e.modeT = 0; }
        else {
          // פספס? הוא נשאר המום לרגע – זה הזמן להכות
          e.mode = 'dazed'; e.modeT = 0; e.dazeT = 2.3 - ph * 0.5; e.stagger = true;
          addFloater(e.x, e.y - e.r - 22, 'Dazed!', '#fff59d', 20);
        }
      }
      break;
    }
    case 'tunnelHive': {
      // חופר אל מתחת לכוורת
      e.invuln = true; e.under = true; e.fade = 0;
      const a = Math.atan2(e.y - Hv.y, e.x - Hv.x);
      const d = moveTo(Hv.x + Math.cos(a) * (Hv.r + 26), Hv.y + Math.sin(a) * (Hv.r + 26), 230);
      if (Math.random() < 0.8 * FX) addParticle({ x: e.x + rand(-22, 22), y: e.y + rand(-22, 22), vx: rand(-30, 30), vy: rand(-60, -15), life: 0.55, max: 0.55, r: rand(2.5, 5), color: '#8d6e63' });
      if (d < 6 || e.modeT > 3) {
        e.mode = 'gnaw'; e.modeT = 0;
        showBanner('He is under the hive!', isTouch() ? 'Fly close and tap BUZZ WAVE' : 'Fly close and press SPACE', 2, '⚠ Warning ⚠');
        Sound.play('warn', e.x);
      }
      break;
    }
    case 'gnaw':
      // מכרסם את הכוורת מלמטה עד שגל זמזום מוציא אותו (או עד שנמאס לו)
      e.invuln = true; e.under = true; e.fade = 0;
      hurtHive(e.dmg * 0.6 * dt);
      if (Math.random() < 0.5 * FX) burst(Hv.x + rand(-30, 30), Hv.y + rand(10, 40), 1, '#ffcf33', 90);
      if (e.modeT > 4.5) {
        e.mode = 'dazed'; e.modeT = 0; e.dazeT = 1.2; e.stagger = true; e.toHive = false;
        { const a = Math.atan2(e.y - Hv.y, e.x - Hv.x); e.x = Hv.x + Math.cos(a) * (Hv.r + e.r + 26); e.y = Hv.y + Math.sin(a) * (Hv.r + e.r + 26); }
        burst(e.x, e.y, 24, '#8d6e63', 260);
        Sound.play('emerge', e.x);
      }
      break;
    case 'dazed':
      e.ang += dt * 4;
      if (e.modeT > (e.dazeT || 2)) { e.stagger = false; toOrbit(); e.atkCd = 0.9; }
      break;
    case 'orbit': {
      e.orbitA += dt * (e.kind === 'nest' ? 0.11 : 0.32) * rate * e.orbDir;
      moveTo(Hv.x + Math.cos(e.orbitA) * orbitR, Hv.y + Math.sin(e.orbitA) * orbitR, e.speed * 2);
      if (e.kind === 'general') {
        // הגנרל מסתובב לאט – אפשר לעקוף את המגן שלו
        const tr = (1.3 + ph * 0.5) * dt;
        e.ang += clamp(angDiff(toBee, e.ang), -tr, tr);
        e.shield = e.shieldDown <= 0 && e.exposed <= 0;
      } else e.ang = toBee;
      e.atkCd -= dt * rate;
      if (e.atkCd <= 0) {
        const script = BOSS_SCRIPTS[e.kind][ph];
        bossAttack(e, script[e.atkIdx++ % script.length], ph);
      }
      break;
    }
    case 'windup':
      e.ang = toBee;
      e.x += Math.sin(e.modeT * 60) * 1.5;
      e.windup = Math.min(1, e.modeT / e.windT);
      if (e.modeT > e.windT) {
        e.cvx = Math.cos(e.ang) * def.chargeSpeed; e.cvy = Math.sin(e.ang) * def.chargeSpeed;
        e.mode = 'charge'; e.modeT = 0;
        Sound.play('charge', e.x);
      }
      break;
    case 'charge': {
      e.x += e.cvx * dt; e.y += e.cvy * dt;
      if (Math.random() < 0.6 * FX) burst(e.x, e.y, 1, def.wing, 40);
      const out = e.x < e.r || e.x > W - e.r || e.y < e.r + hudSafe || e.y > H - e.r;
      if (e.modeT > 0.9 || out) {
        e.x = clamp(e.x, e.r, W - e.r); e.y = clamp(e.y, e.r + hudSafe, H - e.r);
        if (out) { addShake(8); burst(e.x, e.y, 14, '#d7ccc8', 220); Sound.play('slam', e.x); }
        if (e.kind === 'queen' && ph) bossRing(e, 8, 200);
        if (--e.charges > 0) { e.mode = 'windup'; e.modeT = 0; e.windT = 0.42; }
        else { toOrbit(); if (e.kind === 'general') e.exposed = 2.6; }
      }
      break;
    }
    case 'windupHive':
      // המלכה מכוונת לכוורת – מספיק נזק עכשיו והיא מתנדנדת
      e.ang = Math.atan2(Hv.y - e.y, Hv.x - e.x);
      e.x += Math.sin(e.modeT * 60) * 1.2;
      e.windup = Math.min(1, e.modeT / 1.35);
      if (e.windDmg >= e.maxHp * 0.035) {
        e.mode = 'stagger'; e.modeT = 0; e.stagger = true;
        addFloater(e.x, e.y - e.r - 20, 'Staggered!', '#fff59d', 22);
        burst(e.x, e.y, 16, '#fff59d', 220, 'star');
        G.lvl.staggers++;
        addHitStop(0.08); addShake(8);
        Sound.play('shieldBreak', e.x);
      } else if (e.modeT > 1.35) {
        e.cvx = Math.cos(e.ang) * def.chargeSpeed; e.cvy = Math.sin(e.ang) * def.chargeSpeed;
        e.mode = 'chargeHive'; e.modeT = 0;
        Sound.play('charge', e.x);
      }
      break;
    case 'chargeHive':
      e.x += e.cvx * dt; e.y += e.cvy * dt;
      if (e.modeT > 1.2) toOrbit();
      break;
    case 'stagger':
      e.ang += dt * 5;
      if (e.modeT > 1.9) { e.stagger = false; e.mode = 'orbit'; e.modeT = 0; e.atkCd = 1; }
      break;
    case 'return': {
      const tx = Hv.x + Math.cos(e.orbitA) * orbitR, ty = Hv.y + Math.sin(e.orbitA) * orbitR;
      e.ang = Math.atan2(ty - e.y, tx - e.x);
      if (moveTo(tx, ty, 200) < 4 || e.modeT > 3) { e.mode = 'orbit'; e.modeT = 0; }
      break;
    }
    case 'spiral':
      e.spiralCd -= dt;
      e.ang += dt * 4;
      if (e.spiralCd <= 0) {
        e.spiralCd = ph ? 0.07 : 0.09;
        e.spiralA += 0.38;
        const arms = 1 + ph;
        for (let i = 0; i < arms; i++) bossShot(e, e.spiralA + (i / arms) * TAU, 170);
      }
      if (e.modeT > 2.6) { e.mode = 'orbit'; e.modeT = 0; }
      break;
    case 'tpOut':
      e.invuln = true; e.fade = Math.max(0, 1 - e.modeT / 0.45);
      if (e.modeT > 0.45) {
        // מופיע בצד הרחוק מהדבורה
        e.orbitA = Math.atan2(P.y - Hv.y, P.x - Hv.x) + Math.PI + rand(-0.7, 0.7);
        burst(e.x, e.y, 16, '#b388ff', 200, 'star');
        e.x = Hv.x + Math.cos(e.orbitA) * orbitR; e.y = Hv.y + Math.sin(e.orbitA) * orbitR;
        e.mode = 'tpIn'; e.modeT = 0;
      }
      break;
    case 'tpIn':
      e.invuln = true; e.fade = Math.min(1, e.modeT / 0.35); e.ang = toBee;
      if (e.modeT > 0.35) {
        bossRing(e, 12 + ph * 2, 210);
        G.rings.push({ x: e.x, y: e.y, r: 10, max: 120, life: 0.3, t: 0, color: '190,140,255' });
        e.mode = 'orbit'; e.modeT = 0; e.atkCd = 0.9;
      }
      break;
    case 'beamCharge': {
      const tr = 1.5 * dt;
      e.beamA += clamp(angDiff(toBee, e.beamA), -tr, tr);
      e.ang = e.beamA;
      e.windup = Math.min(1, e.modeT / 0.95);
      if (e.modeT > 0.95) {
        e.mode = 'beam'; e.modeT = 0;
        e.beamDir = angDiff(toBee, e.beamA) >= 0 ? 1 : -1;
        e.beam.on = true;
        addShake(6);
        Sound.play('beam', e.x);
      }
      break;
    }
    case 'beam': {
      // קרן שסורקת לכיוון הדבורה; הכוורת עוצרת אותה (וסופגת נזק)
      e.beamA += e.beamDir * (0.5 + ph * 0.1) * dt;
      e.ang = e.beamA;
      const dx = Math.cos(e.beamA), dy = Math.sin(e.beamA);
      let len = 1500;
      const th = (Hv.x - e.x) * dx + (Hv.y - e.y) * dy;
      if (th > 0) {
        const perp = Math.abs((Hv.x - e.x) * dy - (Hv.y - e.y) * dx), R = Hv.r + 4;
        if (perp < R) { len = th - Math.sqrt(R * R - perp * perp); hurtHive(7 * D().dmg * dt); if (Math.random() < 0.5 * FX) burst(e.x + dx * len, e.y + dy * len, 1, '#ff8a80', 140, 'spark'); }
      }
      e.beam.len = len;
      const tb = (P.x - e.x) * dx + (P.y - e.y) * dy;
      if (tb > 0 && tb < len && Math.abs((P.x - e.x) * dy - (P.y - e.y) * dx) < 13 + P.r) hurtPlayer(e.dmg * 0.7);
      if (e.modeT > 1.5) { e.beam = null; e.mode = 'orbit'; e.modeT = 0; e.atkCd = 1.2; }
      break;
    }
  }

  if (e.invuln) return;
  // מגע עם הכוורת / הדבורה
  const hd = Math.hypot(e.x - Hv.x, e.y - Hv.y) || 1;
  if (hd < Hv.r + e.r) {
    const ramming = e.mode === 'charge' || e.mode === 'chargeHive';
    if (ramming) {
      hurtHive(e.dmg * (e.mode === 'chargeHive' ? 1.5 : 0.8));
      addShake(14);
      G.rings.push({ x: e.x + (Hv.x - e.x) * 0.5, y: e.y + (Hv.y - e.y) * 0.5, r: 8, max: 90, life: 0.3, t: 0, color: '255,160,90' });
      Sound.play('slam', Hv.x);
    } else hurtHive(e.dmg * 1.5 * dt);
    e.x = Hv.x + ((e.x - Hv.x) / hd) * (Hv.r + e.r);
    e.y = Hv.y + ((e.y - Hv.y) / hd) * (Hv.r + e.r);
    if (ramming) { e.charges = 0; toOrbit(); if (e.kind === 'general') e.exposed = 2.6; }
  }
  const cd = Math.hypot(e.x - P.x, e.y - P.y);
  if (cd < e.r + P.r - 4) {
    if (P.dashT > 0 && G.stats.dashDmg) {
      if (e.dashHit !== P.dashId) { e.dashHit = P.dashId; damageEnemy(e, 30 * G.stats.dashDmg + G.stats.damage, 0, 0, 0); }
    } else hurtPlayer(e.dmg);
  }
}

// ---------------- אפקטים ----------------
function updateEffects(dt) {
  for (const p of G.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt;
    if (p.grow) p.r += p.grow * dt;
    if (p.vr) p.rot += p.vr * dt;
  }
  compact(G.particles, (p) => p.life > 0);
  for (const c of G.corpses) { c.x += c.vx * dt; c.y += c.vy * dt; c.ang += c.spin * dt; c.life -= dt; }
  compact(G.corpses, (c) => c.life > 0);
  for (const d of G.decals) d.life -= dt;
  compact(G.decals, (d) => d.life > 0);
  for (const a of G.arcs) a.life -= dt;
  compact(G.arcs, (a) => a.life > 0);
  for (const g of G.ghosts) g.life -= dt;
  compact(G.ghosts, (g) => g.life > 0);
  // אפקטים מתוזמנים (שרשרת פיצוצים כשבוס או הכוורת נופלים)
  if (G.timers.length) {
    for (const t of G.timers) {
      t.t -= dt;
      if (t.t > 0) continue;
      explode(t.x, t.y, t.r, 0, t.color);
      if (t.kind === 'bigboom') {
        for (let i = 0; i < 4; i++) G.rings.push({ x: t.x, y: t.y, r: 10, max: 140 + i * 90, life: 0.45 + i * 0.12, t: 0, color: '255,235,170' });
        burst(t.x, t.y, 50, '#ffcf33', 380, 'spark');
        burst(t.x, t.y, 30, '#ffffff', 300, 'star');
        addShake(22); flashScreen(0.5); punchCam(0.04);
        vibrate(80);
        Sound.play('bigBoom', t.x);
      }
    }
    compact(G.timers, (t) => t.t > 0);
  }
  // עשן כשהכוורת במצב קשה
  if (G.hive.hp / G.hive.maxHp < 0.35 && Math.random() < dt * 7 * FX) {
    addParticle({ x: G.hive.x + rand(-25, 25), y: G.hive.y + rand(-25, 10), vx: rand(-15, 15), vy: rand(-60, -30), life: 1.2, max: 1.2, r: rand(5, 9), grow: 14, a: 0.45, color: '#3a3a3a', kind: 'smoke' });
  }
  for (const f of G.floaters) { f.y -= 40 * dt; f.life -= dt; }
  compact(G.floaters, (f) => f.life > 0);
  for (const r of G.rings) { r.t += dt; r.r = 10 + (r.max - 10) * Math.min(1, r.t / r.life); }
  compact(G.rings, (r) => r.t < r.life + 0.15);
  // הרעידה דועכת מהר כשהיא חזקה ולאט כשהיא חלשה – מרגיש כמו מכה ולא כמו רטט
  if (shake > 0) shake = Math.max(0, shake - dt * (14 + shake * 2.4));
  if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - dt * 2.6);
  if (camPunch > 0) camPunch = Math.max(0, camPunch - dt * (0.06 + camPunch * 5));
}

// ---------------- חגיגת ניצחון ----------------
// רצה בכל פריים כשמסך הניצחון פתוח: זיקוקים מעל האחו (האפקטים הרגילים לא מתעדכנים במצב 'over')
let celebT = 0;
let celebRockets = [];
const FIREWORK_COLORS = ['#ffd740', '#ff6f91', '#7ce0ff', '#b9f6ca', '#ffffff', '#ffab40', '#d7aaff'];
function celebrate(dt) {
  if (!G) return;
  updateEffects(dt);
  // זיקוקים שכבר נורו: עולים עם שובל ואז מתפוצצים
  for (const f of celebRockets) {
    f.t -= dt;
    f.y -= 520 * dt;
    addParticle({ x: f.x + rand(-2, 2), y: f.y, vx: rand(-12, 12), vy: 60, life: 0.35, max: 0.35, r: 2.2, color: '#fff3b0' });
    if (f.t <= 0) {
      burst(f.x, f.y, 34, f.col, 300, 'star');
      burst(f.x, f.y, 16, '#ffffff', 190, 'spark');
      G.rings.push({ x: f.x, y: f.y, r: 10, max: rand(70, 120), life: 0.4, t: 0, color: '255,240,180' });
      addParticle({ x: f.x, y: f.y, vx: 0, vy: 0, life: 0.18, max: 0.18, r: 60, color: '#fff7d0', kind: 'flash' });
      Sound.play('firework', f.x);
    }
  }
  compact(celebRockets, (f) => f.t > 0);
  celebT -= dt;
  if (celebT > 0) return;
  celebT = rand(0.4, 1.0);
  const x = rand(W * 0.08, W * 0.92), y = rand(H * 0.08, H * 0.6);
  celebRockets.push({ x, y: y + 0.4 * 520, t: 0.4, col: pick(FIREWORK_COLORS) });
  Sound.play('fireworkUp', x);
}

// ---------------- מעברי מצב ----------------
function levelClear() {
  setState('clear');
  G.shots = []; G.marks = [];
  const hivePct = G.hive.hp / G.hive.maxHp;
  const bonus = Math.round((G.level * 100 + Math.round(hivePct * 100) * G.level * 2) * D().score);
  G.lastBonus = bonus;
  G.score += bonus;
  if (G.level >= 3 && G.lvl.hiveDmg <= 0) unlock('clean');
  if (hivePct < 0.1) unlock('thread');
  flashScreen(0.18, '255,240,170');
  Sound.play('clear');
  if (G.pickups.some((p) => p.kind === 'honey')) Sound.play('honeyRain'); // הדבש שנשאר על הקרקע עף אל הדבורה
  showBanner('Level complete! 🎉', 'Bonus: ' + fmt(bonus), 1.7);
}

function afterClear() {
  // לוקחים את כל הדבש שנשאר על הרצפה
  let left = 0;
  G.pickups.forEach((p) => { if (p.kind === 'honey') left++; });
  if (left) collectHoney(left);
  G.pickups = [];
  finishLevelStars();
  if (G.seenDirty) { G.seenDirty = false; saveProfile(); }
  if (G.level === MAX_LEVEL && !G.endless) { G.beat = true; endGame(true); return; }
  // תיקון אוטומטי לכוורת בין שלבים – גדול יותר אחרי קרב בוס
  G.lastRepair = (G.plan.boss ? 0.25 : 0.1) * (DIFFS[G.diff].repair || 1);
  G.hive.hp = Math.min(G.hive.maxHp, G.hive.hp + G.hive.maxHp * G.lastRepair);
  G.player.hp = Math.min(G.stats.maxHp, G.player.hp + G.stats.maxHp * 0.2);
  openUpgrade();
}

function gameOver(by) {
  if (state !== 'playing') return;
  G.deathBy = by;
  G.deathReason = by === 'hive' ? 'The hive was destroyed' : 'The bee took too many hits';
  setState('dying');
  addShake(18);
  vibrate(200);
  slowMo = 0;
  const t = by === 'hive' ? G.hive : G.player;
  burst(t.x, t.y, 60, '#ffb703', 260);
  burst(t.x, t.y, 30, '#fff3b0', 320, 'spark');
  for (let i = 0; i < 3; i++) G.rings.push({ x: t.x, y: t.y, r: 10, max: 100 + i * 60, life: 0.4 + i * 0.15, t: 0, color: '255,190,60' });
  // הכוורת מתפרקת בשרשרת פיצוצים; הדבורה – בהבזק אחד
  if (by === 'hive') {
    for (let i = 0; i < 6; i++) G.timers.push({ t: 0.1 + i * 0.16, kind: 'boom', x: t.x + rand(-40, 40), y: t.y + rand(-40, 40), r: rand(45, 75) });
    G.timers.push({ t: 1.15, kind: 'bigboom', x: t.x, y: t.y, r: 130 });
  }
  addHitStop(0.12); flashScreen(0.4, by === 'hive' ? '255,200,120' : '255,255,255');
  hideBossBar();
}

function endGame(won) {
  setState('over');
  hideBossBar();
  clearRun();
  // ג׳לי מלכות וסטטיסטיקה – רק מה שעוד לא שולם בריצה הזאת (מצב אינסופי ממשיך את אותה ריצה)
  const cleared = won ? G.level : G.level - 1;
  const totalJelly = Math.round((cleared * 3 + G.bossKills * 10 + Math.floor(G.kills / 20) + (G.beat ? 25 : 0)) * DIFFS[G.diff].jelly);
  const jelly = Math.max(0, totalJelly - G.paid.jelly);
  G.paid.jelly += jelly;
  profile.jelly += jelly; profile.jellyTotal += jelly;
  const st = profile.stats;
  st.kills += Math.max(0, G.kills - G.paid.kills); G.paid.kills = G.kills;
  st.honey += Math.max(0, G.honeyTotal - G.paid.honey); G.paid.honey = G.honeyTotal;
  st.time += Math.max(0, G.time - G.paid.time); G.paid.time = G.time;
  st.bestLevel = Math.max(st.bestLevel, cleared);
  st.bestCombo = Math.max(st.bestCombo, G.maxCombo);
  st.bestScore = Math.max(st.bestScore, G.score);
  // שיא אישי לכל רמת קושי: ניקוד, שלב, והניצחון המהיר ביותר
  const pb = bestFor(G.diff);
  G.record = { score: G.score > pb.score && pb.score > 0, prevScore: pb.score, time: false, prevTime: pb.time };
  if (G.score > pb.score) pb.score = G.score;
  pb.level = Math.max(pb.level, cleared);
  const firstWin = won && !G.endless && st.wins === 0;
  if (won && !G.endless) {
    st.wins++;
    if (!pb.time || G.time < pb.time) { G.record.time = pb.time > 0; pb.time = Math.round(G.time); }
    if (G.diff === 'nightmare') st.nmWins++;
  }
  saveProfile();
  if (won && !G.endless) {
    if (G.diff === 'hard' || G.diff === 'nightmare') unlock('hard');
    if (G.diff === 'nightmare') unlock('nightmare');
    if (G.time < 20 * 60) unlock('speedrun');
    if (firstWin) toast('💀', 'Nightmare unlocked!', 'A new difficulty waits on the main menu.');
  }
  if (st.kills >= 1000) unlock('kills1000');
  G.won = won || G.beat;
  G.saved = false;
  showGameOver(won, jelly);
}

// אפשר להשהות בכל רגע של המשחק: באמצע קרב, בזמן סיום שלב וגם ברגע הנפילה
function pauseGame() {
  if (state !== 'playing' && state !== 'clear' && state !== 'dying') return;
  pausedFrom = { state, timer: stateTimer };
  setState('paused');
  Sound.play('pause');
  keys.clear();
  showScreen('pause');
}
function resumeGame() {
  if (state !== 'paused') return;
  hideScreens();
  const from = pausedFrom || { state: 'playing', timer: 0 };
  pausedFrom = null;
  state = from.state; stateTimer = from.timer;
  onStateChange(state);
  resumeEase = 0.5; // חוזרים בהדרגה, כדי שלא להיפגע בשבריר השנייה הראשון
  Sound.play('resume');
  lastTime = performance.now();
}
function toMenu() {
  closeVictory();
  G = null;
  slowMo = 0; hitStop = 0; screenFlash = 0; camPunch = 0; shake = 0; pausedFrom = null; resumeEase = 0;
  setState('menu');
  hideBossBar();
  $('banner').classList.add('hidden');
  setTheme('meadow');
  showScreen('menu');
}

// ---------------- חנות ושדרוגים (הלוגיקה; התצוגה ב-ui.js) ----------------
const HIVE_COST = 10, BEE_COST = 8;
const shopCost = (base) => Math.max(1, Math.round(base * G.stats.shopMul));
const rerollCost = () => (G.freeRerollsLeft > 0 ? 0 : shopCost(4 + 2 * G.rerolls));

function buyRepair(which) {
  const cost = shopCost(which === 'hive' ? HIVE_COST : BEE_COST);
  const full = which === 'hive' ? G.hive.hp >= G.hive.maxHp : G.player.hp >= G.stats.maxHp;
  if (G.honey < cost || full) { Sound.play('denied'); return false; }
  G.honey -= cost;
  if (which === 'hive') G.hive.hp = Math.min(G.hive.maxHp, G.hive.hp + 50);
  else G.player.hp = Math.min(G.stats.maxHp, G.player.hp + 40);
  Sound.play(which === 'hive' ? 'repair' : 'healBuy');
  return true;
}
// חיזוק קבוע (עד סוף הריצה) שנקנה בדבש – המחיר עולה בכל קנייה. נותן לדבש שנערם שימוש אמיתי
const FORT = { hive: { base: 30, step: 15, gain: 40 }, bee: { base: 25, step: 15, gain: 20 } };
const fortCost = (which) => shopCost(FORT[which].base + FORT[which].step * (G.fort[which] || 0));
function buyFortify(which) {
  const cost = fortCost(which);
  if (G.honey < cost) { Sound.play('denied'); return false; }
  G.honey -= cost;
  G.fort[which] = (G.fort[which] || 0) + 1;
  if (which === 'hive') { G.hive.maxHp += FORT.hive.gain; G.hive.hp += FORT.hive.gain; }
  else { G.stats.maxHp += FORT.bee.gain; G.player.hp += FORT.bee.gain; }
  Sound.play('fortify');
  return true;
}
function rerollCards() {
  const cost = rerollCost();
  if (G.honey < cost) { Sound.play('denied'); return false; }
  G.honey -= cost;
  if (G.freeRerollsLeft > 0) G.freeRerollsLeft--; else G.rerolls++;
  G.offer = rollUpgrades(G.taken, 3, G.offerBoss);
  Sound.play('reroll');
  return true;
}
function chooseUpgrade(u) {
  if (state !== 'upgrade') return;
  u.apply(G.stats, G);
  G.taken[u.id] = (G.taken[u.id] || 0) + 1;
  G.player.hp = Math.min(G.player.hp, G.stats.maxHp);
  if (UPGRADE_BY_ID[u.id] && !profile.tried[u.id]) {
    profile.tried[u.id] = 1; saveProfile();
    if (Object.keys(profile.tried).length >= 30) unlock('collector');
  }
  if (u.rarity === 'l') { unlock('legend'); Sound.play('legend'); } else Sound.play('upgrade');
  hideScreens();
  startLevel(G.level + 1);
}
