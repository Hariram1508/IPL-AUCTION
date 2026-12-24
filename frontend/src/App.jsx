import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import PageBackground from "./components/PageBackground";
import Navbar from "./components/Navbar";
import LandingPage from "./pages/LandingPage";
import RoomLobbyPage from "./pages/RoomLobbyPage";
import RoomAuctionPage from "./pages/RoomAuctionPage";
import AuctionSummaryPage from "./pages/AuctionSummaryPage";
import AuthPage from "./pages/AuthPage";
import AuctionRoomPage from "./pages/AuctionRoomPage";
import TeamsPage from "./pages/TeamsPage";
import PlayersPage from "./pages/PlayersPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import GuidePage from "./pages/GuidePage";

const AppShell = () => {
  const [auctionState, setAuctionState] = useState(null);
  const [, setOnlineCount] = useState(0);

  return (
    <div className="min-h-screen flex flex-col relative">
      <PageBackground />
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/lobby/:roomCode" element={<RoomLobbyPage />} />
          <Route path="/auction/:roomCode" element={<RoomAuctionPage />} />
          <Route path="/summary/:roomCode" element={<AuctionSummaryPage />} />
          <Route path="/guide" element={<GuidePage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route
            path="/auction"
            element={
              <AuctionRoomPage
                auctionState={auctionState}
                setAuctionState={setAuctionState}
                setOnlineCount={setOnlineCount}
              />
            }
          />
          <Route path="/teams" element={<TeamsPage />} />
          <Route path="/teams/:id" element={<TeamsPage />} />
          <Route path="/players" element={<PlayersPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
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
