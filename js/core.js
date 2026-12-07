/* Hive Keeper – core: כלים, אחסון עם גרסאות והעברה, הגדרות, פרופיל שמור, רמות קושי, שיאים */
'use strict';

const GAME_VERSION = '3.0';
// גרסת מבנה השמירה. כשהמבנה משתנה מעלים את המספר ומוסיפים צעד ב-migrateStorage – אף פעם לא מוחקים שמירה ישנה
const SAVE_VERSION = 4;

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const TAU = Math.PI * 2;
const MAX_LEVEL = 20;
const OLD_MAX_LEVEL = 10; // אורך המסע בגרסאות 1–2 (לקריאת שמירות ושיאים ישנים)
// הפרש זווית מנורמל לטווח ‎-π..π
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const hash = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const fmtTime = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const isTouch = () => { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } };
// מסירים איברים "מתים" ממערך במקום, בלי ליצור מערך חדש בכל פריים (פחות עבודה לאספן הזבל בטלפונים חלשים)
function compact(arr, alive) {
  let j = 0;
  for (let i = 0; i < arr.length; i++) { const o = arr[i]; if (alive(o)) arr[j++] = o; }
  arr.length = j;
  return arr;
}

// ---------------- אחסון בדפדפן (בטוח גם אם חסום) ----------------
const store = {
  raw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  get(k, d) {
    let v = null;
    try { v = localStorage.getItem(k); } catch (e) { return d; }
    if (v == null) return d;
    try { return JSON.parse(v); } catch (e) {
      // נתון פגום: שומרים עותק בצד במקום לדרוס אותו בשקט
      try { if (localStorage.getItem(k + '.corrupt') == null) localStorage.setItem(k + '.corrupt', v); } catch (e2) { /* ignore */ }
      return d;
    }
  },
  set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; /* מצב פרטי וכו' */ }
  },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};
const SCORES_KEY = 'hiveKeeper.scores';
const MUTE_KEY = 'hiveKeeper.muted';
const NAME_KEY = 'hiveKeeper.name';
const DIFF_KEY = 'hiveKeeper.diff';
const STORY_KEY = 'hiveKeeper.storySeen';
const SAVE_KEY = 'hiveKeeper.run';
const SETTINGS_KEY = 'hiveKeeper.settings';
const PROFILE_KEY = 'hiveKeeper.profile';
const TUT_KEY = 'hiveKeeper.tutorialDone';
const META_KEY = 'hiveKeeper.meta';     // גרסת השמירה
const BACKUP_KEY = 'hiveKeeper.backup'; // גיבוי אוטומטי שנעשה לפני העברת שמירה מגרסה ישנה
// כל מה שהמשחק שומר (לגיבוי, לייצוא ולאיפוס)
const DATA_KEYS = [SCORES_KEY, MUTE_KEY, NAME_KEY, DIFF_KEY, STORY_KEY, SAVE_KEY, SETTINGS_KEY, PROFILE_KEY, TUT_KEY];

// ---------------- העברת שמירות בין גרסאות ----------------
// המפתחות נשארים זהים בין גרסאות; נתונים שלא מוכרים לגרסה הנוכחית נשמרים כמו שהם ולא נמחקים.
// גרסאות 1–2 לא שמרו מספר גרסה, ולכן "יש נתונים אבל אין meta" = שמירה ישנה.
function migrateStorage() {
  const meta = store.get(META_KEY, null);
  const hasData = DATA_KEYS.some((k) => store.raw(k) != null);
  const from = meta && typeof meta.v === 'number' ? meta.v : hasData ? 2 : 0;
  if (from > SAVE_VERSION) return { from, to: from, newer: true }; // נכתב בגרסה חדשה יותר – לא נוגעים
  if (from && from < SAVE_VERSION) {
    // גיבוי של הכול, בדיוק כפי שהיה, לפני שמשנים משהו
    if (store.raw(BACKUP_KEY) == null) {
      const data = {};
      for (const k of DATA_KEYS) { const r = store.raw(k); if (r != null) data[k] = r; }
      store.set(BACKUP_KEY, { from, date: new Date().toISOString(), data });
    }
    if (from < 3) {
      // v3: המסע התארך מ-10 ל-15 שלבים. ריצה אינסופית שמורה (שלב 11 ומעלה) זזה בהתאם כדי להישאר במצב האינסופי
      const run = store.get(SAVE_KEY, null);
      if (run && typeof run === 'object' && !(run.v >= 3)) {
        if (run.endless && run.level > OLD_MAX_LEVEL) run.level += 15 - OLD_MAX_LEVEL;
        run.v = 3;
        store.set(SAVE_KEY, run);
      }
    }
    if (from < 4) {
      // v4: המסע התארך מ-15 ל-20 שלבים והקיסר עבר משלב 15 לשלב 20. ריצה אינסופית זזה, והכוכבים והזמן של שלב הקיסר עוברים איתו
      const run = store.get(SAVE_KEY, null);
      if (run && typeof run === 'object' && !(run.v >= 4)) {
        if (run.endless && run.level > 15) run.level += MAX_LEVEL - 15;
        run.v = 4;
        store.set(SAVE_KEY, run);
      }
      const p = store.get(PROFILE_KEY, null);
      if (p && typeof p === 'object') {
        for (const k of ['stars', 'lvlTime']) {
          const m = p[k];
          if (m && typeof m === 'object' && m[15] != null && m[MAX_LEVEL] == null) { m[MAX_LEVEL] = m[15]; delete m[15]; }
        }
        store.set(PROFILE_KEY, p);
      }
    }
  }
  if (!meta || meta.v !== SAVE_VERSION) {
    store.set(META_KEY, { v: SAVE_VERSION, game: GAME_VERSION, since: (meta && meta.since) || new Date().toISOString().slice(0, 10), from });
  }
  return { from, to: SAVE_VERSION };
}
const migration = migrateStorage();

