const AuctionRoom = require("../models/AuctionRoom");
const Player = require("../models/Player");
const Team = require("../models/Team");
const { evaluateRoomSquads } = require("./ratingService");

const roundCr = (val) => Math.round(Number(val) * 100) / 100;

const getBidIncrement = (currentBid) => {
  const bid = Number(currentBid) || 0;
  if (bid < 1) return 0.1;
  if (bid < 2) return 0.2;
  if (bid < 5) return 0.25;
  return 0.5;
};

const getMinimumNextBid = (room, player) => {
  if (!player) return 0;
  if (!room.highestBidderTeamId) {
    return roundCr(player.basePrice);
  }
  return roundCr(room.currentBid + getBidIncrement(room.currentBid));
};

const createServiceError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

let ioInstance = null;
let globalTickInterval = null;
const roomLocks = new Map();
const aiTimers = new Map();
const autoAdvanceTimers = new Map();
const activeHumanTeamsByRoom = new Map(); // roomCode -> Set<teamId>
const aiValuations = new Map(); // `${roomCode}:${playerId}:${teamId}` -> maxVal
const lastUndoByRoom = new Map(); // roomCode -> snapshot
const liveRoomCodes = new Set();

const withRoomLock = (roomCode, fn) => {
  const code = String(roomCode || "MAIN").toUpperCase();
  const prev = roomLocks.get(code) || Promise.resolve();
  const run = prev.then(fn, fn);
  roomLocks.set(
    code,
    run.catch(() => {})
  );
  return run;
};

const clearRoomTimers = (roomCode) => {
  const code = String(roomCode).toUpperCase();
  if (aiTimers.has(code)) {
    clearTimeout(aiTimers.get(code));
    aiTimers.delete(code);
  }
  if (autoAdvanceTimers.has(code)) {
    clearTimeout(autoAdvanceTimers.get(code));
    autoAdvanceTimers.delete(code);
  }
};

const clearAITimer = (roomCode) => {
  const code = String(roomCode).toUpperCase();
  if (aiTimers.has(code)) {
    clearTimeout(aiTimers.get(code));
    aiTimers.delete(code);
  }
};

const generateRoomCode = async (prefix = "") => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 15; attempt++) {
    let code = prefix;
    const len = 6 - prefix.length;
    for (let i = 0; i < len; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    const exists = await AuctionRoom.exists({ roomCode: code });
    if (!exists) return code;
  }
  return `${prefix}${Date.now().toString().slice(-4)}`;
};

const buildRoomSnapshotFromCatalog = async (format = "MEGA") => {
  const [masterTeams, masterPlayers] = await Promise.all([
    Team.find({ isActive: true }).sort({ shortName: 1 }),
    Player.find().sort({ setNumber: 1, basePrice: -1, name: 1 }),
  ]);

  const teams = masterTeams.map((t) => ({
    teamId: String(t._id),
    name: t.name,
    shortName: t.shortName,
    city: t.city || "India",
    primaryColor: t.primaryColor || "#2563eb",
    secondaryColor: t.secondaryColor || "#ffffff",
    totalPurse: t.totalPurse || 120,
    remainingPurse: t.totalPurse || 120,
    maxSquadSize: t.maxSquadSize || 25,
    maxOverseas: t.maxOverseas || 8,
    claimedByUserId: null,
    claimedByName: null,
    players: [],
  }));

  const playerPool = masterPlayers.map((p) => ({
    playerId: String(p._id),
    name: p.name,
    country: p.country,
    role: p.role,
    isOverseas: Boolean(p.isOverseas),
    basePrice: p.basePrice,
    category: p.category || "Capped",
    setNumber: p.setNumber || 1,
    age: p.age || 26,
    battingStyle: p.battingStyle || "Right-Hand Bat",
    bowlingStyle: p.bowlingStyle || "None",
    iplMatches: p.iplMatches || 0,
    runs: p.runs || 0,
    wickets: p.wickets || 0,
    strikeRate: p.strikeRate || 0,
    economy: p.economy || 0,
    status: "AVAILABLE",
    soldToTeamId: null,
    soldToShortName: null,
    soldToColor: null,
    soldPrice: null,
    isRetained: false,
  }));

  // If MINI Auction format, assign 3 realistic retained core players per franchise
  if (format === "MINI" && teams.length > 0 && playerPool.length >= teams.length * 3) {
    const retentionPrices = [14, 10, 6]; // 30 Cr retained per franchise -> starts with 90 Cr
    const availablePool = [...playerPool];

    for (let slot = 0; slot < retentionPrices.length; slot++) {
      const price = retentionPrices[slot];
      for (const team of teams) {
        const currentOverseas = team.players.filter((x) => x.isOverseas).length;
        const candidateIdx = availablePool.findIndex((p) => {
          if (p.status !== "AVAILABLE") return false;
          if (p.isOverseas && currentOverseas >= 1) return false; // max 1 overseas retained
          if (slot === 0) return p.category === "Marquee" || p.basePrice >= 1.5;
          if (slot === 1) return p.role === "Bowler" || p.role === "All-Rounder";
          return true;
        });

        const fallbackIdx =
          candidateIdx !== -1
            ? candidateIdx
            : availablePool.findIndex((p) => p.status === "AVAILABLE");

        if (fallbackIdx !== -1) {
          const picked = availablePool[fallbackIdx];
          picked.status = "SOLD";
          picked.soldToTeamId = team.teamId;
          picked.soldToShortName = team.shortName;
          picked.soldToColor = team.primaryColor;
          picked.soldPrice = price;
          picked.isRetained = true;

          team.players.push({
            playerId: picked.playerId,
            name: picked.name,
            country: picked.country,
            role: picked.role,
            isOverseas: picked.isOverseas,
            category: picked.category,
            basePrice: picked.basePrice,
            soldPrice: price,
            isRetained: true,
            iplMatches: picked.iplMatches,
            runs: picked.runs,
            wickets: picked.wickets,
            strikeRate: picked.strikeRate,
            economy: picked.economy,
          });
          team.remainingPurse = roundCr(Math.max(0, team.remainingPurse - price));
        }
      }
    }
  }

  return { teams, playerPool };
};

