// Firebase Messaging Service Worker (background web push)
/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js')

// IMPORTANT: Firebase config sẽ được inject tự động từ .env trong quá trình build
// Nếu không có .env, sẽ dùng default values
// Để config, thêm các biến vào .env:
// VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, etc.
firebase.initializeApp({
  apiKey: "AIzaSyAKEMvPiKd0bC44WqPinw6tJb71zYthW1M",
  authDomain: "notification-dev-87b46.firebaseapp.com",
  projectId: "notification-dev-87b46",
  storageBucket: "notification-dev-87b46.firebasestorage.app",
  messagingSenderId: "320185693076",
  appId: "1:320185693076:web:0c11bdcef16e5cb8319581"
});

const messaging = firebase.messaging()

// Khi nhận push ở background: hiện system notification + gửi payload về tất cả tab
messaging.onBackgroundMessage((payload) => {
  console.log('[SW] onBackgroundMessage - Full payload:', JSON.stringify(payload, null, 2))

  // Xử lý nhiều format payload khác nhau từ backend
  let title = 'Thông báo mới'
  let body = 'Bạn có thông báo mới'
  let data = {}

  // Format 1: payload.notification.title (FCM standard)
  if (payload.notification?.title) {
    title = payload.notification.title
    body = payload.notification.body || body
  }
  // Format 2: payload.data.title (custom format từ backend)
  else if (payload.data?.title) {
    title = payload.data.title
    body = payload.data.body || payload.data.message || body
  }
  // Format 3: payload.title (flat format)
  else if (payload.title) {
    title = payload.title
    body = payload.body || payload.message || body
  }

  // Lấy data
  data = payload.data || payload.notification?.data || {}

  console.log('[SW] Parsed notification - title:', title, 'body:', body)

  const options = {
    body: body,
    data: data,
    tag: payload.data?.correlationId || payload.data?.orderId || 'notification-' + Date.now(),
    requireInteraction: false,
    vibrate: [200, 100, 200],
    timestamp: Date.now(),
    silent: false,
    renotify: true
  }

  // Icon không bắt buộc - một số browser có thể bỏ qua nếu file không tồn tại
  // Thử thêm icon nếu có thể
  try {
    options.icon = '/favicon.ico'
    options.badge = '/favicon.ico'
  } catch (e) {
    // Bỏ qua nếu không set được icon
  }

  console.log('[SW] Attempting to show notification with options:', options)

  // GỬI PAYLOAD VỀ TRANG TRƯỚC (để render trong UI ngay lập tức)
  // Đảm bảo gửi về tất cả clients (tabs đang mở) và đợi hoàn thành
  const sendMessageToClients = self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true
  })
    .then((clients) => {
      console.log('[SW] Found', clients.length, 'client(s) to send message to')

      if (clients.length === 0) {
        console.warn('[SW] ⚠️ No clients found - message will be queued for when page opens')
        return Promise.resolve()
      }

      // Gửi message đến tất cả clients
      const sendPromises = clients.map((client) => {
        return client.postMessage({
          type: 'FCM_BG_MESSAGE',
          payload: payload
        })
          .then(() => {
            console.log('[SW] ✅ Message sent to client:', client.url)
          })
          .catch(err => {
            console.error('[SW] ❌ Error sending message to client:', client.url, err)
          })
      })

      return Promise.all(sendPromises)
    })
    .catch(err => {
      console.error('[SW] ❌ Error matching clients:', err)
    })

  // Đảm bảo message được gửi về clients và notification được hiển thị
  return Promise.all([
    sendMessageToClients,
    self.registration.showNotification(title, options)
  ])
    .then(() => {
      console.log('[SW] ✅ Notification shown and message sent to clients successfully!')
    })
    .catch(err => {
      console.error('[SW] ❌ Error:', err)
      console.error('[SW] Error details:', JSON.stringify(err, null, 2))
    })
})

// Click vào notification -> mở route
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification clicked:', event.notification.data)
  event.notification.close()

  const url = event.notification?.data?.orderUrl ||
              event.notification?.data?.route ||
              '/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        // Nếu đã có tab mở, focus vào tab đó
        for (const client of clients) {
          if (client.url === url && 'focus' in client) {
            return client.focus()
          }
        }
        // Nếu chưa có tab, mở tab mới
        if (self.clients.openWindow) {
          return self.clients.openWindow(url)
        }
      })
  )
})

// Debug: log tất cả events
self.addEventListener('notificationclose', (event) => {
  console.log('[SW] Notification closed:', event.notification.tag)
})

self.addEventListener('notificationerror', (event) => {
  console.error('[SW] Notification error:', event)
})
