import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5001/api";

export const getClientId = () => {
  let cid = localStorage.getItem("crickauction_client_id");
  if (!cid) {
    cid = `mgr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem("crickauction_client_id", cid);
  }
  return cid;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("ipl_auction_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers["x-client-id"] = getClientId();
  return config;
});

export default api;
