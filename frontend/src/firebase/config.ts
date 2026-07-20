import { initializeApp, getApps } from 'firebase/app'
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { getMessaging, getToken, onMessage } from 'firebase/messaging'
import { getStorage } from 'firebase/storage'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
}

let app: any = null
let auth: any = null
let messaging: any = null
let storage: any = null

export function isFirebaseConfigured(): boolean {
  return Boolean(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID)
}

if (isFirebaseConfigured()) {
  try {
    app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig)
    auth = getAuth(app)
    storage = getStorage(app)
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      messaging = getMessaging(app)
    }
  } catch (err) {
    console.warn('Firebase init error:', err)
  }
}

export const googleProvider = new GoogleAuthProvider()

export async function signInWithGoogle() {
  if (!auth) {
    throw new Error('لم يتم تفعيل إعدادات Firebase بعد. يمكنك إضافة مفاتيح VITE_FIREBASE_* في ملف .env')
  }
  const result = await signInWithPopup(auth, googleProvider)
  const idToken = await result.user.getIdToken()
  return {
    user: result.user,
    idToken,
  }
}

export async function requestFCMToken(): Promise<string | null> {
  if (!messaging) return null
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY
  try {
    const permission = await Notification.requestPermission()
    if (permission === 'granted') {
      const currentToken = await getToken(messaging, { vapidKey })
      return currentToken || null
    }
  } catch (err) {
    console.warn('FCM Token request failed:', err)
  }
  return null
}

export function onForegroundMessage(callback: (payload: any) => void) {
  if (!messaging) return () => {}
  return onMessage(messaging, callback)
}

export { app, auth, messaging, storage }
