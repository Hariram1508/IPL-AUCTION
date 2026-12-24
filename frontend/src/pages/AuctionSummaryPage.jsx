import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Download,
  Plane,
  RefreshCw,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { ROLE_COLORS, formatCr } from "../utils/formatters";
import { downloadSquadPosterPng } from "../utils/posterGenerator";

const MODE_LABELS = {
  mini: "IPL Mini Auction",
  mega: "IPL Mega Auction",
  hundred: "The Hundred Auction",
  sprint11: "11-Player Classic",
  sprint5: "Fab 5 Sprint",
};

const AuctionSummaryPage = () => {
  const { roomCode } = useParams();
  const code = String(roomCode || "").toUpperCase();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [roomState, setRoomState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("scout");
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [customXI, setCustomXI] = useState({});
  const [analyzing, setAnalyzing] = useState(false);

  // Trade modal state
  const [tradeOpen, setTradeOpen] = useState(false);
  const [fromTeamId, setFromTeamId] = useState("");
  const [toTeamId, setToTeamId] = useState("");
  const [fromPlayerId, setFromPlayerId] = useState("");
  const [toPlayerId, setToPlayerId] = useState("");
  const [trading, setTrading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const fetchSummary = async () => {
      try {
        const { data } = await api.get(`/rooms/${code}`);
        if (cancelled) return;
        let state = data.roomState;
        if (!state.scoutReport) {
          const scoutRes = await api.post(`/rooms/${code}/scout`);
          state = scoutRes.data.roomState;
        }
        setRoomState(state);
        if (state.roomTeams?.length > 0) {
          setSelectedTeamId(String(state.roomTeams[0].teamId));
          setFromTeamId(String(state.roomTeams[0].teamId));
          if (state.roomTeams[1]) setToTeamId(String(state.roomTeams[1].teamId));
        }
      } catch (err) {
        if (!cancelled) {
          addToast(err.response?.data?.message || "Could not load summary", "error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchSummary();

    return () => {
      cancelled = true;
    };
  }, [code, addToast]);

  const handleReanalyze = async () => {
    setAnalyzing(true);
    try {
      const { data } = await api.post(`/rooms/${code}/scout`);
      setRoomState(data.roomState);
      addToast("AI Scout Ratings updated!", "success");
    } catch (err) {
      addToast(err.response?.data?.message || "Failed to analyze squads", "error");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleTradeSubmit = async (e) => {
    e.preventDefault();
    if (!fromTeamId || !toTeamId || !fromPlayerId) return;
    setTrading(true);
    try {
      const { data } = await api.post(`/rooms/${code}/trade`, {
        fromTeamId,
        toTeamId,
        fromPlayerId,
        toPlayerId: toPlayerId || null,
      });
      setRoomState(data.roomState);
      setTradeOpen(false);
      addToast("Trade completed & Scout Ratings updated!", "success");
    } catch (err) {
      addToast(err.response?.data?.message || "Trade failed", "error");
    } finally {
      setTrading(false);
    }
  };

  if (loading || !roomState) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-400">
        {loading ? `Loading Scout Summary #${code}...` : `Summary #${code} not found.`}
      </div>
    );
  }

  const teams = roomState.roomTeams || [];
  const scout = roomState.scoutReport;
  const rankings = scout?.rankings || [];
  const modeLabel = MODE_LABELS[roomState.mode] || "IPL Auction";
  const isHost = Boolean(user && String(roomState.hostUserId) === String(user._id));

  const activeTeam =
    teams.find((t) => String(t.teamId) === selectedTeamId) || teams[0];

  const getTeamXI = (team) => {
    if (!team) return [];
    const existing = customXI[String(team.teamId)];
    if (existing) return existing;
    const limit = roomState.mode === "sprint5" ? 5 : 11;
    return (team.squad || []).slice(0, limit).map((p) => String(p.playerId));
  };

  const togglePlayerInXI = (team, playerId) => {
    const tId = String(team.teamId);
    const current = getTeamXI(team);
    const pid = String(playerId);
    const limit = roomState.mode === "sprint5" ? 5 : 11;

    if (current.includes(pid)) {
      setCustomXI({ ...customXI, [tId]: current.filter((x) => x !== pid) });
    } else {
      if (current.length >= limit) {
        addToast(`Playing XI limit is ${limit} players`, "error");
        return;
      }
      setCustomXI({ ...customXI, [tId]: [...current, pid] });
    }
  };

  const fromTeamObj = teams.find((t) => String(t.teamId) === fromTeamId);
  const toTeamObj = teams.find((t) => String(t.teamId) === toTeamId);

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-8 space-y-6">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Arena Hub
          </Link>
          <span className="font-pixel text-xs px-2.5 py-1 rounded-lg bg-white/10 text-white">
            #{code}
          </span>
          <span className="text-xs text-slate-400">{modeLabel}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isHost && (
            <button
              type="button"
              onClick={() => setTradeOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-white cursor-pointer"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Player Trade
            </button>
          )}

          <button
            type="button"
            disabled={analyzing}
            onClick={handleReanalyze}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-200 text-black text-xs font-black cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${analyzing ? "animate-spin" : ""}`} />
            Re-Analyze Scout
          </button>
        </div>
      </div>

      {/* AI Scout Winner Crown Banner */}
      {scout?.winnerTeamId && (
        <div className="surface-main rounded-[1.75rem] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 font-pixel text-[10px] uppercase tracking-wider text-white">
              <Sparkles className="h-3.5 w-3.5" />
              AI Scout Winner Crown
            </div>
            <h1 className="font-pixel text-xl sm:text-2xl text-white uppercase">
              {scout.winnerName} ({scout.winnerShortName})
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {scout.winnerVerdict}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-black/70 border border-white/15 px-6 py-4 text-center">
              <div className="font-pixel text-[10px] text-slate-400">SCOUT INDEX</div>
              <div className="text-4xl font-black text-white tabular-nums mt-1">
                {scout.winnerScore}
                <span className="text-base text-slate-500">/100</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Summary Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          { id: "scout", label: "AI Scout Rankings", icon: Award },
          { id: "squads", label: "All 10 Squads & Posters", icon: Users },
          { id: "xi", label: "Playing XI Builder", icon: Trophy },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === id
                ? "bg-white text-black"
                : "bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: AI Scout Rankings */}
      {activeTab === "scout" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rankings.map((r, idx) => {
            const teamObj = teams.find((t) => String(t.teamId) === r.teamId);
            return (
              <div
                key={r.teamId}
                className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="font-pixel text-sm text-slate-500 w-7">
                      #{idx + 1}
                    </span>
                    <span
                      className="px-2.5 py-1 rounded-lg font-black text-xs text-black"
                      style={{ backgroundColor: r.primaryColor }}
                    >
                      {r.shortName}
                    </span>
                    <div>
                      <h3 className="font-bold text-white text-base">{r.name}</h3>
                      <div className="text-xs text-slate-400">
                        {r.squadCount} Players • {r.overseasCount} OS • Spent{" "}
                        {formatCr(r.spentPurse)}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-2xl font-black text-white tabular-nums">
                      {r.score}
                      <span className="text-xs text-slate-500">/100</span>
                    </div>
                    <span className="font-pixel text-[10px] px-2 py-0.5 rounded bg-white/10 text-white">
                      GRADE {r.grade}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{r.verdict}</p>

                <div className="flex flex-wrap gap-1.5">
                  {r.strengths.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-300"
                    >
                      <CheckCircle2 className="h-3 w-3" /> {s}
                    </span>
                  ))}
                  {r.gaps.map((g) => (
                    <span
                      key={g}
                      className="px-2 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[11px] text-rose-300"
                    >
                      {g}
                    </span>
                  ))}
                </div>

                {teamObj && (
                  <div className="pt-2 border-t border-white/10 flex justify-between items-center text-xs">
                    <span className="text-slate-400">
                      BAT {r.roleCounts.Batsman} • AR {r.roleCounts["All-Rounder"]} • WK{" "}
                      {r.roleCounts["Wicket-Keeper"]} • BOWL {r.roleCounts.Bowler}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        downloadSquadPosterPng({
                          team: teamObj,
                          scoutTeam: r,
                          roomCode: code,
                          modeLabel,
                          squad: teamObj.squad || [],
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-white font-semibold cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" /> Poster PNG
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 2: All 10 Squads */}
      {activeTab === "squads" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {teams.map((t) => {
            const r = rankings.find((x) => x.teamId === String(t.teamId));
            return (
              <div key={t.teamId} className="surface-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="px-2.5 py-1 rounded-lg font-black text-xs text-black"
                      style={{ backgroundColor: t.primaryColor }}
                    >
                      {t.shortName}
                    </span>
                    <div>
                      <h3 className="font-bold text-white">{t.name}</h3>
                      <p className="text-xs text-slate-400">
                        Purse Left: {formatCr(t.remainingPurse)} • {t.squadCount}/
                        {roomState.maxSquadSize} Players
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      downloadSquadPosterPng({
                        team: t,
                        scoutTeam: r,
                        roomCode: code,
                        modeLabel,
                        squad: t.squad || [],
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-200 text-black font-bold text-xs cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" /> Export Poster
                  </button>
                </div>

                {(t.squad || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No players signed.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {t.squad.map((p, idx) => {
                      const rs = ROLE_COLORS[p.role] || ROLE_COLORS.Batsman;
                      return (
                        <div
                          key={`${p.playerId}-${idx}`}
                          className="flex items-center justify-between rounded-xl bg-white/[0.025] border border-white/5 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-slate-500 w-5">{idx + 1}.</span>
                            <span className="font-semibold text-white truncate">
                              {p.name}
                            </span>
                            {p.isOverseas && (
                              <Plane className="h-3 w-3 text-slate-400 shrink-0" />
                            )}
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold ${rs.bg} ${rs.text} ${rs.border}`}
                            >
                              {p.role}
                            </span>
                            <span className="font-bold text-white tabular-nums w-18 text-right">
                              {formatCr(p.soldPrice)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 3: Playing XI Builder */}
      {activeTab === "xi" && activeTeam && (
        <div className="surface-main rounded-[1.75rem] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {teams.map((t) => (
                <button
                  key={t.teamId}
                  type="button"
                  onClick={() => setSelectedTeamId(String(t.teamId))}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    String(t.teamId) === String(activeTeam.teamId)
                      ? "bg-white text-black"
                      : "bg-white/5 text-slate-300 border border-white/10"
                  }`}
                >
                  {t.shortName}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                const pickedIds = new Set(getTeamXI(activeTeam));
                const xiPlayers = (activeTeam.squad || []).filter((p) =>
                  pickedIds.has(String(p.playerId))
                );
                downloadSquadPosterPng({
                  team: activeTeam,
                  scoutTeam: rankings.find(
                    (x) => x.teamId === String(activeTeam.teamId)
                  ),
                  roomCode: `${code}-XI`,
                  modeLabel: `${modeLabel} • Playing XI`,
                  squad: xiPlayers,
                });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-200 text-black font-black text-xs cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download Playing XI Poster
            </button>
          </div>

          <div className="text-xs text-slate-400">
            Click players below to toggle them in or out of{" "}
            <strong className="text-white">{activeTeam.name}</strong>&apos;s Starting{" "}
            {roomState.mode === "sprint5" ? "V" : "XI"} (Selected:{" "}
            <strong className="text-white">{getTeamXI(activeTeam).length}</strong>).
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(activeTeam.squad || []).map((p) => {
              const inXI = getTeamXI(activeTeam).includes(String(p.playerId));
              return (
                <button
                  key={p.playerId}
                  type="button"
                  onClick={() => togglePlayerInXI(activeTeam, p.playerId)}
                  className={`text-left rounded-2xl p-4 border transition cursor-pointer ${
                    inXI
                      ? "bg-white/10 border-white/40"
                      : "bg-white/[0.02] border-white/5 opacity-60 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-white">{p.name}</span>
                    <span className="font-pixel text-[9px] px-2 py-0.5 rounded bg-white/10 text-white">
                      {inXI ? "IN XI" : "BENCH"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {p.role} • {p.country} {p.isOverseas ? "• OS" : ""}
                  </div>
                  <div className="text-xs font-bold text-white mt-2">
                    {formatCr(p.soldPrice)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Player Trade Modal */}
      {tradeOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#0c0c0c] border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-pixel text-sm uppercase text-white">
                Post-Auction Player Trade
              </h2>
              <button
                type="button"
                onClick={() => setTradeOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleTradeSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">From Franchise</label>
                  <select
                    value={fromTeamId}
                    onChange={(e) => {
                      setFromTeamId(e.target.value);
                      setFromPlayerId("");
                    }}
                    className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white"
                  >
                    {teams.map((t) => (
                      <option key={t.teamId} value={t.teamId} className="bg-[#0c0c0c]">
                        {t.shortName} ({formatCr(t.remainingPurse)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">To Franchise</label>
                  <select
                    value={toTeamId}
                    onChange={(e) => {
                      setToTeamId(e.target.value);
                      setToPlayerId("");
                    }}
                    className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white"
                  >
                    {teams.map((t) => (
                      <option key={t.teamId} value={t.teamId} className="bg-[#0c0c0c]">
                        {t.shortName} ({formatCr(t.remainingPurse)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">
                  Player Out ({fromTeamObj?.shortName})
                </label>
                <select
                  required
                  value={fromPlayerId}
                  onChange={(e) => setFromPlayerId(e.target.value)}
                  className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white"
                >
                  <option value="" className="bg-[#0c0c0c]">
                    Select player...
                  </option>
                  {(fromTeamObj?.squad || []).map((p) => (
                    <option key={p.playerId} value={p.playerId} className="bg-[#0c0c0c]">
                      {p.name} ({p.role} • {formatCr(p.soldPrice)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">
                  Swap For ({toTeamObj?.shortName}) — Optional (or Cash Transfer)
                </label>
                <select
                  value={toPlayerId}
                  onChange={(e) => setToPlayerId(e.target.value)}
                  className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white"
                >
                  <option value="" className="bg-[#0c0c0c]">
                    Cash-only transfer (No player swap)
                  </option>
                  {(toTeamObj?.squad || []).map((p) => (
                    <option key={p.playerId} value={p.playerId} className="bg-[#0c0c0c]">
                      {p.name} ({p.role} • {formatCr(p.soldPrice)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTradeOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 text-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={trading}
                  className="px-5 py-2 rounded-xl bg-white hover:bg-slate-200 text-black font-black cursor-pointer"
                >
                  {trading ? "Executing..." : "Confirm Trade"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuctionSummaryPage;
