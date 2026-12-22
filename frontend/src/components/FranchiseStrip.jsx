import { Plane, Users, Bot, UserCheck } from "lucide-react";
import { formatCr } from "../utils/formatters";

const FranchiseStrip = ({
  teams = [],
  highestBidderId = null,
  myTeamId = null,
  activeHumanTeamIds = [],
  aiAutoBidEnabled = false,
  onSelectTeam = null,
}) => {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
          Franchise Purse & Squad Tracker
        </h3>
        <span className="text-xs text-slate-400">
          Click any franchise to inspect squad & download PNG poster
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
        {teams.map((team) => {
          const tid = String(team.teamId || team._id);
          const isLeading = highestBidderId && String(highestBidderId) === tid;
          const isMine = myTeamId && String(myTeamId) === tid;
          const isHumanOnline =
            activeHumanTeamIds.includes(tid) || Boolean(team.claimedByUserId);

          return (
            <button
              key={tid}
              type="button"
              onClick={() => onSelectTeam && onSelectTeam(team)}
              className={`relative text-left rounded-xl border p-3 transition-all cursor-pointer ${
                isLeading
                  ? "bg-slate-900 shadow-lg scale-[1.02]"
                  : "bg-slate-950/60 border-slate-800/90 hover:border-slate-600"
              }`}
              style={
                isLeading
                  ? {
                      borderColor: team.primaryColor,
                      boxShadow: `0 0 20px ${team.primaryColor}33`,
                    }
                  : undefined
              }
            >
              <div
                className="h-1 w-full rounded-full mb-2.5"
                style={{ backgroundColor: team.primaryColor }}
              />

              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-sm text-white">
                    {team.shortName}
                  </span>
                  {isMine && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold">
                      YOU
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {isHumanOnline ? (
                    <UserCheck className="h-3 w-3 text-emerald-400" title="Human manager" />
                  ) : aiAutoBidEnabled ? (
                    <Bot className="h-3 w-3 text-slate-400" title="AI managed" />
                  ) : null}
                  {isLeading && (
                    <span className="text-[10px] font-extrabold text-emerald-300 animate-pulse">
                      BID
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-1.5 text-base font-extrabold text-amber-300 tabular-nums">
                {formatCr(team.remainingPurse)}
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3 w-3" />
                  {team.squadCount ?? team.players?.length ?? 0}/25
                </span>
                <span className="inline-flex items-center gap-1">
                  <Plane className="h-3 w-3" />
                  {team.overseasCount ?? 0}/8
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default FranchiseStrip;
