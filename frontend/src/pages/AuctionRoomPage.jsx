import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Gavel, Eye, ShieldAlert } from "lucide-react";
import api from "../services/api";
import { getSocket } from "../services/socket";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { soundFX } from "../utils/sound";
import PlayerPodiumCard from "../components/PlayerPodiumCard";
import FranchiseStrip from "../components/FranchiseStrip";
import AuctioneerControls from "../components/AuctioneerControls";
import BiddingConsole from "../components/BiddingConsole";
import LiveFeedAndChat from "../components/LiveFeedAndChat";

const AuctionRoomPage = ({
  auctionState,
  setAuctionState,
  setOnlineCount,
}) => {
  const { user, quickJoin } = useAuth();
  const { addToast } = useToast();

  const [teams, setTeams] = useState([]);
  const [availablePlayers, setAvailablePlayers] = useState([]);
  const [secondsRemaining, setSecondsRemaining] = useState(
    auctionState?.secondsRemaining || 0
  );
  const [activeHumanTeamIds, setActiveHumanTeamIds] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [reactions, setReactions] = useState([]);
  const [hammerBanner, setHammerBanner] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [stateRes, teamsRes, playersRes] = await Promise.all([
          api.get("/auction/state"),
          api.get("/teams"),
          api.get("/players?status=AVAILABLE"),
        ]);
        if (cancelled) return;
        setAuctionState(stateRes.data.auctionState);
        setSecondsRemaining(stateRes.data.auctionState.secondsRemaining || 0);
        setTeams(teamsRes.data.teams || []);
        setAvailablePlayers(playersRes.data.players || []);
      } catch (err) {
        if (!cancelled) {
          addToast(err.response?.data?.message || "Failed to sync auction room", "error");
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [setAuctionState, addToast]);

  useEffect(() => {
    const socket = getSocket();

    const joinRoom = () => {
      socket.emit("join-auction-room", "main");
    };

    if (socket.connected) {
      joinRoom();
    }
    socket.on("connect", joinRoom);

    const onAuctionState = (state) => {
      setAuctionState(state);
      if (state.secondsRemaining !== undefined) {
        setSecondsRemaining(state.secondsRemaining);
      }
      if (!state.currentPlayer) {
        api
          .get("/players?status=AVAILABLE")
          .then(({ data }) => setAvailablePlayers(data.players || []))
          .catch(() => {});
      }
    };

    const onTimerTick = ({ secondsRemaining: sec }) => {
      setSecondsRemaining(sec);
      if (sec > 0 && sec <= 5) {
        soundFX.playTick();
      }
    };

    const onBidPlaced = (state) => {
      setAuctionState(state);
      setSecondsRemaining(state.secondsRemaining || 0);
      soundFX.playBid();
    };

    const onPlayerOnBlock = (state) => {
      setHammerBanner(null);
      setAuctionState(state);
      setSecondsRemaining(state.secondsRemaining || 0);
    };

    const onPlayerHammer = ({ hammerResult, auctionState: nextState }) => {
      setHammerBanner(hammerResult);
      setAuctionState(nextState);
      if (hammerResult.status === "SOLD") {
        soundFX.playSold();
        addToast(
          `SOLD! ${hammerResult.playerName} → ${hammerResult.teamShortName} for ₹${hammerResult.price.toFixed(2)} Cr`,
          "hammer",
          5000
        );
      } else {
        soundFX.playUnsold();
        addToast(`${hammerResult.playerName} went UNSOLD`, "info", 3500);
      }
      api
        .get("/players?status=AVAILABLE")
        .then(({ data }) => setAvailablePlayers(data.players || []))
        .catch(() => {});
    };

    const onTeamsUpdated = (updatedTeams) => {
      // Enrich squadCount/overseasCount client-side if raw mongoose array
      const enriched = (updatedTeams || []).map((t) => ({
        ...t,
        squadCount: t.squadCount ?? t.players?.length ?? 0,
        overseasCount:
          t.overseasCount ??
          (t.players || []).filter((p) => p.isOverseas).length,
      }));
      setTeams(enriched);
    };

    const onRoomPresence = ({ totalOnline, activeTeamIds }) => {
      setOnlineCount(totalOnline || 0);
      setActiveHumanTeamIds(activeTeamIds || []);
    };

    const onChatMessage = (msg) => {
      setChatMessages((prev) => [...prev.slice(-60), msg]);
    };

    const onReaction = (reaction) => {
      setReactions((prev) => [...prev.slice(-12), reaction]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== reaction.id));
      }, 2200);
    };

    const onAuctionError = ({ message }) => {
      addToast(message || "Auction error", "error");
    };

    socket.on("auction-state", onAuctionState);
    socket.on("timer-tick", onTimerTick);
    socket.on("bid-placed", onBidPlaced);
    socket.on("player-on-block", onPlayerOnBlock);
    socket.on("player-hammer", onPlayerHammer);
    socket.on("teams-updated", onTeamsUpdated);
    socket.on("room-presence", onRoomPresence);
    socket.on("chat-message", onChatMessage);
    socket.on("auction-reaction", onReaction);
    socket.on("auction-error", onAuctionError);

    return () => {
      socket.off("connect", joinRoom);
      socket.off("auction-state", onAuctionState);
      socket.off("timer-tick", onTimerTick);
      socket.off("bid-placed", onBidPlaced);
      socket.off("player-on-block", onPlayerOnBlock);
      socket.off("player-hammer", onPlayerHammer);
      socket.off("teams-updated", onTeamsUpdated);
      socket.off("room-presence", onRoomPresence);
      socket.off("chat-message", onChatMessage);
      socket.off("auction-reaction", onReaction);
      socket.off("auction-error", onAuctionError);
    };
  }, [setAuctionState, setOnlineCount, addToast]);

  const runAction = async (fn, successMsg = "") => {
    setBusy(true);
    try {
      await fn();
      if (successMsg) addToast(successMsg, "success");
    } catch (err) {
      addToast(err.response?.data?.message || "Action failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handlePlaceBid = (amount) => {
    const socket = getSocket();
    socket.emit("place-bid", { amount });
  };

  const myTeam =
    user?.role === "TEAM_OWNER" && user?.team
      ? teams.find((t) => String(t._id) === String(user.team._id || user.team)) ||
        user.team
      : null;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-5 relative">
      {/* Floating Emoji Reactions */}
      <div className="pointer-events-none fixed bottom-24 right-8 z-40 flex flex-col gap-2">
        <AnimatePresence>
          {reactions.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 20, scale: 0.7 }}
              animate={{ opacity: 1, y: -20, scale: 1.15 }}
              exit={{ opacity: 0, y: -60, scale: 0.8 }}
              transition={{ duration: 1.4 }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/90 border border-slate-700 text-sm shadow-lg"
            >
              <span>{r.emoji}</span>
              <span className="text-[10px] font-bold text-slate-300">{r.sender}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Role Switch / Quick Join Banner if Guest */}
      {!user && (
        <div className="rounded-2xl border border-sky-500/35 bg-sky-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-sky-200">
            <Eye className="h-4 w-4 text-sky-400 shrink-0" />
            <span>
              You are viewing as a <strong>Spectator</strong>. Join as an Auctioneer or pick a
              Franchise to bid!
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                quickJoin({ role: "AUCTIONEER" }).then(() =>
                  addToast("Switched to Auctioneer mode", "success")
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              <Gavel className="h-3.5 w-3.5" />
              Become Auctioneer
            </button>
            {teams.slice(0, 3).map((t) => (
              <button
                key={t._id}
                type="button"
                onClick={() =>
                  quickJoin({ role: "TEAM_OWNER", teamId: t._id }).then(() =>
                    addToast(`Claimed ${t.shortName}!`, "success")
                  )
                }
                className="px-2.5 py-1.5 rounded-lg font-bold text-xs text-slate-950 cursor-pointer"
                style={{ backgroundColor: t.primaryColor }}
              >
                Bid as {t.shortName}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Arena Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          <PlayerPodiumCard
            auctionState={auctionState}
            secondsRemaining={secondsRemaining}
            hammerBanner={hammerBanner}
          />

          {user?.role === "TEAM_OWNER" && (
            <BiddingConsole
              team={myTeam}
              auctionState={auctionState}
              onPlaceBid={handlePlaceBid}
              busy={busy}
            />
          )}

          {user?.role === "AUCTIONEER" && (
            <AuctioneerControls
              auctionState={auctionState}
              availablePlayers={availablePlayers}
              busy={busy}
              onBringNext={(opts) =>
                runAction(() => api.post("/auction/next", opts))
              }
              onHammer={(forcedStatus) =>
                runAction(() => api.post("/auction/hammer", { forcedStatus }))
              }
              onPause={() => runAction(() => api.post("/auction/pause"))}
              onResume={() => runAction(() => api.post("/auction/resume"))}
              onUndo={() =>
                runAction(
                  () => api.post("/auction/undo"),
                  "Last hammer undone"
                )
              }
              onRequeueUnsold={() =>
                runAction(
                  () => api.post("/auction/requeue-unsold"),
                  "Unsold players moved back to available pool"
                )
              }
              onUpdateSettings={(settings) =>
                runAction(() => api.patch("/auction/settings", settings))
              }
              onReset={() =>
                runAction(
                  () => api.post("/auction/reset"),
                  "Auction reset cleanly"
                )
              }
            />
          )}

          {user?.role === "SPECTATOR" && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-3 flex items-center justify-between text-xs text-slate-300">
              <span className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                Spectator mode active — live broadcast updates automatically.
              </span>
            </div>
          )}
        </div>

        <div className="lg:col-span-4">
          <LiveFeedAndChat
            bidHistory={auctionState?.bidHistory || []}
            chatMessages={chatMessages}
            onSendChat={(message) => getSocket().emit("send-chat", { message })}
            onSendReaction={(emoji) => getSocket().emit("send-reaction", { emoji })}
          />
        </div>
      </div>

      {/* Bottom 10-Team Purse Strip */}
      <FranchiseStrip
        teams={teams}
        highestBidderId={
          auctionState?.highestBidder?._id || auctionState?.highestBidder
        }
        myTeamId={myTeam?._id}
        activeHumanTeamIds={activeHumanTeamIds}
      />
    </div>
  );
};

export default AuctionRoomPage;
