/* Hive Keeper – ui: קלט, מסכים, HUD, חנות, הגדרות */
'use strict';

// ---------------- קלט ----------------
const keys = new Set();
const joy = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0, mouse: false };

window.addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') {
    if (e.key === 'Enter' && (e.target.id === 'goName' || e.target.id === 'vName')) saveScoreFromInput();
    return;
  }
  if (modalOpen()) { // דיאלוג פתוח: Esc מבטל, Enter מאשר
    if (e.code === 'Escape') closeModal(false);
    else if (e.code === 'Enter' && !e.shiftKey) { e.preventDefault(); closeModal(true); }
    return;
  }
  if (!$('splash').classList.contains('hidden')) { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); leaveSplash(); } return; }
  keys.add(e.code);
  if (state === 'playing' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (state === 'playing') {
    if (e.code === 'Space') firePulse();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') doDash();
  }
  if (state === 'upgrade') {
    const i = ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].indexOf(e.code);
    if (i >= 0) { const c = $('cards').children[i % 3]; if (c) c.click(); }
    if (e.code === 'KeyR') $('btnReroll').click();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (state === 'playing' || state === 'clear' || state === 'dying') pauseGame();
    else if (state === 'paused' && !$('pause').classList.contains('hidden')) resumeGame();
    else if (e.code === 'Escape' && !$('settings').classList.contains('hidden')) closeSettings();
    else if (e.code === 'Escape' && state === 'menu') showScreen('menu');
  }
  if (e.code === 'KeyM') Sound.setMuted(!Sound.muted);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); joy.active = false; pauseGame(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pauseGame(); Sound.suspend(); }
  else if (Sound.ctx) Sound.init();
});

canvas.addEventListener('pointerdown', (e) => {
  Sound.init();
  if (state !== 'playing') return;
  e.preventDefault();
  if (joy.active) return; // אצבע אחת שולטת בתנועה; השנייה חופשית לכפתורים
  joy.active = true; joy.id = e.pointerId;
  joy.mouse = e.pointerType === 'mouse';
  joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (!joy.active || e.pointerId !== joy.id) return;
  joy.x = e.clientX; joy.y = e.clientY;
  if (!joy.mouse) {
    // הג׳ויסטיק "נגרר" אחרי האצבע, כך שתמיד קל לשנות כיוון
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy), max = 70;
    if (d > max) { joy.ox += (dx / d) * (d - max); joy.oy += (dy / d) * (d - max); }
  }
});
const endPointer = (e) => { if (e.pointerId === joy.id) joy.active = false; };
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('pointerdown', () => Sound.init(), { passive: true });
// בלי גלילה/זום בטעות בזמן משחק
document.addEventListener('touchmove', (e) => { if (state === 'playing') e.preventDefault(); }, { passive: false });

function inputVector() {
  let x = 0, y = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
  if (x || y) { const l = Math.hypot(x, y); return { x: x / l, y: y / l }; }
  if (joy.active) {
    if (joy.mouse) {
      // עכבר: הדבורה עפה לכיוון הסמן
      const tx = joy.x / scale, ty = joy.y / scale;
      const dx = tx - G.player.x, dy = ty - G.player.y;
      const d = Math.hypot(dx, dy);
      if (d < 6) return { x: 0, y: 0 };
      const m = Math.min(1, d / 40);
      return { x: (dx / d) * m, y: (dy / d) * m };
    }
    // מגע: ג׳ויסטיק וירטואלי
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy;
    const d = Math.hypot(dx, dy);
    if (d < 5) return { x: 0, y: 0 };
    const m = Math.min(1, d / 50);
    return { x: (dx / d) * m, y: (dy / d) * m };
  }
  return { x: 0, y: 0 };
}

