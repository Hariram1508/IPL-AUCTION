const express = require("express");
const router = express.Router();
const {
  optionalAuth,
  protect,
  requireRole,
} = require("../middleware/authMiddleware");
const {
  requireOwnedRoomTeam,
  requireRoomHost,
} = require("../middleware/roomAccessMiddleware");
const roomController = require("../controllers/roomController");

router.use(optionalAuth);

router.get("/public", roomController.getPublicDirectory);
router.post(
  "/",
  protect,
  requireRole("TEAM_OWNER", "AUCTIONEER"),
  roomController.createRoom
);
router.post(
  "/:roomCode/adopt",
  protect,
  requireRole("AUCTIONEER"),
  roomController.adoptLegacyRoom
);
router.get("/:roomCode", roomController.getRoom);
router.post(
  "/:roomCode/join",
  protect,
  requireRole("TEAM_OWNER"),
  roomController.claimTeam
);
router.post("/:roomCode/fill-bots", protect, requireRoomHost, roomController.fillBots);
router.post("/:roomCode/start", protect, requireRoomHost, roomController.startRoom);
router.post("/:roomCode/next", protect, requireRoomHost, roomController.bringNextPlayer);
router.post(
  "/:roomCode/bid",
  protect,
  requireRole("TEAM_OWNER"),
  requireOwnedRoomTeam,
  roomController.placeBid
);
router.post("/:roomCode/hammer", protect, requireRoomHost, roomController.hammerLot);
router.post(
  "/:roomCode/pass",
  protect,
  requireRole("TEAM_OWNER"),
  requireOwnedRoomTeam,
  roomController.passLot
);
router.post(
  "/:roomCode/fast-forward",
  protect,
  requireRoomHost,
  roomController.fastForwardLot
);
router.post("/:roomCode/simulate", protect, requireRoomHost, roomController.simulateRemaining);
router.post("/:roomCode/finish", protect, requireRoomHost, roomController.finishEarly);
router.post("/:roomCode/pause", protect, requireRoomHost, roomController.pauseRoom);
router.post("/:roomCode/resume", protect, requireRoomHost, roomController.resumeRoom);
router.patch("/:roomCode/settings", protect, requireRoomHost, roomController.updateSettings);
router.post(
  "/:roomCode/requeue-unsold",
  protect,
  requireRoomHost,
  roomController.requeueUnsold
);
router.post("/:roomCode/undo", protect, requireRoomHost, roomController.undoHammer);
router.post("/:roomCode/scout", roomController.generateScout);
router.post("/:roomCode/trade", protect, requireRoomHost, roomController.tradePlayers);

module.exports = router;
