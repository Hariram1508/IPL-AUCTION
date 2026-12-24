import { AnimatePresence, motion } from "framer-motion";
import { Plane, ShieldCheck, Sparkles, Gavel, PauseCircle, Trophy } from "lucide-react";
import {
  CATEGORY_COLORS,
  ROLE_COLORS,
  formatCr,
  getCountryMeta,
  getInitials,
} from "../utils/formatters";

const CountdownRing = ({ seconds = 0, maxSeconds = 20, status }) => {
  const safeMax = Math.max(1, maxSeconds);
  const ratio = Math.min(1, Math.max(0, seconds / safeMax));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - ratio);

  const isUrgent = status === "LIVE" && seconds <= 5;
  const isWarning = status === "LIVE" && seconds > 5 && seconds <= 10;

  const strokeColor =
    status === "PAUSED"
      ? "#f59e0b"
      : isUrgent
      ? "#f43f5e"
      : isWarning
      ? "#fbbf24"
      : "#10b981";

  return (
    <div className="relative flex items-center justify-center w-22 h-22 shrink-0">
      <svg className="w-22 h-22 -rotate-90" viewBox="0 0 80 80">
        <circle
          cx="40"
          cy="40"
          r={radius}
          stroke="rgba(51, 65, 85, 0.45)"
          strokeWidth="6"
          fill="rgba(15, 23, 42, 0.8)"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          stroke={strokeColor}
          strokeWidth="6"
          strokeLinecap="round"
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.35s linear, stroke 0.25s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {status === "PAUSED" ? (
          <PauseCircle className="h-6 w-6 text-amber-400" />
        ) : (
          <span
            className={`text-2xl font-black tabular-nums leading-none ${
              isUrgent ? "text-rose-400 animate-pulse" : "text-white"
            }`}
          >
            {seconds}
          </span>
        )}
        <span className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">
          {status === "PAUSED" ? "Paused" : "Sec"}
        </span>
      </div>
    </div>
  );
};

