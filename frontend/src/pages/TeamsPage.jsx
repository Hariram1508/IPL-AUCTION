import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Plane,
  Users,
  Trophy,
  IndianRupee,
  Download,
  Award,
} from "lucide-react";
import api from "../services/api";
import { useToast } from "../context/ToastContext";
import { ROLE_COLORS, formatCr, getCountryMeta } from "../utils/formatters";
import { downloadSquadPoster } from "../utils/posterGenerator";

const TeamsPage = ({ activeRoomCode = "MAIN" }) => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const roomCode = (searchParams.get("room") || activeRoomCode || "MAIN").toUpperCase();

  const { addToast } = useToast();
  const [teams, setTeams] = useState([]);
  const [ratingsMap, setRatingsMap] = useState({});
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [ratingsRes, teamRes] = await Promise.all([
          api.get(`/rooms/${roomCode}/ratings`),
          id
            ? api.get(`/teams/${id}?room=${roomCode}`)
            : api.get(`/teams?room=${roomCode}`),
        ]);
        if (cancelled) return;

        const rMap = {};
        for (const r of ratingsRes.data.ratings || []) {
          rMap[String(r.teamId)] = r;
        }
        setRatingsMap(rMap);

        if (id) {
          setSelectedTeam(teamRes.data.team);
        } else {
          setTeams(teamRes.data.teams || []);
          setSelectedTeam(null);
        }
      } catch (err) {
        if (!cancelled) {
          addToast(err.response?.data?.message || "Failed to load franchises", "error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, roomCode, addToast]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center text-slate-400">
        Loading franchise squads for room {roomCode}...
      </div>
    );
  }

  if (id && selectedTeam) {
    const players = selectedTeam.players || [];
    const spentPct = Math.min(
      100,
      Math.round((selectedTeam.spentPurse / selectedTeam.totalPurse) * 100)
    );
    const teamRating = ratingsMap[String(selectedTeam.teamId || selectedTeam._id)];

    return (
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/teams?room=${roomCode}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to All Franchises ({roomCode})
          </Link>

          <button
            type="button"
            onClick={() => {
              downloadSquadPoster(selectedTeam, teamRating);
              addToast(`${selectedTeam.shortName} 2x PNG Poster downloaded!`, "success");
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Download 2x Squad Poster (PNG)
          </button>
        </div>

        {/* Team Hero */}
        <div
          className="rounded-3xl border bg-slate-900/80 p-6 sm:p-8"
          style={{ borderColor: `${selectedTeam.primaryColor}66` }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="h-16 w-16 rounded-2xl flex items-center justify-center font-black text-xl text-slate-950 shadow-lg"
                style={{ backgroundColor: selectedTeam.primaryColor }}
              >
                {selectedTeam.shortName}
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-white">
                  {selectedTeam.name}
                </h1>
                <p className="text-sm text-slate-400">
                  {selectedTeam.city} • Room {roomCode}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              {teamRating && teamRating.grade !== "-" && (
                <div className="rounded-2xl bg-amber-500/15 border border-amber-500/40 px-4 py-3 text-center">
                  <div className="text-[11px] text-amber-300 font-bold">Scout Grade</div>
                  <div className="text-xl font-black text-amber-300 tabular-nums">
                    {teamRating.grade} ({teamRating.score})
                  </div>
                </div>
              )}
              <div className="rounded-2xl bg-slate-950 border border-slate-800 px-4 py-3">
                <div className="text-[11px] text-slate-400">Remaining Purse</div>
                <div className="text-xl font-black text-amber-300 tabular-nums">
                  {formatCr(selectedTeam.remainingPurse)}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-950 border border-slate-800 px-4 py-3">
                <div className="text-[11px] text-slate-400">Squad Size</div>
                <div className="text-xl font-black text-white tabular-nums">
                  {selectedTeam.squadCount}/25
                </div>
              </div>
              <div className="rounded-2xl bg-slate-950 border border-slate-800 px-4 py-3">
                <div className="text-[11px] text-slate-400">Overseas</div>
                <div className="text-xl font-black text-cyan-300 tabular-nums">
                  {selectedTeam.overseasCount}/8
                </div>
              </div>
            </div>
          </div>

          {teamRating && teamRating.scoutReport && (
            <div className="mt-5 rounded-xl bg-slate-950/75 border border-slate-800 px-4 py-3 text-xs text-slate-300">
              <strong className="text-sky-400 mr-1.5">Scout Verdict:</strong>
              {teamRating.scoutReport}
            </div>
          )}

          {/* Purse Bar & Role Breakdown */}
          <div className="mt-5 space-y-2">
            <div className="flex justify-between text-xs text-slate-400">
              <span>Purse Utilized ({spentPct}%)</span>
              <span>
                {formatCr(selectedTeam.spentPurse)} / {formatCr(selectedTeam.totalPurse)}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${spentPct}%`,
                  backgroundColor: selectedTeam.primaryColor,
                }}
              />
            </div>

            <div className="pt-3 flex flex-wrap gap-2">
              {Object.entries(selectedTeam.roleBreakdown || {}).map(([role, count]) => {
                const st = ROLE_COLORS[role] || ROLE_COLORS.Batsman;
                return (
                  <span
                    key={role}
                    className={`px-3 py-1 rounded-xl border text-xs font-bold ${st.bg} ${st.text} ${st.border}`}
                  >
                    {role}: {count}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Squad Table */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Acquired Squad</h2>
            <span className="text-xs text-slate-400">{players.length} Players</span>
          </div>

          {players.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No players acquired yet in room {roomCode}.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {players.map((player) => {
                const c = getCountryMeta(player.country);
                const rs = ROLE_COLORS[player.role] || ROLE_COLORS.Batsman;
                return (
                  <div
                    key={player.playerId || player._id}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-800/30"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg">{c.flag}</span>
                      <div>
                        <div className="font-bold text-white flex items-center gap-2">
                          {player.name}
                          {player.isOverseas && (
                            <Plane className="h-3.5 w-3.5 text-cyan-400" />
                          )}
                          {player.isRetained && (
                            <span className="px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold">
                              RETAINED
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {player.country} • {player.category}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${rs.bg} ${rs.text} ${rs.border}`}
                      >
                        {player.role}
                      </span>
                      <span className="font-extrabold text-amber-300 tabular-nums text-sm min-w-24 text-right">
                        {formatCr(player.soldPrice || player.basePrice)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <Trophy className="h-6 w-6 text-amber-400" />
            IPL Franchises & Scout Standings ({roomCode})
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Click any franchise to inspect their drafted squad, Scout Grade, and export PNG poster
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {teams.map((team) => {
          const tid = String(team.teamId || team._id);
          const spentPct = Math.min(
            100,
            Math.round((team.spentPurse / team.totalPurse) * 100)
          );
          const rating = ratingsMap[tid];

          return (
            <Link
              key={tid}
              to={`/teams/${tid}?room=${roomCode}`}
              className="group rounded-2xl border border-slate-800 bg-slate-900/75 hover:bg-slate-900 hover:border-slate-600 p-5 transition-all"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div
                    className="h-12 w-12 rounded-xl flex items-center justify-center font-black text-sm text-slate-950 shadow"
                    style={{ backgroundColor: team.primaryColor }}
                  >
                    {team.shortName}
                  </div>
                  <div>
                    <h2 className="font-extrabold text-base text-white group-hover:text-amber-300 transition-colors flex items-center gap-2">
                      {team.name}
                      {rating && rating.grade !== "-" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[11px] font-black">
                          <Award className="h-3 w-3" />
                          {rating.grade} ({rating.score})
                        </span>
                      )}
                    </h2>
                    <div className="text-xs text-slate-400">{team.city}</div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xs text-slate-400 flex items-center justify-end gap-1">
                    <IndianRupee className="h-3 w-3 text-amber-400" />
                    Remaining
                  </div>
                  <div className="text-lg font-black text-amber-300 tabular-nums">
                    {formatCr(team.remainingPurse)}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${spentPct}%`,
                      backgroundColor: team.primaryColor,
                    }}
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 text-slate-200 font-semibold">
                    <Users className="h-3.5 w-3.5 text-sky-400" />
                    {team.squadCount}/25 Squad
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-200 font-semibold">
                    <Plane className="h-3.5 w-3.5 text-cyan-400" />
                    {team.overseasCount}/8 Overseas
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-[11px]">
                  <span>BAT {team.roleBreakdown?.Batsman || 0}</span>
                  <span>•</span>
                  <span>BOWL {team.roleBreakdown?.Bowler || 0}</span>
                  <span>•</span>
                  <span>AR {team.roleBreakdown?.["All-Rounder"] || 0}</span>
                  <span>•</span>
                  <span>WK {team.roleBreakdown?.["Wicket-Keeper"] || 0}</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default TeamsPage;
