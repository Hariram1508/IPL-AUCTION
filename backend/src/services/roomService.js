const AuctionRoom = require("../models/AuctionRoom");
const Player = require("../models/Player");
const Team = require("../models/Team");
const { generateScoutReport } = require("./scoutService");
const { getOwnedRoomTeam } = require("../utils/authPolicy");

const MODE_CONFIG = {
  mini: {
    label: "IPL Mini Auction",
    totalBudget: 90,
    maxSquadSize: 25,
    maxOverseas: 8,
  },
  mega: {
    label: "IPL Mega Auction",
    totalBudget: 120,
    maxSquadSize: 25,
    maxOverseas: 8,
  },
  hundred: {
    label: "The Hundred Auction",
    totalBudget: 100,
    maxSquadSize: 15,
    maxOverseas: 4,
  },
  sprint11: {
    label: "11-Player Classic",
    totalBudget: 80,
    maxSquadSize: 11,
    maxOverseas: 4,
  },
  sprint5: {
    label: "Fab 5 Sprint",
    totalBudget: 40,
    maxSquadSize: 5,
    maxOverseas: 2,
  },
};

const roundCr = (val) => Math.round(Number(val) * 100) / 100;

const getBidIncrement = (currentBid) => {
  const bid = Number(currentBid) || 0;
  if (bid < 1) return 0.1;
  if (bid < 2) return 0.2;
  if (bid < 5) return 0.25;
  return 0.5;
};

const getMinimumNextBid = (room) => {
  if (!room.currentPlayer) return 0;
  if (!room.highestBidderTeamId) {
    return roundCr(room.currentPlayer.basePrice);
  }
  return roundCr(room.currentBid + getBidIncrement(room.currentBid));
};

const createServiceError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

let ioInstance = null;
let roomTimerInterval = null;
const roomLocks = new Map();
const roomAITimers = new Map();
const roomAIValuations = new Map();
const roomOnlineCounts = new Map();

const withRoomLock = (roomCode, fn) => {
  const code = String(roomCode).toUpperCase();
  const prev = roomLocks.get(code) || Promise.resolve();
  const next = prev.then(fn, fn);
  roomLocks.set(
    code,
    next.catch(() => {})
  );
  return next;
};

const generateRoomCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
};

const toPlayerSnapshot = (player) => ({
  playerId: player._id,
  name: player.name,
  country: player.country,
  role: player.role,
  category: player.category || "Capped",
  isOverseas: Boolean(player.isOverseas),
  basePrice: player.basePrice,
  setNumber: player.setNumber || 1,
  age: player.age || 26,
  battingStyle: player.battingStyle || "Right-Hand Bat",
  bowlingStyle: player.bowlingStyle || "None",
  iplMatches: player.iplMatches || 0,
  runs: player.runs || 0,
  wickets: player.wickets || 0,
  strikeRate: player.strikeRate || 0,
  economy: player.economy || 0,
  statsAvailable: player.statsAvailable !== false,
});

const serializeRoom = (roomDoc) => {
  const room = roomDoc.toObject ? roomDoc.toObject() : roomDoc;

  let secondsRemaining = 0;
  if (room.status === "LIVE" && room.currentPlayer && room.timerEndsAt) {
    secondsRemaining = Math.max(
      0,
      Math.ceil((new Date(room.timerEndsAt).getTime() - Date.now()) / 1000)
    );
  } else if (room.status === "PAUSED" && room.remainingTimeOnPause !== null) {
    secondsRemaining = room.remainingTimeOnPause;
  }

  const enrichedTeams = (room.roomTeams || []).map((t) => {
    const squad = t.squad || [];
    const overseasCount = squad.filter((p) => p.isOverseas).length;
    const roleBreakdown = {
      Batsman: 0,
      Bowler: 0,
      "All-Rounder": 0,
      "Wicket-Keeper": 0,
    };
    for (const p of squad) {
      if (roleBreakdown[p.role] !== undefined) roleBreakdown[p.role] += 1;
    }
    return {
      ...t,
      _id: String(t.teamId),
      squadCount: squad.length,
      overseasCount,
      spentPurse: roundCr((t.totalPurse || room.totalBudget) - t.remainingPurse),
      roleBreakdown,
    };
  });

  const highestTeam = enrichedTeams.find(
    (t) => String(t.teamId) === String(room.highestBidderTeamId)
  );

  const humanTeams = enrichedTeams.filter((t) => t.ownerUserId && !t.isBot);

  return {
    ...room,
    roomTeams: enrichedTeams,
    highestBidder: highestTeam
      ? {
          _id: highestTeam.teamId,
          teamId: highestTeam.teamId,
          name: highestTeam.name,
          shortName: highestTeam.shortName,
          primaryColor: highestTeam.primaryColor,
          secondaryColor: highestTeam.secondaryColor,
        }
      : null,
    secondsRemaining,
    nextMinBid: getMinimumNextBid(room),
    bidIncrement: getBidIncrement(room.currentBid),
    canUndoLastHammer: Boolean(room.lastUndoSnapshot),
    onlineCount: roomOnlineCounts.get(room.roomCode) || 0,
    humanManagerCount: humanTeams.length,
    counts: {
      available: (room.availablePlayerIds || []).length,
      sold: room.soldCount || 0,
      unsold: (room.unsoldPlayerIds || []).length,
      total:
        (room.availablePlayerIds || []).length +
        (room.soldCount || 0) +
        (room.unsoldPlayerIds || []).length +
        (room.currentPlayer ? 1 : 0),
    },
  };
};

