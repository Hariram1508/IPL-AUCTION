import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Bot,
  Users,
  Trophy,
  Zap,
  ArrowRight,
  Sparkles,
  Globe,
  Lock,
  Play,
  Download,
  ArrowLeftRight,
  Gavel,
  RefreshCw,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const MODES = [
  {
    id: "mini",
    title: "IPL Mini Auction",
    badge: "2027 MINI",
    budget: "₹90 Cr",
    squad: "25 Players • 8 OS",
    desc: "Start with retained franchise cores and spend the remaining purse to fill squad gaps.",
  },
  {
    id: "mega",
    title: "IPL Mega Auction",
    badge: "FULL 25-PLAYER",
    budget: "₹120 Cr",
    squad: "25 Players • 8 OS",
    desc: "Authentic Mega Auction strategy with marquee sets, overseas limits & deep squad building.",
  },
  {
    id: "hundred",
    title: "The Hundred Auction",
    badge: "SHORT-FORM",
    budget: "₹100 Cr",
    squad: "15 Players • 4 OS",
    desc: "A compact 100-ball style squad draft with tight overseas selection and quick bidding.",
  },
  {
    id: "sprint11",
    title: "11-Player Classic",
    badge: "PLAYING XI",
    budget: "₹80 Cr",
    squad: "11 Players • 4 OS",
    desc: "Build an exact starting Playing XI with tight purse management and balanced bowling.",
  },
  {
    id: "sprint5",
    title: "Fab 5 Sprint",
    badge: "FAST DEMO",
    budget: "₹40 Cr",
    squad: "5 Players • 2 OS",
    desc: "Rapid 3-minute auction format ideal for live demos, quick battles & instant Scout ratings.",
  },
];

