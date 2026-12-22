import { Gavel, AlertTriangle, Zap, SkipForward } from "lucide-react";
import { formatCr, roundCr } from "../utils/formatters";

const BiddingConsole = ({
  team,
  auctionState,
  onPlaceBid,
  onPassLot,
  busy = false,
}) => {
  if (!team) return null;

  const player = auctionState?.currentPlayer;
  const isLive = auctionState?.status === "LIVE" && Boolean(player);
  const highestId = auctionState?.highestBidder?._id || auctionState?.highestBidder;
  const isHighestBidder = highestId && String(highestId) === String(team._id || team.teamId);
  const hasPassed = (auctionState?.passedTeamIds || []).includes(
    String(team._id || team.teamId)
  );

  const squadCount = team.squadCount ?? team.players?.length ?? 0;
  const overseasCount = team.overseasCount ?? 0;
  const maxSquad = team.maxSquadSize || 25;
  const maxOverseas = team.maxOverseas || 8;
  const nextMinBid = auctionState?.nextMinBid || 0;

  let blockReason = "";
  if (!player) blockReason = "Waiting for next player";
  else if (auctionState?.status === "PAUSED") blockReason = "Auction is paused";
  else if (!isLive) blockReason = "Bidding is currently closed";
  else if (isHighestBidder) blockReason = "You hold the highest bid!";
  else if (hasPassed) blockReason = "You passed on this player";
  else if (squadCount >= maxSquad) blockReason = `Squad full (${maxSquad}/${maxSquad})`;
  else if (player.isOverseas && overseasCount >= maxOverseas)
    blockReason = `Overseas quota full (${maxOverseas}/${maxOverseas})`;
  else if (team.remainingPurse < nextMinBid)
    blockReason = `Insufficient purse (${formatCr(team.remainingPurse)} left)`;

  const canBid = !blockReason && !busy;
  const canPass = isLive && !isHighestBidder && !hasPassed && !busy;

  const quickRaises = [0.25, 0.5, 1, 2];

  return (
    <div
      className="rounded-2xl border bg-slate-900/90 p-5 shadow-xl"
      style={{ borderColor: `${team.primaryColor}66` }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div
            className="h-11 w-11 rounded-xl flex items-center justify-center font-black text-sm text-slate-950 shadow"
            style={{ backgroundColor: team.primaryColor }}
          >
            {team.shortName}
          </div>
          <div>
            <div className="text-sm font-extrabold text-white">{team.name}</div>
            <div className="text-xs text-slate-400">
              Purse:{" "}
              <strong className="text-amber-300 tabular-nums">
                {formatCr(team.remainingPurse)}
              </strong>{" "}
              • Squad: {squadCount}/{maxSquad} • Overseas: {overseasCount}/{maxOverseas}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isHighestBidder && isLive && (
            <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold animate-pulse">
              LEADING BID
            </span>
          )}
          {canPass && (
            <button
              type="button"
              onClick={onPassLot}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold transition cursor-pointer"
            >
              <SkipForward className="h-3.5 w-3.5" />
              Pass Lot
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
        <button
          type="button"
          disabled={!canBid}
          onClick={() => onPlaceBid(nextMinBid)}
          className="sm:col-span-6 flex items-center justify-center gap-2.5 rounded-xl py-3.5 px-5 font-black text-base transition shadow-lg disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          style={{
            backgroundColor: canBid ? team.primaryColor : "#1e293b",
            color: canBid ? "#090d16" : "#94a3b8",
          }}
        >
          <Gavel className="h-5 w-5" />
          {isLive ? `BID ${formatCr(nextMinBid)}` : "Bidding Closed"}
        </button>

        <div className="sm:col-span-6 grid grid-cols-4 gap-2">
          {quickRaises.map((inc) => {
            const targetAmount = roundCr(nextMinBid + inc);
            const affordable = canBid && team.remainingPurse >= targetAmount;
            return (
              <button
                key={inc}
                type="button"
                disabled={!affordable}
                onClick={() => onPlaceBid(targetAmount)}
                className="flex flex-col items-center justify-center rounded-xl border border-slate-700 bg-slate-950 hover:border-amber-400/60 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed py-2 px-1 transition cursor-pointer"
              >
                <span className="text-[11px] font-bold text-amber-300 flex items-center gap-0.5">
                  <Zap className="h-2.5 w-2.5" />+{inc}
                </span>
                <span className="text-[11px] font-bold text-slate-200 tabular-nums">
                  {formatCr(targetAmount)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {blockReason && (
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span>{blockReason}</span>
        </div>
      )}
    </div>
  );
};

export default BiddingConsole;
