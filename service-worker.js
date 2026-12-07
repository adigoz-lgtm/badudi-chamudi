// שם ה-cache ורשימת קבצי data מתעדכנים אוטומטית ע"י tools/encrypt.mjs
const CACHE_NAME = 'badudi-ba58a69a3d';

// קבצי האפליקציה עצמה: נשמרים מיד בהתקנה (קטנים, כדי שעדכון יהיה מהיר)
const APP_FILES = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './data/library.bin',
];

// קבצי השירים והתמונות המוצפנים. נשמרים ברקע אחרי הכניסה (script.js), לא בהתקנה
const DATA_FILES = [
  // DATA-FILES-START (נוצר אוטומטית ע"י tools/encrypt.mjs)
  './data/09c4cdbc71c0a4a1af1d.bin',
  './data/13cea921d34fa3d660dc.bin',
  './data/21ca262ebc8d0b22330a.bin',
  './data/30e7b6dcaf991d462e7c.bin',
  './data/3bf002bc92b0ae162014.bin',
  './data/47ed5f02206e8ab6a591.bin',
  './data/4d2c0b383524d8494692.bin',
  './data/54f9faf0ef58525fc945.bin',
  './data/732256431be25194a982.bin',
  './data/97a2edd2cb27d8b4272a.bin',
  './data/a00346b794236bf5400c.bin',
  './data/a7ec388380e2359e92c7.bin',
  './data/a8886c7b89e62dd4feb0.bin',
  './data/b96ac731b5d559b3820b.bin',
  './data/ca272ddb15853a97143f.bin',
  './data/d0ababeaeba84e08f91d.bin',
  './data/d1c34683d548fec50ae6.bin',
  './data/d6969b29efe7c9f80d8e.bin',
  './data/dcf8d07f62f9e1339f16.bin',
  './data/e03974523360cbd16ebe.bin',
  './data/edd84c9a90984d007e0b.bin',
  './data/f682e57442d4372ceb17.bin',
  './data/f807802ddcb6356ee4f5.bin',
  './data/fe7a934ae3092c0581cf.bin',
  './data/library.bin',
  // DATA-FILES-END
];

// התקנה – שמירת קבצי האפליקציה בלבד
self.addEventListener('install', (event) => {
  event.waitUntil(
    // cache: 'reload' – לוקחים מהשרת ולא מזיכרון זמני של הדפדפן, כדי לא לשמור גרסה ישנה
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(APP_FILES.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
  self.skipWaiting();
});

// הפעלה – מחיקת cache ישן. אם זה עדכון, מרעננים חלונות פתוחים כדי שיעברו לגרסה החדשה
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter((key) => key !== CACHE_NAME);
    await Promise.all(old.map((key) => caches.delete(key)));
    await self.clients.claim();
    if (old.length > 0) {
      const windows = await self.clients.matchAll({ type: 'window' });
      windows.forEach((client) => {
        try { client.navigate(client.url); } catch (e) {}
      });
    }
  })());
});

function isImmutableData(url) {
  // קבצי data עם שם לפי תוכן לא משתנים לעולם, לכן מה-cache קודם
  return url.pathname.includes('/data/') && !url.pathname.endsWith('/library.bin');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (isImmutableData(url)) {
    // Cache First
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  // קבצי האפליקציה: Network First, כדי שתמיד תיפתח הגרסה העדכנית. בלי אינטרנט – מה-cache
  // cache: 'no-cache' – תמיד בודקים מול השרת אם יש גרסה חדשה
  event.respondWith(
    fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
      }
      return res;
    }).catch(() =>
      caches.match(req, { ignoreSearch: true })
        .then((cached) => cached || caches.match('./index.html'))
    )
  );
});
