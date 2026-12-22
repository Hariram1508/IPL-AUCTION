import { useState } from "react";
import {
  Play,
  Pause,
  Gavel,
  SkipForward,
  RotateCcw,
  Undo2,
  Bot,
  RefreshCw,
  SlidersHorizontal,
  FastForward,
} from "lucide-react";

const AuctioneerControls = ({
  auctionState,
  availablePlayers = [],
  onStartAuction,
  onBringNext,
  onHammer,
  onPause,
  onResume,
  onUndo,
  onRequeueUnsold,
  onUpdateSettings,
  onReset,
  busy = false,
}) => {
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const hasCurrent = Boolean(auctionState?.currentPlayer);
  const status = auctionState?.status || "WAITING";
  const hasHighestBidder = Boolean(auctionState?.highestBidder);

  return (
    <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-950/20 via-slate-900/90 to-slate-950 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4" />
            Host & Auctioneer Controls
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Control player flow, gavel drops, Auto-Advance, and AI rivals
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onUpdateSettings({
                autoAdvance: !auctionState?.autoAdvance,
              })
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
              auctionState?.autoAdvance
                ? "bg-sky-500/20 border-sky-500/50 text-sky-300"
                : "bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-600"
            }`}
          >
            <FastForward className="h-3.5 w-3.5" />
            Auto-Next: {auctionState?.autoAdvance ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onUpdateSettings({
                aiAutoBidEnabled: !auctionState?.aiAutoBidEnabled,
              })
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
              auctionState?.aiAutoBidEnabled
                ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                : "bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-600"
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            AI Rivals: {auctionState?.aiAutoBidEnabled ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* Primary Action Row */}
      {!hasCurrent ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setSelectedPlayerId("");
            }}
            className="md:col-span-3 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
          >
            <option value="">Any Role (Next in Set)</option>
            <option value="Batsman">Batsmen</option>
            <option value="Bowler">Bowlers</option>
            <option value="All-Rounder">All-Rounders</option>
            <option value="Wicket-Keeper">Wicket-Keepers</option>
          </select>

          <select
            value={selectedPlayerId}
            onChange={(e) => setSelectedPlayerId(e.target.value)}
            className="md:col-span-5 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
          >
            <option value="">
              Auto-pick next available ({availablePlayers.length} left)
            </option>
            {availablePlayers.map((p) => (
              <option key={p._id || p.playerId} value={p._id || p.playerId}>
                {p.name} ({p.role} • {p.category} • ₹{p.basePrice} Cr)
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={busy || availablePlayers.length === 0}
            onClick={() => {
              if (!selectedPlayerId && !roleFilter && onStartAuction) {
                onStartAuction();
              } else {
                onBringNext({
                  playerId: selectedPlayerId || undefined,
                  role: !selectedPlayerId && roleFilter ? roleFilter : undefined,
                });
              }
            }}
            className="md:col-span-4 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-extrabold text-sm px-4 py-2.5 transition cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            {status === "WAITING" ? "Start / Next Player" : "Bring Next Player"}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          {hasHighestBidder && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onHammer("SOLD")}
              className="flex-1 min-w-40 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm px-4 py-2.5 transition cursor-pointer"
            >
              <Gavel className="h-4 w-4" />
              Hammer SOLD Now
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => onHammer("UNSOLD")}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-bold text-sm px-4 py-2.5 transition cursor-pointer"
          >
            <SkipForward className="h-4 w-4" />
            Skip / Unsold
          </button>

          {status === "LIVE" ? (
            <button
              type="button"
              disabled={busy}
              onClick={onPause}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-sm px-4 py-2.5 transition cursor-pointer"
            >
              <Pause className="h-4 w-4" />
              Pause
            </button>
          ) : status === "PAUSED" ? (
            <button
              type="button"
              disabled={busy}
              onClick={onResume}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-sm px-4 py-2.5 transition cursor-pointer"
            >
              <Play className="h-4 w-4" />
              Resume
            </button>
          ) : null}
        </div>
      )}

      {/* Secondary Utility Row */}
      <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-slate-400 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5">
            <span>Timer:</span>
            <select
              value={auctionState?.timerDuration || 15}
              onChange={(e) =>
                onUpdateSettings({ timerDuration: Number(e.target.value) })
              }
              className="bg-transparent text-slate-200 font-bold focus:outline-none cursor-pointer"
            >
              <option value={10}>10s</option>
              <option value={15}>15s</option>
              <option value={20}>20s</option>
              <option value={30}>30s</option>
              <option value={45}>45s</option>
            </select>
          </label>

          {auctionState?.canUndoLastHammer && !hasCurrent && (
            <button
              type="button"
              disabled={busy}
              onClick={onUndo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo Last Hammer
            </button>
          )}

          {(auctionState?.counts?.unsold || 0) > 0 && !hasCurrent && (
            <button
              type="button"
              disabled={busy}
              onClick={onRequeueUnsold}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-500/35 text-sky-300 hover:bg-sky-500/25 font-semibold transition cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Re-queue {auctionState.counts.unsold} Unsold
            </button>
          )}
        </div>

        <div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/15 font-semibold transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Room
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-rose-950/60 border border-rose-500/40 rounded-lg px-2.5 py-1">
              <span className="text-rose-200">Reset squads?</span>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onReset();
                }}
                className="px-2 py-0.5 rounded bg-rose-500 text-white font-bold cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuctioneerControls;
