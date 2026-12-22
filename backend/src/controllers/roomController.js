const roomService = require("../services/roomService");

const assertHostOrAuctioneer = async (req, roomCode) => {
  if (req.user.role === "AUCTIONEER") return;
  const room = await roomService.getRoomOrThrow(roomCode);
  if (room.hostUserId && room.hostUserId === String(req.user._id)) return;
  if (room.mode === "SOLO") {
    const claimed = (room.teams || []).some(
      (t) => t.claimedByUserId === String(req.user._id)
    );
    if (claimed) return;
  }
  const err = new Error("Only the Room Host or Auctioneer can perform this action");
  err.statusCode = 403;
  throw err;
};

const resolveTeamIdForUser = (req, room, bodyTeamId) => {
  if (req.user.role === "AUCTIONEER" && bodyTeamId) {
    return String(bodyTeamId);
  }
  // Prefer claimed team in this specific room first
  const claimedInRoom = (room.teams || []).find(
    (t) => t.claimedByUserId === String(req.user._id)
  );
  if (claimedInRoom) return claimedInRoom.teamId;
  if (req.user.team) return String(req.user.team._id || req.user.team);
  return null;
};

const listRooms = async (req, res, next) => {
  try {
    const rooms = await roomService.listPublicRooms();
    res.status(200).json({ success: true, count: rooms.length, rooms });
  } catch (error) {
    next(error);
  }
};

const createRoom = async (req, res, next) => {
  try {
    const {
      roomName,
      mode = "MULTIPLAYER",
      format = "MEGA",
      isPublic = true,
      timerDuration = 15,
      aiAutoBidEnabled,
      autoAdvance = true,
      selectedTeamId = null,
    } = req.body || {};

    const room = await roomService.createRoom({
      roomName,
      mode,
      format,
      isPublic,
      timerDuration,
      aiAutoBidEnabled,
      autoAdvance,
      hostUserId: req.user?._id ? String(req.user._id) : null,
      hostName: req.user?.name || "Host",
      selectedTeamId: selectedTeamId || req.user?.team?._id || null,
    });

    res.status(201).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const getRoom = async (req, res, next) => {
  try {
    const doc = await roomService.getRoomOrThrow(req.params.code);
    const room = roomService.serializeRoom(doc);
    res.status(200).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const claimTeam = async (req, res, next) => {
  try {
    const { teamId } = req.body || {};
    if (!teamId) {
      return res.status(400).json({ success: false, message: "teamId is required" });
    }
    const room = await roomService.claimTeamInRoom(req.params.code, {
      teamId,
      userId: String(req.user._id),
      userName: req.user.name,
    });
    res.status(200).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const startAuction = async (req, res, next) => {
  try {
    await assertHostOrAuctioneer(req, req.params.code);
    const room = await roomService.startRoomAuction(req.params.code);
    res.status(200).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const nextPlayer = async (req, res, next) => {
  try {
    await assertHostOrAuctioneer(req, req.params.code);
    const room = await roomService.bringNextPlayer(req.params.code, req.body || {});
    res.status(200).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const bidInRoom = async (req, res, next) => {
  try {
    const doc = await roomService.getRoomOrThrow(req.params.code);
    const teamId = resolveTeamIdForUser(req, doc, req.body?.teamId);
    if (!teamId) {
      return res.status(400).json({
        success: false,
        message: "Claim a franchise in this room before bidding",
      });
    }
    const room = await roomService.placeBid(req.params.code, {
      teamId,
      amount: req.body?.amount,
      bidderName: req.user.name,
      isAI: false,
    });
    res.status(200).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const passLot = async (req, res, next) => {
  try {
    const doc = await roomService.getRoomOrThrow(req.params.code);
    const teamId = resolveTeamIdForUser(req, doc, req.body?.teamId);
    if (!teamId) {
      return res.status(400).json({
        success: false,
        message: "Claim a franchise in this room to pass a lot",
      });
    }
    const room = await roomService.passCurrentLot(req.params.code, { teamId });
    res.status(200).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const hammerInRoom = async (req, res, next) => {
  try {
    await assertHostOrAuctioneer(req, req.params.code);
    const result = await roomService.hammerCurrentPlayer(
      req.params.code,
      req.body?.forcedStatus || null
    );
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

const pauseInRoom = async (req, res, next) => {
  try {
    await assertHostOrAuctioneer(req, req.params.code);
    const room = await roomService.pauseAuction(req.params.code);
    res.status(200).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const resumeInRoom = async (req, res, next) => {
  try {
    await assertHostOrAuctioneer(req, req.params.code);
    const room = await roomService.resumeAuction(req.params.code);
    res.status(200).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const updateRoomSettings = async (req, res, next) => {
  try {
    await assertHostOrAuctioneer(req, req.params.code);
    const room = await roomService.updateSettings(req.params.code, req.body || {});
    res.status(200).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const requeueUnsold = async (req, res, next) => {
  try {
    await assertHostOrAuctioneer(req, req.params.code);
    const result = await roomService.requeueUnsoldPlayers(req.params.code);
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

const undoHammer = async (req, res, next) => {
  try {
    await assertHostOrAuctioneer(req, req.params.code);
    const room = await roomService.undoLastHammer(req.params.code);
    res.status(200).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const resetRoom = async (req, res, next) => {
  try {
    await assertHostOrAuctioneer(req, req.params.code);
    const room = await roomService.resetRoom(req.params.code);
    res.status(200).json({ success: true, room });
  } catch (error) {
    next(error);
  }
};

const getRoomAnalytics = async (req, res, next) => {
  try {
    const analytics = await roomService.getRoomAnalytics(req.params.code);
    res.status(200).json({ success: true, analytics });
  } catch (error) {
    next(error);
  }
};

const getRoomRatings = async (req, res, next) => {
  try {
    const ratings = await roomService.getRoomRatings(req.params.code);
    res.status(200).json({ success: true, ratings });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listRooms,
  createRoom,
  getRoom,
  claimTeam,
  startAuction,
  nextPlayer,
  bidInRoom,
  passLot,
  hammerInRoom,
  pauseInRoom,
  resumeInRoom,
  updateRoomSettings,
  requeueUnsold,
  undoHammer,
  resetRoom,
  getRoomAnalytics,
  getRoomRatings,
};
