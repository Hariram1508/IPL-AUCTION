import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  Bot,
  Check,
  Copy,
  Gavel,
  Play,
  Users,
  Eye,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import api from "../services/api";
import { getSocket } from "../services/socket";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatCr } from "../utils/formatters";

const RoomLobbyPage = () => {
  const { roomCode } = useParams();
  const code = String(roomCode || "").toUpperCase();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [roomState, setRoomState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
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
          if (data.roomState.status === "LIVE" || data.roomState.status === "PAUSED") {
            navigate(`/auction/${code}`, { replace: true });
          } else if (data.roomState.status === "COMPLETED") {
            navigate(`/summary/${code}`, { replace: true });
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          addToast(err.response?.data?.message || "Room not found", "error");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const socket = getSocket();
    const join = () =>
      socket.emit("join-code-room", { roomCode: code, name: actorName });
    if (socket.connected) join();
    socket.on("connect", join);

    const onRoomState = (next) => {
      setRoomState(next);
      if (next.status === "LIVE") {
        navigate(`/auction/${code}`, { replace: true });
      } else if (next.status === "COMPLETED") {
        navigate(`/summary/${code}`, { replace: true });
      }
    };

    socket.on("room-state", onRoomState);

    return () => {
      cancelled = true;
      socket.off("connect", join);
      socket.off("room-state", onRoomState);
    };
  }, [code, actorName, navigate, addToast]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    addToast(`Room code #${code} copied!`, "success");
    setTimeout(() => setCopied(false), 1800);
  };

  const handleClaimTeam = async (teamId) => {
    if (!user || user.role !== "TEAM_OWNER") {
      addToast("Sign in as a Franchise Owner to claim a team.", "info");
      navigate("/auth");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post(`/rooms/${code}/join`, {
        teamId,
        userName: actorName,
      });
      setRoomState(data.roomState);
      addToast("Franchise claimed!", "success");
    } catch (err) {
      addToast(err.response?.data?.message || "Could not claim franchise", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleFillBots = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/rooms/${code}/fill-bots`);
      setRoomState(data.roomState);
      addToast("Empty franchises assigned to AI Bots!", "success");
    } catch (err) {
      addToast(err.response?.data?.message || "Failed to fill bots", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleStart = async () => {
    setBusy(true);
    try {
      await api.post(`/rooms/${code}/start`);
      navigate(`/auction/${code}`);
    } catch (err) {
      addToast(err.response?.data?.message || "Could not start auction", "error");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center text-slate-400">
        Connecting to lobby #{code}...
      </div>
    );
  }

  if (!roomState) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-pixel text-xl text-white">Room #{code} Not Found</h1>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black font-bold text-xs"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Arena Hub
        </Link>
      </div>
    );
  }

  const myTeam = (roomState.roomTeams || []).find(
    (t) => t.ownerUserId === actorId && !t.isBot
  );
  const isHost = Boolean(user && String(roomState.hostUserId) === String(user._id));
  const openCount = (roomState.roomTeams || []).filter((t) => !t.ownerUserId).length;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Exit Lobby
        </Link>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300">
            <Users className="h-3.5 w-3.5 inline mr-1.5" />
            {roomState.onlineCount || 1} Online
          </span>
        </div>
      </div>

      {/* Lobby Header Card */}
      <div className="surface-main rounded-[1.75rem] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-pixel text-[10px] px-2.5 py-1 rounded-lg bg-white/10 text-white uppercase">
              {roomState.mode}
            </span>
            <span className="text-xs text-slate-400">
              Purse: <strong className="text-white">{formatCr(roomState.totalBudget)}</strong> •
              Max {roomState.maxSquadSize} Players ({roomState.maxOverseas} OS)
            </span>
          </div>
          <h1 className="font-pixel text-xl sm:text-2xl text-white uppercase">
            {roomState.title}
          </h1>
          <p className="text-xs text-slate-400">
            Claim a franchise below, fill empty slots with AI Bots, and launch the live
            auction floor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 font-pixel text-xs text-white cursor-pointer"
          >
            #{code}
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          </button>

          {isHost && openCount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handleFillBots}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-white cursor-pointer"
            >
              <Bot className="h-4 w-4" />
              Fill {openCount} Open with AI Bots
            </button>
          )}

          {isHost ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleStart}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-slate-200 text-black font-black text-xs uppercase tracking-wider shadow-[0_10px_30px_rgba(255,255,255,0.1)] cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Live Auction
            </button>
          ) : (
            <span className="text-xs text-slate-500">
              Waiting for the room host to start
            </span>
          )}
        </div>
      </div>

      {/* 10 Franchise Grid */}
      <div className="surface-main rounded-[1.75rem] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-pixel text-xs sm:text-sm uppercase tracking-wider text-white">
            Franchise Roster Slots (10 Teams)
          </h2>
          {myTeam ? (
            <span className="text-xs text-emerald-300 font-semibold inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              You manage <strong>{myTeam.shortName}</strong>
            </span>
          ) : (
            <Link
              to={`/auction/${code}`}
              className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
            >
              <Eye className="h-3.5 w-3.5" /> Enter as Spectator
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {(roomState.roomTeams || []).map((t) => {
            const isMine = t.ownerUserId === actorId && !t.isBot;
            const isTakenByOther = Boolean(t.ownerUserId) && !t.isBot && !isMine;
            return (
              <button
                key={t.teamId}
                type="button"
                disabled={
                  busy ||
                  isTakenByOther ||
                  !user ||
                  user.role !== "TEAM_OWNER" ||
                  roomState.status !== "WAITING"
                }
                onClick={() => handleClaimTeam(t.teamId)}
                className={`text-left rounded-2xl p-4 transition-all cursor-pointer active:scale-[0.98] disabled:cursor-not-allowed ${
                  isMine
                    ? "bg-white/[0.11] border border-white/40 scale-[1.02]"
                    : "surface-tile"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="px-2.5 py-1 rounded-lg font-black text-xs text-black"
                    style={{ backgroundColor: t.primaryColor }}
                  >
                    {t.shortName}
                  </span>
                  {t.isBot ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-slate-300">
                      <Bot className="h-3 w-3" /> AI
                    </span>
                  ) : isMine ? (
                    <span className="font-pixel text-[9px] text-emerald-300">YOU</span>
                  ) : isTakenByOther ? (
                    <span className="text-[10px] text-slate-400 truncate max-w-20">
                      {t.ownerName}
                    </span>
                  ) : (
                    <span className="font-pixel text-[9px] text-slate-400">OPEN</span>
                  )}
                </div>

                <div className="font-bold text-sm text-white mt-3 truncate">
                  {t.name}
                </div>
                <div className="text-xs text-slate-400 mt-1 tabular-nums">
                  Purse: {formatCr(t.remainingPurse)}
                </div>
                <div className="mt-3 text-[11px] font-semibold text-white/80 flex items-center gap-1">
                  <Gavel className="h-3 w-3" />
                  {isMine
                    ? "Claimed by You"
                    : isTakenByOther
                    ? "Occupied"
                    : t.isBot
                    ? "Take Over from Bot"
                    : !user || user.role !== "TEAM_OWNER"
                    ? "Sign in as Owner to Claim"
                    : "Click to Claim"}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default RoomLobbyPage;