// ---------------- ייצוא וייבוא של כל השמירה (קוד טקסט שאפשר להעתיק למקום בטוח או למכשיר אחר) ----------------
const EXPORT_PREFIX = 'HIVE3.';
function exportSave() {
  const data = {};
  for (const k of DATA_KEYS) { const r = store.raw(k); if (r != null) data[k] = r; }
  const json = JSON.stringify({ app: 'hiveKeeper', v: SAVE_VERSION, game: GAME_VERSION, date: new Date().toISOString(), data });
  return EXPORT_PREFIX + btoa(unescape(encodeURIComponent(json)));
}
// מחזיר null כשהצליח, או הודעת שגיאה. אחרי הצלחה צריך לטעון את הדף מחדש
function importSave(text) {
  let obj = null;
  try {
    const t = String(text || '').trim().replace(/\s+/g, '');
    if (!t.startsWith(EXPORT_PREFIX)) return 'This does not look like a Hive Keeper save code.';
    obj = JSON.parse(decodeURIComponent(escape(atob(t.slice(EXPORT_PREFIX.length)))));
  } catch (e) { return 'The save code is damaged or incomplete.'; }
  if (!obj || obj.app !== 'hiveKeeper' || !obj.data || typeof obj.data !== 'object') return 'The save code is damaged or incomplete.';
  if (obj.v > SAVE_VERSION) return 'This save code comes from a newer version of the game.';
  const clean = {};
  for (const k of DATA_KEYS) {
    const v = obj.data[k];
    if (typeof v !== 'string') continue;
    try { JSON.parse(v); } catch (e) { return 'The save code is damaged or incomplete.'; }
    clean[k] = v;
  }
  if (!Object.keys(clean).length) return 'The save code is empty.';
  try {
    for (const k of DATA_KEYS) { if (clean[k] != null) localStorage.setItem(k, clean[k]); else localStorage.removeItem(k); }
    // גרסת השמירה של הקוד המיובא – ההעברה תרוץ בטעינה הבאה אם צריך
    if (typeof obj.v === 'number') store.set(META_KEY, { v: obj.v, game: GAME_VERSION, since: new Date().toISOString().slice(0, 10), from: obj.v });
    else localStorage.removeItem(META_KEY);
  } catch (e) { return 'This browser refused to store the save (private mode?).'; }
  return null;
}

// ---------------- הגדרות ----------------
const SETTINGS_DEFAULT = { music: 0.7, sfx: 0.85, shake: true, vibrate: true, numbers: true, lefty: false, quality: 'auto', flash: true, fps: false, turn: 'auto',
  lang: /^(he|iw)/i.test(navigator.language || '') ? 'he' : 'en' };
const settings = Object.assign({}, SETTINGS_DEFAULT);
{
  const s = store.get(SETTINGS_KEY, null);
  if (s && typeof s === 'object') {
    for (const k in SETTINGS_DEFAULT) if (typeof s[k] === typeof SETTINGS_DEFAULT[k]) settings[k] = s[k];
  }
  settings.music = clamp(settings.music, 0, 1);
  settings.sfx = clamp(settings.sfx, 0, 1);
  if (!['auto', 'high', 'low'].includes(settings.quality)) settings.quality = 'auto';
  if (!['auto', 'portrait', 'landscape'].includes(settings.turn)) settings.turn = 'auto';
  if (!['en', 'he'].includes(settings.lang)) settings.lang = SETTINGS_DEFAULT.lang;
}
function saveSettings() { store.set(SETTINGS_KEY, settings); }
function vibrate(ms) {
  if (!settings.vibrate) return;
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* לא נתמך */ }
}