const getOrCreateMainRoom = async () => {
  let room = await AuctionRoom.findOne({ roomCode: "MAIN" });
  if (!room) {
    const { teams, playerPool } = await buildRoomSnapshotFromCatalog("MEGA");
    room = await AuctionRoom.create({
      roomCode: "MAIN",
      roomName: "Global IPL Mega Auction",
      mode: "MULTIPLAYER",
      format: "MEGA",
      isPublic: true,
      timerDuration: 20,
      resetTimerOnBid: 10,
      aiAutoBidEnabled: false,
      autoAdvance: true,
      teams,
      playerPool,
    });
  }
  return room;
};

const getRoomOrThrow = async (roomCode = "MAIN") => {
  const code = String(roomCode || "MAIN").toUpperCase().trim();
  if (code === "MAIN") {
    return getOrCreateMainRoom();
  }
  const room = await AuctionRoom.findOne({ roomCode: code });
  if (!room) {
    throw createServiceError(`Auction room '${code}' not found`, 404);
  }
  return room;
};

const enrichRoomTeam = (team) => {
  const t = typeof team.toObject === "function" ? team.toObject() : team;
  const players = t.players || [];
  const roleBreakdown = {
    Batsman: 0,
    Bowler: 0,
    "All-Rounder": 0,
    "Wicket-Keeper": 0,
  };
  let overseasCount = 0;
  for (const p of players) {
    if (p.isOverseas) overseasCount += 1;
    if (roleBreakdown[p.role] !== undefined) roleBreakdown[p.role] += 1;
  }

  return {
    ...t,
    _id: t.teamId,
    squadCount: players.length,
    overseasCount,
    spentPurse: roundCr((t.totalPurse || 120) - (t.remainingPurse || 0)),
    roleBreakdown,
  };
};

const serializeRoom = (roomDoc) => {
  const room = typeof roomDoc.toObject === "function" ? roomDoc.toObject() : roomDoc;
  const pool = room.playerPool || [];

  const currentPlayer = room.currentPlayerId
    ? pool.find((p) => p.playerId === room.currentPlayerId) || null
    : null;

  const highestBidderTeam = room.highestBidderTeamId
    ? (room.teams || []).find((t) => t.teamId === room.highestBidderTeamId) || null
    : null;

  let available = 0;
  let sold = 0;
  let unsold = 0;
  const upcomingPlayers = [];

  for (const p of pool) {
    if (p.status === "AVAILABLE") {
      available += 1;
      if (upcomingPlayers.length < 15) {
        upcomingPlayers.push({
          _id: p.playerId,
          playerId: p.playerId,
          name: p.name,
          country: p.country,
          role: p.role,
          isOverseas: p.isOverseas,
          basePrice: p.basePrice,
          category: p.category,
          setNumber: p.setNumber,
        });
      }
    } else if (p.status === "SOLD") {
      sold += 1;
    } else if (p.status === "UNSOLD") {
      unsold += 1;
    }
  }

  let secondsRemaining = 0;
  if (room.status === "LIVE" && currentPlayer && room.timerEndsAt) {
    secondsRemaining = Math.max(
      0,
      Math.ceil((new Date(room.timerEndsAt).getTime() - Date.now()) / 1000)
    );
  } else if (room.status === "PAUSED" && room.remainingTimeOnPause !== null) {
    secondsRemaining = room.remainingTimeOnPause;
  }

  const nextMinBid = currentPlayer ? getMinimumNextBid(room, currentPlayer) : 0;

  return {
    roomCode: room.roomCode,
    roomName: room.roomName,
    mode: room.mode,
    format: room.format,
    isPublic: room.isPublic,
    hostUserId: room.hostUserId,
    hostName: room.hostName,
    status: room.status,
    currentPlayer: currentPlayer
      ? { ...currentPlayer, _id: currentPlayer.playerId }
      : null,
    currentBid: room.currentBid,
    highestBidder: highestBidderTeam
      ? {
          _id: highestBidderTeam.teamId,
          teamId: highestBidderTeam.teamId,
          name: highestBidderTeam.name,
          shortName: highestBidderTeam.shortName,
          primaryColor: highestBidderTeam.primaryColor,
          secondaryColor: highestBidderTeam.secondaryColor,
          remainingPurse: highestBidderTeam.remainingPurse,
        }
      : null,
    bidCount: room.bidCount,
    timerDuration: room.timerDuration,
    resetTimerOnBid: room.resetTimerOnBid,
    secondsRemaining,
    nextMinBid,
    bidIncrement: getBidIncrement(room.currentBid),
    aiAutoBidEnabled: room.aiAutoBidEnabled,
    autoAdvance: room.autoAdvance,
    passedTeamIds: room.passedTeamIds || [],
    bidHistory: room.bidHistory || [],
    lastHammerResult: room.lastHammerResult || null,
    roundNumber: room.roundNumber || 1,
    canUndoLastHammer: Boolean(lastUndoByRoom.get(room.roomCode)),
    counts: {
      available,
      sold,
      unsold,
      total: pool.length,
    },
    upcomingPlayers,
    teams: (room.teams || []).map(enrichRoomTeam),
  };
};