const LandingPage = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [teams, setTeams] = useState([]);
  const [publicRooms, setPublicRooms] = useState([]);
  const [stats, setStats] = useState({
    totalRooms: 0,
    activeRooms: 0,
    totalPlayersSold: 0,
    totalBidsPlaced: 0,
  });

  const [mode, setMode] = useState("sprint5");
  const [playType, setPlayType] = useState("solo");
  const [isPublic, setIsPublic] = useState(true);
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [managerName, setManagerName] = useState(user?.name || "Demo Manager");
  const [timerDuration, setTimerDuration] = useState(20);
  const [joinCode, setJoinCode] = useState("");
  const [launching, setLaunching] = useState(false);

  const loadDirectory = async () => {
    try {
      const [teamsRes, dirRes] = await Promise.all([
        api.get("/teams"),
        api.get("/rooms/public"),
      ]);
      const list = teamsRes.data.teams || [];
      setTeams(list);
      if (list.length > 0 && !selectedTeamId) {
        setSelectedTeamId(list[0]._id);
      }
      setPublicRooms(dirRes.data.rooms || []);
      if (dirRes.data.stats) setStats(dirRes.data.stats);
    } catch {
      // Ignore silent directory failures
    }
  };

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      try {
        const [teamsRes, dirRes] = await Promise.all([
          api.get("/teams"),
          api.get("/rooms/public"),
        ]);
        if (cancelled) return;
        const list = teamsRes.data.teams || [];
        setTeams(list);
        if (list.length > 0) {
          setSelectedTeamId((prev) => prev || list[0]._id);
        }
        setPublicRooms(dirRes.data.rooms || []);
        if (dirRes.data.stats) setStats(dirRes.data.stats);
      } catch {
        // Ignore silent directory failures
      }
    };
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLaunchRoom = async () => {
    if (!selectedTeamId) {
      addToast("Please select a franchise first", "error");
      return;
    }
    setLaunching(true);
    try {
      const isSolo = playType === "solo";
      const { data } = await api.post("/rooms", {
        mode,
        playType,
        isPublic: isSolo ? false : isPublic,
        teamId: selectedTeamId,
        hostName: managerName.trim() || "Demo Manager",
        timerDuration,
        autoFillBots: isSolo,
        autoStart: isSolo,
      });

      const code = data.roomState.roomCode;
      addToast(
        isSolo
          ? `Solo Arena #${code} launched against 9 AI Bots!`
          : `Multiplayer Lobby #${code} created!`,
        "success"
      );

      navigate(isSolo ? `/auction/${code}` : `/lobby/${code}`);
    } catch (err) {
      addToast(err.response?.data?.message || "Failed to create room", "error");
    } finally {
      setLaunching(false);
    }
  };

  const handleJoinByCode = (e) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!cleaned) return;
    if (cleaned === "SHOW26") {
      navigate("/summary/SHOW26");
      return;
    }
    navigate(`/lobby/${cleaned}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Hero Header */}
      <section className="text-center max-w-4xl mx-auto space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 font-pixel text-[10px] uppercase tracking-wider text-slate-300">
          <Sparkles className="h-3.5 w-3.5 text-white" />
          Real-Time Auction Engine • AI Scout Ratings • Squad Posters
        </div>

        <h1 className="font-pixel text-[clamp(1.5rem,4.5vw,2.9rem)] uppercase tracking-tight text-white leading-tight drop-shadow-[0_2px_12px_rgba(255,255,255,0.08)]">
          Build Your Dream IPL Franchise
        </h1>

        <p className="text-slate-400 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
          Host synchronized multiplayer auction lobbies with friends or challenge 9
          autonomous AI franchise managers solo. Draft under real purse & overseas
          rules, then evaluate your roster with AI Scout Ratings (0–100).
        </p>

        {/* Quick Demo Shortcuts */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            to="/lobby/DEMO26"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-slate-200 text-black font-bold text-xs uppercase tracking-wider shadow-[0_10px_30px_rgba(255,255,255,0.08)] transition active:scale-[0.98]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Open Live Demo Lobby (#DEMO26)
          </Link>
          <Link
            to="/summary/SHOW26"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-xs uppercase tracking-wider transition active:scale-[0.98]"
          >
            <Trophy className="h-3.5 w-3.5" />
            View AI Scout Showcase (#SHOW26)
          </Link>
        </div>

        {/* Platform Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-2xl mx-auto pt-2">
          {[
            { label: "Active Rooms", value: stats.activeRooms },
            { label: "Total Auctions", value: stats.totalRooms },
            { label: "Players Sold", value: stats.totalPlayersSold },
            { label: "Total Bids", value: stats.totalBidsPlaced },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl bg-white/[0.02] border border-white/[0.07] px-3 py-2.5"
            >
              <div className="font-pixel text-[9px] uppercase tracking-wider text-slate-500">
                {item.label}
              </div>
              <div className="text-lg font-black text-white tabular-nums mt-0.5">
                {item.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main Studio Controller Card (crickauction.in style) */}
      <section className="surface-main rounded-[1.75rem] sm:rounded-[2.25rem] p-5 sm:p-8 space-y-8">
        {/* Step 1: Select Format */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 font-pixel text-[10px] text-slate-300">
                STEP 01
              </span>
              <h2 className="font-pixel text-xs sm:text-sm uppercase tracking-wider text-white">
                Select Auction Format
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`text-left rounded-2xl p-4 sm:p-5 transition-all cursor-pointer active:scale-[0.98] ${
                    active
                      ? "bg-white/[0.09] border border-white/30 shadow-[0_8px_30px_rgba(0,0,0,0.6)] scale-[1.01]"
                      : "surface-tile"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-pixel text-[9px] uppercase tracking-wider px-2 py-0.5 rounded bg-white/10 text-slate-200">
                      {m.badge}
                    </span>
                    <span className="text-xs font-extrabold text-white tabular-nums">
                      {m.budget}
                    </span>
                  </div>
                  <div className="font-bold text-base text-white">{m.title}</div>
                  <div className="text-xs font-semibold text-slate-300 mt-0.5">
                    {m.squad}
                  </div>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                    {m.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Play Mode & Room Configuration */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 font-pixel text-[10px] text-slate-300">
                STEP 02
              </span>
              <h2 className="font-pixel text-xs sm:text-sm uppercase tracking-wider text-white">
                Play Mode & Rules
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPlayType("solo")}
                className={`text-left rounded-2xl p-4 transition-all cursor-pointer active:scale-[0.98] ${
                  playType === "solo"
                    ? "bg-white/[0.09] border border-white/30"
                    : "surface-tile"
                }`}
              >
                <div className="flex items-center gap-2.5 font-bold text-sm text-white">
                  <Bot className="h-4 w-4 text-white" />
                  Solo vs 9 AI Bots
                </div>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Instant solo start. Bid against 9 autonomous AI franchise managers with
                  Pass & Fast-Forward controls.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPlayType("multiplayer")}
                className={`text-left rounded-2xl p-4 transition-all cursor-pointer active:scale-[0.98] ${
                  playType === "multiplayer"
                    ? "bg-white/[0.09] border border-white/30"
                    : "surface-tile"
                }`}
              >
                <div className="flex items-center gap-2.5 font-bold text-sm text-white">
                  <Users className="h-4 w-4 text-white" />
                  Multiplayer Room
                </div>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Create a room lobby with a 6-character code. Invite friends or fill
                  remaining franchises with AI bots.
                </p>
              </button>
            </div>

            {/* Extra settings row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <input
                type="text"
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                placeholder="Your Manager Name"
                className="rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-white/30"
              />

              <select
                value={timerDuration}
                onChange={(e) => setTimerDuration(Number(e.target.value))}
                className="rounded-xl bg-[#0e1015] border border-white/10 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-white/30"
              >
                <option value={10}>10s Bid Timer (Blitz)</option>
                <option value={15}>15s Bid Timer (Fast)</option>
                <option value={20}>20s Bid Timer (Standard)</option>
                <option value={30}>30s Bid Timer (Relaxed)</option>
              </select>

              {playType === "multiplayer" ? (
                <button
                  type="button"
                  onClick={() => setIsPublic((p) => !p)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3.5 py-2.5 text-xs font-semibold text-white cursor-pointer"
                >
                  {isPublic ? (
                    <>
                      <Globe className="h-3.5 w-3.5" /> Public Room
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" /> Private Room
                    </>
                  )}
                </button>
              ) : (
                <div className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/[0.03] border border-white/5 px-3.5 py-2.5 text-xs text-slate-400">
                  <Zap className="h-3.5 w-3.5 text-white" /> Auto-Starts Live
                </div>
              )}
            </div>
          </div>

          {/* Join by Room Code Box */}
          <div className="lg:col-span-5 rounded-2xl bg-white/[0.025] border border-white/10 p-5 space-y-3">
            <div className="font-pixel text-[11px] uppercase tracking-wider text-white">
              Join Existing Room
            </div>
            <p className="text-xs text-slate-400">
              Have a room code from a friend? Enter it below (try{" "}
              <button
                type="button"
                onClick={() => setJoinCode("DEMO26")}
                className="text-white font-bold underline cursor-pointer"
              >
                DEMO26
              </button>{" "}
              or{" "}
              <button
                type="button"
                onClick={() => setJoinCode("SHOW26")}
                className="text-white font-bold underline cursor-pointer"
              >
                SHOW26
              </button>
              ).
            </p>
            <form onSubmit={handleJoinByCode} className="flex gap-2">
              <input
                type="text"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ENTER CODE (E.G. DEMO26)"
                className="flex-1 rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 font-pixel text-xs text-white placeholder-slate-600 focus:outline-none focus:border-white/40 uppercase"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-200 text-black font-bold text-xs uppercase tracking-wider transition cursor-pointer"
              >
                Join
              </button>
            </form>
          </div>
        </div>

        {/* Step 3: Select Franchise */}
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 font-pixel text-[10px] text-slate-300">
              STEP 03
            </span>
            <h2 className="font-pixel text-xs sm:text-sm uppercase tracking-wider text-white">
              Claim Your Franchise
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {teams.map((t) => {
              const selected = selectedTeamId === t._id;
              return (
                <button
                  key={t._id}
                  type="button"
                  onClick={() => setSelectedTeamId(t._id)}
                  className={`text-left rounded-xl p-3 transition-all cursor-pointer active:scale-[0.98] ${
                    selected
                      ? "bg-white/[0.1] border border-white/40 scale-[1.02] shadow-[0_4px_24px_rgba(0,0,0,0.5)]"
                      : "surface-tile"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className="px-2 py-0.5 rounded-md font-black text-[11px] text-black"
                      style={{ backgroundColor: t.primaryColor }}
                    >
                      {t.shortName}
                    </span>
                    {selected && (
                      <span className="font-pixel text-[8px] text-white">PICKED</span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-white mt-2 truncate">
                    {t.name}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{t.city}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary Launch CTA */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-white/10">
          <div className="text-xs text-slate-400">
            Selected:{" "}
            <strong className="text-white">
              {MODES.find((m) => m.id === mode)?.title}
            </strong>{" "}
            •{" "}
            <strong className="text-white">
              {playType === "solo" ? "Solo vs 9 AI Bots" : "Multiplayer Lobby"}
            </strong>
          </div>

          <button
            type="button"
            disabled={launching || !selectedTeamId}
            onClick={handleLaunchRoom}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-white hover:bg-slate-200 disabled:opacity-40 text-black font-black text-sm uppercase tracking-wider shadow-[0_10px_30px_rgba(255,255,255,0.1)] transition cursor-pointer active:scale-[0.98]"
          >
            <Gavel className="h-4 w-4" />
            {launching
              ? "Spinning Up Room..."
              : playType === "solo"
              ? "Start Solo Auction"
              : "Create Multiplayer Room"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* Public Rooms Directory */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-pixel text-sm uppercase tracking-wider text-white">
              Live & Public Rooms Directory
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Jump directly into an active multiplayer auction lobby or spectate live
            </p>
          </div>
          <button
            type="button"
            onClick={loadDirectory}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        {publicRooms.length === 0 ? (
          <div className="surface-card rounded-2xl p-8 text-center text-sm text-slate-400">
            No active public rooms right now — create one above!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {publicRooms.map((r) => (
              <div
                key={r.roomCode}
                className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-white/20 transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-xs px-2.5 py-1 rounded-lg bg-white/10 text-white">
                      #{r.roomCode}
                    </span>
                    <span
                      className={`font-pixel text-[9px] px-2 py-0.5 rounded-full border ${
                        r.status === "LIVE"
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                          : "border-white/15 bg-white/5 text-slate-300"
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <h3 className="font-bold text-base text-white mt-3 truncate">
                    {r.title}
                  </h3>
                  <div className="text-xs text-slate-400 mt-1">
                    Host: {r.hostName} • ₹{r.totalBudget} Cr Purse
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400">
                    {r.humanTeams} Human • {r.botTeams} Bots
                  </span>
                  <Link
                    to={r.status === "WAITING" ? `/lobby/${r.roomCode}` : `/auction/${r.roomCode}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-200 text-black font-bold text-xs transition"
                  >
                    {r.status === "WAITING" ? "Enter Lobby" : "Join Live"}
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Key Platform Capabilities */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: Sparkles,
            title: "AI Scout Ratings (0-100)",
            desc: "Post-auction analyzer grades all 10 rosters from A+ to C and crowns the tournament favorite.",
          },
          {
            icon: Zap,
            title: "Pass & Fast-Forward",
            desc: "Skip unwanted players via multiplayer pass consensus or fast-forward solo lots instantly.",
          },
          {
            icon: Download,
            title: "Squad Poster PNG",
            desc: "Export crisp high-resolution franchise squad posters with Scout Scores for instant sharing.",
          },
          {
            icon: ArrowLeftRight,
            title: "Post-Auction Trades",
            desc: "Negotiate player swaps across franchises with live salary-cap & purse validation.",
          },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="surface-card rounded-2xl p-5 space-y-2">
            <div className="h-9 w-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
              <Icon className="h-4 w-4 text-white" />
            </div>
            <h3 className="font-bold text-sm text-white">{title}</h3>
            <p className="text-xs text-slate-400 leading-relaxed">{desc}</p>
          </div>
        ))}
      </section>
    </div>
  );
};

export default LandingPage;
