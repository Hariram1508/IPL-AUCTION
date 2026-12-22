const AuctionState = require("../models/AuctionState");
const Player = require("../models/Player");
const Team = require("../models/Team");
const BidLog = require("../models/BidLog");

const ROOM_ID = "main";

const roundCr = (val) => Math.round(Number(val) * 100) / 100;

const getBidIncrement = (currentBid) => {
  const bid = Number(currentBid) || 0;
  if (bid < 1) return 0.1;
  if (bid < 2) return 0.2;
  if (bid < 5) return 0.25;
  return 0.5;
};

const getMinimumNextBid = (state, player) => {
  if (!player) return 0;
  if (!state.highestBidder) {
    return roundCr(player.basePrice);
  }
  return roundCr(state.currentBid + getBidIncrement(state.currentBid));
};

let ioInstance = null;
let timerInterval = null;
let aiTimeout = null;
let lockChain = Promise.resolve();
let activeHumanTeamIds = new Set();
let aiValuations = new Map(); // `${playerId}:${teamId}` -> maxValuation
let lastUndoData = null;

const withAuctionLock = (fn) => {
  const run = lockChain.then(fn, fn);
  lockChain = run.catch(() => {});
  return run;
};

const createServiceError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const getOrCreateAuctionState = async () => {
  let state = await AuctionState.findOne({ roomId: ROOM_ID });
  if (!state) {
    state = await AuctionState.create({ roomId: ROOM_ID });
  }
  return state;
};

const serializeAuctionState = async () => {
  const state = await getOrCreateAuctionState();
  await state.populate("currentPlayer");
  await state.populate("highestBidder", "name shortName primaryColor secondaryColor remainingPurse");

  const [availableCount, soldCount, unsoldCount, totalPlayers] = await Promise.all([
    Player.countDocuments({ status: "AVAILABLE" }),
    Player.countDocuments({ status: "SOLD" }),
    Player.countDocuments({ status: "UNSOLD" }),
    Player.countDocuments(),
  ]);

  let secondsRemaining = 0;
  if (state.status === "LIVE" && state.currentPlayer && state.timerEndsAt) {
    secondsRemaining = Math.max(
      0,
      Math.ceil((new Date(state.timerEndsAt).getTime() - Date.now()) / 1000)
    );
  } else if (state.status === "PAUSED" && state.remainingTimeOnPause !== null) {
    secondsRemaining = state.remainingTimeOnPause;
  }

  const nextMinBid = state.currentPlayer
    ? getMinimumNextBid(state, state.currentPlayer)
    : 0;

  return {
    ...state.toObject(),
    secondsRemaining,
    nextMinBid,
    bidIncrement: getBidIncrement(state.currentBid),
    canUndoLastHammer: Boolean(lastUndoData),
    counts: {
      available: availableCount,
      sold: soldCount,
      unsold: unsoldCount,
      total: totalPlayers,
    },
  };
};

const emitAuctionState = async (event = "auction-state") => {
  if (!ioInstance) return null;
  const payload = await serializeAuctionState();
  ioInstance.to(ROOM_ID).emit(event, payload);
  return payload;
};

const emitTeamsUpdated = async () => {
  if (!ioInstance) return;
  const teams = await Team.find().populate("players").sort({ shortName: 1 });
  ioInstance.to(ROOM_ID).emit("teams-updated", teams);
};

const setHumanTeamPresence = (teamIds) => {
  activeHumanTeamIds = new Set(teamIds.map((id) => String(id)));
};

const clearAITimer = () => {
  if (aiTimeout) {
    clearTimeout(aiTimeout);
    aiTimeout = null;
  }
};

const getTeamAIMaxValuation = (player, team) => {
  const key = `${player._id}:${team._id}`;
  if (aiValuations.has(key)) {
    return aiValuations.get(key);
  }

  const categoryMult =
    player.category === "Marquee" ? 4.5 : player.category === "Capped" ? 2.8 : 2.2;
  const randomFactor = 0.65 + Math.random() * 0.95; // 0.65 to 1.60
  let targetMax = player.basePrice * categoryMult * randomFactor;

  // Cap at realistic IPL max & team purse constraints
  const purseLimit = Math.max(0, team.remainingPurse * (team.remainingPurse > 50 ? 0.25 : 0.4));
  targetMax = Math.min(targetMax, purseLimit, 24);
  targetMax = Math.max(targetMax, player.basePrice * (Math.random() > 0.3 ? 1.2 : 0.8));

  const rounded = roundCr(targetMax);
  aiValuations.set(key, rounded);
  return rounded;
};