const emitRoomState = (room, event = "auction-state") => {
  const payload = serializeRoom(room);
  if (ioInstance) {
    ioInstance.to(room.roomCode).emit(event, payload);
    if (event !== "auction-state") {
      ioInstance.to(room.roomCode).emit("auction-state", payload);
    }
    ioInstance.to(room.roomCode).emit("teams-updated", payload.teams);
  }
  return payload;
};

const setHumanTeamPresence = (roomCode, teamIds) => {
  const code = String(roomCode || "MAIN").toUpperCase();
  activeHumanTeamsByRoom.set(code, new Set(teamIds.map(String)));
};

const getTeamAIMaxValuation = (roomCode, player, team) => {
  const key = `${roomCode}:${player.playerId}:${team.teamId}`;
  if (aiValuations.has(key)) return aiValuations.get(key);

  const catMult =
    player.category === "Marquee" ? 4.8 : player.category === "Capped" ? 2.8 : 2.1;
  const jitter = 0.65 + Math.random() * 0.95;

  // Boost slightly if team lacks this role
  const roleCount = (team.players || []).filter((p) => p.role === player.role).length;
  const needBoost = roleCount < 2 ? 1.2 : roleCount > 5 ? 0.75 : 1.0;

  let target = player.basePrice * catMult * jitter * needBoost;
  const purseCap = Math.max(0, team.remainingPurse * (team.remainingPurse > 45 ? 0.24 : 0.38));
  target = Math.min(target, purseCap, 24);
  target = Math.max(target, player.basePrice * (Math.random() > 0.28 ? 1.25 : 0.75));

  const rounded = roundCr(target);
  aiValuations.set(key, rounded);
  return rounded;
};

const isHumanControlledTeam = (room, team) => {
  if (room.mode === "SOLO") {
    return Boolean(team.claimedByUserId);
  }
  const activeSet = activeHumanTeamsByRoom.get(room.roomCode);
  return Boolean(activeSet && activeSet.has(team.teamId));
};

const getEligibleAITeams = (room, player, nextBid) => {
  return (room.teams || []).filter((team) => {
    if (isHumanControlledTeam(room, team)) return false;
    if (room.highestBidderTeamId === team.teamId) return false;
    if ((room.passedTeamIds || []).includes(team.teamId)) return false;
    if (team.remainingPurse < nextBid) return false;
    if ((team.players || []).length >= (team.maxSquadSize || 25)) return false;

    if (player.isOverseas) {
      const ov = (team.players || []).filter((p) => p.isOverseas).length;
      if (ov >= (team.maxOverseas || 8)) return false;
    }

    const maxVal = getTeamAIMaxValuation(room.roomCode, player, team);
    return nextBid <= maxVal;
  });
};

const placeBidInternal = (room, { teamId, amount, bidderName = "Franchise Owner", isAI = false }) => {
  if (room.status !== "LIVE") {
    throw createServiceError("Auction is not currently live", 400);
  }
  const player = (room.playerPool || []).find((p) => p.playerId === room.currentPlayerId);
  if (!player || player.status !== "IN_AUCTION") {
    throw createServiceError("No active player on the block", 400);
  }

  const team = (room.teams || []).find((t) => t.teamId === String(teamId));
  if (!team) {
    throw createServiceError("Franchise not found in this room", 404);
  }

  if (room.highestBidderTeamId === team.teamId) {
    throw createServiceError("Your franchise already holds the highest bid", 400);
  }

  if ((team.players || []).length >= (team.maxSquadSize || 25)) {
    throw createServiceError("Squad full (max 25 players)", 400);
  }

  if (player.isOverseas) {
    const ov = (team.players || []).filter((p) => p.isOverseas).length;
    if (ov >= (team.maxOverseas || 8)) {
      throw createServiceError("Overseas quota full (max 8 overseas players)", 400);
    }
  }

  const minNext = getMinimumNextBid(room, player);
  const bidAmount = amount !== undefined && amount !== null ? roundCr(amount) : minNext;

  if (!Number.isFinite(bidAmount) || bidAmount < minNext) {
    throw createServiceError(`Minimum valid bid is ₹${minNext.toFixed(2)} Cr`, 400);
  }

  if (team.remainingPurse < bidAmount) {
    throw createServiceError(
      `Insufficient purse! Remaining: ₹${team.remainingPurse.toFixed(2)} Cr`,
      400
    );
  }

  room.currentBid = bidAmount;
  room.highestBidderTeamId = team.teamId;
  room.bidCount += 1;
  // Clear pass flag for other teams? Keep passedTeamIds so passed teams stay passed on this lot

  room.bidHistory.unshift({
    teamId: team.teamId,
    teamName: team.name,
    teamShortName: team.shortName,
    teamColor: team.primaryColor,
    amount: bidAmount,
    bidderName,
    isAI,
    timestamp: new Date(),
  });
  if (room.bidHistory.length > 50) {
    room.bidHistory = room.bidHistory.slice(0, 50);
  }

  const minEndsAt = Date.now() + (room.resetTimerOnBid || 8) * 1000;
  const curEndsAt = room.timerEndsAt ? new Date(room.timerEndsAt).getTime() : 0;
  if (curEndsAt < minEndsAt) {
    room.timerEndsAt = new Date(minEndsAt);
  }

  return { player, team };
};

