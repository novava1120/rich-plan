// Firebase web config — these values are public identifiers, not secrets.
// Copy them from Firebase console → Project settings → Your apps → SDK setup and configuration → Config.
// While apiKey is empty the app runs in local-only mode (data stays in this browser).
export const firebaseConfig = {
  apiKey: 'AIzaSyDfpVEztWhKSZ20AfL9qGkiE5JiUGYjzPg',
  authDomain: 'rich-plan-c1a4c.firebaseapp.com',
  projectId: 'rich-plan-c1a4c',
  storageBucket: 'rich-plan-c1a4c.firebasestorage.app',
  messagingSenderId: '246689801998',
  appId: '1:246689801998:web:533be777723bb31750195f',
}

// Who may use this app: Firebase user IDs (UID, not personal data).
// firestore.rules must list the same UIDs.
// Sign in once, the app shows your UID, then add it here and in firestore.rules.
export const ALLOWED_UIDS: string[] = [
  'JzD9nVpGY5TIMQdY10VzTluQXtb2', // owner
]

export const isFirebaseConfigured = () => Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)
