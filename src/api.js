import axios from "axios";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8084";
export const api = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
});

export const fetchUnread = (userId, limit = 50) =>
  api.get(`/api/inapp/unread`, { params: { userId, limit } }).then(r => r.data);

export const markRead = (userId, id) =>
  api.post(`/api/inapp/${id}/read`, null, { params: { userId } });

export const markAllRead = (userId) =>
  api.post(`/api/inapp/read-all`, null, { params: { userId } });
