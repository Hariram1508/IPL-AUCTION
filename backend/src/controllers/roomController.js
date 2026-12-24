const roomService = require("../services/roomService");

const getActorId = (req) => {
  if (req.user?._id) return String(req.user._id);
  const clientId = req.headers["x-client-id"] || req.body?.clientId;
  return clientId ? String(clientId) : `guest_${req.ip}`;
};

const getActorName = (req) => {
  if (req.user?.name) return req.user.name;
  return req.body?.userName || req.body?.hostName || "Guest Manager";
};

const createRoom = async (req, res, next) => {
  try {
    const {
      mode = "mega",
      playType = "multiplayer",
      isPublic = true,
      title = "",
      teamId = null,
      timerDuration = 20,
      autoFillBots = false,
      autoStart = false,
    } = req.body || {};

    const roomState = await roomService.createRoom({
      mode,
      playType,
      isPublic,
      title,
      hostUserId: getActorId(req),
      hostName: getActorName(req),
      teamId,
      timerDuration,
      autoFillBots,
      autoStart,
    });

    res.status(201).json({
      success: true,
      roomState,
    });
  } catch (error) {
    next(error);
  }
};

const getPublicDirectory = async (req, res, next) => {
  try {
    const directory = await roomService.getPublicRoomsAndStats();
    res.status(200).json({
      success: true,
      ...directory,
    });
  } catch (error) {
    next(error);
  }
};

const getRoom = async (req, res, next) => {
  try {
    const roomState = await roomService.getRoom(req.params.roomCode);
    res.status(200).json({
      success: true,
      roomState,
    });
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
    const roomState = await roomService.claimTeam(req.params.roomCode, {
      teamId,
      userId: getActorId(req),
      userName: getActorName(req),
    });
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const fillBots = async (req, res, next) => {
  try {
    const roomState = await roomService.fillEmptyTeamsWithBots(req.params.roomCode);
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const startRoom = async (req, res, next) => {
  try {
    const roomState = await roomService.startRoomAuction(req.params.roomCode);
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const bringNextPlayer = async (req, res, next) => {
  try {
    const roomState = await roomService.bringNextPlayer(
      req.params.roomCode,
      req.body || {}
    );
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const placeBid = async (req, res, next) => {
  try {
    const { teamId, amount } = req.body || {};
    if (!teamId) {
      return res.status(400).json({ success: false, message: "teamId is required" });
    }
    const roomState = await roomService.placeBid(req.params.roomCode, {
      teamId,
      amount,
      bidderName: getActorName(req),
      isAI: false,
    });
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const hammerLot = async (req, res, next) => {
  try {
    const result = await roomService.hammerCurrentPlayer(
      req.params.roomCode,
      req.body || {}
    );
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

const passLot = async (req, res, next) => {
  try {
    const { teamId } = req.body || {};
    if (!teamId) {
      return res.status(400).json({ success: false, message: "teamId is required" });
    }
    const roomState = await roomService.passCurrentLot(req.params.roomCode, {
      teamId,
    });
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const fastForwardLot = async (req, res, next) => {
  try {
    const result = await roomService.fastForwardCurrentLot(req.params.roomCode);
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

const simulateRemaining = async (req, res, next) => {
  try {
    const maxLots = Math.min(35, Number(req.body?.maxLots) || 15);
    const roomState = await roomService.simulateRemainingLots(
      req.params.roomCode,
      maxLots
    );
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const finishEarly = async (req, res, next) => {
  try {
    const roomState = await roomService.finishAuctionEarly(req.params.roomCode);
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const pauseRoom = async (req, res, next) => {
  try {
    const roomState = await roomService.pauseRoomAuction(req.params.roomCode);
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const resumeRoom = async (req, res, next) => {
  try {
    const roomState = await roomService.resumeRoomAuction(req.params.roomCode);
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const roomState = await roomService.updateRoomSettings(
      req.params.roomCode,
      req.body || {}
    );
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const requeueUnsold = async (req, res, next) => {
  try {
    const result = await roomService.requeueRoomUnsold(req.params.roomCode);
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

const undoHammer = async (req, res, next) => {
  try {
    const roomState = await roomService.undoRoomLastHammer(req.params.roomCode);
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const generateScout = async (req, res, next) => {
  try {
    const roomState = await roomService.generateRoomScoutRatings(req.params.roomCode);
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

const tradePlayers = async (req, res, next) => {
  try {
    const roomState = await roomService.tradePlayersBetweenTeams(
      req.params.roomCode,
      req.body || {}
    );
    res.status(200).json({ success: true, roomState });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createRoom,
  getPublicDirectory,
  getRoom,
  claimTeam,
  fillBots,
  startRoom,
  bringNextPlayer,
  placeBid,
  hammerLot,
  passLot,
  fastForwardLot,
  simulateRemaining,
  finishEarly,
  pauseRoom,
  resumeRoom,
  updateSettings,
  requeueUnsold,
  undoHammer,
  generateScout,
  tradePlayers,
};