const scheduleAIBid = async () => {
  clearAITimer();
  const state = await getOrCreateAuctionState();
  if (!state.aiAutoBidEnabled || state.status !== "LIVE" || !state.currentPlayer) {
    return;
  }

  const delayMs = 1800 + Math.floor(Math.random() * 1800);
  aiTimeout = setTimeout(async () => {
    try {
      await withAuctionLock(async () => {
        const currentState = await getOrCreateAuctionState();
        if (
          !currentState.aiAutoBidEnabled ||
          currentState.status !== "LIVE" ||
          !currentState.currentPlayer
        ) {
          return;
        }

        const player = await Player.findById(currentState.currentPlayer);
        if (!player || player.status !== "IN_AUCTION") return;

        const nextBid = getMinimumNextBid(currentState, player);
        const teams = await Team.find({ isActive: true }).populate("players");

        const eligibleTeams = teams.filter((team) => {
          const teamIdStr = String(team._id);
          if (activeHumanTeamIds.has(teamIdStr)) return false;
          if (
            currentState.highestBidder &&
            String(currentState.highestBidder) === teamIdStr
          ) {
            return false;
          }
          if (team.remainingPurse < nextBid) return false;
          if (team.players.length >= currentState.maxSquadSize) return false;

          if (player.isOverseas) {
            const overseasCount = team.players.filter((p) => p.isOverseas).length;
            if (overseasCount >= currentState.maxOverseas) return false;
          }

          const maxVal = getTeamAIMaxValuation(player, team);
          return nextBid <= maxVal;
        });

        if (eligibleTeams.length === 0) return;

        const chosenTeam =
          eligibleTeams[Math.floor(Math.random() * eligibleTeams.length)];

        await placeBidInternal({
          teamId: chosenTeam._id,
          amount: nextBid,
          bidderName: `${chosenTeam.shortName} AI Desk`,
          isAI: true,
        });
      });
    } catch {
      // Ignore transient AI bid conflicts
    }
  }, delayMs);
};

const placeBidInternal = async ({
  teamId,
  amount,
  bidderName = "Franchise Owner",
  isAI = false,
}) => {
  const state = await getOrCreateAuctionState();

  if (state.status !== "LIVE") {
    throw createServiceError("Auction is not currently live", 400);
  }
  if (!state.currentPlayer) {
    throw createServiceError("No player is currently on the block", 400);
  }

  const player = await Player.findById(state.currentPlayer);
  if (!player || player.status !== "IN_AUCTION") {
    throw createServiceError("Player is no longer active in auction", 400);
  }

  const team = await Team.findById(teamId).populate("players");
  if (!team || !team.isActive) {
    throw createServiceError("Team not found or inactive", 404);
  }

  if (state.highestBidder && String(state.highestBidder) === String(team._id)) {
    throw createServiceError("Your team already holds the highest bid", 400);
  }

  if (team.players.length >= state.maxSquadSize) {
    throw createServiceError(
      `Squad full! Max ${state.maxSquadSize} players allowed`,
      400
    );
  }

  if (player.isOverseas) {
    const overseasCount = team.players.filter((p) => p.isOverseas).length;
    if (overseasCount >= state.maxOverseas) {
      throw createServiceError(
        `Overseas quota full! Max ${state.maxOverseas} overseas players allowed`,
        400
      );
    }
  }

  const minNextBid = getMinimumNextBid(state, player);
  const bidAmount =
    amount !== undefined && amount !== null ? roundCr(amount) : minNextBid;

  if (!Number.isFinite(bidAmount) || bidAmount < minNextBid) {
    throw createServiceError(
      `Minimum valid bid is ₹${minNextBid.toFixed(2)} Cr`,
      400
    );
  }

  if (team.remainingPurse < bidAmount) {
    throw createServiceError(
      `Insufficient purse! Remaining: ₹${team.remainingPurse.toFixed(2)} Cr`,
      400
    );
  }

  state.currentBid = bidAmount;
  state.highestBidder = team._id;
  state.bidCount += 1;

  const bidEntry = {
    team: team._id,
    teamName: team.name,
    teamShortName: team.shortName,
    teamColor: team.primaryColor,
    amount: bidAmount,
    bidderName,
    isAI,
    timestamp: new Date(),
  };

  state.bidHistory.unshift(bidEntry);
  if (state.bidHistory.length > 50) {
    state.bidHistory = state.bidHistory.slice(0, 50);
  }

  const now = Date.now();
  const minEndsAt = now + state.resetTimerOnBid * 1000;
  const currentEndsAt = state.timerEndsAt ? new Date(state.timerEndsAt).getTime() : 0;
  if (currentEndsAt < minEndsAt) {
    state.timerEndsAt = new Date(minEndsAt);
  }

  await state.save();

  await Player.updateOne({ _id: player._id }, { $set: { currentBid: bidAmount } });

  await BidLog.create({
    roomId: ROOM_ID,
    player: player._id,
    team: team._id,
    amount: bidAmount,
    bidderName,
    isAI,
  });

  const payload = await emitAuctionState("bid-placed");
  if (ioInstance) {
    ioInstance.to(ROOM_ID).emit("auction-state", payload);
  }

  scheduleAIBid();
  return payload;
};