const scheduleAIBid = (roomCode) => {
  const code = String(roomCode).toUpperCase();
  clearAITimer(code);

  const delayMs = 1400 + Math.floor(Math.random() * 1600);
  const timer = setTimeout(async () => {
    try {
      await withRoomLock(code, async () => {
        const room = await AuctionRoom.findOne({ roomCode: code });
        if (
          !room ||
          !room.aiAutoBidEnabled ||
          room.status !== "LIVE" ||
          !room.currentPlayerId
        ) {
          return;
        }

        const player = room.playerPool.find((p) => p.playerId === room.currentPlayerId);
        if (!player || player.status !== "IN_AUCTION") return;

        const nextBid = getMinimumNextBid(room, player);
        const eligible = getEligibleAITeams(room, player, nextBid);
        if (eligible.length === 0) return;

        const chosen = eligible[Math.floor(Math.random() * eligible.length)];
        placeBidInternal(room, {
          teamId: chosen.teamId,
          amount: nextBid,
          bidderName: `${chosen.shortName} AI Desk`,
          isAI: true,
        });

        await room.save();
        emitRoomState(room, "bid-placed");
        scheduleAIBid(code);
      });
    } catch {
      // Ignore transient conflicts
    }
  }, delayMs);

  aiTimers.set(code, timer);
};

const scheduleAutoAdvance = (roomCode) => {
  const code = String(roomCode).toUpperCase();
  if (autoAdvanceTimers.has(code)) {
    clearTimeout(autoAdvanceTimers.get(code));
    autoAdvanceTimers.delete(code);
  }

  const timer = setTimeout(async () => {
    try {
      await bringNextPlayer(code, {});
    } catch {
      // No players left or auction paused
    }
  }, 2400);

  autoAdvanceTimers.set(code, timer);
};

