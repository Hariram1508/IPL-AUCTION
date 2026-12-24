import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Gavel,
  Trophy,
  Eye,
  ArrowRight,
  Sparkles,
  Users,
  Shield,
  BarChart3,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatCr } from "../utils/formatters";

const LobbyPage = ({ auctionState }) => {
  const { user, quickJoin } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [teams, setTeams] = useState([]);
  const [joiningKey, setJoiningKey] = useState("");

  useEffect(() => {
    const loadTeams = async () => {
      try {
        const { data } = await api.get("/teams");
        setTeams(data.teams || []);
      } catch (err) {
        addToast(err.response?.data?.message || "Failed to load franchises", "error");
      }
    };
    loadTeams();
  }, [addToast]);

  const handleQuickJoin = async ({ role, teamId = null, label }) => {
    const key = teamId || role;
    setJoiningKey(key);
    try {
      await quickJoin({ role, teamId });
      addToast(`Entered arena as ${label}`, "success");
      navigate("/auction");
    } catch (err) {
      addToast(err.response?.data?.message || "Failed to join arena", "error");
    } finally {
      setJoiningKey("");
    }
  };

  const counts = auctionState?.counts || { available: 0, sold: 0, unsold: 0, total: 0 };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-[#101b39] via-[#090f20] to-[#050811] p-7 sm:p-10 shadow-2xl">
        <div className="pointer-events-none absolute -top-28 -right-28 h-80 w-80 rounded-full bg-amber-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-28 h-80 w-80 rounded-full bg-sky-500/10 blur-3xl" />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              Real-Time Multiplayer Auction Engine
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
              Command Your Franchise at the{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400">
                IPL Mega Auction
              </span>
            </h1>
            <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
              Step into the live broadcast war room. Manage ₹120 Cr budgets, track overseas
              quotas, outbid rival owners—or switch on AI Rival Teams for instant solo
              bidding wars.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {user ? (
                <Link
                  to="/auction"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm transition shadow-lg shadow-amber-500/20"
                >
                  <Gavel className="h-4 w-4" />
                  Enter Live Arena ({user.team?.shortName || user.role})
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(joiningKey)}
                  onClick={() =>
                    handleQuickJoin({ role: "AUCTIONEER", label: "Chief Auctioneer" })
                  }
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm transition shadow-lg shadow-amber-500/20 cursor-pointer"
                >
                  <Gavel className="h-4 w-4" />
                  {joiningKey === "AUCTIONEER"
                    ? "Starting..."
                    : "Quick-Start as Auctioneer"}
                </button>
              )}

              <button
                type="button"
                disabled={Boolean(joiningKey)}
                onClick={() =>
                  handleQuickJoin({ role: "SPECTATOR", label: "Spectator" })
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-700 bg-slate-900/80 hover:bg-slate-800 text-slate-200 font-bold text-sm transition cursor-pointer"
              >
                <Eye className="h-4 w-4 text-sky-400" />
                Watch Live Broadcast
              </button>

              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl text-xs font-bold text-slate-300 hover:text-white underline underline-offset-4"
              >
                Sign in / Register Account
              </Link>
            </div>
          </div>

          {/* Live Room Snapshot */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-sky-400" />
                Player Pool
              </div>
              <div className="text-3xl font-black text-white mt-1 tabular-nums">
                {counts.total}
              </div>
              <div className="text-[11px] text-sky-300 mt-1">
                {counts.available} awaiting gavel
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                Franchises
              </div>
              <div className="text-3xl font-black text-white mt-1 tabular-nums">
                {teams.length || 10}
              </div>
              <div className="text-[11px] text-amber-300 mt-1">₹120 Cr Purse each</div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-emerald-400" />
                Players Sold
              </div>
              <div className="text-3xl font-black text-emerald-400 mt-1 tabular-nums">
                {counts.sold}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {counts.unsold} unsold
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-4">
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-purple-400" />
                Auction Status
              </div>
              <div className="text-xl font-black text-white mt-2">
                {auctionState?.status || "WAITING"}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Round {auctionState?.roundNumber || 1}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Franchise Picker */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-white">
              Claim a Franchise & Bid Live
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any IPL franchise below to take control of its bidding paddle instantly
            </p>
          </div>
          <Link
            to="/teams"
            className="text-xs font-bold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1"
          >
            View All Squads <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {teams.map((team) => (
            <button
              key={team._id}
              type="button"
              disabled={Boolean(joiningKey)}
              onClick={() =>
                handleQuickJoin({
                  role: "TEAM_OWNER",
                  teamId: team._id,
                  label: `${team.shortName} Owner`,
                })
              }
              className="group text-left rounded-2xl border border-slate-800 bg-slate-900/75 hover:bg-slate-900 hover:border-slate-600 p-4 transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <div
                className="h-1.5 w-full rounded-full mb-3"
                style={{ backgroundColor: team.primaryColor }}
              />
              <div className="flex items-center justify-between">
                <span
                  className="px-2.5 py-1 rounded-lg font-black text-xs text-slate-950"
                  style={{ backgroundColor: team.primaryColor }}
                >
                  {team.shortName}
                </span>
                <span className="text-[11px] text-slate-400">{team.city}</span>
              </div>
              <div className="font-bold text-sm text-white mt-2.5 truncate group-hover:text-amber-300 transition-colors">
                {team.name}
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-xs">
                <span className="text-slate-400">Purse</span>
                <span className="font-extrabold text-amber-300 tabular-nums">
                  {formatCr(team.remainingPurse)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                <span>Squad: {team.squadCount ?? 0}/25</span>
                <span className="text-sky-400 font-semibold group-hover:underline">
                  {joiningKey === team._id ? "Joining..." : "Bid as Team →"}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export default LobbyPage;