const PlayerPodiumCard = ({
  auctionState,
  secondsRemaining,
  hammerBanner,
}) => {
  const player = auctionState?.currentPlayer;
  const highestBidder = auctionState?.highestBidder;
  const status = auctionState?.status || "WAITING";

  if (!player) {
    return (
      <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900/95 via-[#0b1329] to-slate-950 p-8 min-h-[380px] flex flex-col items-center justify-center text-center shadow-2xl">
        <AnimatePresence>
          {hammerBanner && (
            <motion.div
              key={hammerBanner.playerId + hammerBanner.status}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="mb-6 w-full max-w-md rounded-2xl border p-5 backdrop-blur-md"
              style={{
                borderColor:
                  hammerBanner.status === "SOLD"
                    ? `${hammerBanner.teamColor || "#10b981"}88`
                    : "rgba(244,63,94,0.45)",
                background:
                  hammerBanner.status === "SOLD"
                    ? "linear-gradient(135deg, rgba(16,185,129,0.14), rgba(15,23,42,0.9))"
                    : "linear-gradient(135deg, rgba(244,63,94,0.14), rgba(15,23,42,0.9))",
              }}
            >
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-widest mb-2 bg-slate-950/60 border border-white/10">
                <Gavel className="h-3.5 w-3.5 text-amber-400" />
                {hammerBanner.status === "SOLD" ? (
                  <span className="text-emerald-300">Hammer Dropped — SOLD!</span>
                ) : (
                  <span className="text-rose-300">Hammer Dropped — UNSOLD</span>
                )}
              </div>
              <h3 className="text-xl font-bold text-white">{hammerBanner.playerName}</h3>
              {hammerBanner.status === "SOLD" ? (
                <p className="text-sm text-slate-300 mt-1">
                  Acquired by{" "}
                  <span
                    className="font-bold px-2 py-0.5 rounded text-slate-950 mx-1"
                    style={{ backgroundColor: hammerBanner.teamColor || "#f59e0b" }}
                  >
                    {hammerBanner.teamShortName}
                  </span>{" "}
                  for <span className="font-extrabold text-amber-300">{formatCr(hammerBanner.price)}</span>
                </p>
              ) : (
                <p className="text-sm text-slate-400 mt-1">
                  Moved to Unsold Pool (available for Accelerated Round)
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="h-16 w-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mb-4">
          {status === "COMPLETED" ? (
            <Trophy className="h-8 w-8 text-amber-400" />
          ) : (
            <Gavel className="h-8 w-8 text-amber-400" />
          )}
        </div>
        <h2 className="text-2xl font-extrabold text-white">
          {status === "COMPLETED"
            ? "Auction Round Complete!"
            : "Waiting for Next Player on the Block"}
        </h2>
        <p className="text-slate-400 max-w-md mt-2 text-sm">
          {status === "COMPLETED"
            ? "All available players have been auctioned. The Auctioneer can re-queue unsold players for an Accelerated Round or inspect squad analytics."
            : "The Auctioneer will bring the next player onto the podium shortly. Check franchise purses and upcoming players below."}
        </p>

        {auctionState?.counts && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
              Available: <strong className="text-sky-400">{auctionState.counts.available}</strong>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
              Sold: <strong className="text-emerald-400">{auctionState.counts.sold}</strong>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
              Unsold: <strong className="text-rose-400">{auctionState.counts.unsold}</strong>
            </span>
          </div>
        )}
      </div>
    );
  }

  const countryMeta = getCountryMeta(player.country);
  const roleStyle = ROLE_COLORS[player.role] || ROLE_COLORS.Batsman;
  const categoryStyle =
    CATEGORY_COLORS[player.category] || CATEGORY_COLORS.Capped;

  return (
    <motion.div
      key={player._id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-[#0e172f] via-[#091022] to-[#060913] p-6 shadow-2xl"
    >
      {/* Subtle accent glow from highest bidder */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full blur-3xl opacity-20 transition-colors duration-500"
        style={{
          backgroundColor: highestBidder?.primaryColor || "#f59e0b",
        }}
      />

      {/* Top Metadata Strip */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-slate-800/90 border border-slate-700 text-xs font-bold text-slate-200">
            SET {player.setNumber || 1}
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold ${categoryStyle}`}
          >
            <Sparkles className="h-3 w-3" />
            {player.category}
          </span>
          <span
            className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${roleStyle.bg} ${roleStyle.text} ${roleStyle.border}`}
          >
            {player.role}
          </span>
          {player.isOverseas && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-xs font-bold">
              <Plane className="h-3 w-3" />
              Overseas
            </span>
          )}
        </div>

        <CountdownRing
          seconds={secondsRemaining}
          maxSeconds={auctionState.timerDuration || 20}
          status={status}
        />
      </div>

      {/* Main Player Identity + Current Bid */}
      <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 py-6 items-center">
        {/* Avatar & Info */}
        <div className="lg:col-span-7 flex items-center gap-5">
          <div
            className="h-24 w-24 sm:h-28 sm:w-28 rounded-2xl flex flex-col items-center justify-center shrink-0 border-2 shadow-xl relative overflow-hidden"
            style={{
              borderColor: highestBidder?.primaryColor || "#f59e0b",
              background:
                "linear-gradient(145deg, rgba(30,41,59,0.95), rgba(15,23,42,0.95))",
            }}
          >
            <span className="text-3xl sm:text-4xl font-black tracking-tight text-white">
              {getInitials(player.name)}
            </span>
            <span className="text-[11px] font-bold text-slate-300 mt-1">
              {countryMeta.flag} {countryMeta.code}
            </span>
          </div>

          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {player.country} • Age {player.age || 26}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-0.5 truncate">
              {player.name}
            </h1>
            <div className="text-xs text-slate-400 mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
              <span>{player.battingStyle || "Right-Hand Bat"}</span>
              {player.bowlingStyle && player.bowlingStyle !== "None" && (
                <span>• {player.bowlingStyle}</span>
              )}
            </div>

            {/* Career Stats */}
            <div className="mt-4 grid grid-cols-4 gap-2 max-w-md">
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2 text-center">
                <div className="text-[10px] text-slate-400 uppercase">Matches</div>
                <div className="text-sm font-bold text-white tabular-nums">
                  {player.statsAvailable === false ? "—" : player.iplMatches || 0}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2 text-center">
                <div className="text-[10px] text-slate-400 uppercase">Runs</div>
                <div className="text-sm font-bold text-white tabular-nums">
                  {player.statsAvailable === false ? "—" : player.runs || 0}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2 text-center">
                <div className="text-[10px] text-slate-400 uppercase">SR</div>
                <div className="text-sm font-bold text-sky-300 tabular-nums">
                  {player.statsAvailable === false ? "—" : player.strikeRate || 0}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-2.5 py-2 text-center">
                <div className="text-[10px] text-slate-400 uppercase">Wkts</div>
                <div className="text-sm font-bold text-rose-300 tabular-nums">
                  {player.statsAvailable === false ? "—" : player.wickets || 0}
                </div>
              </div>
            </div>
            {player.statsAvailable === false && (
              <p className="mt-1 text-[10px] text-slate-500">
                Career statistics were not provided in the auction source.
              </p>
            )}
          </div>
        </div>

        {/* Live Bid Readout */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-950/80 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Base Price</span>
            <span className="font-bold text-slate-200 tabular-nums">
              {formatCr(player.basePrice)}
            </span>
          </div>

          <div className="my-1">
            <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
              {highestBidder ? "Current Highest Bid" : "Opening Bid"}
            </div>
            <motion.div
              key={auctionState.currentBid}
              initial={{ scale: 1.08 }}
              animate={{ scale: 1 }}
              className="text-4xl sm:text-5xl font-black text-white tabular-nums tracking-tight mt-1"
            >
              {formatCr(auctionState.currentBid || player.basePrice)}
            </motion.div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80">
            {highestBidder ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  Leading Team
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className="px-2.5 py-1 rounded-lg font-extrabold text-xs text-slate-950 shadow"
                    style={{ backgroundColor: highestBidder.primaryColor || "#f59e0b" }}
                  >
                    {highestBidder.shortName}
                  </span>
                  <span className="text-xs font-semibold text-slate-200 truncate max-w-32">
                    {highestBidder.name}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400 flex items-center justify-between">
                <span>Status</span>
                <span className="text-amber-300 font-semibold">
                  Awaiting opening bid...
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default PlayerPodiumCard;