const finalizeCurrentPlayerInternal = async (forcedStatus = null) => {
  clearAITimer();
  const state = await getOrCreateAuctionState();

  if (!state.currentPlayer) {
    throw createServiceError("No player is currently on the block", 400);
  }

  const player = await Player.findById(state.currentPlayer);
  if (!player) {
    state.currentPlayer = null;
    await state.save();
    throw createServiceError("Active player record not found", 404);
  }

  let hammerResult;

  if (state.highestBidder && forcedStatus !== "UNSOLD") {
    const winningTeam = await Team.findById(state.highestBidder);
    if (!winningTeam) {
      throw createServiceError("Winning team not found", 404);
    }

    const finalPrice = roundCr(state.currentBid);

    lastUndoData = {
      playerId: player._id,
      teamId: winningTeam._id,
      price: finalPrice,
      type: "SOLD",
    };

    await Player.updateOne(
      { _id: player._id },
      {
        $set: {
          status: "SOLD",
          soldTo: winningTeam._id,
          soldPrice: finalPrice,
          currentBid: finalPrice,
        },
      }
    );

    const nextPurse = roundCr(
      Math.max(0, winningTeam.remainingPurse - finalPrice)
    );
    await Team.updateOne(
      { _id: winningTeam._id },
      {
        $push: { players: player._id },
        $set: { remainingPurse: nextPurse },
      }
    );

    hammerResult = {
      playerId: player._id,
      playerName: player.name,
      playerRole: player.role,
      playerCountry: player.country,
      status: "SOLD",
      teamId: winningTeam._id,
      teamName: winningTeam.name,
      teamShortName: winningTeam.shortName,
      teamColor: winningTeam.primaryColor,
      price: finalPrice,
      timestamp: new Date(),
    };
  } else {
    lastUndoData = {
      playerId: player._id,
      teamId: null,
      price: 0,
      type: "UNSOLD",
    };

    await Player.updateOne(
      { _id: player._id },
      {
        $set: {
          status: "UNSOLD",
          soldTo: null,
          soldPrice: null,
          currentBid: 0,
        },
      }
    );

    hammerResult = {
      playerId: player._id,
      playerName: player.name,
      playerRole: player.role,
      playerCountry: player.country,
      status: "UNSOLD",
      teamId: null,
      teamName: null,
      teamShortName: null,
      teamColor: null,
      price: 0,
      timestamp: new Date(),
    };
  }

  aiValuations.clear();

  const remainingAvailable = await Player.countDocuments({ status: "AVAILABLE" });

  state.currentPlayer = null;
  state.currentBid = 0;
  state.highestBidder = null;
  state.bidCount = 0;
  state.timerEndsAt = null;
  state.remainingTimeOnPause = null;
  state.bidHistory = [];
  state.lastHammerResult = hammerResult;
  state.status = remainingAvailable === 0 ? "COMPLETED" : "WAITING";
  await state.save();

  const payload = await emitAuctionState("auction-state");
  if (ioInstance) {
    ioInstance.to(ROOM_ID).emit("player-hammer", {
      hammerResult,
      auctionState: payload,
    });
  }
  await emitTeamsUpdated();

  return { hammerResult, auctionState: payload };
};