const emitRoomState = (roomDoc, event = "room-state") => {
  const payload = serializeRoom(roomDoc);
  if (ioInstance) {
    ioInstance.to(`room:${payload.roomCode}`).emit(event, payload);
    if (event !== "room-state") {
      ioInstance.to(`room:${payload.roomCode}`).emit("room-state", payload);
    }
  }
  return payload;
};

const clearRoomAITimer = (roomCode) => {
  const key = String(roomCode).toUpperCase();
  const t = roomAITimers.get(key);
  if (t) {
    clearTimeout(t);
    roomAITimers.delete(key);
  }
};

const getBotValuation = (roomCode, player, team) => {
  const key = `${roomCode}:${player.playerId}:${team.teamId}`;
  if (roomAIValuations.has(key)) return roomAIValuations.get(key);

  const mult =
    player.category === "Marquee" ? 4.2 : player.category === "Capped" ? 2.8 : 2.1;
  const jitter = 0.65 + Math.random() * 0.9;
  const cap = Math.max(0.5, team.remainingPurse * (team.remainingPurse > 45 ? 0.28 : 0.45));
  const raw = Math.min(player.basePrice * mult * jitter, cap, 22);
  const rounded = roundCr(Math.max(player.basePrice * (Math.random() > 0.25 ? 1.15 : 0.8), raw));
  roomAIValuations.set(key, rounded);
  return rounded;
};

const scheduleRoomAIBid = (roomDoc) => {
  const roomCode = roomDoc.roomCode;
  clearRoomAITimer(roomCode);

  if (!roomDoc.aiAutoBidEnabled || roomDoc.status !== "LIVE" || !roomDoc.currentPlayer) {
    return;
  }

  const delayMs = 1400 + Math.floor(Math.random() * 1400);
  const handle = setTimeout(async () => {
    try {
      await withRoomLock(roomCode, async () => {
        const room = await AuctionRoom.findOne({ roomCode });
        if (!room || !room.aiAutoBidEnabled || room.status !== "LIVE" || !room.currentPlayer) {
          return;
        }

        const nextBid = getMinimumNextBid(room);
        const player = room.currentPlayer;

        const eligibleBots = room.roomTeams.filter((team) => {
          const isBotEligible = team.isBot || (!team.ownerUserId && room.playType === "solo");
          if (!isBotEligible) return false;
          if (String(room.highestBidderTeamId) === String(team.teamId)) return false;
          if (team.remainingPurse < nextBid) return false;
          if ((team.squad || []).length >= room.maxSquadSize) return false;
          if (player.isOverseas) {
            const osCount = (team.squad || []).filter((p) => p.isOverseas).length;
            if (osCount >= room.maxOverseas) return false;
          }
          return nextBid <= getBotValuation(roomCode, player, team);
        });

        if (eligibleBots.length === 0) return;
        const chosen = eligibleBots[Math.floor(Math.random() * eligibleBots.length)];
        await placeRoomBidInternal(room, {
          teamId: String(chosen.teamId),
          amount: nextBid,
          bidderName: `${chosen.shortName} AI`,
          isAI: true,
        });
      });
    } catch {
      // Ignore transient AI errors
    }
  }, delayMs);

  roomAITimers.set(roomCode, handle);
};

