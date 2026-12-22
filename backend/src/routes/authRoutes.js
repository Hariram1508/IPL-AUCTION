const express = require("express");
const router = express.Router();
const {
  register,
  login,
  quickJoin,
  getMe,
  selectTeam,
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");

router.post("/register", register);
router.post("/login", login);
router.post("/quick-join", quickJoin);
router.get("/me", protect, getMe);
router.patch("/select-team", protect, selectTeam);

module.exports = router;
