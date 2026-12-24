import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bot,
  FastForward,
  Flag,
  Gavel,
  Pause,
  Play,
  Plane,
  RefreshCw,
  SkipForward,
  Sparkles,
  Trophy,
  Undo2,
  Users,
  X,
  Zap,
  ShieldCheck,
  Send,
  History,
  MessageSquare,
} from "lucide-react";
import api from "../services/api";
import { getSocket } from "../services/socket";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { soundFX } from "../utils/sound";
import {
  CATEGORY_COLORS,
  ROLE_COLORS,
  formatCr,
  getCountryMeta,
  getInitials,
  roundCr,
} from "../utils/formatters";

const REACTIONS = ["🔥", "🔨", "💰", "👏", "🤯", "🏏"];

const RoomAuctionPage = () => {
  const { roomCode } = useParams();
  const code = String(roomCode || "").toUpperCase();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [roomState, setRoomState] = useState(null);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [hammerBanner, setHammerBanner] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [reactions, setReactions] = useState([]);
  const [rightTab, setRightTab] = useState("bids");
  const [chatText, setChatText] = useState("");
  const [inspectTeam, setInspectTeam] = useState(null);
  const [busy, setBusy] = useState(false);

  const actorId = user?._id ? String(user._id) : "";
  const actorName = user?.name || "Manager";

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/rooms/${code}`)
      .then(({ data }) => {
        if (!cancelled) {
          setRoomState(data.roomState);
          setSecondsRemaining(data.roomState.secondsRemaining || 0);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          addToast(err.response?.data?.message || "Room not found", "error");
        }
      });

    const socket = getSocket();
    const join = () =>
      socket.emit("join-code-room", { roomCode: code, name: actorName });
    if (socket.connected) join();
    socket.on("connect", join);

    const onRoomState = (next) => {
      setRoomState(next);
      if (next.secondsRemaining !== undefined) {
        setSecondsRemaining(next.secondsRemaining);
      }
      if (next.currentPlayer) {
        setHammerBanner(null);
      }
    };

    const onBidPlaced = () => {
      soundFX.playBid();
    };

    const onTimerTick = ({ roomCode: rc, secondsRemaining: sec }) => {
      if (String(rc).toUpperCase() === code) {
        setSecondsRemaining(sec);
        if (sec > 0 && sec <= 5) soundFX.playTick();
      }
    };

    const onHammer = ({ hammerResult, roomState: next }) => {
      setHammerBanner(hammerResult);
      setRoomState(next);
      if (hammerResult.status === "SOLD") {
        soundFX.playSold();
        addToast(
          `SOLD! ${hammerResult.playerName} → ${hammerResult.teamShortName} (${formatCr(hammerResult.price)})`,
          "hammer",
          4500
        );
      } else {
        soundFX.playUnsold();
        addToast(`${hammerResult.playerName} went UNSOLD`, "info", 3000);
      }
    };

    const onChat = (msg) => {
      setChatMessages((prev) => [...prev.slice(-50), msg]);
    };

    const onReaction = (r) => {
      setReactions((prev) => [...prev.slice(-10), r]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((item) => item.id !== r.id));
      }, 2000);
    };

    const onError = ({ message }) => addToast(message, "error");

    socket.on("room-state", onRoomState);
    socket.on("bid-placed", onBidPlaced);
    socket.on("room-timer-tick", onTimerTick);
    socket.on("hammer-banner", onHammer);
    socket.on("room-chat-message", onChat);
    socket.on("room-reaction", onReaction);
    socket.on("auction-error", onError);

    return () => {
      cancelled = true;
      socket.off("connect", join);
      socket.off("room-state", onRoomState);
      socket.off("bid-placed", onBidPlaced);
      socket.off("room-timer-tick", onTimerTick);
      socket.off("hammer-banner", onHammer);
      socket.off("room-chat-message", onChat);
      socket.off("room-reaction", onReaction);
      socket.off("auction-error", onError);
    };
  }, [code, actorName, addToast]);

  const callApi = async (endpoint, body = {}, msg = "") => {
    setBusy(true);
    try {
      const { data } = await api.post(`/rooms/${code}/${endpoint}`, body);
      if (data.roomState) setRoomState(data.roomState);
      if (msg) addToast(msg, "success");
    } catch (err) {
      addToast(err.response?.data?.message || "Action failed", "error");
    } finally {
      setBusy(false);
    }
  };

  if (!roomState) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-400">
        Loading Auction Arena #{code}...
      </div>
    );
  }

  const teams = roomState.roomTeams || [];
  const myTeam = teams.find((t) => t.ownerUserId === actorId && !t.isBot);
  const isHost = Boolean(user && String(roomState.hostUserId) === String(user._id));
  const isLegacyHost = /^(mgr_|guest_)/.test(String(roomState.hostUserId || ""));
  const player = roomState.currentPlayer;
  const highestBidder = roomState.highestBidder;
  const isLive = roomState.status === "LIVE" && Boolean(player);
  const isCompleted = roomState.status === "COMPLETED";

  const isHighest =
    myTeam &&
    highestBidder &&
    String(highestBidder.teamId) === String(myTeam.teamId);
  const hasPassed =
    myTeam && (roomState.passedTeamIds || []).includes(String(myTeam.teamId));

  const nextMinBid = roomState.nextMinBid || 0;
  const myOsCount = myTeam?.overseasCount || 0;
  const canBid =
    Boolean(myTeam) &&
    isLive &&
    !isHighest &&
    (myTeam.squadCount || 0) < roomState.maxSquadSize &&
    (!player?.isOverseas || myOsCount < roomState.maxOverseas) &&
    myTeam.remainingPurse >= nextMinBid;

  const timerRatio = Math.min(
    100,
    Math.max(0, (secondsRemaining / Math.max(1, roomState.timerDuration || 20)) * 100)
  );

  const sendChat = (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    getSocket().emit("room-chat", {
      roomCode: code,
      message: chatText.trim(),
      sender: actorName,
      teamShortName: myTeam?.shortName || null,
    });
    setChatText("");
  };

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-5 space-y-5 relative">
      {/* Floating Emoji Reactions */}
      <div className="pointer-events-none fixed bottom-24 right-8 z-40 flex flex-col gap-2">
        <AnimatePresence>
          {reactions.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 20, scale: 0.7 }}
              animate={{ opacity: 1, y: -20, scale: 1.15 }}
              exit={{ opacity: 0, y: -50, scale: 0.8 }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0e1015] border border-white/15 text-sm shadow-xl"
            >
              <span>{r.emoji}</span>
              <span className="text-[10px] font-bold text-slate-300">{r.sender}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Top Arena Status Bar */}
      <div className="surface-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-pixel text-xs px-2.5 py-1 rounded-lg bg-white text-black">
            #{code}
          </span>
          <span className="text-xs font-bold text-white uppercase">
            {roomState.mode} • {roomState.playType}
          </span>
          <span className="text-xs text-slate-400">
            Sold: <strong className="text-white">{roomState.counts?.sold || 0}</strong> •
            Left: <strong className="text-white">{roomState.counts?.available || 0}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!myTeam && user?.role === "TEAM_OWNER" && (
            <select
              onChange={(e) => {
                if (e.target.value) callApi("join", { teamId: e.target.value, userName: actorName }, "Claimed franchise!");
              }}
              defaultValue=""
              className="rounded-xl bg-white/5 border border-white/15 px-3 py-1.5 text-xs text-white focus:outline-none"
            >
              <option value="" disabled>
                Claim a Franchise to Bid...
              </option>
              {teams.map((t) => (
                <option
                  key={t.teamId}
                  value={t.teamId}
                  disabled={Boolean(t.ownerUserId && !t.isBot)}
                  className="bg-[#0c0d10]"
                >
                  {t.shortName} — {t.name} ({t.isBot ? "Bot" : t.ownerUserId ? "Taken" : "Open"})
                </option>
              ))}
            </select>
          )}
          {!myTeam && user?.role !== "TEAM_OWNER" && (
            <Link
              to="/auth"
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              {user ? "Switch to a Team Owner account" : "Sign in as a Team Owner to bid"}
            </Link>
          )}

          {isLegacyHost && user?.role === "AUCTIONEER" && !isHost && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const { data } = await api.post(`/rooms/${code}/adopt`);
                  setRoomState(data.roomState);
                  addToast("Legacy room assigned to you as host.", "success");
                } catch (err) {
                  addToast(err.response?.data?.message || "Could not adopt room", "error");
                } finally {
                  setBusy(false);
                }
              }}
              className="rounded-xl border border-amber-300/30 bg-amber-300/10 px-3 py-1.5 text-xs font-bold text-amber-200 disabled:opacity-50"
            >
              Adopt Legacy Room
            </button>
          )}

          <Link
            to={`/summary/${code}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white"
          >
            <Trophy className="h-3.5 w-3.5" />
            Summary & Scout
          </Link>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Podium + Bid Console + Host Controls */}
        <div className="lg:col-span-8 space-y-4">
          {isCompleted ? (
            <div className="surface-main rounded-[1.75rem] p-8 sm:p-10 text-center space-y-5">
              <div className="h-16 w-16 rounded-2xl bg-white text-black flex items-center justify-center mx-auto">
                <Trophy className="h-8 w-8" />
              </div>
              <h2 className="font-pixel text-xl sm:text-2xl text-white uppercase">
                Auction Complete!
              </h2>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                All squads are finalized. Inspect AI Scout Ratings (0–100), build Playing
                XIs, trade players, or download Squad Posters!
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/summary/${code}`)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-slate-200 text-black font-black text-xs uppercase tracking-wider cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  Open AI Scout Summary
                </button>
                {isHost && (roomState.counts?.unsold || 0) > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callApi("requeue-unsold", {}, "Unsold players re-queued!")
                    }
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-xs cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Accelerated Round ({roomState.counts.unsold} Unsold)
                  </button>
                )}
              </div>
            </div>
          ) : !player ? (
            <div className="surface-main rounded-[1.75rem] p-8 min-h-[340px] flex flex-col items-center justify-center text-center space-y-4">
              <AnimatePresence>
                {hammerBanner && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="w-full max-w-md rounded-2xl border border-white/20 bg-white/[0.04] p-5 mb-2"
                  >
                    <div className="font-pixel text-[10px] uppercase tracking-widest text-slate-300 mb-1">
                      {hammerBanner.status === "SOLD" ? "HAMMER SOLD" : "UNSOLD"}
                    </div>
                    <div className="text-xl font-black text-white">
                      {hammerBanner.playerName}
                    </div>
                    {hammerBanner.status === "SOLD" && (
                      <div className="text-sm text-slate-300 mt-1">
                        Sold to{" "}
                        <span
                          className="px-2 py-0.5 rounded font-black text-black mx-1"
                          style={{ backgroundColor: hammerBanner.teamColor || "#fff" }}
                        >
                          {hammerBanner.teamShortName}
                        </span>{" "}
                        for <strong className="text-white">{formatCr(hammerBanner.price)}</strong>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <Gavel className="h-10 w-10 text-white/80" />
              <h2 className="font-pixel text-lg text-white uppercase">
                Ready for Next Player
              </h2>
              <p className="text-xs text-slate-400 max-w-md">
                Bring the next cricketer onto the podium or simulate multiple lots
                instantly.
              </p>
              {isHost && <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => callApi("next")}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-slate-200 text-black font-black text-xs uppercase tracking-wider cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Bring Next Player
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => callApi("simulate", { maxLots: 10 }, "Simulated 10 lots!")}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-xs cursor-pointer"
                >
                  <FastForward className="h-4 w-4" />
                  Simulate 10 Lots
                </button>
              </div>}
              {!isHost && (
                <p className="text-xs text-slate-500">
                  Waiting for the room host to bring the next player.
                </p>
              )}
            </div>
          ) : (
            <motion.div
              key={player.playerId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="surface-main rounded-[1.75rem] p-5 sm:p-6 space-y-5 relative overflow-hidden"
            >
              {/* Server Deadline Linear Bar */}
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    secondsRemaining <= 5 ? "bg-rose-500" : "bg-white"
                  }`}
                  style={{ width: `${timerRatio}%` }}
                />
              </div>

              {/* Meta + Countdown */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-pixel text-[10px] px-2.5 py-1 rounded-lg bg-white/10 text-white">
                    SET {player.setNumber || 1}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${
                      CATEGORY_COLORS[player.category] || CATEGORY_COLORS.Capped
                    }`}
                  >
                    {player.category}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${
                      (ROLE_COLORS[player.role] || ROLE_COLORS.Batsman).bg
                    } ${(ROLE_COLORS[player.role] || ROLE_COLORS.Batsman).text} ${
                      (ROLE_COLORS[player.role] || ROLE_COLORS.Batsman).border
                    }`}
                  >
                    {player.role}
                  </span>
                  {player.isOverseas && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 text-xs font-bold text-slate-200">
                      <Plane className="h-3 w-3" /> OS
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-black/60 border border-white/15">
                  <span className="font-pixel text-[10px] text-slate-400">
                    {roomState.status === "PAUSED" ? "PAUSED" : "TIMER"}
                  </span>
                  <span
                    className={`font-pixel text-lg tabular-nums ${
                      secondsRemaining <= 5 && roomState.status === "LIVE"
                        ? "text-rose-400 animate-pulse"
                        : "text-white"
                    }`}
                  >
                    {secondsRemaining}s
                  </span>
                </div>
              </div>

              {/* Player Identity & Bid */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                <div className="md:col-span-7 flex items-center gap-4">
                  <div
                    className="h-22 w-22 sm:h-24 sm:w-24 rounded-2xl flex flex-col items-center justify-center shrink-0 border-2 bg-[#0e1015]"
                    style={{ borderColor: highestBidder?.primaryColor || "rgba(255,255,255,0.2)" }}
                  >
                    <span className="text-3xl font-black text-white">
                      {getInitials(player.name)}
                    </span>
                    <span className="text-[11px] font-bold text-slate-400 mt-0.5">
                      {getCountryMeta(player.country).flag}{" "}
                      {getCountryMeta(player.country).code}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="text-xs text-slate-400">
                      {player.country} • Age {player.age || 26}
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black text-white truncate">
                      {player.name}
                    </h1>
                    <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                      <div className="rounded-xl bg-white/[0.03] border border-white/10 py-1.5 px-2">
                        <div className="text-[10px] text-slate-500">MAT</div>
                        <div className="text-xs font-bold text-white tabular-nums">
                          {player.statsAvailable === false ? "—" : player.iplMatches || 0}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/[0.03] border border-white/10 py-1.5 px-2">
                        <div className="text-[10px] text-slate-500">RUNS</div>
                        <div className="text-xs font-bold text-white tabular-nums">
                          {player.statsAvailable === false ? "—" : player.runs || 0}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/[0.03] border border-white/10 py-1.5 px-2">
                        <div className="text-[10px] text-slate-500">SR</div>
                        <div className="text-xs font-bold text-white tabular-nums">
                          {player.statsAvailable === false ? "—" : player.strikeRate || 0}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/[0.03] border border-white/10 py-1.5 px-2">
                        <div className="text-[10px] text-slate-500">WKTS</div>
                        <div className="text-xs font-bold text-white tabular-nums">
                          {player.statsAvailable === false ? "—" : player.wickets || 0}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-5 rounded-2xl bg-black/60 border border-white/10 p-4 space-y-3">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Base Price</span>
                    <span className="font-bold text-white">{formatCr(player.basePrice)}</span>
                  </div>
                  <div>
                    <div className="font-pixel text-[10px] text-slate-400 uppercase">
                      {highestBidder ? "Current Bid" : "Opening Bid"}
                    </div>
                    <div className="text-4xl font-black text-white tabular-nums mt-0.5">
                      {formatCr(roomState.currentBid || player.basePrice)}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                    <span className="text-slate-400 flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" /> Leading
                    </span>
                    {highestBidder ? (
                      <span
                        className="px-2.5 py-1 rounded-lg font-black text-black"
                        style={{ backgroundColor: highestBidder.primaryColor || "#fff" }}
                      >
                        {highestBidder.shortName}
                      </span>
                    ) : (
                      <span className="text-slate-400">No bids yet</span>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Franchise Manager Bidding Console */}
          {myTeam && !isCompleted && (
            <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="px-2.5 py-1 rounded-lg font-black text-xs text-black"
                    style={{ backgroundColor: myTeam.primaryColor }}
                  >
                    {myTeam.shortName}
                  </span>
                  <span className="text-sm font-bold text-white">{myTeam.name}</span>
                </div>
                <div className="text-xs text-slate-300 tabular-nums">
                  Purse: <strong className="text-white">{formatCr(myTeam.remainingPurse)}</strong> •
                  Squad: <strong>{myTeam.squadCount}/{roomState.maxSquadSize}</strong> •
                  OS: <strong>{myOsCount}/{roomState.maxOverseas}</strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <button
                  type="button"
                  disabled={!canBid}
                  onClick={() =>
                    getSocket().emit("room-bid", {
                      roomCode: code,
                      teamId: myTeam.teamId,
                      amount: nextMinBid,
                      bidderName: actorName,
                    })
                  }
                  className="sm:col-span-5 py-3.5 px-4 rounded-xl bg-white hover:bg-slate-200 disabled:opacity-35 text-black font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Gavel className="h-4 w-4" />
                  {isLive ? `Bid ${formatCr(nextMinBid)}` : "Waiting"}
                </button>

                <div className="sm:col-span-5 grid grid-cols-4 gap-1.5">
                  {[0.25, 0.5, 1, 2].map((inc) => {
                    const target = roundCr(nextMinBid + inc);
                    const ok = canBid && myTeam.remainingPurse >= target;
                    return (
                      <button
                        key={inc}
                        type="button"
                        disabled={!ok}
                        onClick={() =>
                          getSocket().emit("room-bid", {
                            roomCode: code,
                            teamId: myTeam.teamId,
                            amount: target,
                            bidderName: actorName,
                          })
                        }
                        className="rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-30 py-2 text-center cursor-pointer disabled:cursor-not-allowed"
                      >
                        <div className="text-[10px] font-bold text-slate-300 flex items-center justify-center gap-0.5">
                          <Zap className="h-2.5 w-2.5" />+{inc}
                        </div>
                        <div className="text-[11px] font-bold text-white tabular-nums">
                          {formatCr(target)}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={!isLive || isHighest || hasPassed}
                  onClick={() =>
                    getSocket().emit("room-pass", {
                      roomCode: code,
                      teamId: myTeam.teamId,
                    })
                  }
                  className="sm:col-span-2 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/15 hover:border-rose-500/40 disabled:opacity-35 text-xs font-bold text-slate-200 py-3 cursor-pointer disabled:cursor-not-allowed"
                >
                  {hasPassed ? "Passed" : "Pass Lot"}
                </button>
              </div>
            </div>
          )}

          {/* Host / Simulation Controls */}
          {isHost && !isCompleted && (
            <div className="surface-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {player ? (
                  <>
                    {highestBidder && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          callApi("hammer", {
                            forcedStatus: "SOLD",
                            autoAdvance: roomState.playType === "solo",
                          })
                        }
                        className="px-3.5 py-2 rounded-xl bg-white text-black font-bold cursor-pointer"
                      >
                        Hammer SOLD
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callApi("hammer", {
                          forcedStatus: "UNSOLD",
                          autoAdvance: roomState.playType === "solo",
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer"
                    >
                      <SkipForward className="h-3.5 w-3.5" /> Unsold
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => callApi("fast-forward")}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-semibold cursor-pointer"
                    >
                      <FastForward className="h-3.5 w-3.5" /> Fast-Forward Lot
                    </button>
                    {roomState.status === "LIVE" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => callApi("pause")}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-200 cursor-pointer"
                      >
                        <Pause className="h-3.5 w-3.5" /> Pause
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => callApi("resume")}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" /> Resume
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => callApi("next")}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white text-black font-bold cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" /> Next Player
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callApi("simulate", { maxLots: 10 }, "Simulated 10 lots!")
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white cursor-pointer"
                    >
                      <FastForward className="h-3.5 w-3.5" /> Sim 10 Lots
                    </button>
                    {roomState.canUndoLastHammer && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => callApi("undo", {}, "Undid last hammer")}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-200 cursor-pointer"
                      >
                        <Undo2 className="h-3.5 w-3.5" /> Undo
                      </button>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    try {
                      await api.patch(`/rooms/${code}/settings`, {
                        aiAutoBidEnabled: !roomState.aiAutoBidEnabled,
                      });
                      const { data } = await api.get(`/rooms/${code}`);
                      setRoomState(data.roomState);
                    } catch {
                      // ignore
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border font-semibold cursor-pointer ${
                    roomState.aiAutoBidEnabled
                      ? "bg-white/10 border-white/25 text-white"
                      : "bg-white/[0.02] border-white/10 text-slate-500"
                  }`}
                >
                  <Bot className="h-3.5 w-3.5" />
                  AI Bots: {roomState.aiAutoBidEnabled ? "ON" : "OFF"}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    callApi("finish", {}, "Auction finalized! Opening Scout Summary...")
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold cursor-pointer"
                >
                  <Flag className="h-3.5 w-3.5" /> Finish & Rate
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Live Bid Feed & Chat */}
        <div className="lg:col-span-4 surface-card rounded-2xl flex flex-col h-[460px] overflow-hidden">
          <div className="grid grid-cols-2 p-1 gap-1 border-b border-white/10 bg-black/40">
            <button
              type="button"
              onClick={() => setRightTab("bids")}
              className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                rightTab === "bids" ? "bg-white text-black" : "text-slate-400"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Bids ({roomState.bidHistory?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setRightTab("chat")}
              className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                rightTab === "chat" ? "bg-white text-black" : "text-slate-400"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Chat ({chatMessages.length})
            </button>
          </div>

          {rightTab === "bids" ? (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {(roomState.bidHistory || []).length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  No bids placed on this lot yet.
                </div>
              ) : (
                roomState.bidHistory.map((b, idx) => (
                  <div
                    key={`${b.teamShortName}-${b.amount}-${idx}`}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                      idx === 0
                        ? "bg-white/10 border-white/25"
                        : "bg-white/[0.02] border-white/5"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="px-2 py-0.5 rounded font-black text-[10px] text-black shrink-0"
                        style={{ backgroundColor: b.teamColor || "#fff" }}
                      >
                        {b.teamShortName}
                      </span>
                      <span className="truncate text-slate-200 font-medium">
                        {b.bidderName}
                      </span>
                    </div>
                    <span className="font-black text-white tabular-nums">
                      {formatCr(b.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {chatMessages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2 text-xs"
                  >
                    <div className="font-bold text-white">
                      {m.teamShortName ? `[${m.teamShortName}] ` : ""}
                      {m.sender}
                    </div>
                    <p className="text-slate-300 mt-0.5">{m.message}</p>
                  </div>
                ))}
              </div>
              <form
                onSubmit={sendChat}
                className="p-2.5 border-t border-white/10 flex gap-2"
              >
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Message room..."
                  className="flex-1 rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="p-2 rounded-xl bg-white text-black cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}

          <div className="border-t border-white/10 px-3 py-2 flex items-center justify-between bg-black/50">
            <span className="text-[11px] text-slate-500">React:</span>
            <div className="flex gap-1.5">
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() =>
                    getSocket().emit("room-reaction", {
                      roomCode: code,
                      emoji,
                      sender: myTeam?.shortName || actorName,
                    })
                  }
                  className="h-7 w-7 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-sm cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 10-Franchise Purse Strip (Click any team to inspect squad!) */}
      <div className="surface-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-pixel text-[11px] uppercase tracking-wider text-slate-300">
            Franchises (Click to Inspect Squad)
          </h3>
          <span className="text-xs text-slate-500">
            Max {roomState.maxSquadSize} Players • {roomState.maxOverseas} Overseas
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {teams.map((t) => {
            const leading =
              highestBidder && String(highestBidder.teamId) === String(t.teamId);
            const mine = myTeam && String(myTeam.teamId) === String(t.teamId);
            return (
              <button
                key={t.teamId}
                type="button"
                onClick={() => setInspectTeam(t)}
                className={`text-left rounded-xl p-3 transition-all cursor-pointer ${
                  leading
                    ? "bg-white/10 border border-white/40 scale-[1.02]"
                    : "surface-tile"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="px-2 py-0.5 rounded font-black text-[11px] text-black"
                    style={{ backgroundColor: t.primaryColor }}
                  >
                    {t.shortName}
                  </span>
                  <div className="flex items-center gap-1">
                    {mine && (
                      <span className="font-pixel text-[8px] text-emerald-300">
                        YOU
                      </span>
                    )}
                    {t.isBot && <Bot className="h-3 w-3 text-slate-500" />}
                  </div>
                </div>
                <div className="text-sm font-black text-white mt-2 tabular-nums">
                  {formatCr(t.remainingPurse)}
                </div>
                <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {t.squadCount}/{roomState.maxSquadSize}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Plane className="h-3 w-3" />
                    {t.overseasCount}/{roomState.maxOverseas}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Squad Inspector Modal */}
      {inspectTeam && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#0c0c0c] border border-white/15 p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span
                  className="px-2.5 py-1 rounded-lg font-black text-xs text-black"
                  style={{ backgroundColor: inspectTeam.primaryColor }}
                >
                  {inspectTeam.shortName}
                </span>
                <div>
                  <h3 className="font-bold text-white">{inspectTeam.name}</h3>
                  <p className="text-xs text-slate-400">
                    Purse Left: {formatCr(inspectTeam.remainingPurse)} •{" "}
                    {inspectTeam.squadCount} Players
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectTeam(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {(inspectTeam.squad || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No players drafted yet.
              </p>
            ) : (
              <div className="space-y-2">
                {inspectTeam.squad.map((p, idx) => (
                  <div
                    key={`${p.playerId}-${idx}`}
                    className="flex items-center justify-between rounded-xl bg-white/[0.03] border border-white/10 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">
                        {p.name} {p.isOverseas ? "✈️" : ""}
                      </div>
                      <div className="text-slate-400">
                        {p.role} • {p.country}
                      </div>
                    </div>
                    <span className="font-black text-white tabular-nums">
                      {formatCr(p.soldPrice)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default RoomAuctionPage;