const createRoom = async ({
  mode = "mega",
  playType = "multiplayer",
  isPublic = true,
  title = "",
  hostUserId = null,
  hostName = "Host",
  teamId = null,
  timerDuration = 20,
  preferredCode = null,
  autoFillBots = false,
  autoStart = false,
}) => {
  const cfg = MODE_CONFIG[mode] || MODE_CONFIG.mega;

  let roomCode = preferredCode ? String(preferredCode).toUpperCase().trim() : generateRoomCode();
  while (await AuctionRoom.exists({ roomCode })) {
    roomCode = generateRoomCode();
  }

  const [teams, players] = await Promise.all([
    Team.find().sort({ shortName: 1 }),
    Player.find().sort({ setNumber: 1, basePrice: -1, name: 1 }),
  ]);

  if (teams.length === 0) {
    throw createServiceError("No franchises found in database. Run seed first.", 500);
  }

  const retainedByTeam = new Map();
  const retainedPlayerIds = new Set();

  if (mode === "mini") {
    const retainedCandidates = players.filter((p) => p.status === "AVAILABLE");
    teams.forEach((team, teamIndex) => {
      const retained = [];
      let candidateIndex = teamIndex;

      while (retained.length < 3 && candidateIndex < retainedCandidates.length) {
        const player = retainedCandidates[candidateIndex];
        if (
          player &&
          !retainedPlayerIds.has(String(player._id)) &&
          (retained.filter((p) => p.isOverseas).length < 1 || !player.isOverseas)
        ) {
          retainedPlayerIds.add(String(player._id));
          retained.push({
            playerId: player._id,
            name: player.name,
            country: player.country,
            role: player.role,
            category: player.category || "Capped",
            isOverseas: Boolean(player.isOverseas),
            basePrice: player.basePrice,
            soldPrice: player.basePrice,
            setNumber: player.setNumber || 1,
            iplMatches: player.iplMatches || 0,
            runs: player.runs || 0,
            wickets: player.wickets || 0,
            strikeRate: player.strikeRate || 0,
            economy: player.economy || 0,
            statsAvailable: player.statsAvailable !== false,
          });
        }
        candidateIndex += teams.length;
      }

      retainedByTeam.set(String(team._id), retained);
    });
  }

  const roomTeams = teams.map((t) => {
    const isClaimedByHost = teamId && String(t._id) === String(teamId);
    const shouldBeBot = !isClaimedByHost && (playType === "solo" || autoFillBots);
    const retained = retainedByTeam.get(String(t._id)) || [];
    const retainedSpend = retained.reduce(
      (sum, player) => sum + Number(player.soldPrice || 0),
      0
    );
    return {
      teamId: t._id,
      name: t.name,
      shortName: t.shortName,
      city: t.city,
      primaryColor: t.primaryColor,
      secondaryColor: t.secondaryColor,
      totalPurse: cfg.totalBudget,
      remainingPurse: roundCr(cfg.totalBudget - retainedSpend),
      ownerUserId: isClaimedByHost ? hostUserId : shouldBeBot ? `bot_${t.shortName}` : null,
      ownerName: isClaimedByHost ? hostName : shouldBeBot ? `${t.shortName} Bot` : null,
      isBot: shouldBeBot,
      squad: retained,
    };
  });

  const room = await AuctionRoom.create({
    roomCode,
    title: title.trim() || `${cfg.label} • #${roomCode}`,
    mode,
    playType,
    isPublic: playType === "solo" ? false : Boolean(isPublic),
    hostUserId,
    hostName,
    status: "WAITING",
    totalBudget: cfg.totalBudget,
    maxSquadSize: cfg.maxSquadSize,
    maxOverseas: cfg.maxOverseas,
    roomTeams,
    availablePlayerIds: players
      .filter((p) => !retainedPlayerIds.has(String(p._id)))
      .map((p) => p._id),
    unsoldPlayerIds: [],
    timerDuration: Math.max(5, Math.min(120, Number(timerDuration) || 20)),
    aiAutoBidEnabled: playType === "solo" || autoFillBots,
  });

  if (autoStart) {
    return startRoomAuction(roomCode, hostUserId);
  }

  return serializeRoom(room);
};

const adoptLegacyRoom = (roomCode, { userId, userName }) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    if (!userId) throw createServiceError("Sign in as an Auctioneer to adopt a room", 401);
    if (!["WAITING", "LIVE", "PAUSED"].includes(room.status)) {
      throw createServiceError("Only active rooms can be adopted", 409);
    }

    const previousHostId = String(room.hostUserId || "");
    if (!/^(mgr_|guest_)/.test(previousHostId)) {
      throw createServiceError("This room already has an authenticated host", 409);
    }

    room.hostUserId = String(userId);
    room.hostName = userName;
    await room.save();
    return emitRoomState(room);
  });

const getRoom = async (roomCode) => {
  const code = String(roomCode).toUpperCase().trim();
  const room = await AuctionRoom.findOne({ roomCode: code });
  if (!room) {
    throw createServiceError(`Auction room #${code} not found`, 404);
  }
  return serializeRoom(room);
};

const getPublicRoomsAndStats = async () => {
  const [publicRooms, totalRooms, allRooms] = await Promise.all([
    AuctionRoom.find({
      isPublic: true,
      status: { $in: ["WAITING", "LIVE", "PAUSED"] },
    })
      .sort({ updatedAt: -1 })
      .limit(12),
    AuctionRoom.countDocuments(),
    AuctionRoom.find({}, "soldCount bidCount status"),
  ]);

  let totalPlayersSold = 0;
  let totalBidsPlaced = 0;
  let liveCount = 0;
  for (const r of allRooms) {
    totalPlayersSold += r.soldCount || 0;
    totalBidsPlaced += r.bidCount || 0;
    if (r.status === "LIVE" || r.status === "WAITING") liveCount += 1;
  }

  return {
    rooms: publicRooms.map((r) => ({
      roomCode: r.roomCode,
      title: r.title,
      mode: r.mode,
      status: r.status,
      hostName: r.hostName,
      totalBudget: r.totalBudget,
      humanTeams: (r.roomTeams || []).filter((t) => t.ownerUserId && !t.isBot).length,
      botTeams: (r.roomTeams || []).filter((t) => t.isBot).length,
      soldCount: r.soldCount || 0,
      availableCount: (r.availablePlayerIds || []).length,
      onlineCount: roomOnlineCounts.get(r.roomCode) || 0,
      updatedAt: r.updatedAt,
    })),
    stats: {
      totalRooms,
      activeRooms: liveCount,
      totalPlayersSold,
      totalBidsPlaced,
    },
  };
};

