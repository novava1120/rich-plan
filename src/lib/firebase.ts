// Firebase initialisation: Auth (Google sign-in) and Firestore with an offline cache.
import { initializeApp } from 'firebase/app'
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut, type Auth, type User } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from 'firebase/firestore'
import { ALLOWED_UIDS, firebaseConfig, isFirebaseConfigured } from '../firebase-config'

let auth: Auth | null = null
let db: Firestore | null = null

if (isFirebaseConfigured()) {
  const app = initializeApp(firebaseConfig)
  auth = getAuth(app)
  auth.languageCode = 'zh-TW'
  // Offline cache: the phone still shows data and saves entries on a bad connection; they upload later
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  })
}

export { auth, db }

export const isAllowed = (user: User) => ALLOWED_UIDS.includes(user.uid)

export function watchAuth(fn: (user: User | null) => void): () => void {
  if (!auth) return () => {}
  return onAuthStateChanged(auth, fn)
}

// Popup only. Redirect sign-in breaks on iPhone Safari because the site (github.io) and the
// auth handler (firebaseapp.com) are different sites and Safari partitions their storage.
export async function signIn() {
  if (!auth) throw new Error('尚未設定 Firebase')
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    await signInWithPopup(auth, provider)
  } catch (err) {
    const code = (err as { code?: string })?.code ?? ''
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
    if (code === 'auth/popup-blocked') throw new Error('登入視窗被擋住了：請允許這個網站開啟彈出式視窗，或改用 Safari／Chrome 開啟後再按一次登入')
    if (code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/web-storage-unsupported')
      throw new Error('這個瀏覽器不支援 Google 登入，請改用 Safari／Chrome 開啟這個網址')
    if (code === 'auth/unauthorized-domain') throw new Error('這個網址還沒加入 Firebase 授權網域')
    if (code === 'auth/network-request-failed') throw new Error('網路連線失敗，請稍後再試')
    throw new Error('登入失敗，請再試一次')
  }
}

export async function logOut() {
  if (auth) await signOut(auth)
}