const bringNextPlayer = ({ playerId = null, role = null, category = null } = {}) =>
  withAuctionLock(async () => {
    const state = await getOrCreateAuctionState();

    if (state.currentPlayer) {
      throw createServiceError(
        "Finish or hammer the current player before bringing the next player",
        400
      );
    }

    let nextPlayer = null;
    if (playerId) {
      nextPlayer = await Player.findById(playerId);
      if (!nextPlayer) {
        throw createServiceError("Selected player not found", 404);
      }
      if (nextPlayer.status !== "AVAILABLE") {
        throw createServiceError(
          `Player ${nextPlayer.name} is currently ${nextPlayer.status}`,
          400
        );
      }
    } else {
      const filter = { status: "AVAILABLE" };
      if (role) filter.role = role;
      if (category) filter.category = category;

      nextPlayer = await Player.findOne(filter).sort({
        setNumber: 1,
        basePrice: -1,
        name: 1,
      });

      if (!nextPlayer) {
        throw createServiceError("No available players left matching criteria", 404);
      }
    }

    await Player.updateOne(
      { _id: nextPlayer._id },
      { $set: { status: "IN_AUCTION", currentBid: nextPlayer.basePrice } }
    );

    aiValuations.clear();

    state.status = "LIVE";
    state.currentPlayer = nextPlayer._id;
    state.currentBid = roundCr(nextPlayer.basePrice);
    state.highestBidder = null;
    state.bidCount = 0;
    state.bidHistory = [];
    state.remainingTimeOnPause = null;
    state.timerEndsAt = new Date(Date.now() + state.timerDuration * 1000);
    await state.save();

    const payload = await emitAuctionState("player-on-block");
    if (ioInstance) {
      ioInstance.to(ROOM_ID).emit("auction-state", payload);
    }

    scheduleAIBid();
    return payload;
  });

const placeBid = (bidParams) =>
  withAuctionLock(() => placeBidInternal(bidParams));

const hammerCurrentPlayer = (forcedStatus = null) =>
  withAuctionLock(() => finalizeCurrentPlayerInternal(forcedStatus));

const pauseAuction = () =>
  withAuctionLock(async () => {
    clearAITimer();
    const state = await getOrCreateAuctionState();
    if (state.status !== "LIVE") {
      throw createServiceError("Only a live auction can be paused", 400);
    }

    const remaining = state.timerEndsAt
      ? Math.max(1, Math.ceil((new Date(state.timerEndsAt).getTime() - Date.now()) / 1000))
      : state.timerDuration;

    state.status = "PAUSED";
    state.remainingTimeOnPause = remaining;
    state.timerEndsAt = null;
    await state.save();

    return emitAuctionState("auction-state");
  });

const resumeAuction = () =>
  withAuctionLock(async () => {
    const state = await getOrCreateAuctionState();
    if (state.status !== "PAUSED") {
      throw createServiceError("Auction is not paused", 400);
    }

    const remaining = state.remainingTimeOnPause || state.timerDuration;
    state.status = "LIVE";
    state.timerEndsAt = new Date(Date.now() + remaining * 1000);
    state.remainingTimeOnPause = null;
    await state.save();

    const payload = await emitAuctionState("auction-state");
    scheduleAIBid();
    return payload;
  });

const updateSettings = ({ timerDuration, resetTimerOnBid, aiAutoBidEnabled }) =>
  withAuctionLock(async () => {
    const state = await getOrCreateAuctionState();

    if (timerDuration !== undefined) {
      const dur = Number(timerDuration);
      if (!Number.isFinite(dur) || dur < 5 || dur > 120) {
        throw createServiceError("Timer duration must be between 5 and 120 seconds", 400);
      }
      state.timerDuration = dur;
    }

    if (resetTimerOnBid !== undefined) {
      const reset = Number(resetTimerOnBid);
      if (!Number.isFinite(reset) || reset < 3 || reset > 60) {
        throw createServiceError("Bid reset timer must be between 3 and 60 seconds", 400);
      }
      state.resetTimerOnBid = reset;
    }

    if (aiAutoBidEnabled !== undefined) {
      state.aiAutoBidEnabled = Boolean(aiAutoBidEnabled);
    }

    await state.save();
    const payload = await emitAuctionState("auction-state");

    if (state.aiAutoBidEnabled && state.status === "LIVE" && state.currentPlayer) {
      scheduleAIBid();
    } else if (!state.aiAutoBidEnabled) {
      clearAITimer();
    }

    return payload;
  });

const requeueUnsoldPlayers = () =>
  withAuctionLock(async () => {
    const result = await Player.updateMany(
      { status: "UNSOLD" },
      { $set: { status: "AVAILABLE", currentBid: 0, soldTo: null, soldPrice: null } }
    );

    const state = await getOrCreateAuctionState();
    if (result.modifiedCount > 0) {
      state.roundNumber += 1;
      if (state.status === "COMPLETED") {
        state.status = "WAITING";
      }
      await state.save();
    }

    const payload = await emitAuctionState("auction-state");
    return { requeuedCount: result.modifiedCount, auctionState: payload };
  });

