import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import { BarChart3, Award, IndianRupee, Users, Download } from "lucide-react";
import api from "../services/api";
import { useToast } from "../context/ToastContext";
import { ROLE_COLORS, formatCr } from "../utils/formatters";
import { downloadSquadPoster } from "../utils/posterGenerator";

const AnalyticsPage = ({ activeRoomCode = "MAIN" }) => {
  const [searchParams] = useSearchParams();
  const roomCode = (searchParams.get("room") || activeRoomCode || "MAIN").toUpperCase();

  const { addToast } = useToast();
  const [analytics, setAnalytics] = useState(null);
  const [roomTeams, setRoomTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [anaRes, teamsRes] = await Promise.all([
          api.get(`/rooms/${roomCode}/analytics`),
          api.get(`/teams?room=${roomCode}`),
        ]);
        if (cancelled) return;
        setAnalytics(anaRes.data.analytics);
        setRoomTeams(teamsRes.data.teams || []);
      } catch (err) {
        if (!cancelled) {
          addToast(err.response?.data?.message || "Failed to load analytics", "error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [roomCode, addToast]);

  if (loading || !analytics) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center text-slate-400">
        Loading scout ratings & auction analytics for {roomCode}...
      </div>
    );
  }

  const {
    totalMoneySpent,
    topBuys,
    teamSpending,
    roleSpending,
    statusSummary,
    ratings = [],
  } = analytics;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <BarChart3 className="h-6 w-6 text-amber-400" />
            Scout Ratings & Auction Analytics ({roomCode})
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            AI franchise squad grades, best XI balance, expenditure charts, and 2x PNG poster exports
          </p>
        </div>

        <Link
          to={`/room/${roomCode}`}
          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition"
        >
          Back to Room {roomCode}
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <IndianRupee className="h-3.5 w-3.5 text-amber-400" />
            Total Spent
          </div>
          <div className="text-2xl font-black text-amber-300 mt-1 tabular-nums">
            {formatCr(totalMoneySpent)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5 text-emerald-400" />
            Players Sold
          </div>
          <div className="text-2xl font-black text-emerald-400 mt-1 tabular-nums">
            {statusSummary.SOLD || 0}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-sky-400" />
            Available Pool
          </div>
          <div className="text-2xl font-black text-sky-400 mt-1 tabular-nums">
            {statusSummary.AVAILABLE || 0}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
          <div className="text-xs text-slate-400">Unsold Pool</div>
          <div className="text-2xl font-black text-rose-400 mt-1 tabular-nums">
            {statusSummary.UNSOLD || 0}
          </div>
        </div>
      </div>

      {/* AI Scout Ratings & PNG Poster Export */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Award className="h-4 w-4 text-amber-400" />
              Franchise Scout Ratings & 2x Squad Posters
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Scored 0–100 on squad depth, role balance, star impact, and purse efficiency
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5">
          {ratings.map((r, idx) => {
            const fullTeam = roomTeams.find(
              (t) => String(t.teamId || t._id) === String(r.teamId)
            );
            return (
              <div
                key={r.teamId}
                className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-black text-slate-500 w-5">
                      #{idx + 1}
                    </span>
                    <div
                      className="h-10 w-10 rounded-xl flex items-center justify-center font-black text-xs text-slate-950"
                      style={{ backgroundColor: r.primaryColor }}
                    >
                      {r.shortName}
                    </div>
                    <div>
                      <div className="font-bold text-sm text-white">{r.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {r.squadCount} players • {formatCr(r.remainingPurse)} left
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-black text-sm">
                      {r.grade} • {r.score}/100
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{r.verdict}</div>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{r.scoutReport}</p>

                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <Link
                    to={`/teams/${r.teamId}?room=${roomCode}`}
                    className="text-xs font-bold text-sky-400 hover:underline"
                  >
                    Inspect Squad →
                  </Link>
                  {fullTeam && (
                    <button
                      type="button"
                      onClick={() => {
                        downloadSquadPoster(fullTeam, r);
                        addToast(`${r.shortName} PNG Poster downloaded!`, "success");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200 font-bold text-xs transition cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download Poster
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 mb-4">
            Franchise Purse Spent (₹ Cr)
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={teamSpending}>
                <XAxis dataKey="shortName" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "12px",
                    color: "#f8fafc",
                  }}
                  formatter={(value) => [`₹${Number(value).toFixed(2)} Cr`, "Spent"]}
                />
                <Bar dataKey="spentPurse" radius={[6, 6, 0, 0]}>
                  {teamSpending.map((entry) => (
                    <Cell key={entry.shortName} fill={entry.primaryColor} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 mb-4">
            Spending by Player Role
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={roleSpending}
                  dataKey="totalSpent"
                  nameKey="role"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={95}
                  paddingAngle={4}
                >
                  {roleSpending.map((entry) => (
                    <Cell
                      key={entry.role}
                      fill={ROLE_COLORS[entry.role]?.hex || "#f59e0b"}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "12px",
                    color: "#f8fafc",
                  }}
                  formatter={(value) => [`₹${Number(value).toFixed(2)} Cr`, "Total"]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-3 text-xs">
            {roleSpending.map((r) => (
              <span key={r.role} className="flex items-center gap-1.5 text-slate-300">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: ROLE_COLORS[r.role]?.hex }}
                />
                {r.role}: {r.count}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Top Buys Leaderboard */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h2 className="text-base font-bold text-white">
            Top Most Expensive Signings
          </h2>
        </div>

        {topBuys.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No players sold yet in room {roomCode}.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {topBuys.map((p, idx) => (
              <div
                key={p._id}
                className="px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5">
                  <span className="w-6 text-center font-black text-amber-400 tabular-nums">
                    #{idx + 1}
                  </span>
                  <div>
                    <div className="font-bold text-white flex items-center gap-2">
                      {p.name}
                      {p.isRetained && (
                        <span className="px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold">
                          RETAINED
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">
                      {p.role} • {p.country}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {p.soldTo?.shortName && (
                    <span
                      className="px-2.5 py-1 rounded-lg font-black text-xs text-slate-950"
                      style={{
                        backgroundColor: p.soldTo.primaryColor || "#f59e0b",
                      }}
                    >
                      {p.soldTo.shortName}
                    </span>
                  )}
                  <span className="font-black text-amber-300 tabular-nums text-sm min-w-24 text-right">
                    {formatCr(p.soldPrice)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AnalyticsPage;
