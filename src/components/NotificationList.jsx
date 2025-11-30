import React from "react";

export default function NotificationList({ items, onMarkRead }) {
  if (!items?.length) {
    return <div className="card" style={{marginTop:8}}>📭 Chưa có thông báo nào</div>;
  }

  return (
    <ul className="list">
      {items.map((n) => (
        <li key={n.id} className="item">
          <div style={{flex:1}}>
            <div className="item-title">{n.title || "Thông Báo"}</div>
            <div className="item-body" dangerouslySetInnerHTML={{ __html: n.body }} />
            {n.data?.clickAction && (
              <a className="link" href={n.data.clickAction}>
                🔗 Mở Liên Kết
              </a>
            )}
          </div>
          <button className="btn" onClick={() => onMarkRead(n.id)}>✅ Đã Đọc</button>
        </li>
      ))}
    </ul>
  );
}
