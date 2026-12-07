// Phone app only (Capacitor). In a normal browser this file does nothing.
(() => {
  const cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;
  const call = (plugin, method, opts) => cap.nativePromise(plugin, method, opts || {});

  // Phones may clear the web view's storage when space runs low, so every save is also copied
  // into the app's own native settings and restored from there on the next start.
  const COPY_KEY = 'hiveKeeper.appCopy';
  // until the restore check is done, nothing is copied, so an empty start never overwrites the copy
  let ready = DATA_KEYS.some((k) => store.raw(k) != null);
  const backup = () => { if (ready) call('Preferences', 'set', { key: COPY_KEY, value: exportSave() }).catch(() => {}); };
  if (!ready) {
    call('Preferences', 'get', { key: COPY_KEY })
      .then((r) => { if (r && r.value && importSave(r.value) === null) location.reload(); else { ready = true; backup(); } })
      .catch(() => { ready = true; });
  }
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = setTimeout(backup, 800); };
  for (const m of ['set', 'del']) {
    const orig = store[m];
    store[m] = function (...args) { const r = orig.apply(this, args); later(); return r; };
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) backup(); });

  // Locking the phone does not hide the page in the Android web view, so the music kept playing on the
  // lock screen. The app's own leave/return events pause the game and silence it, and bring the sound back.
  cap.nativeCallback('App', 'addListener', { eventName: 'pause' }, () => { pauseGame(); Sound.suspend(); backup(); });
  cap.nativeCallback('App', 'addListener', { eventName: 'resume' }, () => { if (Sound.ctx) Sound.init(); });

  // Real phone vibration: the web one does nothing on iPhone. Short buzzes become light taps.
  vibrate = (ms) => {
    if (!settings.vibrate) return;
    const p = ms >= 100 ? call('Haptics', 'vibrate', { duration: ms }) : call('Haptics', 'impact', { style: ms >= 50 ? 'MEDIUM' : 'LIGHT' });
    p.catch(() => {});
  };

  // Settings: choose whether the screen turns with the phone. Fullscreen means nothing in the app.
  const applyTurn = () => {
    (settings.turn === 'auto' ? call('ScreenOrientation', 'unlock') : call('ScreenOrientation', 'lock', { orientation: settings.turn })).catch(() => {});
    document.querySelectorAll('[data-turn]').forEach((b) => b.classList.toggle('on', b.dataset.turn === settings.turn));
  };
  document.querySelectorAll('[data-turn]').forEach((b) => b.addEventListener('click', () => {
    settings.turn = b.dataset.turn; saveSettings(); Sound.play('click'); applyTurn();
  }));
  $('rowTurn').classList.remove('hidden');
  document.body.classList.add('app'); // style.css hides Fullscreen in the app
  applyTurn();

  // Android back button: works like Esc (pause, close a dialog, back to the menu); on the main menu it leaves the app.
  cap.nativeCallback('App', 'addListener', { eventName: 'backButton' }, () => {
    const onMenu = state === 'menu' && !modalOpen() &&
      (!$('menu').classList.contains('hidden') || !$('splash').classList.contains('hidden'));
    if (onMenu) { call('App', 'exitApp'); return; }
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Escape', key: 'Escape' }));
  });
})();
