import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import api from "./services/api";
import { getSocket } from "./services/socket";
import Navbar from "./components/Navbar";
import LobbyPage from "./pages/LobbyPage";
import AuthPage from "./pages/AuthPage";
import AuctionRoomPage from "./pages/AuctionRoomPage";
import TeamsPage from "./pages/TeamsPage";
import PlayersPage from "./pages/PlayersPage";
import AnalyticsPage from "./pages/AnalyticsPage";

const AppShell = () => {
  const [activeRoomCode, setActiveRoomCodeState] = useState(
    () => localStorage.getItem("ipl_active_room") || "MAIN"
  );
  const [auctionState, setAuctionState] = useState(null);
  const [onlineCount, setOnlineCount] = useState(0);

  const setActiveRoomCode = (code) => {
    const clean = String(code || "MAIN").toUpperCase();
    localStorage.setItem("ipl_active_room", clean);
    setActiveRoomCodeState(clean);
  };

  useEffect(() => {
    api
      .get(`/rooms/${activeRoomCode}`)
      .then(({ data }) => setAuctionState(data.room))
      .catch(() => {
        if (activeRoomCode !== "MAIN") {
          setActiveRoomCode("MAIN");
        }
      });

    const socket = getSocket();
    const join = () => socket.emit("join-auction-room", activeRoomCode);
    if (socket.connected) join();
    socket.on("connect", join);

    const onState = (state) => {
      if (!state?.roomCode || state.roomCode === activeRoomCode) {
        setAuctionState(state);
      }
    };
    const onPresence = ({ totalOnline, roomCode }) => {
      if (!roomCode || roomCode === activeRoomCode) {
        setOnlineCount(totalOnline || 0);
      }
    };

    socket.on("auction-state", onState);
    socket.on("room-presence", onPresence);

    return () => {
      socket.off("connect", join);
      socket.off("auction-state", onState);
      socket.off("room-presence", onPresence);
    };
  }, [activeRoomCode]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        auctionStatus={auctionState?.status || "WAITING"}
        onlineCount={onlineCount}
        activeRoomCode={activeRoomCode}
      />
      <main className="flex-1">
        <Routes>
          <Route
            path="/"
            element={
              <LobbyPage
                auctionState={auctionState}
                setActiveRoomCode={setActiveRoomCode}
              />
            }
          />
          <Route path="/auth" element={<AuthPage />} />
          <Route
            path="/room/:roomCode"
            element={
              <AuctionRoomPage
                activeRoomCode={activeRoomCode}
                setActiveRoomCode={setActiveRoomCode}
                auctionState={auctionState}
                setAuctionState={setAuctionState}
                setOnlineCount={setOnlineCount}
              />
            }
          />
          <Route
            path="/auction"
            element={
              <AuctionRoomPage
                activeRoomCode={activeRoomCode}
                setActiveRoomCode={setActiveRoomCode}
                auctionState={auctionState}
                setAuctionState={setAuctionState}
                setOnlineCount={setOnlineCount}
              />
            }
          />
          <Route
            path="/teams"
            element={<TeamsPage activeRoomCode={activeRoomCode} />}
          />
          <Route
            path="/teams/:id"
            element={<TeamsPage activeRoomCode={activeRoomCode} />}
          />
          <Route path="/players" element={<PlayersPage />} />
          <Route
            path="/analytics"
            element={<AnalyticsPage activeRoomCode={activeRoomCode} />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
};

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
