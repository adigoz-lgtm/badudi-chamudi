// שם ה-cache ורשימת קבצי data מתעדכנים אוטומטית ע"י tools/encrypt.mjs
const CACHE_NAME = 'badudi-246ad58474';

const CACHE_FILES = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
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

// התקנה – שמירת קבצים ב-cache
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CACHE_FILES))
  );
  self.skipWaiting();
});

// הפעלה – מחיקת cache ישן
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

// בקשות רשת – Cache First
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
    }).catch(() => caches.match('./index.html'))
  );
});
