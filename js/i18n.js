'use strict';
// עברית לכל המשחק בלי לגעת בכל מסך: כל טקסט שמופיע על המסך מוחלף לפי המילון שב-he.js.
// באנגלית tr מחזיר את הטקסט כמו שהוא.
const HEB = settings.lang === 'he';
const NUM = /\d+(?:[.,:]\d+)*/g;
const trCache = new Map();

function trLookup(t) {
  if (HE[t] !== undefined) return HE[t];
  const nums = [];
  const key = t.replace(NUM, (n) => { nums.push(n); return '#'; });
  if (nums.length && HE[key] !== undefined) { let i = 0; return HE[key].replace(/#/g, () => nums[i++] ?? ''); }
  for (const [re, f] of HE_RE) { const m = t.match(re); if (m) return f(m, tr); }
  for (const sep of [' · ', ' – ']) {
    if (!t.includes(sep)) continue;
    const parts = t.split(sep), out = parts.map(tr);
    if (out.some((p, i) => p !== parts[i])) return out.join(sep);
  }
  // סמל או אימוג׳י בהתחלה ("🎯 Collect 8 honey")
  const m = t.match(/^([^A-Za-z\d"“(]+)(.+)$/);
  if (m) { const r = tr(m[2]); if (r !== m[2]) return m[1] + r; }
  return undefined;
}

function tr(s) {
  if (!HEB || typeof s !== 'string' || !/[A-Za-z]{2}/.test(s)) return s;
  let r = trCache.get(s);
  if (r !== undefined) return r;
  const t = s.trim(), h = trLookup(t);
  r = h === undefined ? s : s.slice(0, s.indexOf(t)) + h + s.slice(s.indexOf(t) + t.length);
  if (trCache.size > 3000) trCache.clear();
  trCache.set(s, r);
  return r;
}

if (HEB) {
  document.documentElement.lang = 'he';
  document.documentElement.dir = 'rtl';
  const ATTRS = ['title', 'aria-label', 'placeholder'];
  const trAttr = (el, a) => { const v = el.getAttribute(a); if (v) { const h = tr(v); if (h !== v) el.setAttribute(a, h); } };
  const trTree = (n) => {
    if (n.nodeType === 3) { const h = tr(n.data); if (h !== n.data) n.data = h; return; }
    if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.tagName === 'TEXTAREA') return;
    for (const a of ATTRS) trAttr(n, a);
    for (const c of n.childNodes) trTree(c);
  };
  trTree(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(trTree);
      else if (m.type === 'characterData') trTree(m.target);
      else trAttr(m.target, m.attributeName);
    }
  }).observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTRS });
}

// בחירת שפה בהגדרות. המעבר טוען את המשחק מחדש (ההתקדמות שמורה)
document.querySelectorAll('[data-lang]').forEach((b) => {
  b.classList.toggle('on', b.dataset.lang === settings.lang);
  b.addEventListener('click', () => {
    if (b.dataset.lang === settings.lang) return;
    settings.lang = b.dataset.lang; saveSettings(); location.reload();
  });
});