// ---------------- מסכים ----------------
const SCREENS = ['splash', 'menu', 'journey', 'howto', 'guide', 'lab', 'awards', 'settings', 'scores', 'upgrade', 'pause', 'gameover', 'story', 'victory'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function showScreen(id) {
  if (id !== 'victory') closeVictory();
  SCREENS.forEach((s) => $(s).classList.toggle('hidden', s !== id));
  const el = $(id);
  el.scrollTop = 0;
  const panel = el.querySelector('.panel');
  if (panel) panel.scrollTop = 0;
  if (id === 'menu') refreshMenu();
  else if (id === 'journey') renderJourney();
  else if (id === 'pause') renderPauseInfo();
  else if (id === 'guide') renderGuide();
  else if (id === 'lab') renderLab();
  else if (id === 'awards') renderAwards();
  else if (id === 'settings') syncSettings();
  else if (id === 'scores') renderScores($('scoresTable'), null);
  if (['journey', 'howto', 'guide', 'lab', 'awards', 'settings', 'scores', 'story'].includes(id)) Sound.play('screen');
}
function hideScreens() {
  closeVictory();
  SCREENS.forEach((s) => $(s).classList.add('hidden'));
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
function refreshMenu() {
  const s = getScores();
  const sv = loadRun();
  $('btnContinue').classList.toggle('hidden', !sv);
  if (sv) $('btnContinue').textContent = `▶ Continue (level ${sv.level}, ${DIFFS[sv.diff].name})`;
  $('btnStart').textContent = sv ? 'New game' : 'Start game';
  $('btnStart').classList.toggle('primary', !sv);
  // שיא אישי ברמת הקושי שנבחרה (ואם אין – הטוב ביותר בטבלה)
  const best = $('menuBest');
  const pb = bestFor(diffKey).score || 0;
  best.classList.toggle('hidden', !pb && !s.length);
  if (pb) best.textContent = `🏅 Your best on ${DIFFS[diffKey].name}: ${fmt(pb)}`;
  else if (s.length) best.textContent = `🏆 Top score: ${fmt(s[0].score)} (${s[0].name})`;
  $('menuStars').textContent = `⭐ ${totalStars()}/${MAX_LEVEL * 3}`;
  $('menuJelly').textContent = `👑 ${fmt(profile.jelly)} royal jelly`;
  updateDiffButtons();
}

// ---------------- מעבר בין מסכים: כתם דבש שנסגר על המסך ונפתח ----------------
let wipeBusy = false;
const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function wipe(fn) {
  const el = $('wipe');
  if (wipeBusy || timeScale > 1 || window.__instant || reducedMotion()) { fn(); return; }
  wipeBusy = true;
  el.className = 'in';
  Sound.play('wipe');
  setTimeout(() => {
    try { fn(); } finally {
      el.className = 'out';
      setTimeout(() => { el.className = ''; wipeBusy = false; }, 440);
    }
  }, 300);
}

// ---------------- מסך הפתיחה ----------------
function buildTitle() {
  const logo = $('titleLogo');
  let i = 0;
  logo.innerHTML = (HEB ? ['שומרת', 'הכוורת'] : ['HIVE', 'KEEPER']).map((w) => `<span class="tw">${w.split('').map((ch) => `<i style="animation-delay:${(0.25 + (i++) * 0.07).toFixed(2)}s">${ch}</i>`).join('')}</span>`).join('');
  $('titleFoot').textContent = `v${GAME_VERSION} · ${MAX_LEVEL} levels · ${BOSS_ORDER.length} bosses · ${UPGRADES.length} upgrades`;
  $('btnSplash').textContent = isTouch() ? 'Tap to play' : 'Play';
}
function leaveSplash() {
  if ($('splash').classList.contains('hidden')) return;
  Sound.init();
  Sound.play('start');
  wipe(() => showScreen('menu'));
}

// ---------------- דיאלוג קטן (במקום חלונות הדפדפן) ----------------
let modalCb = null;
const modalOpen = () => !$('modal').classList.contains('hidden');
// opts: { title, text, yes, no, danger, input (טקסט התחלתי לתיבה), readonly, note }
function openModal(opts, cb) {
  $('modalTitle').textContent = opts.title || '';
  $('modalText').textContent = opts.text || '';
  const inp = $('modalInput');
  inp.classList.toggle('hidden', opts.input == null);
  inp.value = opts.input || '';
  inp.readOnly = !!opts.readonly;
  inp.placeholder = opts.placeholder || '';
  const note = $('modalNote');
  note.classList.toggle('hidden', !opts.note);
  note.textContent = opts.note || '';
  $('modalYes').textContent = opts.yes || 'OK';
  $('modalYes').classList.toggle('danger', !!opts.danger);
  $('modalNo').textContent = opts.no || 'Cancel';
  $('modalNo').classList.toggle('hidden', opts.no === false);
  modalCb = cb || null;
  $('modal').classList.remove('hidden');
  keys.clear();
  if (opts.input != null && !opts.readonly && !isTouch()) setTimeout(() => inp.focus(), 30);
}
function closeModal(ok) {
  if (!modalOpen()) return;
  const cb = modalCb, val = $('modalInput').value;
  modalCb = null;
  $('modal').classList.add('hidden');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  Sound.play(ok ? 'click' : 'back');
  if (ok && cb) cb(val);
}
function askConfirm(title, text, yes, cb, danger) { openModal({ title, text, yes, danger }, cb); }


function renderScores(el, highlightId) {
  const s = getScores();
  if (!s.length) { el.innerHTML = '<div class="empty">No high scores yet. Be the first!</div>'; return; }
  const medals = ['🥇', '🥈', '🥉'];
  el.innerHTML = '<table class="scores"><thead><tr><th>#</th><th>Name</th><th>Score</th><th>Level</th><th>Mode</th></tr></thead><tbody>' +
    s.map((r, i) => `<tr class="${r.id === highlightId ? 'me' : ''}" title="${esc((r.date || '').split('-').reverse().join('/'))}"><td>${medals[i] || i + 1}</td><td>${esc(r.name)}</td><td class="num">${fmt(Number(r.score))}</td><td>${r.won ? '🏆' + (r.level > (r.v >= 3 ? MAX_LEVEL : OLD_MAX_LEVEL) ? ' ♾️' : '') : esc(r.level)}</td><td>${(DIFFS[r.diff] || DIFFS.normal).name}</td></tr>`).join('') +
    '</tbody></table>';
}

let bannerTimer = 0;
function showBanner(title, sub, secs, kicker) {
  $('bannerKicker').textContent = kicker || '';
  $('bannerTitle').textContent = title;
  $('bannerSub').textContent = sub || '';
  const b = $('banner');
  b.classList.remove('hidden', 'out');
  b.classList.toggle('boss', !!kicker && /Boss|Warning/.test(kicker));
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  bannerTimer = secs;
}

function toast(icon, title, text, ms) {
  const box = $('toasts');
  while (box.children.length >= 3) box.removeChild(box.firstChild);
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span class="t-ico">${icon}</span><div><b>${esc(title)}</b><span>${esc(text)}</span></div>`;
  box.appendChild(el);
  ms = ms || 3400;
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, ms + 600);
}

function updateDiffButtons() {
  document.querySelectorAll('[data-diff]').forEach((b) => b.classList.toggle('on', b.dataset.diff === diffKey));
  const nm = $('segNightmare'), open = nightmareUnlocked();
  nm.textContent = open ? '💀 Nightmare' : '🔒';
  nm.classList.toggle('locked', !open);
  nm.title = open ? 'Nightmare: elite wasps from level 4, fewer hearts, half the repairs' : 'Beat the game once to unlock Nightmare';
  nm.setAttribute('aria-label', open ? 'Nightmare' : 'Nightmare (locked – beat the game once)');
  $('diffNote').textContent = DIFFS[diffKey].note || '';
}
function updateMuteButtons() {
  document.querySelectorAll('.mute-btn').forEach((b) => {
    if (b.classList.contains('icon-btn')) b.textContent = Sound.muted ? '🔇' : '🔊';
    else b.textContent = Sound.muted ? '🔇 Sound: off' : '🔊 Sound: on';
  });
}

// ---------------- HUD ----------------
const hudCache = {};
function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
function setBar(id, frac, noLow) {
  const w = Math.round(clamp(frac, 0, 1) * 1000) / 10 + '%';
  if (hudCache[id] !== w) {
    hudCache[id] = w;
    const el = $(id);
    el.style.width = w;
    if (!noLow) el.classList.toggle('low', frac < 0.3);
    const g = $(id + 'G'); // פס "רפאים" שיורד לאט מאחור ומראה כמה ירד עכשיו
    if (g) g.style.width = w;
  }
}
// קפיצה קטנה של תווית כשהערך שלה עולה
const bumpAt = {};
function bump(id) {
  const now = performance.now();
  if (now - (bumpAt[id] || 0) < 160) return;
  bumpAt[id] = now;
  const el = $(id).parentNode;
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}
let hudScoreV = 0, fpsAcc = 0, fpsN = 0, fpsT = 0;
function setCd(key, el, frac) {
  const v = Math.round(clamp(frac, 0, 1) * 50) / 50;
  if (hudCache[key] === v) return;
  hudCache[key] = v;
  el.style.setProperty('--cd', v);
  el.classList.toggle('cooling', v > 0);
  el.classList.toggle('ready', v <= 0);
}
function updateHud() {
  if (!G) return;
  const P = G.player, S = G.stats;
  setText('hudLevel', G.tut ? '🎓' : String(G.level));
  setText('hudLevelMax', G.tut ? '' : G.endless ? ' ♾️' : '/' + MAX_LEVEL);
  // הניקוד "נספר" למעלה במקום לקפוץ
  if (G.score < hudScoreV || G.score - hudScoreV < 2) hudScoreV = G.score;
  else hudScoreV += Math.max(1, (G.score - hudScoreV) * 0.16);
  setText('hudScore', fmt(Math.floor(hudScoreV)));
  if (hudCache.honeyN != null && G.honey > hudCache.honeyN) bump('hudHoney');
  hudCache.honeyN = G.honey;
  setText('hudHoney', String(G.honey));
  setBar('barBee', P.hp / S.maxHp);
  setBar('barHive', G.hive.hp / G.hive.maxHp);
  setText('numBee', String(Math.ceil(P.hp)));
  setText('numHive', String(Math.ceil(G.hive.hp)));
  if (G.plan) {
    let left = G.enemies.length;
    for (const w of G.plan.waves) left += w.types.length;
    // בשלב בוס הפס מראה כמה מהבוס כבר ירד
    const prog = G.plan.boss ? (G.boss ? 1 - G.boss.hp / G.boss.maxHp : G.bossSpawned ? 1 : 0) : 1 - Math.min(1, left / Math.max(1, G.plan.total));
    setBar('barWave', prog, true);
  }
  if (G.boss) { setBar('barBoss', G.boss.hp / G.boss.maxHp, true); setText('bossState', bossStatus(G.boss)); }
  const combo = G.combo >= 3 ? `🔥 ${G.combo} · x${comboMult()}` : '';
  if (hudCache.combo !== combo) {
    hudCache.combo = combo; $('hudComboTxt').textContent = combo;
    const ce = $('hudCombo');
    ce.classList.toggle('hidden', !combo);
    if (combo) { ce.classList.remove('bump'); void ce.offsetWidth; ce.classList.add('bump'); }
  }
  updateMissionPill();
  if (combo) { const cw = Math.round(clamp(G.comboT / 2.6, 0, 1) * 20) * 5 + '%'; if (hudCache.comboBar !== cw) { hudCache.comboBar = cw; $('hudComboBar').style.width = cw; } }
  let bf = '';
  for (const k in POWER_INFO) if (G.buffs[k] > 0) bf += (bf ? '  ' : '') + POWER_INFO[k].icon + ' ' + Math.ceil(G.buffs[k]);
  if (G.slowT > 0) bf += (bf ? '  ' : '') + '⏳';
  if (hudCache.buffs !== bf) { hudCache.buffs = bf; const el = $('hudBuffs'); el.textContent = bf; el.classList.toggle('hidden', !bf); }
  setCd('dash', $('btnDash'), P.dashCd / S.dashCd);
  setCd('pulse', $('btnPulse'), P.pulseCd / S.pulseCd);
}
// תווית המשימה: בתחילת השלב הטקסט המלא, אחר כך רק סמל והתקדמות (כדי לא להסתיר את השדה)
function updateMissionPill() {
  const el = $('hudMission');
  const m = G && !G.tut ? G.mission : null;
  if (!m) { if (hudCache.mission !== '') { hudCache.mission = ''; el.classList.add('hidden'); } return; }
  const ms = G.missionShown || missionState(false);
  const full = G.lvl.time < 7 || G.missionNote > 0;
  let txt;
  if (ms.failed) txt = full ? '✖ ' + m.text : '✖ Mission';
  else if (ms.done) txt = full ? '⭐ ' + m.text + ' ✔' : '⭐ Mission ✔';
  else txt = full ? '🎯 ' + m.text + (ms.prog ? ' · ' + ms.prog : '') : '🎯 ' + (ms.prog || 'Mission');
  const key = txt + (ms.failed ? '|f' : ms.done ? '|d' : '');
  if (hudCache.mission === key) return;
  hudCache.mission = key;
  $('hudMissionTxt').textContent = txt;
  el.classList.remove('hidden');
  el.classList.toggle('done', ms.done);
  el.classList.toggle('failed', ms.failed);
}
function renderMission() { hudCache.mission = null; }
function renderPauseInfo() {
  const el = $('pauseMission');
  const m = G && !G.tut ? G.mission : null;
  el.classList.toggle('hidden', !m);
  if (!m) return;
  const ms = missionState(false);
  el.innerHTML = `<b>${ms.failed ? '✖' : ms.done ? '⭐' : '🎯'} Mission:</b> ${esc(m.text)}${ms.prog ? ' · ' + esc(ms.prog) : ''}${ms.failed ? ' <i>(failed)</i>' : ms.done ? ' <i>(done)</i>' : ''}`;
}
// מונה פריימים (הגדרות ← Show FPS)
function updateFps(ms) {
  if (!settings.fps) return;
  fpsAcc += ms; fpsN++; fpsT += ms;
  if (fpsT < 500) return;
  $('fps').textContent = `${Math.round(1000 / (fpsAcc / fpsN))} fps · ${['low', 'mid', 'high'][quality.tier]}`;
  fpsAcc = 0; fpsN = 0; fpsT = 0;
}
function measureHud() {
  const hud = $('hud');
  if (hud.classList.contains('hidden')) return;
  const r = $('hudBars').getBoundingClientRect();
  if (r.bottom > 0) { hudPx = Math.min(r.bottom + 6, window.innerHeight * 0.3); hudSafe = hudPx / scale; }
  // כרטיס ההדרכה יושב מיד מתחת ל-HUD
  $('tutorial').style.top = Math.round(hudPx + 4) + 'px';
}
function onResize() { measureHud(); }

function onStateChange(s) {
  const inGame = s === 'playing' || s === 'paused' || s === 'clear' || s === 'dying';
  $('hud').classList.toggle('hidden', !inGame);
  const showBtns = s === 'playing' || s === 'paused' || s === 'clear';
  $('btnPulse').classList.toggle('hidden', !showBtns);
  $('btnDash').classList.toggle('hidden', !showBtns);
  document.body.classList.toggle('playing', s === 'playing');
  if (s !== 'playing') joy.active = false;
  if (inGame) measureHud();
  const tut = !!(G && G.tut);
  $('tutorial').classList.toggle('hidden', !(tut && s === 'playing'));
  if (!tut) { $('btnPulse').classList.remove('hint'); $('btnDash').classList.remove('hint'); }
  $('pauseNote').textContent = tut ? 'This is the tutorial – you can skip it any time.' : 'Your run is saved from the start of this level.';
  $('btnRestart').classList.toggle('hidden', tut);
  if (!inGame) { hudCache.mission = null; $('hudMission').classList.add('hidden'); }
}

// ---------------- כרטיס ההדרכה ----------------
function renderTutorial() {
  if (!G || !G.tut) return;
  const T = G.tut, st = TUT_STEPS[T.step];
  if (!st) return;
  $('tutNo').textContent = `${T.step + 1}/${TUT_STEPS.length}`;
  $('tutTitle').textContent = st.title;
  $('tutText').textContent = st.text || (isTouch() ? st.touch : st.keys);
  $('tutDots').innerHTML = TUT_STEPS.map((x, i) => `<i class="${i < T.step ? 'done' : i === T.step ? 'on' : ''}"></i>`).join('');
  const card = $('tutorial').querySelector('.tut-card');
  card.classList.remove('ok');
  card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
  // מדגישים את הכפתור הרלוונטי
  $('btnPulse').classList.toggle('hint', st.id === 'pulse');
  $('btnDash').classList.toggle('hint', st.id === 'dash');
  $('tutorial').classList.toggle('hidden', state !== 'playing');
}
function tutorialStepDone() {
  $('tutorial').querySelector('.tut-card').classList.add('ok');
  $('btnPulse').classList.remove('hint');
  $('btnDash').classList.remove('hint');
}

function showBossBar(def) {
  $('bossName').textContent = def.name;
  $('bossNotch1').style.left = def.phases === 3 ? '34%' : '50%';
  $('bossNotch2').style.display = def.phases === 3 ? '' : 'none';
  $('bossNotch2').style.left = '67%';
  hudCache.barBoss = null; hudCache.bossState = null;
  $('bossState').textContent = '';
  // טיפ קצר איך להילחם בבוס – נעלם אחרי כמה שניות
  const hint = $('bossHint');
  hint.textContent = def.tip || '';
  hint.style.animation = 'none'; void hint.offsetWidth; hint.style.animation = '';
  $('bossBar').classList.remove('hidden');
}
function hideBossBar() { $('bossBar').classList.add('hidden'); }

// ---------------- מסך שדרוגים וחנות ----------------
function buildHtml() {
  const items = Object.keys(G.taken).filter((id) => UPGRADE_BY_ID[id] && G.taken[id] > 0)
    .sort((a, b) => 'lerc'.indexOf(UPGRADE_BY_ID[a].rarity) - 'lerc'.indexOf(UPGRADE_BY_ID[b].rarity));
  if (!items.length) return '';
  return '<div class="build-title">Your build</div>' + items.map((id) => {
    const u = UPGRADE_BY_ID[id];
    return `<span class="b-item rar-${u.rarity}" title="${esc(u.name + ' – ' + u.desc)}">${u.icon}${G.taken[id] > 1 ? `<b>×${G.taken[id]}</b>` : ''}</span>`;
  }).join('');
}
function openUpgrade() {
  setState('upgrade');
  G.offerBoss = !!(G.plan && G.plan.boss);
  G.offer = rollUpgrades(G.taken, 3, G.offerBoss);
  G.freeRerollsLeft = G.stats.freeRerolls || 0;
  $('upTitle').textContent = `Level ${G.level} complete! 🎉`;
  renderLevelStars($('upStars'));
  $('upInfo').innerHTML = `Level bonus: <b>${fmt(G.lastBonus || 0)}</b> · Score: <b>${fmt(G.score)}</b><br>Hive repaired +${Math.round((G.lastRepair || 0.1) * 100)}% · bee rested +20%` +
    (G.offerBoss ? '<br><b class="boss-reward">Boss defeated – rarer cards this round!</b>' : '');
  renderCards();
  refreshShop();
  $('upBuild').innerHTML = buildHtml();
  showScreen('upgrade');
}
// בחירת קלף: הקלף שנבחר קופץ קדימה והאחרים דוהים, ורק אז ממשיכים לשלב הבא
let pickBusy = false;
function pickCard(el, u) {
  if (state !== 'upgrade' || pickBusy) return;
  if (window.__instant || timeScale > 1 || reducedMotion()) { chooseUpgrade(u); return; }
  pickBusy = true;
  el.classList.add('picked');
  $('cards').classList.add('choosing');
  Sound.play('cardShow');
  setTimeout(() => { pickBusy = false; $('cards').classList.remove('choosing'); chooseUpgrade(u); }, 320);
}
// שלושת הכוכבים של השלב שהסתיים, עם הסבר קצר לכל אחד
function renderLevelStars(el) {
  const st = G.lastStars;
  el.classList.toggle('hidden', !st);
  if (!st) return;
  const row = (on, label) => `<div class="ls-item${on ? ' on' : ''}"><i>★</i><span>${esc(label)}</span></div>`;
  let extra = '';
  if (st.gained) extra += `<b class="ls-new">+${st.gained * STAR_JELLY} 👑 for ${st.gained} new star${st.gained > 1 ? 's' : ''}</b>`;
  if (st.fastest) extra += `<b class="ls-new">⚡ New fastest time: ${fmtTime(st.time)}</b>`;
  el.innerHTML = row(true, 'Level cleared') + row(st.safe, 'Hive protected') + row(st.mission, st.text || 'Mission') + (extra ? `<div class="ls-extra">${extra}</div>` : '');
  el.querySelectorAll('.ls-item.on').forEach((it, i) => {
    it.style.animationDelay = (0.15 + i * 0.22) + 's';
    setTimeout(() => { if (state === 'upgrade') Sound.play('star'); }, 150 + i * 220);
  });
}
function renderCards() {
  const cards = $('cards');
  cards.innerHTML = '';
  cards.classList.remove('choosing');
  pickBusy = false;
  G.offer.forEach((u, i) => {
    const b = document.createElement('button');
    b.className = 'card rar-' + u.rarity;
    b.dataset.id = u.id;
    const lv = G.taken[u.id] || 0;
    b.innerHTML = `<div class="rar">${RARITY[u.rarity].name}</div><div class="ic">${u.icon}</div><div class="nm">${u.name}</div><div class="ds">${u.desc}</div>` +
      (u.max === Infinity ? '' : `<div class="lv">${u.max === 1 ? 'Unique' : `Level ${lv} → ${lv + 1} (of ${u.max})`}</div>`) + `<span class="key">${i + 1}</span>`;
    b.style.animationDelay = (i * 0.07) + 's';
    b.addEventListener('click', () => pickCard(b, u));
    cards.appendChild(b);
    setTimeout(() => { if (state === 'upgrade') Sound.play('cardShow'); }, 90 + i * 90);
  });
}
function refreshShop() {
  $('upHoney').textContent = G.honey;
  const bh = $('buyHive'), bb = $('buyBee'), br = $('btnReroll');
  const hc = shopCost(HIVE_COST), bc = shopCost(BEE_COST), rc = rerollCost();
  bh.innerHTML = `🏠 Repair hive +50<small>${hc} 🍯 · ${Math.ceil(G.hive.hp)}/${G.hive.maxHp}</small>`;
  bb.innerHTML = `🐝 Heal bee +40<small>${bc} 🍯 · ${Math.ceil(G.player.hp)}/${G.stats.maxHp}</small>`;
  bh.disabled = G.honey < hc || G.hive.hp >= G.hive.maxHp;
  bb.disabled = G.honey < bc || G.player.hp >= G.stats.maxHp;
  const fh = $('buyFortHive'), fb = $('buyFortBee'), fhc = fortCost('hive'), fbc = fortCost('bee');
  fh.innerHTML = `🏰 Fortify hive<small>+${FORT.hive.gain} max health · ${fhc} 🍯</small>`;
  fb.innerHTML = `💛 Toughen bee<small>+${FORT.bee.gain} max health · ${fbc} 🍯</small>`;
  fh.disabled = G.honey < fhc;
  fb.disabled = G.honey < fbc;
  br.textContent = rc === 0 ? `🎲 Reroll cards (free ×${G.freeRerollsLeft})` : `🎲 Reroll cards (${rc} 🍯)`;
  br.disabled = G.honey < rc;
}

// ---------------- סוף משחק ----------------
function statCell(label, value) { return `<div class="stat-cell"><b>${value}</b><span>${label}</span></div>`; }
function showGameOver(won, jelly) {
  if (won) { showVictory(jelly); return; }
  Sound.play('over');
  $('goTitle').textContent = G.endless ? '♾️ End of the endless journey' : '💔 Game over';
  const info = G.endless ? `${esc(G.deathReason)}, but you reached level ${G.level} in endless mode!`
    : `${esc(G.deathReason)} on level ${G.level}.`;
  // עצה קצרה לפי מה שקרה – כדי שהניסיון הבא יהיה טוב יותר
  const bossKind = G.plan && G.plan.boss;
  const tip = bossKind && G.bossSpawned ? BOSSES[bossKind].tip
    : G.deathBy === 'hive' ? 'Tip: stay close to the hive, and spend spare honey on "Fortify hive" in the shop'
    : 'Tip: dash (Shift or the small button) passes through wasps and shots unharmed – and "Toughen bee" in the shop adds health';
  $('goInfo').innerHTML = info + `<i>${esc(tip)}</i>`;
  const mm = Math.floor(G.time / 60), ss = String(Math.floor(G.time % 60)).padStart(2, '0');
  $('goStats').innerHTML = statCell('Score', fmt(G.score)) + statCell('Difficulty', DIFFS[G.diff].name) + statCell('Wasps defeated', fmt(G.kills)) +
    statCell('Honey', fmt(G.honeyTotal)) + statCell('Best combo', G.maxCombo) + statCell('Time', `${mm}:${ss}`) +
    (G.endless ? '' : statCell('Stars this run', `⭐ ${runStarTotal()}`) + statCell('Bosses defeated', G.bossKills) + statCell('Upgrades', Object.values(G.taken).reduce((a, b) => a + b, 0)));
  renderRecord($('goRecord'));
  const gj = $('goJelly');
  gj.classList.toggle('hidden', jelly <= 0);
  gj.innerHTML = `👑 +${jelly} royal jelly <small>(you have ${fmt(profile.jelly)} – spend it in the Hive Lab)</small>`;
  const q = qualifies(G.score);
  $('goNameBox').classList.toggle('hidden', !q);
  $('goName').value = store.get(NAME_KEY, '') || '';
  renderScores($('goScores'), null);
  showScreen('gameover');
  if (jelly > 0) Sound.play('jelly');
  if (q && !isTouch()) setTimeout(() => $('goName').focus(), 50);
}

// שורת "שיא אישי חדש" במסכי הסיום
function renderRecord(el) {
  const r = G.record;
  let html = '';
  if (r && r.score) html += `🏅 New personal best! <small>${fmt(G.score)} points – ${fmt(G.score - r.prevScore)} more than before</small>`;
  if (r && r.time) html += `${html ? '<br>' : ''}⏱️ Fastest win yet! <small>${fmtTime(G.time)} (was ${fmtTime(r.prevTime)})</small>`;
  el.classList.toggle('hidden', !html);
  el.innerHTML = html;
  if (html) Sound.play('achieve');
}

// ---------------- מסך הניצחון ----------------
let victoryTimers = [];
function closeVictory() {
  if (!victoryOpen) return;
  victoryOpen = false;
  victoryTimers.forEach(clearTimeout);
  victoryTimers = [];
  $('confetti').innerHTML = '';
}
function showVictory(jelly) {
  victoryOpen = true;
  celebT = 0.2; celebRockets = [];
  setTheme('meadow'); // האביב חוזר לאחו
  const later = (ms, fn) => victoryTimers.push(setTimeout(() => { if (victoryOpen) fn(); }, ms));
  const scr = $('victory');
  // דירוג כוכבים לפי מצב הכוורת בסוף
  const hivePct = G.hive.hp / G.hive.maxHp;
  const stars = 1 + (hivePct >= 0.3 ? 1 : 0) + (hivePct >= 0.65 ? 1 : 0);
  const rank = ['Brave Defender', 'Hive Champion', 'Legend of the Hive'][stars - 1];
  $('vStars').innerHTML = [0, 1, 2].map((i) => `<i class="${i < stars ? 'on' : ''}">★</i>`).join('');
  $('vStars').setAttribute('aria-label', `${stars} of 3 stars`);
  $('vRank').innerHTML = `<b>${rank}</b> · hive at ${Math.round(hivePct * 100)}% · ${DIFFS[G.diff].name}`;
  renderRecord($('vRecord'));
  $('vMedals').innerHTML = BOSS_ORDER.map((k) => `<span class="v-medal"><b>${BOSS_ICON[k]}</b>${BOSSES[k].name.replace(/^(The|Wasp) /, '')}<i>defeated</i></span>`).join('');
  const cells = [['Score', G.score, fmt], ['Wasps defeated', G.kills, fmt], ['Stars this run', runStarTotal(), (v) => '⭐ ' + Math.round(v)],
    ['Best combo', G.maxCombo, (v) => String(Math.round(v))], ['Time', G.time, fmtTime], ['Upgrades', Object.values(G.taken).reduce((a, b) => a + b, 0), (v) => String(Math.round(v))]];
  $('vStats').innerHTML = cells.map((c) => `<div class="stat-cell"><b>0</b><span>${c[0]}</span></div>`).join('');
  const gj = $('vJelly');
  gj.classList.toggle('hidden', jelly <= 0);
  gj.innerHTML = `👑 +${jelly} royal jelly <small>(you have ${fmt(profile.jelly)} – spend it in the Hive Lab)</small>`;
  const q = qualifies(G.score);
  $('vNameBox').classList.toggle('hidden', !q);
  $('vName').value = store.get(NAME_KEY, '') || '';
  $('btnVEndless').classList.toggle('hidden', !!G.endless);
  drawVictoryBee($('victoryBee'));
  showScreen('victory');
  scr.classList.remove('show-panel');
  // קונפטי
  const box = $('confetti');
  let html = '';
  for (let i = 0; i < 46; i++) {
    const c = pick(FIREWORK_COLORS);
    html += `<i style="left:${(Math.random() * 100).toFixed(1)}%;background:${c};animation-delay:${(Math.random() * 2.6).toFixed(2)}s;animation-duration:${(2.6 + Math.random() * 2.4).toFixed(2)}s;transform:rotate(${Math.floor(Math.random() * 360)}deg)"></i>`;
  }
  box.innerHTML = html;
  Sound.play('win');
  // שלב א׳: כותרת גדולה וזיקוקים. שלב ב׳: הלוח עם הכוכבים והנתונים
  const reveal = () => {
    if (scr.classList.contains('show-panel')) return;
    scr.classList.add('show-panel');
    scr.scrollTop = 0;
    const starEls = $('vStars').querySelectorAll('i.on');
    starEls.forEach((el, i) => later(350 + i * 380, () => { el.classList.add('pop'); Sound.play('power'); vibrate(15); }));
    // הנתונים נספרים למעלה
    const t0 = 500 + stars * 380;
    $('vStats').querySelectorAll('.stat-cell').forEach((cell, i) => {
      later(t0 + i * 140, () => {
        cell.classList.add('in');
        Sound.play('stat');
        const b = cell.querySelector('b'), [, val, f] = cells[i];
        const start = performance.now(), dur = 700;
        const step = () => {
          if (!victoryOpen) return;
          const k = Math.min(1, (performance.now() - start) / dur);
          b.textContent = f(val * (1 - Math.pow(1 - k, 3)));
          if (k < 1) { if (i === 0) Sound.play('count'); requestAnimationFrame(step); }
        };
        step();
        later(dur + 150, () => { b.textContent = f(val); }); // גם אם האנימציה לא רצה (לשונית ברקע) – הערך הסופי מוצג
      });
    });
    if (jelly > 0) later(t0 + 1000, () => Sound.play('jelly'));
    if (q && !isTouch()) later(t0 + 1200, () => $('vName').focus());
  };
  later(2600, reveal);
  $('vSplash').onclick = reveal;
}

function saveScoreFromInput() {
  if (!G || G.saved || state !== 'over') return;
  const pre = victoryOpen ? 'v' : 'go';
  const name = ($(pre + 'Name').value || '').trim().slice(0, 14) || 'Anonymous Bee';
  store.set(NAME_KEY, name);
  const entry = { v: SAVE_VERSION, name, score: G.score, level: G.level, won: !!G.won, diff: G.diff, date: new Date().toISOString().slice(0, 10), id: Date.now() };
  if (G.savedId) store.set(SCORES_KEY, getScores().filter((r) => r.id !== G.savedId)); // אותה ריצה – לא כפול
  addScore(entry);
  G.savedId = entry.id;
  G.saved = true;
  $(pre + 'NameBox').classList.add('hidden');
  if (victoryOpen) toast('🏆', 'Score saved', `${name} · ${fmt(entry.score)} points`);
  else renderScores($('goScores'), entry.id);
  Sound.play('buy');
  $(pre + 'Name').blur();
}

// ---------------- מעבדת הכוורת (שדרוגי קבע) ----------------
function renderLab() {
  $('labJelly').textContent = fmt(profile.jelly);
  const box = $('labList');
  box.innerHTML = '';
  PERKS.forEach((p) => {
    const lv = perkLv(p.id), maxed = lv >= p.max, cost = perkCost(p, lv);
    const row = document.createElement('div');
    row.className = 'perk' + (maxed ? ' maxed' : '');
    let pips = '';
    for (let i = 0; i < p.max; i++) pips += `<i class="${i < lv ? 'on' : ''}"></i>`;
    row.innerHTML = `<div class="p-ico">${p.icon}</div><div class="p-txt"><b>${p.name}</b><span>${p.desc}</span><div class="pips">${pips}</div></div>`;
    const btn = document.createElement('button');
    btn.className = 'btn small' + (maxed ? '' : ' primary');
    btn.textContent = maxed ? 'Maxed' : `${cost} 👑`;
    btn.disabled = maxed || profile.jelly < cost;
    btn.addEventListener('click', () => {
      if (maxed || profile.jelly < cost) { Sound.play('denied'); return; }
      profile.jelly -= cost;
      profile.perks[p.id] = lv + 1;
      saveProfile();
      Sound.play('jelly');
      renderLab();
    });
    row.appendChild(btn);
    box.appendChild(row);
  });
}

// ---------------- הישגים וסטטיסטיקה ----------------
function renderAwards() {
  const st = profile.stats;
  const hrs = Math.floor(st.time / 3600), mins = Math.floor((st.time % 3600) / 60);
  $('statsGrid').innerHTML = statCell('Runs', fmt(st.runs)) + statCell('Victories', fmt(st.wins)) + statCell('Wasps defeated', fmt(st.kills)) +
    statCell('Bosses defeated', fmt(st.bosses)) + statCell('Honey collected', fmt(st.honey)) + statCell('Best level', fmt(st.bestLevel)) +
    statCell('Best combo', fmt(st.bestCombo)) + statCell('Best score', fmt(st.bestScore)) + statCell('Time played', hrs ? `${hrs}h ${mins}m` : `${mins}m`) +
    statCell('Stars', `${totalStars()}/${MAX_LEVEL * 3}`) + statCell('Missions done', fmt(st.missions)) + statCell('Nightmare wins', fmt(st.nmWins));
  const got = ACHIEVEMENTS.filter((a) => profile.ach[a.id]).length;
  $('awardsList').innerHTML = `<div class="build-title">Awards ${got}/${ACHIEVEMENTS.length} · each one gives royal jelly 👑</div>` + ACHIEVEMENTS.map((a) => {
    const on = !!profile.ach[a.id];
    return `<div class="award${on ? ' on' : ''}"><span class="a-ico">${on ? a.icon : '🔒'}</span><div><b>${a.name} <em>+${achReward(a)} 👑</em></b><span>${a.desc}</span></div></div>`;
  }).join('');
}

// ---------------- מפת המסע: כוכבים, משימות וזמנים לכל שלב, ושיאים לכל רמת קושי ----------------
function renderJourney() {
  const reached = Math.max(1, Math.floor(profile.stats.bestLevel) + 1);
  $('journeyInfo').innerHTML = `<b>⭐ ${totalStars()} / ${MAX_LEVEL * 3} stars.</b> Every level gives up to three: clear it, keep the hive almost unharmed, and finish its mission. Each new star is worth ${STAR_JELLY} 👑.`;
  let html = '';
  for (let n = 1; n <= MAX_LEVEL; n++) {
    const st = clamp(Math.floor(Number(profile.stars[n]) || 0), 0, 3);
    const boss = BOSS_AT[n], theme = THEMES[themeIdFor(n)];
    const known = n <= reached;
    const t = Number(profile.lvlTime[n]) || 0;
    const what = boss ? `${BOSS_ICON[boss]} ${BOSSES[boss].name}` : (INTRO_AT[n] ? 'New: ' + INTRO_AT[n].map((k) => ETYPES[k].name).join(', ') : n === 1 ? 'The first wasps' : n === 12 ? 'The elite swarm' : 'The whole swarm');
    html += `<div class="j-item${boss ? ' boss' : ''}${known ? '' : ' locked'}${st === 3 ? ' full' : ''}">` +
      `<div class="j-no">${n}</div><div class="j-txt"><b>${esc(theme.name)}</b><span>${known ? esc(what) : '???'}</span>` +
      `<span class="j-mission">🎯 ${known ? esc(MISSIONS[n].text) : 'Reach this level to see its mission'}</span></div>` +
      `<div class="j-stars" role="img" aria-label="${st} of 3 stars">${[0, 1, 2].map((i) => `<i class="${i < st ? 'on' : ''}">★</i>`).join('')}${t ? `<small>⏱ ${fmtTime(t)}</small>` : ''}</div></div>`;
  }
  // שיאים אישיים לכל רמת קושי
  html += '<div class="build-title j-wide">Personal bests</div>';
  for (const k in DIFFS) {
    if (DIFFS[k].locked && !nightmareUnlocked()) { html += `<div class="j-best locked"><b>🔒 Nightmare</b><span>Beat the game once to unlock it</span></div>`; continue; }
    const b = bestFor(k);
    html += `<div class="j-best"><b>${DIFFS[k].name}</b><span>${b.score ? `🏅 ${fmt(b.score)} · level ${b.level}${b.time ? ` · fastest win ${fmtTime(b.time)}` : ''}` : 'Not played yet'}</span></div>`;
  }
  $('journeyList').innerHTML = html;
}

// ---------------- מדריך הצרעות ----------------
function renderGuide() {
  const box = $('guideList');
  box.innerHTML = '';
  const add = (key, def, isBoss) => {
    const seen = !!profile.seen[key];
    const el = document.createElement('div');
    el.className = 'g-item' + (seen ? '' : ' unseen') + (isBoss ? ' boss' : '');
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    drawPortrait(cv, key, def, isBoss);
    el.appendChild(cv);
    const txt = document.createElement('div');
    txt.innerHTML = seen ? `<b>${def.name}</b><span>${def.info}</span>` : '<b>???</b><span>You have not met this one yet.</span>';
    el.appendChild(txt);
    box.appendChild(el);
  };
  GUIDE_ORDER.forEach((k) => add(k, ETYPES[k], false));
  Object.keys(BOSSES).forEach((k) => add(k, BOSSES[k], true));
}

// ---------------- הגדרות ----------------
let settingsFrom = 'menu';
function openSettings(from) { settingsFrom = from; showScreen('settings'); }
function closeSettings() { showScreen(settingsFrom === 'pause' && state === 'paused' ? 'pause' : 'menu'); }
function setToggle(id, on) { const b = $(id); b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); b.textContent = on ? 'On' : 'Off'; }
function syncSettings() {
  $('setMusic').value = Math.round(settings.music * 100);
  $('setSfx').value = Math.round(settings.sfx * 100);
  setToggle('setShake', settings.shake);
  setToggle('setVibrate', settings.vibrate);
  setToggle('setNumbers', settings.numbers);
  setToggle('setLefty', settings.lefty);
  setToggle('setFlash', settings.flash);
  setToggle('setFps', settings.fps);
  $('fps').classList.toggle('hidden', !settings.fps);
  $('saveBox').classList.toggle('hidden', settingsFrom === 'pause');
  $('versionLabel').textContent = `Hive Keeper v${GAME_VERSION} · save format ${SAVE_VERSION}`;
  document.querySelectorAll('[data-quality]').forEach((b) => b.classList.toggle('on', b.dataset.quality === settings.quality));
  document.body.classList.toggle('lefty', settings.lefty);
  const fsOk = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  $('btnFullscreen').classList.toggle('hidden', !fsOk);
  $('btnResetAll').classList.toggle('hidden', settingsFrom === 'pause');
}
function toggleFullscreen() {
  const d = document, el = d.documentElement;
  try {
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
  } catch (e) { /* לא נתמך */ }
}
function resetAllProgress() {
  askConfirm('Reset all progress?', 'High scores, royal jelly, lab upgrades, awards, stars and the saved run will be erased. This cannot be undone.', 'Erase everything', () => {
    [SCORES_KEY, SAVE_KEY, PROFILE_KEY, STORY_KEY, NAME_KEY, TUT_KEY].forEach((k) => store.del(k));
    profile = loadProfile();
    if (DIFFS[diffKey].locked) { diffKey = 'normal'; store.set(DIFF_KEY, diffKey); }
    toast('🧹', 'Progress reset', 'A fresh hive awaits.');
    Sound.play('reset');
    showScreen('menu');
  }, true);
}
// קוד שמירה: להעתקה למקום בטוח או למכשיר אחר
function showExport() {
  const code = exportSave();
  const done = (ok) => openModal({ title: '📤 Your save code', text: ok ? 'Copied to the clipboard. Keep it somewhere safe – paste it into "Load save code" to restore everything.' : 'Select all of this text, copy it and keep it somewhere safe.', input: code, readonly: true, yes: 'Done', no: false });
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(() => done(true), () => done(false));
    else done(false);
  } catch (e) { done(false); }
}
function showImport() {
  openModal({ title: '📥 Load a save code', text: 'Paste a save code here. It replaces the progress stored in this browser.', input: '', placeholder: 'HIVE3.…', yes: 'Load', note: 'Your current progress is replaced – copy your own save code first if you want to keep it.' }, (val) => {
    const err = importSave(val);
    if (err) { toast('⚠️', 'Could not load', err); Sound.play('denied'); return; }
    toast('✅', 'Save loaded', 'Restarting the game…');
    setTimeout(() => { try { location.reload(); } catch (e) { /* ignore */ } }, 700);
  });
}

// ---------------- חיבור כפתורים ----------------
function on(id, fn) {
  $(id).addEventListener('click', (e) => { Sound.init(); Sound.play('click'); fn(e); });
}
function bindUi() {
  on('btnSplash', leaveSplash);
  $('splash').addEventListener('click', (e) => { if (e.target.id !== 'btnSplash') leaveSplash(); });
  on('btnStart', () => {
    const sv = loadRun();
    if (!store.get(STORY_KEY, false)) showScreen('story'); // בפעם הראשונה מספרים את האגדה
    else if (sv) askConfirm('Start a new game?', `Your saved run (level ${sv.level}, ${DIFFS[sv.diff].name}) will be replaced.`, 'New game', () => startGame());
    else startGame();
  });
  on('btnStory', () => showScreen('story'));
  on('btnStoryGo', () => {
    const sv = loadRun();
    store.set(STORY_KEY, true);
    if (sv) askConfirm('Start a new game?', `Your saved run (level ${sv.level}, ${DIFFS[sv.diff].name}) will be replaced.`, 'New game', () => startGame());
    else startGame();
  });
  on('btnJourney', () => showScreen('journey'));
  document.querySelectorAll('[data-diff]').forEach((b) => b.addEventListener('click', () => {
    Sound.init();
    if (DIFFS[b.dataset.diff].locked && !nightmareUnlocked()) { Sound.play('denied'); toast('🔒', 'Nightmare is locked', 'Beat the game once on any difficulty to unlock it.'); return; }
    Sound.play('click');
    diffKey = b.dataset.diff; store.set(DIFF_KEY, diffKey); refreshMenu();
  }));
  on('modalYes', () => closeModal(true));
  on('modalNo', () => closeModal(false));
  on('btnExport', showExport);
  on('btnImport', showImport);
  on('btnRestart', () => askConfirm('Restart this level?', 'You go back to the start of level ' + (G ? G.level : '') + ', exactly as it was saved.', 'Restart', () => { if (G && loadRun()) { pausedFrom = null; continueRun(); } }));
  on('btnHowto', () => showScreen('howto'));
  on('btnTutorial', () => {
    G = null; startTutorial(true); // הריצה השמורה (אם יש) לא נפגעת
  });
  on('btnTutSkip', () => { if (G && G.tut) finishTutorial(); });
  on('btnGuide', () => showScreen('guide'));
  on('btnLab', () => showScreen('lab'));
  on('btnAwards', () => showScreen('awards'));
  on('btnScores', () => showScreen('scores'));
  on('btnSettings', () => openSettings('menu'));
  on('btnPauseSettings', () => openSettings('pause'));
  on('btnSettingsBack', closeSettings);
  document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => { Sound.play('back'); showScreen('menu'); }));
  on('btnClearScores', () => askConfirm('Reset the high score table?', 'All ten entries will be erased. Stars, jelly and awards are not affected.', 'Erase scores', () => {
    store.set(SCORES_KEY, []); renderScores($('scoresTable'), null); Sound.play('reset');
  }, true));
  ['btnMutePause', 'btnMuteHud'].forEach((id) => $(id).addEventListener('click', () => { Sound.init(); Sound.setMuted(!Sound.muted); $(id).blur(); }));
  on('btnPause', () => { pauseGame(); $('btnPause').blur(); });
  on('btnResume', resumeGame);
  on('btnQuit', () => wipe(toMenu));
  on('btnAgain', () => startGame());
  on('btnVEndless', continueEndless);
  on('btnVAgain', () => startGame());
  on('btnVMenu', () => wipe(toMenu));
  on('btnVSave', saveScoreFromInput);
  on('btnContinue', continueRun);
  on('btnMenu', () => wipe(toMenu));
  on('btnSaveScore', saveScoreFromInput);
  $('buyHive').addEventListener('click', () => { if (buyRepair('hive')) refreshShop(); });
  $('buyBee').addEventListener('click', () => { if (buyRepair('bee')) refreshShop(); });
  $('buyFortHive').addEventListener('click', () => { if (state === 'upgrade' && buyFortify('hive')) refreshShop(); });
  $('buyFortBee').addEventListener('click', () => { if (state === 'upgrade' && buyFortify('bee')) refreshShop(); });
  $('btnReroll').addEventListener('click', () => { if (state === 'upgrade' && rerollCards()) { renderCards(); refreshShop(); } });

  // הגדרות
  $('setMusic').addEventListener('input', (e) => { settings.music = clamp(e.target.value / 100, 0, 1); Sound.init(); Sound.applyVolumes(); saveSettings(); });
  $('setSfx').addEventListener('input', (e) => { settings.sfx = clamp(e.target.value / 100, 0, 1); Sound.init(); Sound.applyVolumes(); saveSettings(); });
  $('setSfx').addEventListener('change', () => Sound.play('pickup'));
  $('setMusic').addEventListener('change', () => Sound.play('click'));
  const tog = (id, key, after) => $(id).addEventListener('click', () => { settings[key] = !settings[key]; saveSettings(); syncSettings(); Sound.play(settings[key] ? 'toggleOn' : 'toggleOff'); if (after) after(); });
  tog('setShake', 'shake');
  tog('setVibrate', 'vibrate', () => vibrate(30));
  tog('setNumbers', 'numbers');
  tog('setLefty', 'lefty');
  tog('setFlash', 'flash');
  tog('setFps', 'fps');
  document.querySelectorAll('[data-quality]').forEach((b) => b.addEventListener('click', () => {
    settings.quality = b.dataset.quality; saveSettings(); Sound.play('click');
    if (settings.quality === 'auto') quality.tier = 2;
    resize(); syncSettings();
  }));
  on('btnFullscreen', toggleFullscreen);
  on('btnResetAll', resetAllProgress);

  // כפתורי מגע: גל זמזום וזינוק
  const press = (btn, fn) => {
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); Sound.init(); if (state === 'playing') { fn(); btn.classList.add('down'); setTimeout(() => btn.classList.remove('down'), 120); } });
    btn.addEventListener('click', (e) => e.preventDefault());
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  press($('btnPulse'), firePulse);
  press($('btnDash'), doDash);

  document.body.classList.toggle('lefty', settings.lefty);
  document.body.classList.toggle('touch', isTouch());
}
