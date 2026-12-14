import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// LINE's in-app browser cannot finish Google sign-in;
// ?openExternalBrowser=1 makes LINE reopen the page in Safari/Chrome.
const params = new URLSearchParams(location.search)
if (/\bLine\//i.test(navigator.userAgent) && !params.has('openExternalBrowser')) {
  params.set('openExternalBrowser', '1')
  location.replace(`${location.pathname}?${params}${location.hash}`)
}

const root = document.getElementById('root')
if (!root) throw new Error('#root not found in index.html')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Offline support for the home-screen app (production build only).
// updateViaCache none: always check sw.js itself with the server, so a new deploy is picked up right away.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' }).catch(() => {
      // Works without it; the app just needs a connection to open
    })
  })
}