const claimTeam = (roomCode, { teamId, userId, userName }) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    if (!userId) throw createServiceError("Sign in before claiming a franchise", 401);
    if (room.status !== "WAITING") {
      throw createServiceError("Franchises can only be claimed before the auction starts", 409);
    }

    const target = room.roomTeams.find((t) => String(t.teamId) === String(teamId));
    if (!target) throw createServiceError("Franchise not found in room", 404);

    if (target.ownerUserId && !target.isBot && target.ownerUserId !== userId) {
      throw createServiceError(
        `${target.shortName} is already claimed by ${target.ownerName}`,
        409
      );
    }

    // Release any team previously held by this user in the same room
    for (const t of room.roomTeams) {
      if (t.ownerUserId === userId && !t.isBot && String(t.teamId) !== String(teamId)) {
        t.ownerUserId = null;
        t.ownerName = null;
      }
    }

    target.ownerUserId = userId;
    target.ownerName = userName || "Manager";
    target.isBot = false;

    await room.save();
    return emitRoomState(room);
  });

const fillEmptyTeamsWithBots = (roomCode) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    if (room.status !== "WAITING") {
      throw createServiceError("AI teams can only be assigned before the auction starts", 409);
    }

    for (const t of room.roomTeams) {
      if (!t.ownerUserId) {
        t.ownerUserId = `bot_${t.shortName}`;
        t.ownerName = `${t.shortName} Bot`;
        t.isBot = true;
      }
    }
    room.aiAutoBidEnabled = true;
    await room.save();
    return emitRoomState(room);
  });

const bringNextPlayerInternal = async (room, { playerId = null, role = null } = {}) => {
  if (room.currentPlayer) {
    throw createServiceError("Resolve the current player before bringing the next", 400);
  }
  if ((room.availablePlayerIds || []).length === 0) {
    room.status = "COMPLETED";
    await room.save();
    throw createServiceError("No available players remaining in this room", 400);
  }

  let chosenPlayer = null;
  if (playerId) {
    const existsInPool = room.availablePlayerIds.some(
      (id) => String(id) === String(playerId)
    );
    if (!existsInPool) {
      throw createServiceError("Selected player is not in the available pool", 400);
    }
    chosenPlayer = await Player.findById(playerId);
  } else {
    const filter = { _id: { $in: room.availablePlayerIds } };
    if (role) filter.role = role;
    chosenPlayer = await Player.findOne(filter).sort({
      setNumber: 1,
      basePrice: -1,
      name: 1,
    });
  }

  if (!chosenPlayer) {
    throw createServiceError("No matching available player found", 404);
  }

  room.availablePlayerIds = room.availablePlayerIds.filter(
    (id) => String(id) !== String(chosenPlayer._id)
  );
  room.currentPlayer = toPlayerSnapshot(chosenPlayer);
  room.currentBid = roundCr(chosenPlayer.basePrice);
  room.highestBidderTeamId = null;
  room.highestBidderShortName = null;
  room.bidCount = 0;
  room.bidHistory = [];
  room.passedTeamIds = [];
  room.remainingTimeOnPause = null;
  room.status = "LIVE";
  room.timerEndsAt = new Date(Date.now() + room.timerDuration * 1000);
  await room.save();

  const payload = emitRoomState(room, "player-on-block");
  scheduleRoomAIBid(room);
  return payload;
};

const startRoomAuction = (roomCode) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);

    if (room.currentPlayer) {
      room.status = "LIVE";
      if (!room.timerEndsAt) {
        room.timerEndsAt = new Date(Date.now() + room.timerDuration * 1000);
      }
      await room.save();
      const payload = emitRoomState(room);
      scheduleRoomAIBid(room);
      return payload;
    }

    return bringNextPlayerInternal(room);
  });

const bringNextPlayer = (roomCode, opts = {}) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    return bringNextPlayerInternal(room, opts);
  });

