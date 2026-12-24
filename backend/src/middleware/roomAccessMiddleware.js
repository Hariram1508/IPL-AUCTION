const AuctionRoom = require("../models/AuctionRoom");
const { getOwnedRoomTeam, isRoomHost } = require("../utils/authPolicy");

const findRoom = async (req, res, next) => {
  try {
    const roomCode = String(req.params.roomCode || "").toUpperCase().trim();
    const room = await AuctionRoom.findOne({ roomCode });
    if (!room) {
      return res.status(404).json({ success: false, message: "Room not found" });
    }
    req.auctionRoom = room;
    next();
  } catch (error) {
    next(error);
  }
};

const requireRoomHost = [
  findRoom,
  (req, res, next) => {
    if (!isRoomHost(req.auctionRoom, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Only this room's host can perform that action",
      });
    }
    next();
  },
];

const requireOwnedRoomTeam = [
  findRoom,
  (req, res, next) => {
    const team = getOwnedRoomTeam(req.auctionRoom, req.user._id);

    if (!team) {
      return res.status(403).json({
        success: false,
        message: "Claim a franchise in this room before bidding",
      });
    }

    if (req.body?.teamId && String(req.body.teamId) !== String(team.teamId)) {
      return res.status(403).json({
        success: false,
        message: "You can only act for the franchise you claimed",
      });
    }

    req.roomTeam = team;
    next();
  },
];

module.exports = {
  requireRoomHost,
  requireOwnedRoomTeam,
};
