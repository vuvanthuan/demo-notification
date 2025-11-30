import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync } from 'fs'
import { resolve } from 'path'

// Load env variables
function loadEnv() {
  try {
    const envFile = readFileSync('.env', 'utf-8')
    const env = {}
    envFile.split('\n').forEach(line => {
      const match = line.match(/^([^#][^=]+)=(.*)$/)
      if (match) {
        const key = match[1].trim()
        const value = match[2].trim().replace(/^["']|["']$/g, '')
        env[key] = value
      }
    })
    return env
  } catch (e) {
    return {}
  }
}

const env = loadEnv()

// Vite plugin để inject Firebase config vào Service Worker
function injectFirebaseConfigPlugin() {
  return {
    name: 'inject-firebase-config',
    buildStart() {
      // Inject config vào Service Worker trong quá trình build/dev
      const swPath = resolve(__dirname, 'public/firebase-messaging-sw.js')
      try {
        let swContent = readFileSync(swPath, 'utf-8')

        const firebaseConfig = {
          apiKey: env.VITE_FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || 'AIzaSyAKEMvPiKd0bC44WqPinw6tJb71zYthW1M',
          authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || process.env.VITE_FIREBASE_AUTH_DOMAIN || 'notification-dev-87b46.firebaseapp.com',
          projectId: env.VITE_FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'notification-dev-87b46',
          storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || process.env.VITE_FIREBASE_STORAGE_BUCKET || 'notification-dev-87b46.firebasestorage.app',
          messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '320185693076',
          appId: env.VITE_FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID || '1:320185693076:web:0c11bdcef16e5cb8319581',
        }

        const configString = JSON.stringify(firebaseConfig, null, 2)
          .replace(/"([^"]+)":/g, '$1:')
          .replace(/"/g, '"')

        swContent = swContent.replace(
          /firebase\.initializeApp\(\{[^}]+\}\)/s,
          `firebase.initializeApp(${configString})`
        )

        writeFileSync(swPath, swContent)
        console.log('✅ Firebase config đã được inject vào Service Worker')
      } catch (e) {
        console.warn('⚠️ Could not inject Firebase config into SW:', e.message)
      }
    }
  }
}

// https dev server is optional; localhost works for notifications without https.
export default defineConfig({
  plugins: [
    react(),
    injectFirebaseConfigPlugin()
  ],
  server: {
    port: 5173,
    host: true
  },
  define: {
    global: 'globalThis',
  },
})