const finalizeCurrentPlayerInternal = async (room, forcedStatus = null) => {
  clearAITimer(room.roomCode);

  const player = room.playerPool.find((p) => p.playerId === room.currentPlayerId);
  if (!player) {
    room.currentPlayerId = null;
    await room.save();
    throw createServiceError("Active player record not found", 404);
  }

  let hammerResult;

  if (room.highestBidderTeamId && forcedStatus !== "UNSOLD") {
    const winningTeam = room.teams.find((t) => t.teamId === room.highestBidderTeamId);
    if (!winningTeam) {
      throw createServiceError("Winning team not found", 404);
    }

    const finalPrice = roundCr(room.currentBid);
    lastUndoByRoom.set(room.roomCode, {
      playerId: player.playerId,
      teamId: winningTeam.teamId,
      price: finalPrice,
      type: "SOLD",
    });

    player.status = "SOLD";
    player.soldToTeamId = winningTeam.teamId;
    player.soldToShortName = winningTeam.shortName;
    player.soldToColor = winningTeam.primaryColor;
    player.soldPrice = finalPrice;

    winningTeam.players.push({
      playerId: player.playerId,
      name: player.name,
      country: player.country,
      role: player.role,
      isOverseas: player.isOverseas,
      category: player.category,
      basePrice: player.basePrice,
      soldPrice: finalPrice,
      isRetained: false,
      iplMatches: player.iplMatches,
      runs: player.runs,
      wickets: player.wickets,
      strikeRate: player.strikeRate,
      economy: player.economy,
    });
    winningTeam.remainingPurse = roundCr(
      Math.max(0, winningTeam.remainingPurse - finalPrice)
    );

    hammerResult = {
      playerId: player.playerId,
      playerName: player.name,
      playerRole: player.role,
      playerCountry: player.country,
      status: "SOLD",
      teamId: winningTeam.teamId,
      teamName: winningTeam.name,
      teamShortName: winningTeam.shortName,
      teamColor: winningTeam.primaryColor,
      price: finalPrice,
      timestamp: new Date(),
    };
  } else {
    lastUndoByRoom.set(room.roomCode, {
      playerId: player.playerId,
      teamId: null,
      price: 0,
      type: "UNSOLD",
    });

    player.status = "UNSOLD";
    player.soldToTeamId = null;
    player.soldToShortName = null;
    player.soldToColor = null;
    player.soldPrice = null;

    hammerResult = {
      playerId: player.playerId,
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

  const remainingAvailable = room.playerPool.filter(
    (p) => p.status === "AVAILABLE"
  ).length;

  room.currentPlayerId = null;
  room.currentBid = 0;
  room.highestBidderTeamId = null;
  room.bidCount = 0;
  room.timerEndsAt = null;
  room.remainingTimeOnPause = null;
  room.passedTeamIds = [];
  room.bidHistory = [];
  room.lastHammerResult = hammerResult;
  room.status = remainingAvailable === 0 ? "COMPLETED" : "WAITING";

  liveRoomCodes.delete(room.roomCode);
  await room.save();

  const payload = serializeRoom(room);
  if (ioInstance) {
    ioInstance.to(room.roomCode).emit("player-hammer", {
      hammerResult,
      auctionState: payload,
    });
    ioInstance.to(room.roomCode).emit("auction-state", payload);
    ioInstance.to(room.roomCode).emit("teams-updated", payload.teams);
  }

  if (room.autoAdvance && remainingAvailable > 0) {
    scheduleAutoAdvance(room.roomCode);
  }

  return { hammerResult, auctionState: payload };
};

const bringNextPlayer = (roomCode = "MAIN", { playerId = null, role = null, category = null } = {}) =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);

    if (room.currentPlayerId) {
      throw createServiceError("Finish the current player before bringing the next one", 400);
    }

    let nextPlayer = null;
    const pool = room.playerPool || [];

    if (playerId) {
      nextPlayer = pool.find((p) => p.playerId === String(playerId));
      if (!nextPlayer) throw createServiceError("Selected player not found", 404);
      if (nextPlayer.status !== "AVAILABLE") {
        throw createServiceError(`${nextPlayer.name} is ${nextPlayer.status}`, 400);
      }
    } else {
      const candidates = pool.filter((p) => {
        if (p.status !== "AVAILABLE") return false;
        if (role && p.role !== role) return false;
        if (category && p.category !== category) return false;
        return true;
      });
      candidates.sort(
        (a, b) =>
          (a.setNumber || 1) - (b.setNumber || 1) ||
          b.basePrice - a.basePrice ||
          a.name.localeCompare(b.name)
      );
      nextPlayer = candidates[0] || null;
      if (!nextPlayer) {
        throw createServiceError("No available players remaining", 404);
      }
    }

    nextPlayer.status = "IN_AUCTION";
    room.status = "LIVE";
    room.currentPlayerId = nextPlayer.playerId;
    room.currentBid = roundCr(nextPlayer.basePrice);
    room.highestBidderTeamId = null;
    room.bidCount = 0;
    room.passedTeamIds = [];
    room.bidHistory = [];
    room.remainingTimeOnPause = null;
    room.timerEndsAt = new Date(Date.now() + (room.timerDuration || 15) * 1000);

    await room.save();
    liveRoomCodes.add(room.roomCode);

    const payload = emitRoomState(room, "player-on-block");
    if (room.aiAutoBidEnabled) {
      scheduleAIBid(room.roomCode);
    }
    return payload;
  });

const startRoomAuction = (roomCode = "MAIN") =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);
    if (room.currentPlayerId && room.status === "PAUSED") {
      room.status = "LIVE";
      room.timerEndsAt = new Date(
        Date.now() + (room.remainingTimeOnPause || room.timerDuration || 15) * 1000
      );
      room.remainingTimeOnPause = null;
      await room.save();
      liveRoomCodes.add(room.roomCode);
      if (room.aiAutoBidEnabled) scheduleAIBid(room.roomCode);
      return emitRoomState(room, "auction-state");
    }
    if (room.currentPlayerId) {
      return serializeRoom(room);
    }
    return null;
  }).then((res) => {
    if (res) return res;
    return bringNextPlayer(roomCode, {});
  });

const createRoom = async ({
  roomName,
  mode = "MULTIPLAYER",
  format = "MEGA",
  isPublic = true,
  timerDuration = 15,
  aiAutoBidEnabled,
  autoAdvance = true,
  hostUserId = null,
  hostName = "Host",
  selectedTeamId = null,
} = {}) => {
  const cleanMode = mode === "SOLO" ? "SOLO" : "MULTIPLAYER";
  const cleanFormat = format === "MINI" ? "MINI" : "MEGA";
  const prefix = cleanMode === "SOLO" ? "SOL" : "IPL";
  const roomCode = await generateRoomCode(prefix);

  const { teams, playerPool } = await buildRoomSnapshotFromCatalog(cleanFormat);

  if (selectedTeamId) {
    const targetTeam = teams.find((t) => t.teamId === String(selectedTeamId));
    if (targetTeam) {
      targetTeam.claimedByUserId = hostUserId ? String(hostUserId) : "solo-player";
      targetTeam.claimedByName = hostName || "Manager";
    }
  }

  const aiFlag =
    aiAutoBidEnabled !== undefined
      ? Boolean(aiAutoBidEnabled)
      : cleanMode === "SOLO";

  const room = await AuctionRoom.create({
    roomCode,
    roomName:
      (roomName && roomName.trim()) ||
      `${cleanMode === "SOLO" ? "Solo" : "Live"} IPL ${cleanFormat === "MINI" ? "Mini" : "Mega"} Auction`,
    mode: cleanMode,
    format: cleanFormat,
    isPublic: cleanMode === "SOLO" ? false : Boolean(isPublic),
    hostUserId: hostUserId ? String(hostUserId) : null,
    hostName: hostName || "Host",
    status: "WAITING",
    timerDuration: Math.min(45, Math.max(5, Number(timerDuration) || 15)),
    resetTimerOnBid: Math.min(15, Math.max(4, Math.round((Number(timerDuration) || 15) / 2))),
    aiAutoBidEnabled: aiFlag,
    autoAdvance: Boolean(autoAdvance),
    teams,
    playerPool,
  });

  // Auto-start immediately in SOLO mode so user lands directly in live action!
  if (cleanMode === "SOLO") {
    await bringNextPlayer(room.roomCode, {});
    const updated = await getRoomOrThrow(room.roomCode);
    return serializeRoom(updated);
  }

  return serializeRoom(room);
};

