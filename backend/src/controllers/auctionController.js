const roomService = require("../services/roomService");

const MAIN_ROOM = "MAIN";

const getAuctionState = async (req, res, next) => {
  try {
    const code = (req.query.room || MAIN_ROOM).toUpperCase();
    const doc = await roomService.getRoomOrThrow(code);
    const auctionState = roomService.serializeRoom(doc);
    res.status(200).json({ success: true, auctionState });
  } catch (error) {
    next(error);
  }
};

const bringNextPlayer = async (req, res, next) => {
  try {
    const auctionState = await roomService.bringNextPlayer(MAIN_ROOM, req.body || {});
    res.status(200).json({
      success: true,
      message: "Player brought to auction podium",
      auctionState,
    });
  } catch (error) {
    next(error);
  }
};

const placeBid = async (req, res, next) => {
  try {
    const { amount, teamId: bodyTeamId } = req.body || {};
    let teamId = null;
    if (req.user.role === "TEAM_OWNER") {
      teamId = req.user.team?._id || req.user.team;
      if (!teamId) {
        return res.status(400).json({
          success: false,
          message: "Please select a franchise before placing bids",
        });
      }
    } else if (req.user.role === "AUCTIONEER" && bodyTeamId) {
      teamId = bodyTeamId;
    } else {
      return res.status(403).json({
        success: false,
        message: "Only Team Owners (or Auctioneer on behalf of a team) can place bids",
      });
    }

    const auctionState = await roomService.placeBid(MAIN_ROOM, {
      teamId,
      amount,
      bidderName: req.user.name,
      isAI: false,
    });
    res.status(200).json({ success: true, auctionState });
  } catch (error) {
    next(error);
  }
};

const hammerCurrentPlayer = async (req, res, next) => {
  try {
    const result = await roomService.hammerCurrentPlayer(
      MAIN_ROOM,
      req.body?.forcedStatus || null
    );
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

const pauseAuction = async (req, res, next) => {
  try {
    const auctionState = await roomService.pauseAuction(MAIN_ROOM);
    res.status(200).json({ success: true, auctionState });
  } catch (error) {
    next(error);
  }
};

const resumeAuction = async (req, res, next) => {
  try {
    const auctionState = await roomService.resumeAuction(MAIN_ROOM);
    res.status(200).json({ success: true, auctionState });
  } catch (error) {
    next(error);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const auctionState = await roomService.updateSettings(MAIN_ROOM, req.body || {});
    res.status(200).json({ success: true, auctionState });
  } catch (error) {
    next(error);
  }
};

const requeueUnsold = async (req, res, next) => {
  try {
    const result = await roomService.requeueUnsoldPlayers(MAIN_ROOM);
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

const undoLastHammer = async (req, res, next) => {
  try {
    const auctionState = await roomService.undoLastHammer(MAIN_ROOM);
    res.status(200).json({
      success: true,
      message: "Last hammer action undone",
      auctionState,
    });
  } catch (error) {
    next(error);
  }
};

const resetAuction = async (req, res, next) => {
  try {
    const auctionState = await roomService.resetRoom(MAIN_ROOM);
    res.status(200).json({
      success: true,
      message: "Auction reset completely",
      auctionState,
    });
  } catch (error) {
    next(error);
  }
};

const getBidHistory = async (req, res, next) => {
  try {
    const code = (req.query.room || MAIN_ROOM).toUpperCase();
    const doc = await roomService.getRoomOrThrow(code);
    res.status(200).json({
      success: true,
      count: doc.bidHistory.length,
      logs: doc.bidHistory,
    });
  } catch (error) {
    next(error);
  }
};

const getAnalytics = async (req, res, next) => {
  try {
    const code = (req.query.room || MAIN_ROOM).toUpperCase();
    const analytics = await roomService.getRoomAnalytics(code);
    res.status(200).json({ success: true, analytics });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAuctionState,
  bringNextPlayer,
  placeBid,
  hammerCurrentPlayer,
  pauseAuction,
  resumeAuction,
  updateSettings,
  requeueUnsold,
  undoLastHammer,
  resetAuction,
  getBidHistory,
  getAnalytics,
};
