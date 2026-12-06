// Firebase web config — these values are public identifiers, not secrets.
// Copy them from Firebase console → Project settings → Your apps → SDK setup and configuration → Config.
// While apiKey is empty the app runs in local-only mode (data stays in this browser).
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
}

// Who may use this app: Firebase user IDs (UID, not personal data).
// firestore.rules must list the same UIDs.
// Sign in once, the app shows your UID, then add it here and in firestore.rules.
export const ALLOWED_UIDS: string[] = []

export const isFirebaseConfigured = () => Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)
