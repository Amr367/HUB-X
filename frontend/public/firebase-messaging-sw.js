// Firebase Messaging Service Worker for background notifications
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js')

const firebaseConfig = {
  apiKey: self.VITE_FIREBASE_API_KEY || '',
  authDomain: self.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: self.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: self.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: self.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: self.VITE_FIREBASE_APP_ID || '',
}

if (firebaseConfig.projectId) {
  firebase.initializeApp(firebaseConfig)
  const messaging = firebase.messaging()

  messaging.onBackgroundMessage((payload) => {
    const notificationTitle = payload.notification?.title || 'إشعار جديد من X-Hub'
    const notificationOptions = {
      body: payload.notification?.body || '',
      icon: '/favicon.ico',
    }

    self.registration.showNotification(notificationTitle, notificationOptions)
  })
}
