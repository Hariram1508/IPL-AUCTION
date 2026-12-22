import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Bot,
  Users,
  KeyRound,
  Gavel,
  Sparkles,
  ArrowRight,
  Radio,
  Zap,
  ShieldCheck,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const LobbyPage = ({ setActiveRoomCode }) => {
  const { user, quickJoin } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [teams, setTeams] = useState([]);
  const [publicRooms, setPublicRooms] = useState([]);
  const [busyAction, setBusyAction] = useState("");

  // Solo state
  const [soloTeamId, setSoloTeamId] = useState("");
  const [soloFormat, setSoloFormat] = useState("MEGA");
  const [soloTimer, setSoloTimer] = useState(15);

  // Create Multiplayer room state
  const [roomName, setRoomName] = useState("IPL Friends Mega Auction");
  const [mpFormat, setMpFormat] = useState("MEGA");
  const [mpTeamId, setMpTeamId] = useState("");
  const [mpIsPublic, setMpIsPublic] = useState(true);
  const [mpAI, setMpAI] = useState(true);

  // Join by code state
  const [joinCode, setJoinCode] = useState("");

  useEffect(() => {
    let cancelled = false;
    const loadLobby = async () => {
      try {
        const [teamsRes, roomsRes] = await Promise.all([
          api.get("/teams"),
          api.get("/rooms"),
        ]);
        if (cancelled) return;
        const teamList = teamsRes.data.teams || [];
        setTeams(teamList);
        if (teamList.length > 0) {
          setSoloTeamId(teamList[0]._id);
          setMpTeamId(teamList[1]?._id || teamList[0]._id);
        }
        setPublicRooms(roomsRes.data.rooms || []);
      } catch (err) {
        if (!cancelled) {
          addToast(err.response?.data?.message || "Failed to load lobby", "error");
        }
      }
    };
    loadLobby();
    return () => {
      cancelled = true;
    };
  }, [addToast]);

  const ensureAuthenticatedSession = async (role, teamId = null) => {
    if (user) return user;
    return quickJoin({ role, teamId });
  };

  const handleStartSolo = async () => {
    if (!soloTeamId) return;
    setBusyAction("solo");
    try {
      await ensureAuthenticatedSession("TEAM_OWNER", soloTeamId);
      const { data } = await api.post("/rooms", {
        mode: "SOLO",
        format: soloFormat,
        timerDuration: soloTimer,
        aiAutoBidEnabled: true,
        autoAdvance: true,
        selectedTeamId: soloTeamId,
      });
      const code = data.room.roomCode;
      setActiveRoomCode(code);
      addToast(`Solo ${soloFormat} Auction started! Room ${code}`, "success");
      navigate(`/room/${code}`);
    } catch (err) {
      addToast(err.response?.data?.message || "Failed to start solo auction", "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleCreateMultiplayer = async (e) => {
    e.preventDefault();
    setBusyAction("create");
    try {
      await ensureAuthenticatedSession("TEAM_OWNER", mpTeamId || null);
      const { data } = await api.post("/rooms", {
        roomName,
        mode: "MULTIPLAYER",
        format: mpFormat,
        isPublic: mpIsPublic,
        timerDuration: 15,
        aiAutoBidEnabled: mpAI,
        autoAdvance: true,
        selectedTeamId: mpTeamId || null,
      });
      const code = data.room.roomCode;
      setActiveRoomCode(code);
      addToast(`Created room ${code}! Share the code with friends.`, "success");
      navigate(`/room/${code}`);
    } catch (err) {
      addToast(err.response?.data?.message || "Failed to create room", "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleJoinRoom = async (codeToJoin) => {
    const clean = String(codeToJoin || "").trim().toUpperCase();
    if (!clean) {
      addToast("Enter a room code (e.g., MAIN or IPL482)", "error");
      return;
    }
    setBusyAction(`join-${clean}`);
    try {
      await api.get(`/rooms/${clean}`);
      if (!user) {
        await quickJoin({ role: "SPECTATOR" });
      }
      setActiveRoomCode(clean);
      navigate(`/room/${clean}`);
    } catch (err) {
      addToast(err.response?.data?.message || `Room '${clean}' not found`, "error");
    } finally {
      setBusyAction("");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-[#111d3f] via-[#091024] to-[#050811] p-7 sm:p-10 shadow-2xl">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-amber-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-sky-500/10 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              Solo vs AI • Private Multiplayer Rooms • Scout Grades & PNG Posters
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
              IPL Mega & Mini{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400">
                Auction Simulator
              </span>
            </h1>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Battle 9 smart AI franchises solo in seconds, or host a live room code to draft
              dream squads with friends—complete with Mega/Mini retentions, Pass Lot
              fast-forward, AI Scout Ratings, and 2x PNG Squad Posters.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleJoinRoom("MAIN")}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm transition shadow-lg shadow-amber-500/20 cursor-pointer"
            >
              <Gavel className="h-4 w-4" />
              Enter Global Arena (MAIN)
            </button>
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-700 bg-slate-900/80 hover:bg-slate-800 text-slate-200 font-bold text-sm transition"
            >
              {user ? `Signed in: ${user.name}` : "Account Login"}
            </Link>
          </div>
        </div>
      </section>

      {/* 3 Core Game Mode Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Card 1: Play Solo vs AI */}
        <div className="lg:col-span-4 rounded-3xl border border-amber-500/30 bg-gradient-to-b from-amber-950/20 via-slate-900/90 to-slate-950 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
                <Bot className="h-6 w-6 text-amber-400" />
              </div>
              <div>
                <h2 className="text-lg font-black text-white">Play Solo vs AI</h2>
                <p className="text-xs text-slate-400">
                  Instant simulation against 9 autonomous AI teams
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-2">
                Choose Your Franchise
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {teams.map((t) => {
                  const active = soloTeamId === t._id;
                  return (
                    <button
                      key={t._id}
                      type="button"
                      onClick={() => setSoloTeamId(t._id)}
                      className={`py-2 rounded-xl font-black text-xs border transition cursor-pointer ${
                        active
                          ? "text-slate-950 scale-105 shadow-md"
                          : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
                      }`}
                      style={
                        active
                          ? { backgroundColor: t.primaryColor, borderColor: t.primaryColor }
                          : undefined
                      }
                    >
                      {t.shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Auction Format
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
                  {["MEGA", "MINI"].map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setSoloFormat(fmt)}
                      className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        soloFormat === fmt
                          ? "bg-amber-500 text-slate-950"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Timer Speed
                </label>
                <select
                  value={soloTimer}
                  onChange={(e) => setSoloTimer(Number(e.target.value))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-bold text-slate-200 focus:outline-none"
                >
                  <option value={10}>Blitz (10s)</option>
                  <option value={15}>Standard (15s)</option>
                  <option value={20}>Classic (20s)</option>
                </select>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 bg-slate-950/70 border border-slate-800/80 rounded-xl px-3 py-2">
              {soloFormat === "MINI"
                ? "Mini Auction: Every franchise starts with 3 retained core players (₹30 Cr deducted) & ₹90 Cr purse."
                : "Mega Auction: All 10 franchises start from scratch with ₹120 Cr purse & 70 players."}
            </p>
          </div>

          <button
            type="button"
            disabled={busyAction === "solo" || !soloTeamId}
            onClick={handleStartSolo}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-sm transition shadow-lg shadow-amber-500/20 cursor-pointer"
          >
            <Zap className="h-4 w-4 fill-current" />
            {busyAction === "solo" ? "Launching Solo Room..." : "Start Solo Auction"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Card 2: Create Multiplayer Room */}
        <form
          onSubmit={handleCreateMultiplayer}
          className="lg:col-span-4 rounded-3xl border border-sky-500/30 bg-gradient-to-b from-sky-950/20 via-slate-900/90 to-slate-950 p-6 flex flex-col justify-between space-y-5"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center">
                <Users className="h-6 w-6 text-sky-400" />
              </div>
              <div>
                <h2 className="text-lg font-black text-white">Host Multiplayer Room</h2>
                <p className="text-xs text-slate-400">
                  Generate a shareable room code for friends
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Room Name
              </label>
              <input
                type="text"
                required
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Your Franchise
                </label>
                <select
                  value={mpTeamId}
                  onChange={(e) => setMpTeamId(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs font-bold text-white"
                >
                  {teams.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.shortName} — {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Format
                </label>
                <select
                  value={mpFormat}
                  onChange={(e) => setMpFormat(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs font-bold text-white"
                >
                  <option value="MEGA">Mega Auction</option>
                  <option value="MINI">Mini (Retained)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-2 text-xs text-slate-300 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mpIsPublic}
                  onChange={(e) => setMpIsPublic(e.target.checked)}
                />
                <span>List in Public Rooms Directory</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mpAI}
                  onChange={(e) => setMpAI(e.target.checked)}
                />
                <span>Let AI fill unclaimed franchises</span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={busyAction === "create"}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-black text-sm transition shadow-lg shadow-sky-500/20 cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            {busyAction === "create" ? "Creating Room..." : "Create Multiplayer Room"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Card 3: Join by Code + Public Rooms */}
        <div className="lg:col-span-4 rounded-3xl border border-slate-800 bg-slate-900/80 p-6 flex flex-col space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center">
              <KeyRound className="h-6 w-6 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">Join Room</h2>
              <p className="text-xs text-slate-400">
                Enter a 6-character code or pick a public lobby
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleJoinRoom(joinCode);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Room code (e.g. IPL482)"
              maxLength={10}
              className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm font-bold uppercase tracking-wider text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={Boolean(busyAction)}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs transition cursor-pointer"
            >
              Join
            </button>
          </form>

          <div className="flex-1 flex flex-col min-h-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
              <Radio className="h-3.5 w-3.5 text-emerald-400" />
              Active Public Rooms ({publicRooms.length})
            </div>

            <div className="space-y-2 overflow-y-auto max-h-52 pr-1">
              {publicRooms.map((r) => (
                <div
                  key={r.roomCode}
                  className="rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2.5 flex items-center justify-between gap-2 hover:border-slate-700 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-black text-xs text-amber-300">
                        {r.roomCode}
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-slate-800 text-[10px] font-bold text-slate-300">
                        {r.format}
                      </span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                          r.status === "LIVE"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white truncate mt-0.5">
                      {r.roomName}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Sold: {r.counts?.sold || 0}/{r.counts?.total || 0} •{" "}
                      {r.onlineTeamsCount || 0} online
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleJoinRoom(r.roomCode)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200 font-bold text-xs transition shrink-0 cursor-pointer"
                  >
                    Enter
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LobbyPage;
