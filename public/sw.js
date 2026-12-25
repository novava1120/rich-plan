// Rich Plan service worker: lets the home-screen app open without a connection.
// Data itself is cached by Firestore; this only caches the app's own files and the Chinese fonts.
// - Pages: network first (always get the newest version), cached copy when offline.
//   GitHub Pages sends max-age=600, so the page is re-checked with the server (ETag, cheap 304)
//   instead of reusing the browser copy; otherwise a new deploy could take up to 10 minutes to show.
// - Built files (/assets/, names change on every build): cache first
// - Google Fonts: the stylesheet is network first with a saved copy; the font files never change,
//   so they are cache first. Without this, offline the text falls back to a system font and the layout shifts.
// - Firebase and other sites are not touched.
const CACHE = 'rich-plan-v2'
const FONT_CACHE = 'rich-plan-fonts-v1'
const KEEP = [CACHE, FONT_CACHE]
const SHELL = ['./', './manifest.webmanifest', './icon-192.png', './favicon.svg']

// Opaque responses (status 0, cross-origin no-cors) can be stored too
const storable = (res) => res.ok || res.type === 'opaque'

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET') return

  // Font files: cache first (their URLs contain a hash of the content)
  if (url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then((c) =>
        c.match(req).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (storable(res)) c.put(req, res.clone())
              return res
            }),
        ),
      ),
    )
    return
  }

  // Font stylesheet (lists which font files to use): network first, saved copy when offline
  if (url.hostname === 'fonts.googleapis.com') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (storable(res)) caches.open(FONT_CACHE).then((c) => c.put(req, res.clone()))
          return res
        })
        .catch(() => caches.match(req)),
    )
    return
  }

  if (url.origin !== self.location.origin) return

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
