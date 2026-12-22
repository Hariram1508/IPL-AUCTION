const express = require("express");
const router = express.Router();
const {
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
} = require("../controllers/roomController");
const { protect, optionalAuth } = require("../middleware/authMiddleware");

router.get("/", listRooms);
router.post("/", optionalAuth, createRoom);
router.get("/:code", getRoom);
router.get("/:code/analytics", getRoomAnalytics);
router.get("/:code/ratings", getRoomRatings);

router.post("/:code/claim-team", protect, claimTeam);
router.post("/:code/start", protect, startAuction);
router.post("/:code/next", protect, nextPlayer);
router.post("/:code/bid", protect, bidInRoom);
router.post("/:code/pass", protect, passLot);
router.post("/:code/hammer", protect, hammerInRoom);
router.post("/:code/pause", protect, pauseInRoom);
router.post("/:code/resume", protect, resumeInRoom);
router.patch("/:code/settings", protect, updateRoomSettings);
router.post("/:code/requeue-unsold", protect, requeueUnsold);
router.post("/:code/undo", protect, undoHammer);
router.post("/:code/reset", protect, resetRoom);

module.exports = router;
