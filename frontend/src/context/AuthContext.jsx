import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../services/api";
import { disconnectSocket, getSocket } from "../services/socket";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("ipl_auction_token") || "");
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("ipl_auction_token")));

  const saveSession = useCallback((newToken, newUser) => {
    localStorage.setItem("ipl_auction_token", newToken);
    setToken(newToken);
    setUser(newUser);
    getSocket(newToken);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("ipl_auction_token");
    setToken("");
    setUser(null);
    disconnectSocket();
  }, []);

  useEffect(() => {
    const hydrate = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const { data } = await api.get("/auth/me");
        if (data.success) {
          setUser(data.user);
        } else {
          logout();
        }
      } catch {
        logout();
      } finally {
        setLoading(false);
      }
    };
    hydrate();
  }, [token, logout]);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    saveSession(data.token, data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    saveSession(data.token, data.user);
    return data.user;
  };

  const quickJoin = async ({ role, teamId = null, name = "" }) => {
    const { data } = await api.post("/auth/quick-join", { role, teamId, name });
    saveSession(data.token, data.user);
    return data.user;
  };

  const selectTeam = async (teamId) => {
    const { data } = await api.patch("/auth/select-team", { teamId });
    setUser(data.user);
    // Refresh socket auth metadata
    const s = getSocket(token);
    s.disconnect();
    s.connect();
    return data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        quickJoin,
        selectTeam,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
