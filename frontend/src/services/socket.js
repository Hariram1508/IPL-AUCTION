import { io } from "socket.io-client";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

let socketInstance = null;

export const getSocket = (token = null) => {
  const authToken = token || localStorage.getItem("ipl_auction_token") || "";

  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      auth: { token: authToken },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
  } else if (socketInstance.auth?.token !== authToken) {
    socketInstance.auth = { token: authToken };
    if (socketInstance.connected) {
      socketInstance.disconnect();
    }
    socketInstance.connect();
  }

  return socketInstance;
};

export const disconnectSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
};
