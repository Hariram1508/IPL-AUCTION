const express = require("express");
const router = express.Router();
const { optionalAuth } = require("../middleware/authMiddleware");
const roomController = require("../controllers/roomController");

router.use(optionalAuth);

router.get("/public", roomController.getPublicDirectory);
router.post("/", roomController.createRoom);
router.get("/:roomCode", roomController.getRoom);
router.post("/:roomCode/join", roomController.claimTeam);
router.post("/:roomCode/fill-bots", roomController.fillBots);
router.post("/:roomCode/start", roomController.startRoom);
router.post("/:roomCode/next", roomController.bringNextPlayer);
router.post("/:roomCode/bid", roomController.placeBid);
router.post("/:roomCode/hammer", roomController.hammerLot);
router.post("/:roomCode/pass", roomController.passLot);
router.post("/:roomCode/fast-forward", roomController.fastForwardLot);
router.post("/:roomCode/simulate", roomController.simulateRemaining);
router.post("/:roomCode/finish", roomController.finishEarly);
router.post("/:roomCode/pause", roomController.pauseRoom);
router.post("/:roomCode/resume", roomController.resumeRoom);
router.patch("/:roomCode/settings", roomController.updateSettings);
router.post("/:roomCode/requeue-unsold", roomController.requeueUnsold);
router.post("/:roomCode/undo", roomController.undoHammer);
router.post("/:roomCode/scout", roomController.generateScout);
router.post("/:roomCode/trade", roomController.tradePlayers);

module.exports = router;