const listPublicRooms = async () => {
  await getOrCreateMainRoom();
  const rooms = await AuctionRoom.find({ isPublic: true })
    .sort({ updatedAt: -1 })
    .limit(20);

  return rooms.map((r) => {
    const pool = r.playerPool || [];
    const activeSet = activeHumanTeamsByRoom.get(r.roomCode);
    return {
      roomCode: r.roomCode,
      roomName: r.roomName,
      mode: r.mode,
      format: r.format,
      status: r.status,
      hostName: r.hostName,
      aiAutoBidEnabled: r.aiAutoBidEnabled,
      roundNumber: r.roundNumber,
      counts: {
        available: pool.filter((p) => p.status === "AVAILABLE").length,
        sold: pool.filter((p) => p.status === "SOLD").length,
        unsold: pool.filter((p) => p.status === "UNSOLD").length,
        total: pool.length,
      },
      claimedTeamsCount: (r.teams || []).filter((t) => t.claimedByUserId).length,
      onlineTeamsCount: activeSet ? activeSet.size : 0,
      updatedAt: r.updatedAt,
    };
  });
};

const claimTeamInRoom = (roomCode, { teamId, userId, userName }) =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);
    const target = room.teams.find((t) => t.teamId === String(teamId));
    if (!target) throw createServiceError("Franchise not found in this room", 404);

    // Clear previous claim by this user in the room
    for (const t of room.teams) {
      if (t.claimedByUserId && t.claimedByUserId === String(userId)) {
        t.claimedByUserId = null;
        t.claimedByName = null;
      }
    }

    target.claimedByUserId = String(userId);
    target.claimedByName = userName || "Franchise Owner";

    await room.save();
    return emitRoomState(room, "auction-state");
  });

const placeBid = (roomCode = "MAIN", bidParams) =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);
    placeBidInternal(room, bidParams);
    await room.save();
    const payload = emitRoomState(room, "bid-placed");
    if (room.aiAutoBidEnabled) {
      scheduleAIBid(room.roomCode);
    }
    return payload;
  });

const passCurrentLot = (roomCode = "MAIN", { teamId }) =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);
    if (room.status !== "LIVE" || !room.currentPlayerId) {
      throw createServiceError("No active player to pass", 400);
    }

    if (room.highestBidderTeamId === String(teamId)) {
      throw createServiceError("You are currently the highest bidder!", 400);
    }

    if (!room.passedTeamIds.includes(String(teamId))) {
      room.passedTeamIds.push(String(teamId));
    }

    // Check if all human teams in room have passed (or SOLO mode)
    const humanTeams = (room.teams || []).filter((t) => isHumanControlledTeam(room, t));
    const allHumansPassed =
      room.mode === "SOLO" ||
      (humanTeams.length > 0 &&
        humanTeams.every(
          (t) =>
            room.passedTeamIds.includes(t.teamId) ||
            room.highestBidderTeamId === t.teamId
        ));

    if (allHumansPassed) {
      clearAITimer(room.roomCode);
      const player = room.playerPool.find((p) => p.playerId === room.currentPlayerId);

      // Fast-forward AI battle if AI is enabled!
      if (room.aiAutoBidEnabled && player) {
        let safetySteps = 0;
        while (safetySteps < 20) {
          safetySteps += 1;
          const nextBid = getMinimumNextBid(room, player);
          const eligible = getEligibleAITeams(room, player, nextBid);
          if (eligible.length === 0) break;

          // If only 1 AI team wants it and it already leads, stop
          if (eligible.length === 1 && room.highestBidderTeamId === eligible[0].teamId) {
            break;
          }

          const chosen = eligible[Math.floor(Math.random() * eligible.length)];
          placeBidInternal(room, {
            teamId: chosen.teamId,
            amount: nextBid,
            bidderName: `${chosen.shortName} AI Desk`,
            isAI: true,
          });
        }
      }

      return finalizeCurrentPlayerInternal(room);
    }

    await room.save();
    return emitRoomState(room, "auction-state");
  });

const hammerCurrentPlayer = (roomCode = "MAIN", forcedStatus = null) =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);
    if (!room.currentPlayerId) {
      throw createServiceError("No player is currently on the block", 400);
    }
    return finalizeCurrentPlayerInternal(room, forcedStatus);
  });

const pauseAuction = (roomCode = "MAIN") =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);
    clearRoomTimers(room.roomCode);
    if (room.status !== "LIVE") {
      throw createServiceError("Only a live auction can be paused", 400);
    }
    const remaining = room.timerEndsAt
      ? Math.max(1, Math.ceil((new Date(room.timerEndsAt).getTime() - Date.now()) / 1000))
      : room.timerDuration;

    room.status = "PAUSED";
    room.remainingTimeOnPause = remaining;
    room.timerEndsAt = null;
    liveRoomCodes.delete(room.roomCode);
    await room.save();
    return emitRoomState(room, "auction-state");
  });