const placeRoomBidInternal = async (
  room,
  { teamId, amount, bidderName = "Manager", userId = null, isAI = false }
) => {
  if (room.status !== "LIVE" || !room.currentPlayer) {
    throw createServiceError("Auction lot is not currently live", 400);
  }

  const team = room.roomTeams.find((t) => String(t.teamId) === String(teamId));
  if (!team) throw createServiceError("Franchise not found in room", 404);
  if (!isAI && getOwnedRoomTeam(room, userId) !== team) {
    throw createServiceError("You can only bid for the franchise you claimed", 403);
  }

  if (String(room.highestBidderTeamId) === String(team.teamId)) {
    throw createServiceError("Your franchise already holds the highest bid", 400);
  }

  if ((team.squad || []).length >= room.maxSquadSize) {
    throw createServiceError(`Squad limit (${room.maxSquadSize}) reached`, 400);
  }

  if (room.currentPlayer.isOverseas) {
    const osCount = (team.squad || []).filter((p) => p.isOverseas).length;
    if (osCount >= room.maxOverseas) {
      throw createServiceError(`Overseas limit (${room.maxOverseas}) reached`, 400);
    }
  }

  const minNext = getMinimumNextBid(room);
  const bidAmount = amount !== undefined && amount !== null ? roundCr(amount) : minNext;
  if (!Number.isFinite(bidAmount) || bidAmount < minNext) {
    throw createServiceError(`Minimum bid is ₹${minNext.toFixed(2)} Cr`, 400);
  }

  if (team.remainingPurse < bidAmount) {
    throw createServiceError(
      `Insufficient purse (₹${team.remainingPurse.toFixed(2)} Cr left)`,
      400
    );
  }

  room.currentBid = bidAmount;
  room.highestBidderTeamId = String(team.teamId);
  room.highestBidderShortName = team.shortName;
  room.bidCount += 1;
  room.passedTeamIds = (room.passedTeamIds || []).filter(
    (id) => id !== String(team.teamId)
  );

  room.bidHistory.unshift({
    teamId: String(team.teamId),
    teamName: team.name,
    teamShortName: team.shortName,
    teamColor: team.primaryColor,
    amount: bidAmount,
    bidderName,
    isAI,
    timestamp: new Date(),
  });
  if (room.bidHistory.length > 40) {
    room.bidHistory = room.bidHistory.slice(0, 40);
  }

  const minEnds = Date.now() + room.resetTimerOnBid * 1000;
  const curEnds = room.timerEndsAt ? new Date(room.timerEndsAt).getTime() : 0;
  if (curEnds < minEnds) {
    room.timerEndsAt = new Date(minEnds);
  }

  await room.save();
  const payload = emitRoomState(room, "bid-placed");
  scheduleRoomAIBid(room);
  return payload;
};

const placeBid = (roomCode, bidArgs) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    return placeRoomBidInternal(room, bidArgs);
  });

const finalizeCurrentLotInternal = async (room, forcedStatus = null, autoAdvance = false) => {
  clearRoomAITimer(room.roomCode);
  if (!room.currentPlayer) {
    throw createServiceError("No player currently on the block", 400);
  }

  const player = room.currentPlayer.toObject
    ? room.currentPlayer.toObject()
    : { ...room.currentPlayer };
  let hammerResult;

  if (room.highestBidderTeamId && forcedStatus !== "UNSOLD") {
    const winningTeam = room.roomTeams.find(
      (t) => String(t.teamId) === String(room.highestBidderTeamId)
    );
    if (!winningTeam) throw createServiceError("Winning team not found", 404);

    const finalPrice = roundCr(room.currentBid);
    winningTeam.squad.push({
      ...player,
      soldPrice: finalPrice,
    });
    winningTeam.remainingPurse = roundCr(
      Math.max(0, winningTeam.remainingPurse - finalPrice)
    );
    room.soldCount = (room.soldCount || 0) + 1;

    room.lastUndoSnapshot = {
      type: "SOLD",
      player,
      teamId: String(winningTeam.teamId),
      price: finalPrice,
    };

    hammerResult = {
      playerId: player.playerId,
      playerName: player.name,
      playerRole: player.role,
      playerCountry: player.country,
      status: "SOLD",
      teamId: String(winningTeam.teamId),
      teamName: winningTeam.name,
      teamShortName: winningTeam.shortName,
      teamColor: winningTeam.primaryColor,
      price: finalPrice,
      timestamp: new Date(),
    };
  } else {
    room.unsoldPlayerIds.push(player.playerId);
    room.lastUndoSnapshot = {
      type: "UNSOLD",
      player,
      teamId: null,
      price: 0,
    };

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

  room.currentPlayer = null;
  room.currentBid = 0;
  room.highestBidderTeamId = null;
  room.highestBidderShortName = null;
  room.bidHistory = [];
  room.passedTeamIds = [];
  room.timerEndsAt = null;
  room.remainingTimeOnPause = null;
  room.lastHammerResult = hammerResult;

  // Check if room is complete (all squads full or no available players left)
  const allFull = room.roomTeams.every(
    (t) => (t.squad || []).length >= room.maxSquadSize
  );
  if (allFull || room.availablePlayerIds.length === 0) {
    room.status = "COMPLETED";
    room.scoutReport = generateScoutReport(room);
  } else {
    room.status = "WAITING";
  }

  await room.save();
  const payload = emitRoomState(room, "player-hammer");
  if (ioInstance) {
    ioInstance.to(`room:${room.roomCode}`).emit("hammer-banner", {
      hammerResult,
      roomState: payload,
    });
  }

  if (autoAdvance && room.status === "WAITING") {
    return bringNextPlayerInternal(room);
  }

  return { hammerResult, roomState: payload };
};

const hammerCurrentPlayer = (roomCode, { forcedStatus = null, autoAdvance = false } = {}) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    return finalizeCurrentLotInternal(room, forcedStatus, autoAdvance);
  });

