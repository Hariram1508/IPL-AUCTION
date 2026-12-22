const express = require("express");
const router = express.Router();
const {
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
} = require("../controllers/auctionController");
const { protect, requireRole } = require("../middleware/authMiddleware");

router.get("/state", getAuctionState);
router.get("/history", getBidHistory);
router.get("/analytics", getAnalytics);

router.post("/bid", protect, placeBid);

router.post("/next", protect, requireRole("AUCTIONEER"), bringNextPlayer);
router.post("/hammer", protect, requireRole("AUCTIONEER"), hammerCurrentPlayer);
router.post("/pause", protect, requireRole("AUCTIONEER"), pauseAuction);
router.post("/resume", protect, requireRole("AUCTIONEER"), resumeAuction);
router.patch("/settings", protect, requireRole("AUCTIONEER"), updateSettings);
router.post("/requeue-unsold", protect, requireRole("AUCTIONEER"), requeueUnsold);
router.post("/undo", protect, requireRole("AUCTIONEER"), undoLastHammer);
router.post("/reset", protect, requireRole("AUCTIONEER"), resetAuction);

module.exports = router;
