import { useEffect, useState } from "react";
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
import { BarChart3, Award, IndianRupee, Users } from "lucide-react";
import api from "../services/api";
import { useToast } from "../context/ToastContext";
import { ROLE_COLORS, formatCr } from "../utils/formatters";

const AnalyticsPage = () => {
  const { addToast } = useToast();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/auction/analytics")
      .then(({ data }) => setAnalytics(data.analytics))
      .catch((err) =>
        addToast(err.response?.data?.message || "Failed to load analytics", "error")
      )
      .finally(() => setLoading(false));
  }, [addToast]);

  if (loading || !analytics) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center text-slate-400">
        Loading auction analytics...
      </div>
    );
  }

  const {
    totalMoneySpent,
    topBuys,
    teamSpending,
    roleSpending,
    statusSummary,
  } = analytics;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
          <BarChart3 className="h-6 w-6 text-amber-400" />
          Auction Analytics & Spending Insights
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Live franchise expenditure, role-wise investment, and top marquee signings
        </p>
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
            No players sold yet. Start the auction in the Live Arena to populate top buys!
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
                    <div className="font-bold text-white">{p.name}</div>
                    <div className="text-xs text-slate-400">
                      {p.role} • {p.country}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {p.soldTo && (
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