const passCurrentLot = (roomCode, { teamId, userId }) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    if (room.status !== "LIVE" || !room.currentPlayer) {
      throw createServiceError("No live player to pass", 400);
    }

    const tId = String(teamId);
    const team = room.roomTeams.find((t) => String(t.teamId) === tId);
    if (!team || getOwnedRoomTeam(room, userId) !== team) {
      throw createServiceError("You can only pass for the franchise you claimed", 403);
    }
    if (String(room.highestBidderTeamId) === tId) {
      throw createServiceError("Highest bidder cannot pass their own bid", 400);
    }

    if (!room.passedTeamIds.includes(tId)) {
      room.passedTeamIds.push(tId);
    }

    const humanTeams = room.roomTeams.filter(
      (t) => t.ownerUserId && !t.isBot && String(t.teamId) !== String(room.highestBidderTeamId)
    );
    const allHumansPassed =
      humanTeams.length > 0 &&
      humanTeams.every((t) => room.passedTeamIds.includes(String(t.teamId)));

    if (allHumansPassed) {
      // If AI bots are enabled and nobody bid yet, let bots settle quickly OR settle directly
      if (room.aiAutoBidEnabled && !room.highestBidderTeamId) {
        await runFastForwardBotsOnLot(room);
      }
      return finalizeCurrentLotInternal(room, null, room.playType === "solo");
    }

    await room.save();
    return emitRoomState(room);
  });

const runFastForwardBotsOnLot = async (room) => {
  const player = room.currentPlayer;
  if (!player) return;

  // Simulate realistic bot bidding war rounds instantaneously
  let safety = 0;
  while (safety < 18) {
    safety += 1;
    const nextBid = getMinimumNextBid(room);
    const eligible = room.roomTeams.filter((team) => {
      if (!team.isBot && team.ownerUserId) return false;
      if (String(room.highestBidderTeamId) === String(team.teamId)) return false;
      if (team.remainingPurse < nextBid) return false;
      if ((team.squad || []).length >= room.maxSquadSize) return false;
      if (player.isOverseas) {
        const os = (team.squad || []).filter((p) => p.isOverseas).length;
        if (os >= room.maxOverseas) return false;
      }
      return nextBid <= getBotValuation(room.roomCode, player, team);
    });
    if (eligible.length === 0) break;
    const chosen = eligible[Math.floor(Math.random() * eligible.length)];
    room.currentBid = nextBid;
    room.highestBidderTeamId = String(chosen.teamId);
    room.highestBidderShortName = chosen.shortName;
    room.bidCount += 1;
    room.bidHistory.unshift({
      teamId: String(chosen.teamId),
      teamName: chosen.name,
      teamShortName: chosen.shortName,
      teamColor: chosen.primaryColor,
      amount: nextBid,
      bidderName: `${chosen.shortName} AI`,
      isAI: true,
      timestamp: new Date(),
    });
  }
};

const fastForwardCurrentLot = (roomCode) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    if (!room.currentPlayer) {
      const nextState = await bringNextPlayerInternal(room);
      return { hammerResult: null, roomState: nextState };
    }
    if (room.aiAutoBidEnabled) {
      await runFastForwardBotsOnLot(room);
    }
    const result = await finalizeCurrentLotInternal(room, null, true);
    return result?.roomState ? result : { hammerResult: null, roomState: result };
  });