const resumeAuction = (roomCode = "MAIN") =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);
    if (room.status !== "PAUSED") {
      throw createServiceError("Auction is not paused", 400);
    }
    const remaining = room.remainingTimeOnPause || room.timerDuration || 15;
    room.status = "LIVE";
    room.timerEndsAt = new Date(Date.now() + remaining * 1000);
    room.remainingTimeOnPause = null;
    await room.save();
    liveRoomCodes.add(room.roomCode);
    const payload = emitRoomState(room, "auction-state");
    if (room.aiAutoBidEnabled) scheduleAIBid(room.roomCode);
    return payload;
  });

const updateSettings = (roomCode = "MAIN", { timerDuration, resetTimerOnBid, aiAutoBidEnabled, autoAdvance }) =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);

    if (timerDuration !== undefined) {
      const dur = Number(timerDuration);
      if (!Number.isFinite(dur) || dur < 5 || dur > 60) {
        throw createServiceError("Timer duration must be between 5 and 60s", 400);
      }
      room.timerDuration = dur;
    }

    if (resetTimerOnBid !== undefined) {
      const reset = Number(resetTimerOnBid);
      if (!Number.isFinite(reset) || reset < 3 || reset > 30) {
        throw createServiceError("Reset timer must be between 3 and 30s", 400);
      }
      room.resetTimerOnBid = reset;
    }

    if (aiAutoBidEnabled !== undefined) {
      room.aiAutoBidEnabled = Boolean(aiAutoBidEnabled);
    }

    if (autoAdvance !== undefined) {
      room.autoAdvance = Boolean(autoAdvance);
    }

    await room.save();
    const payload = emitRoomState(room, "auction-state");

    if (room.aiAutoBidEnabled && room.status === "LIVE" && room.currentPlayerId) {
      scheduleAIBid(room.roomCode);
    } else if (!room.aiAutoBidEnabled) {
      clearAITimer(room.roomCode);
    }

    return payload;
  });

const requeueUnsoldPlayers = (roomCode = "MAIN") =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);
    let count = 0;
    for (const p of room.playerPool) {
      if (p.status === "UNSOLD") {
        p.status = "AVAILABLE";
        p.soldToTeamId = null;
        p.soldToShortName = null;
        p.soldToColor = null;
        p.soldPrice = null;
        count += 1;
      }
    }
    if (count > 0) {
      room.roundNumber = (room.roundNumber || 1) + 1;
      if (room.status === "COMPLETED") room.status = "WAITING";
      await room.save();
    }
    const auctionState = emitRoomState(room, "auction-state");
    return { requeuedCount: count, auctionState };
  });

const undoLastHammer = (roomCode = "MAIN") =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);
    if (room.currentPlayerId) {
      throw createServiceError("Hammer or skip current player before undoing", 400);
    }

    const snap = lastUndoByRoom.get(room.roomCode);
    if (!snap) throw createServiceError("Nothing to undo", 400);

    clearRoomTimers(room.roomCode);
    const player = room.playerPool.find((p) => p.playerId === snap.playerId);
    if (!player) {
      lastUndoByRoom.delete(room.roomCode);
      throw createServiceError("Player not found for undo", 404);
    }

    if (snap.type === "SOLD" && snap.teamId) {
      const team = room.teams.find((t) => t.teamId === snap.teamId);
      if (team) {
        team.players = team.players.filter((p) => p.playerId !== player.playerId);
        team.remainingPurse = roundCr(
          Math.min(team.totalPurse, team.remainingPurse + snap.price)
        );
      }
    }

    player.status = "AVAILABLE";
    player.soldToTeamId = null;
    player.soldToShortName = null;
    player.soldToColor = null;
    player.soldPrice = null;

    lastUndoByRoom.delete(room.roomCode);
    room.lastHammerResult = null;
    room.status = "WAITING";
    await room.save();

    return emitRoomState(room, "auction-state");
  });

const resetRoom = (roomCode = "MAIN") =>
  withRoomLock(roomCode, async () => {
    const room = await getRoomOrThrow(roomCode);
    clearRoomTimers(room.roomCode);
    liveRoomCodes.delete(room.roomCode);
    lastUndoByRoom.delete(room.roomCode);

    const { teams, playerPool } = await buildRoomSnapshotFromCatalog(room.format);
    // Preserve team claims
    for (const newTeam of teams) {
      const prev = room.teams.find((t) => t.teamId === newTeam.teamId);
      if (prev) {
        newTeam.claimedByUserId = prev.claimedByUserId;
        newTeam.claimedByName = prev.claimedByName;
      }
    }

    room.teams = teams;
    room.playerPool = playerPool;
    room.status = "WAITING";
    room.currentPlayerId = null;
    room.currentBid = 0;
    room.highestBidderTeamId = null;
    room.bidCount = 0;
    room.timerEndsAt = null;
    room.remainingTimeOnPause = null;
    room.passedTeamIds = [];
    room.bidHistory = [];
    room.lastHammerResult = null;
    room.roundNumber = 1;

    await room.save();
    return emitRoomState(room, "auction-reset");
  });

