// Firebase client init for Web Push (FCM)
import { initializeApp } from 'firebase/app'
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging'
import { swReady } from './main'   // <-- import promise đã export

// Firebase config từ environment variables
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAKEMvPiKd0bC44WqPinw6tJb71zYthW1M",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "notification-dev-87b46.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "notification-dev-87b46",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "notification-dev-87b46.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "320185693076",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:320185693076:web:0c11bdcef16e5cb8319581",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-99KPPN3VET"
}

// 👉 VAPID public key (Web configuration → Web Push certificates)
export const VAPID_PUBLIC_KEY = import.meta.env.VITE_FIREBASE_VAPID_PUBLIC_KEY || 'BP-rFhttohveZ7jN_qY_Hr_-DRxmDMgRdfcJ2S_rUmYLKN4ffqyWQnhhrwNHjUiY7mR5d-KbbEAs7uGm_QbkSNQ'
// =========================================================

const app = initializeApp(firebaseConfig)

// Lấy messaging + đảm bảo SW đã sẵn sàng
async function getMessagingReady() {
  const supported = await isSupported()
  if (!supported) throw new Error('Browser không hỗ trợ Notifications/Service Worker.')

  const registration = await swReady
  if (!registration) throw new Error('Service Worker chưa sẵn sàng.')

  const messaging = getMessaging(app)
  return { messaging, registration }
}

/**
 * KHÔNG prompt. Trả token nếu quyền đã GRANTED, ngược lại trả null.
 */
export async function getExistingTokenIfGranted() {
  if (!('Notification' in window)) return null
  if (Notification.permission !== 'granted') return null

  const { messaging, registration } = await getMessagingReady()
  const token = await getToken(messaging, {
    vapidKey: VAPID_PUBLIC_KEY,
    serviceWorkerRegistration: registration
  })
  return token || null
}

/**
 * CHỈ khi user bấm “Enable”: xin quyền (nếu cần) rồi lấy token.
 * - Nếu user đã block (denied): ném lỗi để bạn hiển thị hướng dẫn mở lại quyền.
 */
export async function requestPermissionAndGetToken() {
  if (!('Notification' in window)) throw new Error('Trình duyệt không hỗ trợ Notifications.')

  if (Notification.permission === 'default') {
    const perm = await Notification.requestPermission()
    if (perm !== 'granted') throw new Error('Người dùng chưa cho phép thông báo.')
  } else if (Notification.permission === 'denied') {
    throw new Error('Người dùng đã chặn thông báo trong Site settings.')
  }
  const { messaging, registration } = await getMessagingReady()
  return await getToken(messaging, {
    vapidKey: VAPID_PUBLIC_KEY,
    serviceWorkerRegistration: registration
  })
}

/** Đăng ký handler cho tin nhắn khi tab đang mở (foreground) */
export async function listenForegroundMessages(handler) {
  const { messaging } = await getMessagingReady()
  onMessage(messaging, (payload) => handler?.(payload))
}

/** Xoá token (ví dụ khi logout) */
export async function deleteCurrentToken() {
  const { messaging, registration } = await getMessagingReady()
  return await deleteToken(messaging, { serviceWorkerRegistration: registration })
}

export function listenMessagesFromServiceWorker(handler) {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'FCM_BG_MESSAGE') {
        handler?.(event.data.payload)
      }
    })
  }
}
