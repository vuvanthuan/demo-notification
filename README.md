# React Web Push Demo

Demo ứng dụng thông báo với 2 loại: In-App (WebSocket) và Out-App (Firebase Push Notification).

## 🚀 Cài đặt

```bash
npm install
```

## ⚙️ Cấu hình

1. Copy file `.env.example` thành `.env`:
```bash
cp .env.example .env
```

2. Điền các thông tin Firebase vào file `.env`:
```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-auth-domain
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-storage-bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
VITE_FIREBASE_MEASUREMENT_ID=your-measurement-id
VITE_FIREBASE_VAPID_PUBLIC_KEY=your-vapid-key
```

3. Cấu hình API và WebSocket:
```env
VITE_API_BASE=http://your-backend-url:port
VITE_WS_BASE=ws://your-websocket-url
VITE_WS_ENDPOINT=/ws
```

## 🏃 Chạy ứng dụng

### Development
```bash
npm run dev
```

### Production Build
```bash
npm run build
npm run preview
```

### HTTPS (cho test Push Notification trên remote device)
```bash
npm run serve:https
```

## 📝 Lưu ý

- File `.env` sẽ **KHÔNG** được commit lên GitHub (đã có trong `.gitignore`)
- Copy `.env.example` và điền thông tin thực tế của bạn
- Firebase config sẽ được tự động inject vào Service Worker khi build

## 🔐 Bảo mật

**KHÔNG** commit file `.env` lên GitHub! File này chứa thông tin nhạy cảm:
- Firebase API keys
- VAPID keys
- Backend URLs

Chỉ commit file `.env.example` (không có giá trị thực) để làm mẫu.
# demo-notification
