import React, { useEffect, useState } from 'react'
import {
  getExistingTokenIfGranted,
  requestPermissionAndGetToken,
  listenForegroundMessages,
  listenMessagesFromServiceWorker
} from '../firebase'

export default function OutAppTab() {
  const [token, setToken] = useState('')
  const [status, setStatus] = useState('Chưa Bật')
  const [messages, setMessages] = useState([])
  const [userId, setUserId] = useState(localStorage.getItem('outAppUserId') || 'tungnm')
  const [firebaseToken, setFirebaseToken] = useState(localStorage.getItem('outAppFirebaseToken') || '')
  const [eventType, setEventType] = useState(localStorage.getItem('outAppEventType') || 'ORDER_PAYMENT_CONFIRMED')
  const [correlationId, setCorrelationId] = useState(localStorage.getItem('outAppCorrelationId') || `ORDER-2025-${String(Date.now()).slice(-4)}`)
  const [templateId, setTemplateId] = useState(localStorage.getItem('outAppTemplateId') || 'ORDER_PROCESSED_SUCCESS')
  const [title, setTitle] = useState(localStorage.getItem('outAppTitle') || 'Thanh toán đơn hàng thành công')
  const [body, setBody] = useState(localStorage.getItem('outAppBody') || 'Đơn hàng của bạn đã được thanh toán. Khóa học của bạn sẽ được kích hoạt trong ít phút.')

  // helper: thêm message vào đầu danh sách
  function pushMessage(msg) {
    setMessages((prev) => [
      {
        id: Date.now() + Math.random(),
        title: msg?.notification?.title ?? 'Thông Báo',
        body: msg?.notification?.body ?? JSON.stringify(msg?.data ?? {}),
        data: msg?.data ?? {}
      },
      ...prev
    ])
  }

  useEffect(() => {
    // Không prompt: thử lấy token sẵn có
    (async () => {
      const t = await getExistingTokenIfGranted()
      if (t) {
        setToken(t)
        setStatus('✅ Sẵn Sàng')
      }
    })()

    // Handler cho foreground message (tab đang mở)
    const handleForegroundMessage = (payload) => {
      console.log('[Foreground] Received message:', payload)
      pushMessage(payload)

      // Hiển thị system notification ngay cả khi tab đang mở (foreground)
      if (Notification.permission === 'granted') {
        try {
          const title = payload?.notification?.title || payload?.data?.title || payload?.title || 'Thông báo mới'
          const body = payload?.notification?.body || payload?.data?.body || payload?.body || 'Bạn có thông báo mới'

          // Kiểm tra xem có thể tạo notification không
          if (!('Notification' in window)) {
            console.warn('[Foreground] Browser không hỗ trợ Notification API')
            return
          }

          const notificationOptions = {
            body: body,
            tag: payload?.data?.correlationId || payload?.data?.orderId || 'notification-' + Date.now(),
            data: payload.data || payload.notification?.data || {},
            requireInteraction: false,
            silent: false,
            renotify: true
          }

          // Chỉ thêm icon nếu không gây lỗi
          try {
            notificationOptions.icon = window.location.origin + '/favicon.ico'
            notificationOptions.badge = window.location.origin + '/favicon.ico'
          } catch (e) {
            console.warn('[Foreground] Không thể set icon:', e)
          }

          const notification = new Notification(title, notificationOptions)

          console.log('[Foreground] ✅ Created notification:', title)
          console.log('[Foreground] Notification object:', notification)

          notification.onclick = () => {
            console.log('[Foreground] Notification clicked')
            window.focus()
            notification.close()
          }

          notification.onshow = () => {
            console.log('[Foreground] ✅ Notification SHOWN (visible to user)')
          }

          notification.onerror = (error) => {
            console.error('[Foreground] ❌ Notification error:', error)
          }

          notification.onclose = () => {
            console.log('[Foreground] Notification closed by user')
          }

          // Auto close sau 10 giây nếu user không click
          setTimeout(() => {
            notification.close()
          }, 10000)

        } catch (e) {
          console.error('[Foreground] ❌ Error creating notification:', e)
          console.error('[Foreground] Error details:', JSON.stringify(e, null, 2))
        }
      } else {
        console.warn('[Foreground] Notification permission chưa được granted:', Notification.permission)
      }
    }

    // Handler cho message từ Service Worker (background)
    const handleServiceWorkerMessage = (payload) => {
      console.log('[OutAppTab] Received message from Service Worker:', payload)
      pushMessage(payload)
    }

    // Handler trực tiếp từ Service Worker message event
    const handleSWMessageEvent = (event) => {
      console.log('[OutAppTab] Service Worker message event:', event.data)
      if (event.data?.type === 'FCM_BG_MESSAGE') {
        console.log('[OutAppTab] ✅ Processing FCM_BG_MESSAGE:', event.data.payload)
        pushMessage(event.data.payload)
      }
    }

    // Đăng ký listeners
    listenForegroundMessages(handleForegroundMessage)
    listenMessagesFromServiceWorker(handleServiceWorkerMessage)

    // Đăng ký listener trực tiếp từ Service Worker message event
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSWMessageEvent)
      console.log('[OutAppTab] ✅ Registered Service Worker message listener')
    }

    // Cleanup khi component unmount
    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSWMessageEvent)
        console.log('[OutAppTab] Cleaned up Service Worker message listener')
      }
    }
  }, [])

  async function onEnable() {
    try {
      setStatus('⏳ Đang Yêu Cầu Quyền...')
      const t = await requestPermissionAndGetToken()
      setToken(t)
      setStatus('✅ Sẵn Sàng')
    } catch (e) {
      setStatus('❌ Lỗi: ' + e.message)
    }
  }

  function copyToken() {
    if (token) {
      navigator.clipboard.writeText(token)
      alert('✅ Đã sao chép Token vào clipboard!')
    }
  }

  function copyCurlCommand() {
    const apiBase = import.meta.env.VITE_API_BASE || 'http://27.71.25.208:9001'

    const fcmToken = firebaseToken || token || 'YOUR_FIREBASE_TOKEN_HERE'

    const curlCommand = `curl --location '${apiBase}/api/notify' \\
  --header 'Content-Type: application/json' \\
  --data-raw '{
    "eventId": null,
    "eventType": "${eventType}",
    "legalId": "LEGAL_LMS_01",
    "sourceSystem": "LMS-ONLINE",
    "priority": "HIGH",
    "correlationId": "${correlationId}",
    "scheduleAt": null,
    "title": "${title}",
    "body": "${body}",
    "audience": {
      "userIds": ["${userId}"],
      "preferredLocale": "vi-VN"
    },
    "template": {
      "templateId": "${templateId}",
      "version": 1,
      "locale": "vi-VN"
    },
    "data": {
      "orderId": "${correlationId}",
      "courseName": "Spring Boot Mastery",
      "amount": 1200000,
      "currency": "VND"
    },
    "metadata": {
      "firebaseTokens": {
        "${userId}": "${fcmToken}"
      },
      "userFullName": "Người dùng",
      "paymentMethod": "BANK_TRANSFER",
      "orderUrl": "https://lms-online.example.com/orders/${correlationId}"
    },
    "deliveryPlan": {
      "primary": "PUSH_NOTIFICATION",
      "fallback": ["EMAIL"],
      "fallbackDelaySeconds": null
    }
}'`

    navigator.clipboard.writeText(curlCommand)
    alert('✅ Đã sao chép câu lệnh curl vào clipboard!')
  }

  const handleConfigChange = (key, value, setter) => {
    setter(value)
    localStorage.setItem(`outApp${key}`, value)
  }

  // Auto-update firebaseToken when FCM token is available
  useEffect(() => {
    if (token) {
      // Cập nhật token vào firebaseToken nếu chưa có hoặc nếu token mới khác với token cũ
      if (!firebaseToken || firebaseToken !== token) {
        setFirebaseToken(token)
        localStorage.setItem('outAppFirebaseToken', token)
      }
    }
  }, [token]) // Bỏ firebaseToken khỏi dependency để tránh loop

  const handleTestNotification = () => {
    if (!token) {
      alert('⚠️ Vui lòng bật thông báo trước khi test!')
      return
    }

    // Tạo một notification mẫu trong trình duyệt (test local)
    if ('Notification' in window && Notification.permission === 'granted') {
      const notification = new Notification('🔔 Thông Báo Mẫu - Push Notification', {
        body: 'Đây là một thông báo push mẫu. Nếu bạn thấy thông báo này, nghĩa là browser đã cấp quyền. Thông báo từ FCM sẽ có format tương tự.',
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: 'test-notification',
        data: { type: 'test', timestamp: Date.now() }
      })

      // Cũng thêm vào danh sách trong trang
      pushMessage({
        notification: {
          title: '🔔 Thông Báo Mẫu - Push Notification',
          body: 'Đây là một thông báo push mẫu. Thông báo này xuất hiện ngoài trình duyệt.'
        },
        data: { type: 'test' }
      })

      notification.onclick = () => {
        window.focus()
        notification.close()
      }
    }
  }

  const checkServiceWorker = async () => {
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.getRegistration()
        if (registration) {
          console.log('✅ Service Worker đã đăng ký:', registration.scope)
          console.log('Service Worker state:', registration.active?.state)

          // Kiểm tra xem SW có listen message không
          if (registration.active) {
            registration.active.postMessage({ type: 'PING' })
            console.log('✅ Đã gửi PING message đến Service Worker')
          }

          const info = `✅ Service Worker đã active!\n\n` +
            `Scope: ${registration.scope}\n` +
            `State: ${registration.active?.state}\n\n` +
            `💡 Mở Console để xem log từ Service Worker khi nhận push notification.`
          alert(info)
        } else {
          alert('❌ Service Worker chưa được đăng ký. Hãy refresh trang.')
        }
      } catch (e) {
        console.error('Error checking SW:', e)
        alert('❌ Lỗi khi kiểm tra Service Worker: ' + e.message)
      }
    } else {
      alert('❌ Browser không hỗ trợ Service Worker')
    }
  }

  const testBackendAPI = async () => {
    if (!token) {
      alert('⚠️ Vui lòng bật thông báo và có token trước khi test!')
      return
    }

    const apiBase = import.meta.env.VITE_API_BASE || 'http://27.71.25.208:9001'
    const fcmToken = firebaseToken || token

    const payload = {
      eventId: null,
      eventType: eventType,
      legalId: "LEGAL_LMS_01",
      sourceSystem: "LMS-ONLINE",
      priority: "HIGH",
      correlationId: correlationId,
      scheduleAt: null,
      title: title,
      body: body,
      audience: {
        userIds: [userId],
        preferredLocale: "vi-VN"
      },
      template: {
        templateId: templateId,
        version: 1,
        locale: "vi-VN"
      },
      data: {
        orderId: correlationId,
        courseName: "Spring Boot Mastery",
        amount: 1200000,
        currency: "VND"
      },
      metadata: {
        firebaseTokens: {
          [userId]: fcmToken
        },
        userFullName: "Người dùng",
        paymentMethod: "BANK_TRANSFER",
        orderUrl: `https://lms-online.example.com/orders/${correlationId}`
      },
      deliveryPlan: {
        primary: "PUSH_NOTIFICATION",
        fallback: ["EMAIL"],
        fallbackDelaySeconds: null
      }
    }

    try {
      const response = await fetch(`${apiBase}/api/notify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
      })

      const result = await response.json()
      console.log('📡 Backend API Response:', result)

      const message = `📡 Backend Response:\n\n` +
        `Status: ${response.status} ${response.statusText}\n\n` +
        `Response:\n${JSON.stringify(result, null, 2)}\n\n` +
        `💡 Kiểm tra Console để xem chi tiết.`

      alert(message)
    } catch (e) {
      console.error('❌ Error calling backend:', e)

      // Kiểm tra nếu là lỗi CORS
      if (e.message.includes('CORS') || e.message.includes('Failed to fetch') || e.message.includes('NetworkError')) {
        const corsMessage = `❌ Lỗi CORS (Cross-Origin Resource Sharing)\n\n` +
          `Backend không cho phép gọi API từ browser.\n\n` +
          `💡 <strong>Cách khắc phục:</strong>\n` +
          `1. Dùng câu lệnh cURL từ terminal (không bị CORS)\n` +
          `2. Click nút "📋 Copy cURL" ở trên để copy câu lệnh\n` +
          `3. Paste vào terminal và chạy\n\n` +
          `Hoặc backend cần cấu hình CORS để cho phép origin: ${window.location.origin}`

        alert(corsMessage)
      } else {
        alert('❌ Lỗi khi gọi backend API: ' + e.message)
      }
    }
  }

  return (
    <div className="out-app-container">
      <div className="card explanation-card">
        <div className="explanation-header">
          <span className="icon-badge">💡</span>
          <h3>Thông Báo Ngoài Trình Duyệt (Push Notification) là gì?</h3>
        </div>
        <p className="explanation-text">
          <strong>Thông báo push</strong> xuất hiện <strong>bên ngoài trình duyệt</strong>, ngay cả khi bạn đã đóng trang web.
          Giống như thông báo từ ứng dụng trên điện thoại - xuất hiện ở góc màn hình, có tiếng "ding",
          và bạn có thể thấy ngay cả khi không mở trình duyệt.
        </p>
        <ul className="explanation-list">
          <li>✅ Hiển thị ngay cả khi trình duyệt đã đóng</li>
          <li>✅ Xuất hiện như popup ngoài màn hình</li>
          <li>✅ Có tiếng thông báo và icon</li>
          <li>✅ Cần cấp quyền từ người dùng lần đầu tiên</li>
          <li>✅ Dùng Firebase Cloud Messaging (FCM) để gửi</li>
        </ul>
      </div>

      <div className="card header-card">
        <h2>🔔 Thông Báo Ngoài Trình Duyệt (Firebase FCM)</h2>
        <p className="description">
          Bấm nút "Bật Thông Báo" để cho phép trình duyệt nhận thông báo push.
          Trình duyệt sẽ hỏi bạn có cho phép hay không - hãy chọn "Cho phép" nhé!
        </p>
      </div>

      <div className="card">
        <button className="btn btn-primary" onClick={onEnable}>
          🔔 Bật Thông Báo Push
        </button>
        <p className="status-text"><b>Trạng Thái:</b> {status}</p>
        {token && (
          <div className="debug-info" style={{marginTop: '16px', padding: '12px', background: '#f0f9ff', borderRadius: '8px', border: '1px solid #bae6fd'}}>
            <p style={{margin: '0 0 8px 0', fontSize: '13px', color: '#0369a1', fontWeight: '600'}}>
              🔍 Debug Info:
            </p>
            <ul style={{margin: '0', paddingLeft: '20px', fontSize: '12px', color: '#0c4a6e'}}>
              <li>Service Worker: Kiểm tra Console (F12) → Application → Service Workers</li>
              <li>Token: {token.substring(0, 30)}...</li>
              <li>Notification Permission: {Notification.permission}</li>
              <li>💡 <strong>Lưu ý:</strong> Nếu không nhận được thông báo, hãy:
                <ul style={{marginTop: '4px'}}>
                  <li>Mở DevTools (F12) → Console để xem log từ Service Worker</li>
                  <li>Kiểm tra tab Application → Service Workers để xem SW có active không</li>
                  <li>Thử đóng tab và gửi lại để test background notification</li>
                  <li>Kiểm tra xem browser có block notification không (biểu tượng 🔔 trên thanh địa chỉ)</li>
                </ul>
              </li>
            </ul>
          </div>
        )}
      </div>

      {token && (
        <>
          <div className="card">
            <div className="token-section">
              <b>🔑 Mã Token FCM:</b>
              <p className="token-description">Token này dùng để gửi thông báo đến trình duyệt này. Backend sẽ dùng token này để gửi push notification.</p>
              <pre className="token-pre">{token}</pre>
              <button className="btn" onClick={copyToken}>📋 Sao Chép Token</button>
            </div>
          </div>

          <div className="card curl-card">
            <div className="curl-header">
              <h3>💻 Câu Lệnh cURL cho Developer</h3>
              <button className="btn btn-copy-curl" onClick={copyCurlCommand}>
                📋 Copy cURL
              </button>
            </div>

            <div className="curl-config">
              <div className="curl-input-group">
                <label htmlFor="outAppUserId">👤 User ID:</label>
                <input
                  id="outAppUserId"
                  type="text"
                  value={userId}
                  onChange={(e) => handleConfigChange("UserId", e.target.value, setUserId)}
                  placeholder="tungnm"
                  className="curl-input"
                />
              </div>

              <div className="curl-input-group">
                <label htmlFor="outAppFirebaseToken">🔥 Firebase Token (FCM):</label>
                <input
                  id="outAppFirebaseToken"
                  type="text"
                  value={firebaseToken || token || ''}
                  onChange={(e) => handleConfigChange("FirebaseToken", e.target.value, setFirebaseToken)}
                  placeholder={token || "Nhập Firebase token hoặc bật thông báo để tự động điền"}
                  className="curl-input"
                />
                {token && (
                  <small style={{color: '#10b981', fontSize: '12px', marginTop: '4px', display: 'block'}}>
                    ✅ Token từ FCM đã được tự động điền: {token.substring(0, 30)}...
                  </small>
                )}
                {!token && (
                  <small style={{color: '#fbbf24', fontSize: '12px', marginTop: '4px', display: 'block'}}>
                    ⚠️ Vui lòng bật thông báo ở trên để tự động lấy Firebase token
                  </small>
                )}
              </div>

              <div className="curl-input-group">
                <label htmlFor="outAppEventType">📋 Event Type:</label>
                <select
                  id="outAppEventType"
                  value={eventType}
                  onChange={(e) => handleConfigChange("EventType", e.target.value, setEventType)}
                  className="curl-input"
                >
                  <option value="ORDER_PAYMENT_CONFIRMED">ORDER_PAYMENT_CONFIRMED</option>
                  <option value="ORDER_CREATED_CUSTOMER">ORDER_CREATED_CUSTOMER</option>
                  <option value="ORDER_STATUS_UPDATE">ORDER_STATUS_UPDATE</option>
                </select>
              </div>

              <div className="curl-input-group">
                <label htmlFor="outAppTemplateId">📝 Template ID:</label>
                <select
                  id="outAppTemplateId"
                  value={templateId}
                  onChange={(e) => handleConfigChange("TemplateId", e.target.value, setTemplateId)}
                  className="curl-input"
                >
                  <option value="ORDER_PROCESSED_SUCCESS">ORDER_PROCESSED_SUCCESS</option>
                  <option value="ORDER_CREATED_ADMIN_ALERT">ORDER_CREATED_ADMIN_ALERT</option>
                </select>
              </div>

              <div className="curl-input-group">
                <label htmlFor="outAppCorrelationId">🔗 Correlation ID:</label>
                <input
                  id="outAppCorrelationId"
                  type="text"
                  value={correlationId}
                  onChange={(e) => handleConfigChange("CorrelationId", e.target.value, setCorrelationId)}
                  placeholder="ORDER-2025-0002"
                  className="curl-input"
                />
              </div>

              <div className="curl-input-group">
                <label htmlFor="outAppTitle">📌 Tiêu đề:</label>
                <input
                  id="outAppTitle"
                  type="text"
                  value={title}
                  onChange={(e) => handleConfigChange("Title", e.target.value, setTitle)}
                  placeholder="Thanh toán đơn hàng thành công"
                  className="curl-input"
                />
              </div>

              <div className="curl-input-group">
                <label htmlFor="outAppBody">📄 Nội dung:</label>
                <textarea
                  id="outAppBody"
                  value={body}
                  onChange={(e) => handleConfigChange("Body", e.target.value, setBody)}
                  placeholder="Nội dung thông báo"
                  className="curl-input curl-textarea"
                  rows="3"
                />
              </div>
            </div>

            <p className="curl-description">
              Dùng câu lệnh cURL này để test gửi push notification (PUSH_NOTIFICATION) từ terminal/command line:
            </p>
            <pre className="curl-pre">
{`curl --location '${import.meta.env.VITE_API_BASE || 'http://27.71.25.208:9001'}/api/notify' \\
  --header 'Content-Type: application/json' \\
  --data-raw '{
    "eventId": null,
    "eventType": "${eventType}",
    "legalId": "LEGAL_LMS_01",
    "sourceSystem": "LMS-ONLINE",
    "priority": "HIGH",
    "correlationId": "${correlationId}",
    "scheduleAt": null,
    "title": "${title}",
    "body": "${body}",
    "audience": {
      "userIds": ["${userId}"],
      "preferredLocale": "vi-VN"
    },
    "template": {
      "templateId": "${templateId}",
      "version": 1,
      "locale": "vi-VN"
    },
    "data": {
      "orderId": "${correlationId}",
      "courseName": "Spring Boot Mastery",
      "amount": 1200000,
      "currency": "VND"
    },
    "metadata": {
      "firebaseTokens": {
        "${userId}": "${firebaseToken || token || 'YOUR_FIREBASE_TOKEN_HERE'}"
      },
      "userFullName": "Người dùng",
      "paymentMethod": "BANK_TRANSFER",
      "orderUrl": "https://lms-online.example.com/orders/${correlationId}"
    },
    "deliveryPlan": {
      "primary": "PUSH_NOTIFICATION",
      "fallback": ["EMAIL"],
      "fallbackDelaySeconds": null
    }
}'`}
            </pre>
            <p className="curl-tip">
              💡 <strong>Lưu ý:</strong> Thông báo sẽ được gửi qua Push Notification (PUSH_NOTIFICATION) đến người dùng có <code>userId</code> là <code>{userId}</code> với token FCM.
            </p>
          </div>
        </>
      )}

      <div className="card">
        <div className="test-section">
          <h3>🧪 Test & Debug</h3>
          <p className="test-description">
            Test thông báo local (từ browser) và kiểm tra Service Worker:
          </p>
          <div style={{display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '12px'}}>
            <button
              className="btn btn-test"
              onClick={handleTestNotification}
              disabled={!token || Notification.permission !== 'granted'}
            >
              📨 Test Thông Báo Local
            </button>
            <button
              className="btn"
              onClick={checkServiceWorker}
              style={{background: '#3b82f6', color: 'white', border: 'none'}}
            >
              🔍 Kiểm Tra Service Worker
            </button>
            <button
              className="btn"
              onClick={testBackendAPI}
              disabled={!token}
              style={{background: '#10b981', color: 'white', border: 'none'}}
              title="Có thể bị lỗi CORS - nên dùng cURL từ terminal"
            >
              📡 Test Backend API (Có thể lỗi CORS)
            </button>
          </div>
          {(!token || Notification.permission !== 'granted') && (
            <p className="test-warning">⚠️ Vui lòng bật thông báo trước khi test!</p>
          )}
          <div style={{marginTop: '16px', padding: '12px', background: '#fef3c7', borderRadius: '8px', border: '1px solid #fbbf24'}}>
            <p style={{margin: '0 0 8px 0', fontSize: '13px', color: '#92400e', fontWeight: '600'}}>
              ⚠️ Nếu không nhận được thông báo popup ngoài trình duyệt:
            </p>
            <ol style={{margin: '0', paddingLeft: '20px', fontSize: '12px', color: '#78350f'}}>
              <li><strong>Xem Console Log:</strong> Mở DevTools (F12) → Console và tìm:
                <ul style={{marginTop: '4px', marginBottom: '4px'}}>
                  <li><code>[SW] onBackgroundMessage</code> → SW đã nhận message từ FCM ✓</li>
                  <li><code>[SW] ✅ Notification shown successfully!</code> → Notification đã được hiển thị ✓</li>
                  <li><code>[SW] ❌ Error showing notification</code> → Có lỗi khi hiển thị ✗</li>
                </ul>
              </li>
              <li><strong>Test Background:</strong>
                <ul style={{marginTop: '4px', marginBottom: '4px'}}>
                  <li><strong>Đóng tab này hoặc minimize browser</strong></li>
                  <li>Chạy lại cURL command từ terminal</li>
                  <li>Kiểm tra xem có popup notification không</li>
                  <li>Notification sẽ hiện ở góc màn hình (Mac) hoặc system tray (Windows)</li>
                </ul>
              </li>
              <li><strong>Kiểm tra Browser Settings:</strong>
                <ul style={{marginTop: '4px', marginBottom: '4px'}}>
                  <li>Mac: System Settings → Notifications → Chrome/Safari → Cho phép notifications</li>
                  <li>Windows: Settings → System → Notifications → Cho phép notifications</li>
                  <li>Kiểm tra xem có phải "Do Not Disturb" mode đang bật không</li>
                </ul>
              </li>
              <li><strong>Kiểm tra Token:</strong> Đảm bảo token trong curl command khớp với token hiện tại</li>
            </ol>
            <div style={{margin: '12px 0 0 0', padding: '10px', background: '#dbeafe', borderRadius: '6px', border: '1px solid #93c5fd'}}>
              <p style={{margin: '0 0 6px 0', fontSize: '12px', color: '#1e40af', fontWeight: '600'}}>
                💡 Quan trọng - Khi tab đang mở:
              </p>
              <p style={{margin: '0', fontSize: '11px', color: '#1e3a8a'}}>
                Nếu tab đang mở (foreground), notification có thể không hiện popup nhưng vẫn được thêm vào danh sách.
                <strong>Hãy đóng tab hoặc minimize browser, sau đó chạy lại cURL</strong> để test background notification.
                Hoặc xem Console để kiểm tra log <code>[SW] ✅ Notification shown successfully!</code>
              </p>
            </div>
            <div style={{margin: '12px 0 0 0', padding: '10px', background: '#fee2e2', borderRadius: '6px', border: '1px solid #fca5a5'}}>
              <p style={{margin: '0 0 6px 0', fontSize: '12px', color: '#991b1b', fontWeight: '600'}}>
                ⚠️ Lưu ý về CORS:
              </p>
              <p style={{margin: '0', fontSize: '11px', color: '#7f1d1d'}}>
                Nút "📡 Test Backend API" có thể bị lỗi CORS. <strong>Nên dùng cURL từ terminal</strong> để test.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>📬 Danh Sách Thông Báo Đã Nhận</h3>
        {messages.length === 0 ? (
          <p className="no-messages">Chưa có thông báo nào. Thử gửi thông báo mẫu hoặc đợi thông báo từ server!</p>
        ) : (
          <ul className="messages-list">
            {messages.map(m => (
              <li key={m.id} className="message-item">
                <div className="message-title">{m.title}</div>
                <div className="message-body">{m.body}</div>
                {Object.keys(m.data||{}).length>0 && (
                  <pre className="message-data">
                    {JSON.stringify(m.data, null, 2)}
                  </pre>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
