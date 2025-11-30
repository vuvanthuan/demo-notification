import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";

const WS_BASE = import.meta.env.VITE_WS_BASE || import.meta.env.VITE_API_BASE || "http://localhost:8084";
const WS_ENDPOINT = import.meta.env.VITE_WS_ENDPOINT || "/ws";
const FULL_WS_URL = `${WS_BASE}${WS_ENDPOINT}`;

export function createStompClient({ userId, deviceId, onConnect, onMessage, onDisconnect }) {
  const client = new Client({
    webSocketFactory: () => new SockJS(FULL_WS_URL),
    reconnectDelay: 3000,
    heartbeatIncoming: 15000,
    heartbeatOutgoing: 15000,
    connectHeaders: { userId, deviceId },
    debug: (m) => console.log("[STOMP]", m),
    onConnect: (frame) => {
      console.log("[WS] CONNECTED:", frame?.headers);
      // 1) Kênh chuẩn (user-destination)
      client.subscribe("/user/queue/notify", (msg) => {
        console.log("[WS][RAW] user/queue/notify:", msg.body);
        try { onMessage?.(JSON.parse(msg.body)); } catch(e){ console.error(e); }
      });
      onConnect?.(frame);
      // heartbeat app-level (giữ như cũ)
      const hb = setInterval(() => {
        if (client.connected) {
          client.publish({ destination: "/app/heartbeat", body: JSON.stringify({ userId, deviceId }) });
        }
      }, 30000);
      client._heartbeatTimer = hb;
    },
    onStompError: (f) => console.error("[WS] STOMP error:", f.headers?.message, f.body),
    onWebSocketError: (e) => console.error("[WS] socket error:", e),
    onDisconnect: () => {
      if (client._heartbeatTimer) clearInterval(client._heartbeatTimer);
      console.log("[WS] DISCONNECTED");
      onDisconnect?.();
    },
  });
  client.activate();
  return client;
}
