import React, { useEffect, useMemo, useRef, useState } from "react";
import NotificationBell from "./NotificationBell.jsx";
import NotificationList from "./NotificationList.jsx";
import { createStompClient } from "../ws.js";
// import { fetchUnread, markRead, markAllRead } from "../api.js";

function getOrCreateDeviceId() {
  let id = localStorage.getItem("deviceId");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("deviceId", id);
  }
  return id;
}

export default function InAppTab() {
  const [userId, setUserId] = useState(localStorage.getItem("userId") || "tungnm");
  const [connected, setConnected] = useState(false);
  const [unread, setUnread] = useState([]);
  const [open, setOpen] = useState(true);
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const clientRef = useRef(null);

  // API config states
  const [eventType, setEventType] = useState(localStorage.getItem("inAppEventType") || "ORDER_CREATED_CUSTOMER");
  const [correlationId, setCorrelationId] = useState(localStorage.getItem("inAppCorrelationId") || `ORDER-2025-${String(Date.now()).slice(-4)}`);
  const [templateId, setTemplateId] = useState(localStorage.getItem("inAppTemplateId") || "ORDER_PROCESSED_SUCCESS");
  const [title, setTitle] = useState(localStorage.getItem("inAppTitle") || "Thông báo đơn hàng");
  const [body, setBody] = useState(localStorage.getItem("inAppBody") || "Đơn hàng của bạn đã được xử lý thành công");

  const connect = async () => {
    try {
      const data = null;//await fetchUnread(userId, 50);
      setUnread(data || []);
    } catch (e) {
      console.warn("Load unread failed", e?.message);
    }

    clientRef.current = createStompClient({
      userId,
      deviceId,
      onConnect: () => setConnected(true),
      onDisconnect: () => setConnected(false),
      onMessage: (payload) => setUnread((prev) => [payload, ...prev]),
    });
  };

  const disconnect = () => {
    clientRef.current?.deactivate();
    clientRef.current = null;
  };

  useEffect(() => {
    connect();
    return () => disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const onMarkRead = async (id) => {
    try {
      // await markRead(userId, id);
      // setUnread((prev) => prev.filter((n) => n.id !== id));
      setUnread((prev) => prev.filter((n) => n.id !== id));
    } catch (e) {
      alert("Đánh dấu đã đọc thất bại: " + e?.message);
    }
  };

  const onMarkAll = async () => {
    try {
      // await markAllRead(userId);
      setUnread([]);
    } catch (e) {
      alert("Đánh dấu tất cả thất bại: " + e?.message);
    }
  };

  const onChangeUser = () => {
    const v = prompt("Nhập mã người dùng (userId)", userId);
    if (!v) return;
    localStorage.setItem("userId", v);
    setUserId(v);
  };

  function copyCurlCommand() {
    const apiBase = import.meta.env.VITE_API_BASE || 'http://27.71.25.208:9001'
    const now = new Date()
    const dateStr = now.toLocaleDateString('vi-VN').replace(/\//g, '-') + ' ' + now.toLocaleTimeString('vi-VN')

    const curlCommand = `curl --location '${apiBase}/api/notify' \\
  --header 'Content-Type: application/json' \\
  --data-raw '{
    "eventId": null,
    "eventType": "${eventType}",
    "legalId": "LEGAL_LMS_01",
    "sourceSystem": "LMS-ONLINE",
    "priority": "MEDIUM",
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
      "customerName": "Người dùng",
      "orderDate": "${dateStr}",
      "brand": "",
      "totalAmount": 1200000,
      "currency": "VND",
      "supportEmail": "lms.support@gmail.com"
    },
    "metadata": {
      "userFullName": "Người dùng",
      "orderUrl": "https://lms-online.example.com/orders/${correlationId}"
    },
    "deliveryPlan": {
      "primary": "IN_APP",
      "fallback": ["EMAIL"],
      "fallbackDelaySeconds": null
    }
}'`

    navigator.clipboard.writeText(curlCommand)
    alert('✅ Đã sao chép câu lệnh curl vào clipboard!')
  }

  const handleConfigChange = (key, value, setter) => {
    setter(value)
    localStorage.setItem(`inApp${key}`, value)
  }

  const handleTestNotification = () => {
    const testNotification = {
      id: Date.now(),
      title: "🔔 Thông Báo Mẫu - In-App",
      body: "Đây là một thông báo mẫu trong ứng dụng. Thông báo này chỉ hiển thị khi bạn đang mở trang web này.",
      data: {
        clickAction: "#",
        type: "test"
      }
    };
    setUnread((prev) => [testNotification, ...prev]);
  };

  return (
    <div className="in-app-container">
      <div className="card explanation-card">
        <div className="explanation-header">
          <span className="icon-badge">💡</span>
          <h3>Thông Báo Trong Ứng Dụng (In-App) là gì?</h3>
        </div>
        <p className="explanation-text">
          <strong>Thông báo trong ứng dụng</strong> chỉ xuất hiện <strong>khi bạn đang mở trang web</strong>.
          Giống như khi bạn đang dùng Facebook và có thông báo "Bạn có tin nhắn mới" hiện trong trang web,
          không phải popup bên ngoài trình duyệt.
        </p>
        <ul className="explanation-list">
          <li>✅ Chỉ hiển thị khi trang web đang mở</li>
          <li>✅ Không cần cấp quyền từ trình duyệt</li>
          <li>✅ Hoạt động ngay cả khi trình duyệt đang ở chế độ nền</li>
          <li>✅ Dùng WebSocket để nhận thông báo theo thời gian thực</li>
        </ul>
      </div>

      <div className="card header-card">
        <div>
          <h2>📱 Thông Báo Trong Ứng Dụng (WebSocket)</h2>
          <div className={`status ${connected ? "ok" : "bad"}`}>
            {connected ? "✅ Đã Kết Nối" : "❌ Chưa Kết Nối"}
          </div>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={onChangeUser}>Người dùng: {userId}</button>
          <NotificationBell count={unread.length} onClick={() => setOpen(!open)} />
        </div>
      </div>

      <div className="card">
        <div className="test-section">
          <h3>🧪 Test Thông Báo</h3>
          <p className="test-description">Bấm nút bên dưới để gửi một thông báo mẫu:</p>
          <button className="btn btn-test" onClick={handleTestNotification}>
            📨 Gửi Thông Báo Mẫu
          </button>
        </div>
      </div>

      {open && (
        <div className="notifications-section">
          <div className="controls">
            <button className="btn" onClick={onMarkAll}>✅ Đánh Dấu Tất Cả Đã Đọc</button>
          </div>
          <NotificationList items={unread} onMarkRead={onMarkRead} />
        </div>
      )}

      <div className="card info-card">
        <div><b>Mã Thiết Bị (deviceId):</b> <code>{deviceId}</code></div>
        <div className="tip-text">
          💡 <strong>Mẹo demo:</strong> Mở 2 tab hoặc 2 profile trình duyệt khác nhau để test gửi thông báo cho nhiều thiết bị.
          Đổi <code>userId</code> để test gửi thông báo cho người dùng khác nhau.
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
            <label htmlFor="inAppUserId">👤 User ID:</label>
            <input
              id="inAppUserId"
              type="text"
              value={userId}
              onChange={(e) => {
                const v = e.target.value
                setUserId(v)
                localStorage.setItem("userId", v)
              }}
              placeholder="tungnm"
              className="curl-input"
            />
          </div>

          <div className="curl-input-group">
            <label htmlFor="inAppEventType">📋 Event Type:</label>
            <select
              id="inAppEventType"
              value={eventType}
              onChange={(e) => handleConfigChange("EventType", e.target.value, setEventType)}
              className="curl-input"
            >
              <option value="ORDER_CREATED_CUSTOMER">ORDER_CREATED_CUSTOMER</option>
              <option value="ORDER_PAYMENT_CONFIRMED">ORDER_PAYMENT_CONFIRMED</option>
              <option value="ORDER_STATUS_UPDATE">ORDER_STATUS_UPDATE</option>
            </select>
          </div>

          <div className="curl-input-group">
            <label htmlFor="inAppTemplateId">📝 Template ID:</label>
            <select
              id="inAppTemplateId"
              value={templateId}
              onChange={(e) => handleConfigChange("TemplateId", e.target.value, setTemplateId)}
              className="curl-input"
            >
              <option value="ORDER_PROCESSED_SUCCESS">ORDER_PROCESSED_SUCCESS</option>
              <option value="ORDER_CREATED_ADMIN_ALERT">ORDER_CREATED_ADMIN_ALERT</option>
            </select>
          </div>

          <div className="curl-input-group">
            <label htmlFor="inAppCorrelationId">🔗 Correlation ID:</label>
            <input
              id="inAppCorrelationId"
              type="text"
              value={correlationId}
              onChange={(e) => handleConfigChange("CorrelationId", e.target.value, setCorrelationId)}
              placeholder="ORDER-2025-0001"
              className="curl-input"
            />
          </div>

          <div className="curl-input-group">
            <label htmlFor="inAppTitle">📌 Tiêu đề:</label>
            <input
              id="inAppTitle"
              type="text"
              value={title}
              onChange={(e) => handleConfigChange("Title", e.target.value, setTitle)}
              placeholder="Thông báo đơn hàng"
              className="curl-input"
            />
          </div>

          <div className="curl-input-group">
            <label htmlFor="inAppBody">📄 Nội dung:</label>
            <textarea
              id="inAppBody"
              value={body}
              onChange={(e) => handleConfigChange("Body", e.target.value, setBody)}
              placeholder="Nội dung thông báo"
              className="curl-input curl-textarea"
              rows="3"
            />
          </div>
        </div>

        <p className="curl-description">
          Dùng câu lệnh cURL này để test gửi thông báo in-app từ terminal/command line:
        </p>
        <pre className="curl-pre">
{`curl --location '${import.meta.env.VITE_API_BASE || 'http://27.71.25.208:9001'}/api/notify' \\
  --header 'Content-Type: application/json' \\
  --data-raw '{
    "eventId": null,
    "eventType": "${eventType}",
    "legalId": "LEGAL_LMS_01",
    "sourceSystem": "LMS-ONLINE",
    "priority": "MEDIUM",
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
      "customerName": "Người dùng",
      "orderDate": "24-11-2025 12:00:00",
      "brand": "",
      "totalAmount": 1200000,
      "currency": "VND",
      "supportEmail": "lms.support@gmail.com"
    },
    "metadata": {
      "userFullName": "Người dùng",
      "orderUrl": "https://lms-online.example.com/orders/${correlationId}"
    },
    "deliveryPlan": {
      "primary": "IN_APP",
      "fallback": ["EMAIL"],
      "fallbackDelaySeconds": null
    }
}'`}
        </pre>
        <p className="curl-tip">
          💡 <strong>Lưu ý:</strong> Thông báo sẽ được gửi qua WebSocket (IN_APP) đến người dùng có <code>userId</code> là <code>{userId}</code>.
        </p>
      </div>
    </div>
  );
}