const simulateRemainingLots = (roomCode, maxLots = 15) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);

    clearRoomAITimer(code);

    let processed = 0;
    while (processed < maxLots) {
      if (!room.currentPlayer) {
        if ((room.availablePlayerIds || []).length === 0) break;
        const nextP = await Player.findOne({
          _id: { $in: room.availablePlayerIds },
        }).sort({ setNumber: 1, basePrice: -1, name: 1 });
        if (!nextP) break;
        room.availablePlayerIds = room.availablePlayerIds.filter(
          (id) => String(id) !== String(nextP._id)
        );
        room.currentPlayer = toPlayerSnapshot(nextP);
        room.currentBid = roundCr(nextP.basePrice);
        room.highestBidderTeamId = null;
        room.highestBidderShortName = null;
      }

      await runFastForwardBotsOnLot(room);
      const player = room.currentPlayer.toObject
        ? room.currentPlayer.toObject()
        : { ...room.currentPlayer };
      if (room.highestBidderTeamId) {
        const winner = room.roomTeams.find(
          (t) => String(t.teamId) === String(room.highestBidderTeamId)
        );
        if (winner) {
          const price = roundCr(room.currentBid);
          winner.squad.push({ ...player, soldPrice: price });
          winner.remainingPurse = roundCr(Math.max(0, winner.remainingPurse - price));
          room.soldCount += 1;
        }
      } else {
        room.unsoldPlayerIds.push(player.playerId);
      }

      room.currentPlayer = null;
      room.currentBid = 0;
      room.highestBidderTeamId = null;
      room.highestBidderShortName = null;
      room.bidHistory = [];
      processed += 1;

      const allFull = room.roomTeams.every(
        (t) => (t.squad || []).length >= room.maxSquadSize
      );
      if (allFull) break;
    }

    const allFull = room.roomTeams.every(
      (t) => (t.squad || []).length >= room.maxSquadSize
    );
    if (allFull || room.availablePlayerIds.length === 0) {
      room.status = "COMPLETED";
      room.scoutReport = generateScoutReport(room);
    } else {
      room.status = "WAITING";
    }
    room.timerEndsAt = null;
    await room.save();

    return emitRoomState(room);
  });

const finishAuctionEarly = (roomCode) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    clearRoomAITimer(code);

    if (room.currentPlayer) {
      await finalizeCurrentLotInternal(room, null, false);
    }
    room.status = "COMPLETED";
    room.timerEndsAt = null;
    room.scoutReport = generateScoutReport(room);
    await room.save();
    return emitRoomState(room);
  });

const pauseRoomAuction = (roomCode) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    clearRoomAITimer(code);
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    if (room.status !== "LIVE") throw createServiceError("Auction is not live", 400);

    room.remainingTimeOnPause = room.timerEndsAt
      ? Math.max(1, Math.ceil((new Date(room.timerEndsAt).getTime() - Date.now()) / 1000))
      : room.timerDuration;
    room.status = "PAUSED";
    room.timerEndsAt = null;
    await room.save();
    return emitRoomState(room);
  });

const resumeRoomAuction = (roomCode) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    if (room.status !== "PAUSED") throw createServiceError("Auction is not paused", 400);

    const sec = room.remainingTimeOnPause || room.timerDuration;
    room.status = "LIVE";
    room.timerEndsAt = new Date(Date.now() + sec * 1000);
    room.remainingTimeOnPause = null;
    await room.save();
    const payload = emitRoomState(room);
    scheduleRoomAIBid(room);
    return payload;
  });

const updateRoomSettings = (roomCode, { timerDuration, aiAutoBidEnabled }) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);

    if (timerDuration !== undefined) {
      room.timerDuration = Math.max(5, Math.min(120, Number(timerDuration) || 20));
    }
    if (aiAutoBidEnabled !== undefined) {
      room.aiAutoBidEnabled = Boolean(aiAutoBidEnabled);
    }
    await room.save();
    const payload = emitRoomState(room);
    if (room.aiAutoBidEnabled && room.status === "LIVE" && room.currentPlayer) {
      scheduleRoomAIBid(room);
    } else if (!room.aiAutoBidEnabled) {
      clearRoomAITimer(code);
    }
    return payload;
  });

const requeueRoomUnsold = (roomCode) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);

    const count = (room.unsoldPlayerIds || []).length;
    if (count > 0) {
      room.availablePlayerIds.push(...room.unsoldPlayerIds);
      room.unsoldPlayerIds = [];
      room.roundNumber += 1;
      if (room.status === "COMPLETED") room.status = "WAITING";
      await room.save();
    }
    return { requeuedCount: count, roomState: emitRoomState(room) };
  });

const undoRoomLastHammer = (roomCode) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);
    if (!room.lastUndoSnapshot) throw createServiceError("Nothing to undo", 400);
    if (room.currentPlayer) {
      throw createServiceError("Finish active player before undoing previous hammer", 400);
    }

    const snap = room.lastUndoSnapshot;
    if (snap.type === "SOLD" && snap.teamId) {
      const team = room.roomTeams.find((t) => String(t.teamId) === String(snap.teamId));
      if (team) {
        team.squad = team.squad.filter(
          (p) => String(p.playerId) !== String(snap.player.playerId)
        );
        team.remainingPurse = roundCr(
          Math.min(team.totalPurse, team.remainingPurse + snap.price)
        );
      }
      room.soldCount = Math.max(0, (room.soldCount || 1) - 1);
    } else if (snap.type === "UNSOLD") {
      room.unsoldPlayerIds = room.unsoldPlayerIds.filter(
        (id) => String(id) !== String(snap.player.playerId)
      );
    }

    room.availablePlayerIds.unshift(snap.player.playerId);
    room.lastUndoSnapshot = null;
    room.lastHammerResult = null;
    room.status = "WAITING";
    await room.save();
    return emitRoomState(room);
  });