const undoLastHammer = () =>
  withAuctionLock(async () => {
    if (!lastUndoData) {
      throw createServiceError("Nothing to undo", 400);
    }
    const state = await getOrCreateAuctionState();
    if (state.currentPlayer) {
      throw createServiceError(
        "Resolve current player on block before undoing previous hammer",
        400
      );
    }

    const snapshot = lastUndoData;
    const player = await Player.findById(snapshot.playerId);
    if (!player) {
      lastUndoData = null;
      throw createServiceError("Player not found for undo", 404);
    }

    if (snapshot.type === "SOLD" && snapshot.teamId) {
      const team = await Team.findById(snapshot.teamId);
      if (team) {
        const refundedPurse = roundCr(
          Math.min(team.totalPurse, team.remainingPurse + snapshot.price)
        );
        await Team.updateOne(
          { _id: team._id },
          {
            $pull: { players: player._id },
            $set: { remainingPurse: refundedPurse },
          }
        );
      }
    }

    await Player.updateOne(
      { _id: player._id },
      {
        $set: {
          status: "AVAILABLE",
          soldTo: null,
          soldPrice: null,
          currentBid: 0,
        },
      }
    );

    lastUndoData = null;
    state.lastHammerResult = null;
    state.status = "WAITING";
    await state.save();

    const payload = await emitAuctionState("auction-state");
    await emitTeamsUpdated();
    return payload;
  });

const resetAuction = () =>
  withAuctionLock(async () => {
    clearAITimer();
    aiValuations.clear();
    lastUndoData = null;

    await Player.updateMany(
      {},
      {
        $set: {
          status: "AVAILABLE",
          currentBid: 0,
          soldTo: null,
          soldPrice: null,
        },
      }
    );

    const teams = await Team.find();
    for (const team of teams) {
      await Team.updateOne(
        { _id: team._id },
        {
          $set: {
            remainingPurse: team.totalPurse || 120,
            players: [],
          },
        }
      );
    }

    await BidLog.deleteMany({ roomId: ROOM_ID });

    const state = await getOrCreateAuctionState();
    state.status = "WAITING";
    state.currentPlayer = null;
    state.currentBid = 0;
    state.highestBidder = null;
    state.bidCount = 0;
    state.timerEndsAt = null;
    state.remainingTimeOnPause = null;
    state.bidHistory = [];
    state.lastHammerResult = null;
    state.roundNumber = 1;
    await state.save();

    const payload = await emitAuctionState("auction-reset");
    await emitTeamsUpdated();
    return payload;
  });

const initAuctionEngine = async (io) => {
  ioInstance = io;

  const state = await getOrCreateAuctionState();
  if (state.status === "LIVE" && state.currentPlayer) {
    // Give at least 10 seconds recovery time if server restarted mid-auction
    const now = Date.now();
    if (!state.timerEndsAt || new Date(state.timerEndsAt).getTime() <= now) {
      state.timerEndsAt = new Date(now + 10000);
      await state.save();
    }
    if (state.aiAutoBidEnabled) {
      scheduleAIBid();
    }
  }

  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(async () => {
    try {
      const current = await AuctionState.findOne({ roomId: ROOM_ID });
      if (
        !current ||
        current.status !== "LIVE" ||
        !current.currentPlayer ||
        !current.timerEndsAt
      ) {
        return;
      }

      const msLeft = new Date(current.timerEndsAt).getTime() - Date.now();
      const secondsRemaining = Math.max(0, Math.ceil(msLeft / 1000));

      if (ioInstance) {
        ioInstance.to(ROOM_ID).emit("timer-tick", { secondsRemaining });
      }

      if (msLeft <= 0) {
        await withAuctionLock(async () => {
          const recheck = await AuctionState.findOne({ roomId: ROOM_ID });
          if (
            recheck &&
            recheck.status === "LIVE" &&
            recheck.currentPlayer &&
            recheck.timerEndsAt &&
            new Date(recheck.timerEndsAt).getTime() <= Date.now()
          ) {
            await finalizeCurrentPlayerInternal();
          }
        });
      }
    } catch (err) {
      console.error("Timer tick error:", err.message);
    }
  }, 1000);
};

module.exports = {
  ROOM_ID,
  roundCr,
  getBidIncrement,
  getMinimumNextBid,
  initAuctionEngine,
  serializeAuctionState,
  bringNextPlayer,
  placeBid,
  hammerCurrentPlayer,
  pauseAuction,
  resumeAuction,
  updateSettings,
  requeueUnsoldPlayers,
  undoLastHammer,
  resetAuction,
  setHumanTeamPresence,
  emitAuctionState,
  emitTeamsUpdated,
};
