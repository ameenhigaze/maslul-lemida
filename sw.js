// שומר את קובצי האפליקציה בטלפון: פתיחה מהירה, וגם פתיחה בלי אינטרנט.
// הנתונים עצמם (כיתות, הגשות) לא עוברים כאן: הם הולכים ישר ל-Firebase.
// הרשימה והגרסה מתעדכנות אוטומטית ב-content/bump.py.
const V = '202701011022';
const CORE = ["./", "style.css?v=202701011022", "app.js?v=202701011022", "vendor/firebase.js?h=a7d014fdd1", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-180.png", "firebase-config.js?v=202701011022", "kinds.js?v=202701011022", "courses.js?v=202701011022", "figs.js?v=202701011022", "sims.js?v=202701011022", "art.js?v=202701011022", "practice.js?v=202701011022", "ai.js?v=202701011022", "upload.js?v=202701011022", "board.js?v=202701011022", "pneu/symbols.js?v=202701011022", "pneu/predict.js?v=202701011022", "csharp.js?v=202701011022"];
const NAME = 'maslul-' + V;
self.addEventListener('install', e => { e.waitUntil(caches.open(NAME).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('maslul-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const put = (req, res) => { if (res && res.ok && res.type !== 'opaque') { const c = res.clone(); caches.open(NAME).then(x => x.put(req, c)); } return res; };
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  // גופנים: מהמטמון, ואם אין - מהרשת
  if (u.host === 'fonts.googleapis.com' || u.host === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { if (res.ok || res.type === 'opaque') { const c = res.clone(); caches.open(NAME).then(x => x.put(req, c)); } return res; })));
    return;
  }
  if (u.origin !== location.origin) return;
  // קבצים שחייבים להיות עדכניים תמיד
  if (/\/(version\.txt|firestore\.rules|sw\.js)$/.test(u.pathname)) return;
  // קבצים עם מספר גרסה לא משתנים: מהמטמון קודם
  if (u.searchParams.has('v') || u.searchParams.has('h')) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => put(req, res))));
    return;
  }
  // הדף עצמו וכל השאר: מהרשת קודם (כדי לקבל עדכונים), ובלי אינטרנט - מהמטמון
  e.respondWith(fetch(req).then(res => put(req.mode === 'navigate' ? './' : req, res)).catch(() => caches.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: req.mode === 'navigate' }).then(r => r || caches.match('./'))));
});