const generateRoomScoutRatings = (roomCode) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);

    room.scoutReport = generateScoutReport(room);
    await room.save();
    return emitRoomState(room);
  });

const tradePlayersBetweenTeams = (
  roomCode,
  { fromTeamId, toTeamId, fromPlayerId, toPlayerId = null }
) =>
  withRoomLock(roomCode, async () => {
    const code = String(roomCode).toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode: code });
    if (!room) throw createServiceError("Room not found", 404);

    const teamA = room.roomTeams.find((t) => String(t.teamId) === String(fromTeamId));
    const teamB = room.roomTeams.find((t) => String(t.teamId) === String(toTeamId));
    if (!teamA || !teamB || String(teamA.teamId) === String(teamB.teamId)) {
      throw createServiceError("Select two different franchises to trade", 400);
    }

    const playerA = teamA.squad.find((p) => String(p.playerId) === String(fromPlayerId));
    if (!playerA) throw createServiceError("Player not found in source franchise", 404);

    const playerB = toPlayerId
      ? teamB.squad.find((p) => String(p.playerId) === String(toPlayerId))
      : null;

    if (toPlayerId && !playerB) {
      throw createServiceError("Swap player not found in target franchise", 404);
    }

    const priceA = playerA.soldPrice || playerA.basePrice;
    const priceB = playerB ? playerB.soldPrice || playerB.basePrice : 0;

    // Purse check: Team B pays priceA and receives priceB; Team A pays priceB and receives priceA
    const nextPurseB = roundCr(teamB.remainingPurse + priceB - priceA);
    const nextPurseA = roundCr(teamA.remainingPurse + priceA - priceB);

    if (nextPurseB < 0) {
      throw createServiceError(
        `${teamB.shortName} lacks purse for this trade (needs ₹${Math.abs(nextPurseB).toFixed(2)} Cr more)`,
        400
      );
    }
    if (nextPurseA < 0) {
      throw createServiceError(
        `${teamA.shortName} lacks purse for this trade`,
        400
      );
    }

    // Remove & swap
    teamA.squad = teamA.squad.filter((p) => String(p.playerId) !== String(fromPlayerId));
    if (playerB) {
      teamB.squad = teamB.squad.filter((p) => String(p.playerId) !== String(toPlayerId));
      teamA.squad.push(playerB);
    }
    teamB.squad.push(playerA);

    teamA.remainingPurse = nextPurseA;
    teamB.remainingPurse = nextPurseB;

    if (room.scoutReport) {
      room.scoutReport = generateScoutReport(room);
    }

    await room.save();
    return emitRoomState(room);
  });

const setRoomOnlineCount = (roomCode, count) => {
  const code = String(roomCode).toUpperCase().trim();
  roomOnlineCounts.set(code, count);
};

const initRoomEngine = (io) => {
  ioInstance = io;
  if (roomTimerInterval) clearInterval(roomTimerInterval);

  roomTimerInterval = setInterval(async () => {
    try {
      const liveRooms = await AuctionRoom.find({
        status: "LIVE",
        timerEndsAt: { $ne: null },
      });

      for (const room of liveRooms) {
        if (!room.currentPlayer) continue;
        const msLeft = new Date(room.timerEndsAt).getTime() - Date.now();
        const secondsRemaining = Math.max(0, Math.ceil(msLeft / 1000));

        if (ioInstance) {
          ioInstance.to(`room:${room.roomCode}`).emit("room-timer-tick", {
            roomCode: room.roomCode,
            secondsRemaining,
          });
        }

        if (msLeft <= 0) {
          withRoomLock(room.roomCode, async () => {
            const fresh = await AuctionRoom.findOne({ roomCode: room.roomCode });
            if (
              fresh &&
              fresh.status === "LIVE" &&
              fresh.currentPlayer &&
              fresh.timerEndsAt &&
              new Date(fresh.timerEndsAt).getTime() <= Date.now()
            ) {
              await finalizeCurrentLotInternal(fresh, null, fresh.playType === "solo");
            }
          }).catch(() => {});
        }
      }
    } catch (err) {
      console.error("Room timer tick error:", err.message);
    }
  }, 1000);
};

module.exports = {
  MODE_CONFIG,
  initRoomEngine,
  createRoom,
  adoptLegacyRoom,
  getRoom,
  getPublicRoomsAndStats,
  claimTeam,
  fillEmptyTeamsWithBots,
  startRoomAuction,
  bringNextPlayer,
  placeBid,
  hammerCurrentPlayer,
  passCurrentLot,
  fastForwardCurrentLot,
  simulateRemainingLots,
  finishAuctionEarly,
  pauseRoomAuction,
  resumeRoomAuction,
  updateRoomSettings,
  requeueRoomUnsold,
  undoRoomLastHammer,
  generateRoomScoutRatings,
  tradePlayersBetweenTeams,
  setRoomOnlineCount,
  serializeRoom,
};