const getRoomAnalytics = async (roomCode = "MAIN") => {
  const room = await getRoomOrThrow(roomCode);
  const soldPlayers = (room.playerPool || [])
    .filter((p) => p.status === "SOLD")
    .sort((a, b) => (b.soldPrice || 0) - (a.soldPrice || 0));

  const teamSpending = (room.teams || []).map((t) => ({
    teamId: t.teamId,
    shortName: t.shortName,
    name: t.name,
    primaryColor: t.primaryColor,
    totalPurse: t.totalPurse,
    remainingPurse: t.remainingPurse,
    spentPurse: roundCr(t.totalPurse - t.remainingPurse),
    squadCount: (t.players || []).length,
    overseasCount: (t.players || []).filter((p) => p.isOverseas).length,
  }));

  const roleSpendingMap = {
    Batsman: { role: "Batsman", count: 0, totalSpent: 0 },
    Bowler: { role: "Bowler", count: 0, totalSpent: 0 },
    "All-Rounder": { role: "All-Rounder", count: 0, totalSpent: 0 },
    "Wicket-Keeper": { role: "Wicket-Keeper", count: 0, totalSpent: 0 },
  };

  for (const p of soldPlayers) {
    if (roleSpendingMap[p.role]) {
      roleSpendingMap[p.role].count += 1;
      roleSpendingMap[p.role].totalSpent = roundCr(
        roleSpendingMap[p.role].totalSpent + (p.soldPrice || 0)
      );
    }
  }

  const totalMoneySpent = roundCr(
    soldPlayers.reduce((sum, p) => sum + (p.soldPrice || 0), 0)
  );

  const statusSummary = {
    AVAILABLE: (room.playerPool || []).filter((p) => p.status === "AVAILABLE").length,
    IN_AUCTION: (room.playerPool || []).filter((p) => p.status === "IN_AUCTION").length,
    SOLD: soldPlayers.length,
    UNSOLD: (room.playerPool || []).filter((p) => p.status === "UNSOLD").length,
  };

  const ratings = evaluateRoomSquads(room);

  return {
    roomCode: room.roomCode,
    roomName: room.roomName,
    format: room.format,
    mode: room.mode,
    totalMoneySpent,
    topBuys: soldPlayers.slice(0, 10).map((p) => ({
      ...p.toObject(),
      _id: p.playerId,
      soldTo: {
        shortName: p.soldToShortName,
        primaryColor: p.soldToColor,
      },
    })),
    teamSpending,
    roleSpending: Object.values(roleSpendingMap),
    statusSummary,
    ratings,
  };
};

const getRoomRatings = async (roomCode = "MAIN") => {
  const room = await getRoomOrThrow(roomCode);
  return evaluateRoomSquads(room);
};

const initRoomEngine = async (io) => {
  ioInstance = io;
  await getOrCreateMainRoom();

  const activeRooms = await AuctionRoom.find({
    status: "LIVE",
    currentPlayerId: { $ne: null },
  });

  for (const room of activeRooms) {
    const now = Date.now();
    if (!room.timerEndsAt || new Date(room.timerEndsAt).getTime() <= now) {
      room.timerEndsAt = new Date(now + 10000);
      await room.save();
    }
    liveRoomCodes.add(room.roomCode);
    if (room.aiAutoBidEnabled) scheduleAIBid(room.roomCode);
  }

  if (globalTickInterval) clearInterval(globalTickInterval);
  globalTickInterval = setInterval(async () => {
    for (const code of [...liveRoomCodes]) {
      try {
        const room = await AuctionRoom.findOne({ roomCode: code });
        if (
          !room ||
          room.status !== "LIVE" ||
          !room.currentPlayerId ||
          !room.timerEndsAt
        ) {
          liveRoomCodes.delete(code);
          continue;
        }

        const msLeft = new Date(room.timerEndsAt).getTime() - Date.now();
        const secondsRemaining = Math.max(0, Math.ceil(msLeft / 1000));

        if (ioInstance) {
          ioInstance.to(code).emit("timer-tick", { secondsRemaining, roomCode: code });
        }

        if (msLeft <= 0) {
          await withRoomLock(code, async () => {
            const recheck = await AuctionRoom.findOne({ roomCode: code });
            if (
              recheck &&
              recheck.status === "LIVE" &&
              recheck.currentPlayerId &&
              recheck.timerEndsAt &&
              new Date(recheck.timerEndsAt).getTime() <= Date.now()
            ) {
              await finalizeCurrentPlayerInternal(recheck);
            }
          });
        }
      } catch (err) {
        console.error(`Timer tick error [${code}]:`, err.message);
      }
    }
  }, 1000);
};

module.exports = {
  roundCr,
  getBidIncrement,
  getMinimumNextBid,
  initRoomEngine,
  getRoomOrThrow,
  serializeRoom,
  listPublicRooms,
  createRoom,
  claimTeamInRoom,
  startRoomAuction,
  bringNextPlayer,
  placeBid,
  passCurrentLot,
  hammerCurrentPlayer,
  pauseAuction,
  resumeAuction,
  updateSettings,
  requeueUnsoldPlayers,
  undoLastHammer,
  resetRoom,
  getRoomAnalytics,
  getRoomRatings,
  setHumanTeamPresence,
};