// ---------------- פרופיל קבוע: ג׳לי מלכות, שדרוגי קבע, הישגים, כוכבים, שיאים אישיים, סטטיסטיקה ----------------
function defaultProfile() {
  return {
    v: SAVE_VERSION, jelly: 0, jellyTotal: 0, perks: {}, ach: {}, seen: {},
    stars: {},    // שלב -> מספר הכוכבים הטוב ביותר (1..3)
    lvlTime: {},  // שלב -> זמן הניקוי הקצר ביותר (שניות)
    best: {},     // רמת קושי -> { score, level, time (הניצחון המהיר ביותר) }
    tried: {},    // שדרוגים שנבחרו אי פעם
    starGifts: 0, // כמה פרסי כוכבים כבר חולקו
    stats: { runs: 0, wins: 0, kills: 0, bosses: 0, honey: 0, time: 0, bestLevel: 0, bestCombo: 0, bestScore: 0, missions: 0, nmWins: 0, dugOut: 0, mineKills: 0 },
  };
}
function loadProfile() {
  const d = defaultProfile();
  const p = store.get(PROFILE_KEY, null);
  if (!p || typeof p !== 'object') return d;
  // שדות שהגרסה הזאת לא מכירה (מגרסה עתידית) נשמרים כמו שהם
  for (const k in p) if (!(k in d)) d[k] = p[k];
  d.jelly = Math.max(0, Math.floor(Number(p.jelly) || 0));
  d.jellyTotal = Math.max(d.jelly, Math.floor(Number(p.jellyTotal) || 0));
  for (const k of ['perks', 'ach', 'seen', 'stars', 'lvlTime', 'best', 'tried']) if (p[k] && typeof p[k] === 'object' && !Array.isArray(p[k])) d[k] = p[k];
  d.starGifts = Math.max(0, Math.floor(Number(p.starGifts) || 0));
  if (p.stats && typeof p.stats === 'object') {
    for (const k in p.stats) if (!(k in d.stats)) d.stats[k] = p.stats[k];
    for (const k in defaultProfile().stats) d.stats[k] = Math.max(0, Number(p.stats[k]) || 0);
  }
  return d;
}
let profile = loadProfile();
function saveProfile() { profile.v = SAVE_VERSION; store.set(PROFILE_KEY, profile); }
const totalStars = () => { let n = 0; for (let i = 1; i <= MAX_LEVEL; i++) n += clamp(Math.floor(Number(profile.stars[i]) || 0), 0, 3); return n; };

// ---------------- רמות קושי: חיי אויבים, נזק, קצב הופעה ומכפיל ניקוד ----------------
// nightmare נפתח רק אחרי ניצחון ראשון: צרעות עילית כבר משלב 4, פחות לבבות ופחות תיקון בין שלבים
const DIFFS = {
  easy:      { name: 'Easy',      hp: 0.7,  dmg: 0.5,  spawn: 1.3,  score: 0.75, jelly: 0.7, note: 'Weaker wasps that arrive more slowly. Score ×0.75' },
  normal:    { name: 'Normal',    hp: 1,    dmg: 1,    spawn: 1,    score: 1,    jelly: 1,   note: 'The way the journey is meant to be played.' },
  hard:      { name: 'Hard',      hp: 1.25, dmg: 1.3,  spawn: 0.82, score: 1.5,  jelly: 1.5, note: 'Tougher, angrier wasps that arrive faster. Score ×1.5' },
  nightmare: { name: 'Nightmare', hp: 1.38, dmg: 1.5,  spawn: 0.76, score: 2.2,  jelly: 2.2, locked: true, elite: 0.05, hearts: 0.6, repair: 0.5,
               note: 'For veterans with Hive Lab boosts: elite wasps from level 4, fewer hearts, half the repairs. Score ×2.2' },
};
const nightmareUnlocked = () => profile.stats.wins > 0;
let diffKey = store.get(DIFF_KEY, 'normal');
if (!DIFFS[diffKey] || (DIFFS[diffKey].locked && !nightmareUnlocked())) diffKey = 'normal';
const D = () => DIFFS[diffKey];

// ---------------- טבלת שיאים ----------------
function getScores() {
  const s = store.get(SCORES_KEY, []);
  return Array.isArray(s) ? s.filter((r) => r && typeof r.score === 'number') : [];
}
function qualifies(score) {
  if (score <= 0) return false;
  const s = getScores();
  return s.length < 10 || score > s[s.length - 1].score;
}
function addScore(entry) {
  const s = getScores();
  s.push(entry);
  s.sort((a, b) => b.score - a.score);
  const top = s.slice(0, 10);
  store.set(SCORES_KEY, top);
  return top;
}
