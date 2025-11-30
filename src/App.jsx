import React, { useState } from 'react'
import InAppTab from './components/InAppTab.jsx'
import OutAppTab from './components/OutAppTab.jsx'
import './App.css'

export default function App() {
  const [activeTab, setActiveTab] = useState('in-app')

  return (
    <div className="app-container">
      <div className="app-header">
        <h1>🚀 Demo Hệ Thống Thông Báo</h1>
        <p className="app-subtitle">So sánh 2 loại thông báo: Trong ứng dụng vs Ngoài trình duyệt</p>
        <div className="tabs">
          <button
            className={`tab ${activeTab === 'in-app' ? 'active' : ''}`}
            onClick={() => setActiveTab('in-app')}
          >
            📱 Thông Báo Trong Ứng Dụng (In-App)
          </button>
          <button
            className={`tab ${activeTab === 'out-app' ? 'active' : ''}`}
            onClick={() => setActiveTab('out-app')}
          >
            🔔 Thông Báo Ngoài Trình Duyệt (Push Notification)
          </button>
        </div>
      </div>

      <div className="tab-content">
        {activeTab === 'in-app' ? <InAppTab /> : <OutAppTab />}
      </div>
    </div>
  )
}
