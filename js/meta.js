/* Honeyshield – meta: משימות, כוכבים לכל שלב ושיאים אישיים */
'use strict';

// למסע בלבד: במצב האינסופי אין משימות וכוכבים
const missionFor = (n) => (G && !G.endless && n <= MAX_LEVEL ? MISSIONS[n] || null : null);

// מצב המשימה של השלב הנוכחי. final = השלב הסתיים (משימות "אל תיכשל" מצליחות רק בסוף)
function missionState(final) {
  const m = G.mission, L = G.lvl;
  if (!m) return null;
  let done = false, failed = false, prog = '';
  const count = (v) => { prog = `${Math.min(m.n, Math.floor(v))}/${m.n}`; done = v >= m.n; };
  switch (m.kind) {
    case 'honey': count(L.honey); break;
    case 'combo': count(L.maxCombo); break;
    case 'bombs': count(L.bombs); break;
    case 'pulse': count(L.pulseBest); break;
    case 'shield': count(L.shieldBreaks); break;
    case 'dugout': count(L.dugOut); break;
    case 'elite': count(L.elites); break;
    case 'stagger': done = L.staggers >= m.n; break;
    case 'hits': prog = `${L.beeHits} hit${L.beeHits === 1 ? '' : 's'}`; failed = L.beeHits > m.n; done = !!final && !failed; break;
    case 'thief': failed = L.thiefEscaped > 0; done = !!final && !failed; break;
    case 'cracks': prog = `${L.cracks}/${m.n}`; failed = L.cracks > m.n; done = !!final && !failed; break;
    case 'erupt': failed = L.eruptHits > 0; done = !!final && !failed; break;
    case 'chill': failed = L.chills > 0; done = !!final && !failed; break;
    case 'pods': count(L.pods); break;
    case 'time': { const left = Math.max(0, Math.ceil(m.n - L.time)); prog = left > 0 ? fmtTime(left) + ' left' : ''; failed = L.time > m.n; done = !!final && !failed; break; }
    case 'hive': prog = `${Math.round(clamp(G.hive.hp / G.hive.maxHp, 0, 1) * 100)}%`; failed = L.minHive < m.n / 100; done = !!final && !failed; break;
  }
  return { done, failed, prog };
}

// נקראת בכל פריים בזמן המשחק: מעדכנת את תווית המשימה ומודיעה כשהמשימה הושלמה או נכשלה
function checkMission() {
  const ms = missionState(false);
  if (!ms) return;
  const was = G.missionShown;
  if (was && was.done === ms.done && was.failed === ms.failed && was.prog === ms.prog) return;
  const first = !was;
  G.missionShown = ms;
  if (!first && ms.done && !was.done) {
    addFloater(G.player.x, G.player.y - 44, '⭐ Mission complete!', '#ffe14d', 22);
    burst(G.player.x, G.player.y, 14, '#ffe14d', 190, 'star');
    Sound.play('missionDone');
    G.missionNote = 3;
  } else if (!first && ms.failed && !was.failed) {
    Sound.play('missionFail');
    G.missionNote = 3;
  }
  renderMission();
}

// כוכבי השלב: 1 על ניקוי השלב, 1 על כוורת מוגנת, 1 על המשימה. הטוב ביותר נשמר בפרופיל
function finishLevelStars() {
  G.lastStars = null;
  if (G.endless || G.level > MAX_LEVEL || G.tut) return;
  const L = G.lvl, n = G.level;
  const ms = missionState(true);
  const safe = L.hiveDmg < G.hive.maxHp * SAFE_HIVE_FRAC;
  const mission = !!(ms && ms.done);
  const stars = 1 + (safe ? 1 : 0) + (mission ? 1 : 0);
  const prev = clamp(Math.floor(Number(profile.stars[n]) || 0), 0, 3);
  const gained = Math.max(0, stars - prev);
  if (stars > prev) profile.stars[n] = stars;
  G.runStars[n] = stars;
  const time = Math.round(L.time * 10) / 10;
  const prevT = Number(profile.lvlTime[n]) || 0;
  if (!prevT || time < prevT) profile.lvlTime[n] = time;
  if (mission) profile.stats.missions++;
  // כל כוכב חדש שווה ג׳לי מלכות
  if (gained) { profile.jelly += gained * STAR_JELLY; profile.jellyTotal += gained * STAR_JELLY; }
  saveProfile();
  G.lastStars = { stars, safe, mission, gained, prev, time, fastest: prevT > 0 && time < prevT, text: G.mission ? G.mission.text : '' };
  const tot = totalStars();
  if (tot >= 15) unlock('stars15');
  if (tot >= 30) unlock('stars30');
  if (tot >= MAX_LEVEL * 3) unlock('stars45');
  if (stars === 3 && G.plan.boss) unlock('perfect');
  if (profile.stats.missions >= 10) unlock('mission10');
}
const STAR_JELLY = 2;
const runStarTotal = () => { let n = 0; for (const k in G.runStars) n += Number(G.runStars[k]) || 0; return n; };
