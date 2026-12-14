// Rich Plan service worker: lets the home-screen app open without a connection.
// Data itself is cached by Firestore; this only caches the app's own files.
// - Pages: network first (always get the newest version), cached copy when offline.
//   GitHub Pages sends max-age=600, so the page is re-checked with the server (ETag, cheap 304)
//   instead of reusing the browser copy; otherwise a new deploy could take up to 10 minutes to show.
// - Built files (/assets/, names change on every build): cache first
// - Other sites (Firebase, Google, fonts) are not touched
const CACHE = 'rich-plan-v2'
const SHELL = ['./', './manifest.webmanifest', './icon-192.png', './favicon.svg']

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('./', copy))
          return res
        })
        .catch(() => caches.match('./')),
    )
    return
  }

  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
            return res
          }),
      ),
    )
    return
  }

  event.respondWith(fetch(req).catch(() => caches.match(req)))
})
