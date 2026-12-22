import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Copy,
  Check,
  Play,
  Trophy,
  Download,
  X,
  Plane,
  BarChart3,
  UserPlus,
} from "lucide-react";
import api from "../services/api";
import { getSocket } from "../services/socket";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { soundFX } from "../utils/sound";
import { ROLE_COLORS, formatCr, getCountryMeta } from "../utils/formatters";
import { downloadSquadPoster } from "../utils/posterGenerator";
import PlayerPodiumCard from "../components/PlayerPodiumCard";
import FranchiseStrip from "../components/FranchiseStrip";
import AuctioneerControls from "../components/AuctioneerControls";
import BiddingConsole from "../components/BiddingConsole";
import LiveFeedAndChat from "../components/LiveFeedAndChat";

const AuctionRoomPage = ({
  activeRoomCode = "MAIN",
  setActiveRoomCode,
  auctionState,
  setAuctionState,
  setOnlineCount,
}) => {
  const { roomCode: paramCode } = useParams();
  const roomCode = (paramCode || activeRoomCode || "MAIN").toUpperCase();

  const { user, quickJoin } = useAuth();
  const { addToast } = useToast();

  const [secondsRemaining, setSecondsRemaining] = useState(
    auctionState?.secondsRemaining || 0
  );
  const [activeHumanTeamIds, setActiveHumanTeamIds] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [reactions, setReactions] = useState([]);
  const [hammerBanner, setHammerBanner] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inspectTeam, setInspectTeam] = useState(null);

  useEffect(() => {
    setActiveRoomCode(roomCode);
  }, [roomCode, setActiveRoomCode]);

  useEffect(() => {
    let cancelled = false;
    const loadRoom = async () => {
      try {
        const { data } = await api.get(`/rooms/${roomCode}`);
        if (cancelled) return;
        setAuctionState(data.room);
        setSecondsRemaining(data.room.secondsRemaining || 0);
      } catch (err) {
        if (!cancelled) {
          addToast(err.response?.data?.message || "Failed to load room", "error");
        }
      }
    };
    loadRoom();
    return () => {
      cancelled = true;
    };
  }, [roomCode, setAuctionState, addToast]);

  useEffect(() => {
    const socket = getSocket();

    const joinRoom = () => {
      socket.emit("join-auction-room", roomCode);
    };

    if (socket.connected) joinRoom();
    socket.on("connect", joinRoom);

    const onAuctionState = (state) => {
      if (state?.roomCode && state.roomCode !== roomCode) return;
      setAuctionState(state);
      if (state.secondsRemaining !== undefined) {
        setSecondsRemaining(state.secondsRemaining);
      }
    };

    const onTimerTick = ({ secondsRemaining: sec, roomCode: tickCode }) => {
      if (tickCode && tickCode !== roomCode) return;
      setSecondsRemaining(sec);
      if (sec > 0 && sec <= 5) soundFX.playTick();
    };

    const onBidPlaced = (state) => {
      if (state?.roomCode && state.roomCode !== roomCode) return;
      setAuctionState(state);
      setSecondsRemaining(state.secondsRemaining || 0);
      soundFX.playBid();
    };

    const onPlayerOnBlock = (state) => {
      if (state?.roomCode && state.roomCode !== roomCode) return;
      setHammerBanner(null);
      setAuctionState(state);
      setSecondsRemaining(state.secondsRemaining || 0);
    };

    const onPlayerHammer = ({ hammerResult, auctionState: nextState }) => {
      if (nextState?.roomCode && nextState.roomCode !== roomCode) return;
      setHammerBanner(hammerResult);
      setAuctionState(nextState);
      if (hammerResult.status === "SOLD") {
        soundFX.playSold();
        addToast(
          `SOLD! ${hammerResult.playerName} → ${hammerResult.teamShortName} for ₹${hammerResult.price.toFixed(2)} Cr`,
          "hammer",
          4500
        );
      } else {
        soundFX.playUnsold();
        addToast(`${hammerResult.playerName} went UNSOLD`, "info", 3000);
      }
    };

    const onRoomPresence = ({ totalOnline, activeTeamIds, roomCode: presCode }) => {
      if (presCode && presCode !== roomCode) return;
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
      socket.off("room-presence", onRoomPresence);
      socket.off("chat-message", onChatMessage);
      socket.off("auction-reaction", onReaction);
      socket.off("auction-error", onAuctionError);
    };
  }, [roomCode, setAuctionState, setOnlineCount, addToast]);

  const runAction = async (fn, successMsg = "") => {
    setBusy(true);
    try {
      const res = await fn();
      if (res?.data?.room) setAuctionState(res.data.room);
      if (successMsg) addToast(successMsg, "success");
    } catch (err) {
      addToast(err.response?.data?.message || "Action failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleClaimTeam = async (teamId) => {
    setBusy(true);
    try {
      if (!user) {
        await quickJoin({ role: "TEAM_OWNER", teamId });
      }
      const { data } = await api.post(`/rooms/${roomCode}/claim-team`, { teamId });
      setAuctionState(data.room);
      getSocket().emit("join-auction-room", roomCode);
      const claimed = data.room.teams.find((t) => t.teamId === teamId);
      addToast(`You now command ${claimed?.shortName || "Franchise"}!`, "success");
    } catch (err) {
      addToast(err.response?.data?.message || "Failed to claim franchise", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInvite = () => {
    const shareUrl = `${window.location.origin}/room/${roomCode}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    addToast(`Invite link copied! Room code: ${roomCode}`, "success");
    setTimeout(() => setCopied(false), 2000);
  };

  const teams = auctionState?.teams || [];
  const upcomingPlayers = auctionState?.upcomingPlayers || [];

  // Determine user's claimed team in this room
  const claimedInRoom = user
    ? teams.find((t) => t.claimedByUserId === String(user._id))
    : null;
  const myTeam =
    claimedInRoom ||
    (user?.role === "TEAM_OWNER" && user?.team
      ? teams.find((t) => String(t.teamId) === String(user.team._id || user.team))
      : null);

  const isHostOrAuctioneer =
    user?.role === "AUCTIONEER" ||
    (user && auctionState?.hostUserId === String(user._id)) ||
    (auctionState?.mode === "SOLO" && Boolean(myTeam));

  return (
    <div className="max-w-7xl mx-auto px-4 py-5 space-y-5 relative">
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

      {/* Top Room Header Bar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-black text-xs tracking-wider">
            ROOM: {roomCode}
          </span>
          <span className="font-bold text-sm text-white">
            {auctionState?.roomName || "IPL Auction Room"}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-[11px] font-bold text-slate-300">
            {auctionState?.mode === "SOLO" ? "SOLO vs AI" : "MULTIPLAYER"}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 text-[11px] font-bold">
            {auctionState?.format || "MEGA"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-950 hover:border-slate-500 text-xs font-bold text-slate-200 transition cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-sky-400" />
            )}
            {copied ? "Copied!" : "Share Room"}
          </button>

          <Link
            to={`/analytics?room=${roomCode}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-950 hover:border-amber-400/50 text-xs font-bold text-amber-300 transition"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Scout Ratings & Summary
          </Link>

          {isHostOrAuctioneer &&
            auctionState?.status === "WAITING" &&
            !auctionState?.currentPlayer && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(() => api.post(`/rooms/${roomCode}/start`))}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Start Auction Now
              </button>
            )}
        </div>
      </div>

      {/* Claim Franchise Bar if user hasn't claimed a team in this room */}
      {!myTeam && user?.role !== "AUCTIONEER" && teams.length > 0 && (
        <div className="rounded-2xl border border-sky-500/35 bg-sky-950/30 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs text-sky-200">
            <span className="flex items-center gap-2 font-bold">
              <UserPlus className="h-4 w-4 text-sky-400" />
              Claim an IPL Franchise in this room to place live bids:
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {teams.map((t) => {
              const taken = Boolean(t.claimedByUserId);
              return (
                <button
                  key={t.teamId}
                  type="button"
                  disabled={busy}
                  onClick={() => handleClaimTeam(t.teamId)}
                  className="px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer border border-white/10 hover:scale-105"
                  style={{
                    backgroundColor: taken ? "#1e293b" : t.primaryColor,
                    color: taken ? "#94a3b8" : "#090d16",
                  }}
                >
                  {t.shortName} {taken ? `(${t.claimedByName})` : ""}
                </button>
              );
            })}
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

          {myTeam && (
            <BiddingConsole
              team={myTeam}
              auctionState={auctionState}
              onPlaceBid={(amount) =>
                getSocket().emit("place-bid", { roomCode, amount })
              }
              onPassLot={() => getSocket().emit("pass-lot", { roomCode })}
              busy={busy}
            />
          )}

          {isHostOrAuctioneer && (
            <AuctioneerControls
              auctionState={auctionState}
              availablePlayers={upcomingPlayers}
              busy={busy}
              onStartAuction={() =>
                runAction(() => api.post(`/rooms/${roomCode}/start`))
              }
              onBringNext={(opts) =>
                runAction(() => api.post(`/rooms/${roomCode}/next`, opts))
              }
              onHammer={(forcedStatus) =>
                runAction(() =>
                  api.post(`/rooms/${roomCode}/hammer`, { forcedStatus })
                )
              }
              onPause={() =>
                runAction(() => api.post(`/rooms/${roomCode}/pause`))
              }
              onResume={() =>
                runAction(() => api.post(`/rooms/${roomCode}/resume`))
              }
              onUndo={() =>
                runAction(
                  () => api.post(`/rooms/${roomCode}/undo`),
                  "Last hammer undone"
                )
              }
              onRequeueUnsold={() =>
                runAction(
                  () => api.post(`/rooms/${roomCode}/requeue-unsold`),
                  "Unsold players moved back to available pool"
                )
              }
              onUpdateSettings={(settings) =>
                runAction(() => api.patch(`/rooms/${roomCode}/settings`, settings))
              }
              onReset={() =>
                runAction(
                  () => api.post(`/rooms/${roomCode}/reset`),
                  "Room auction reset"
                )
              }
            />
          )}
        </div>

        <div className="lg:col-span-4">
          <LiveFeedAndChat
            bidHistory={auctionState?.bidHistory || []}
            chatMessages={chatMessages}
            upcomingPlayers={upcomingPlayers}
            onSendChat={(message) =>
              getSocket().emit("send-chat", { roomCode, message })
            }
            onSendReaction={(emoji) =>
              getSocket().emit("send-reaction", { roomCode, emoji })
            }
          />
        </div>
      </div>

      {/* Bottom 10-Team Purse Strip */}
      <FranchiseStrip
        teams={teams}
        highestBidderId={
          auctionState?.highestBidder?._id || auctionState?.highestBidder
        }
        myTeamId={myTeam?.teamId || myTeam?._id}
        activeHumanTeamIds={activeHumanTeamIds}
        aiAutoBidEnabled={auctionState?.aiAutoBidEnabled}
        onSelectTeam={(team) => setInspectTeam(team)}
      />

      {/* Quick Squad Inspector + PNG Poster Modal */}
      {inspectTeam && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-slate-700 bg-slate-900 p-6 shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div
                  className="h-12 w-12 rounded-xl flex items-center justify-center font-black text-sm text-slate-950"
                  style={{ backgroundColor: inspectTeam.primaryColor }}
                >
                  {inspectTeam.shortName}
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">{inspectTeam.name}</h3>
                  <p className="text-xs text-slate-400">
                    Purse Left:{" "}
                    <strong className="text-amber-300">
                      {formatCr(inspectTeam.remainingPurse)}
                    </strong>{" "}
                    • Squad: {inspectTeam.squadCount}/25 • Overseas:{" "}
                    {inspectTeam.overseasCount}/8
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    downloadSquadPoster(inspectTeam);
                    addToast(`${inspectTeam.shortName} 2x PNG Poster downloaded!`, "success");
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Squad Poster (PNG)
                </button>
                <button
                  type="button"
                  onClick={() => setInspectTeam(null)}
                  className="p-2 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-2">
              {(inspectTeam.players || []).length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  <Trophy className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  No players drafted yet.
                </div>
              ) : (
                inspectTeam.players.map((p) => {
                  const c = getCountryMeta(p.country);
                  const rs = ROLE_COLORS[p.role] || ROLE_COLORS.Batsman;
                  return (
                    <div
                      key={p.playerId || p._id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-base">{c.flag}</span>
                        <div>
                          <div className="font-bold text-white flex items-center gap-1.5">
                            {p.name}
                            {p.isOverseas && (
                              <Plane className="h-3 w-3 text-cyan-400" />
                            )}
                            {p.isRetained && (
                              <span className="px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold">
                                RETAINED
                              </span>
                            )}
                          </div>
                          <span className={`text-[11px] font-semibold ${rs.text}`}>
                            {p.role}
                          </span>
                        </div>
                      </div>
                      <span className="font-black text-amber-300 tabular-nums">
                        {formatCr(p.soldPrice || p.basePrice)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuctionRoomPage;
