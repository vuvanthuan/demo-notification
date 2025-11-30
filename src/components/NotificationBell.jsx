import React from "react";

export default function NotificationBell({ count, onClick }) {
  return (
    <button onClick={onClick} className="badge" title="Thông Báo">
      <span>🔔</span>
      {count > 0 && <span className="badge-count">{count}</span>}
    </button>
  );
}
