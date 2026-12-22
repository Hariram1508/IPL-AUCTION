const express = require("express");
const router = express.Router();
const {
  getAllPlayers,
  getPlayerById,
  createPlayer,
  updatePlayer,
  deletePlayer,
} = require("../controllers/playerController");
const { protect, requireRole } = require("../middleware/authMiddleware");

router.get("/", getAllPlayers);
router.get("/:id", getPlayerById);
router.post("/", protect, requireRole("AUCTIONEER"), createPlayer);
router.put("/:id", protect, requireRole("AUCTIONEER"), updatePlayer);
router.delete("/:id", protect, requireRole("AUCTIONEER"), deletePlayer);

module.exports = router;
