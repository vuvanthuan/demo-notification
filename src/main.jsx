// src/main.jsx
import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

export const swReady = (async () => {
  if (!('serviceWorker' in navigator)) return null
  // Đăng ký ngay (không chờ window.load)
  try {
    const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' })
    console.log('[SW] registered:', reg.scope)
    // Đợi SW “active”
    await navigator.serviceWorker.ready
    return reg
  } catch (e) {
    console.error('[SW] register failed', e)
    return null
  }
})()

createRoot(document.getElementById('root')).render(<App />)
