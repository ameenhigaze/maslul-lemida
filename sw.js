// שומר את קובצי האפליקציה בטלפון: פתיחה מהירה, וגם פתיחה בלי אינטרנט.
// הנתונים עצמם (כיתות, הגשות) לא עוברים כאן: הם הולכים ישר ל-Firebase.
// הרשימה והגרסה מתעדכנות אוטומטית ב-content/bump.py.
const V = '202701021117';
const CORE = ["./", "style.css?v=202701021117", "app.js?v=202701021117", "vendor/firebase.js?h=b14443af39", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-180.png", "firebase-config.js?v=202701021117", "kinds.js?v=202701021117", "courses.js?v=202701021117", "figs.js?v=202701021117", "sims.js?v=202701021117", "art.js?v=202701021117", "practice.js?v=202701021117", "ai.js?v=202701021117", "upload.js?v=202701021117", "board.js?v=202701021117", "pneu/symbols.js?v=202701021117", "pneu/predict.js?v=202701021117", "csharp.js?v=202701021117"];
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

// התראות Push (דרך Firebase Cloud Messaging). אם האפליקציה פתוחה ומוצגת: הודעה קטנה בתוכה במקום התראה.
self.addEventListener('push', e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch { m = { notification: { title: 'מסלול למידה', body: e.data?.text() || '' } }; }
  const d = m.data || {}, n = m.notification || {}, title = n.title || d.title || 'מסלול למידה', body = n.body || d.body || '', url = d.url || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const vis = cs.find(c => c.visibilityState === 'visible' && c.focused);
    if (vis) { vis.postMessage({ push: true, title, body }); return; }
    return self.registration.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', dir: 'rtl', lang: 'he', data: { url }, tag: url || undefined });
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = e.notification.data?.url || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs[0]; if (c) { c.postMessage({ open: url }); return c.focus(); }
    return self.clients.openWindow(self.registration.scope + url);
  }));
});
