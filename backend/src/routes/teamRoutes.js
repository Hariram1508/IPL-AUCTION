const express = require("express");
const router = express.Router();
const {
  getAllTeams,
  getTeamById,
  updateTeam,
} = require("../controllers/teamController");
const { protect, requireRole } = require("../middleware/authMiddleware");

router.get("/", getAllTeams);
router.get("/:id", getTeamById);
router.patch("/:id", protect, requireRole("AUCTIONEER"), updateTeam);

module.exports = router;
