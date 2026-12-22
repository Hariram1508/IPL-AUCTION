const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Team = require("../models/Team");
const { getJwtSecret } = require("../middleware/authMiddleware");

const signToken = (userId) => {
  return jwt.sign({ id: userId }, getJwtSecret(), { expiresIn: "7d" });
};

const formatUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  team: user.team || null,
  isDemoUser: Boolean(user.isDemoUser),
});

const register = async (req, res, next) => {
  try {
    const { name, email, password, role = "SPECTATOR", teamId = null } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and password are required",
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    const allowedRoles = ["AUCTIONEER", "TEAM_OWNER", "SPECTATOR"];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role specified",
      });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    let validTeam = null;
    if (role === "TEAM_OWNER") {
      if (!teamId) {
        return res.status(400).json({
          success: false,
          message: "Please select an IPL franchise for Team Owner role",
        });
      }
      validTeam = await Team.findById(teamId);
      if (!validTeam) {
        return res.status(404).json({
          success: false,
          message: "Selected franchise not found",
        });
      }
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role,
      team: validTeam ? validTeam._id : null,
    });

    await user.populate("team");

    const token = signToken(user._id);
    res.status(201).json({
      success: true,
      token,
      user: formatUser(user),
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select("+password")
      .populate("team");

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const token = signToken(user._id);
    res.status(200).json({
      success: true,
      token,
      user: formatUser(user),
    });
  } catch (error) {
    next(error);
  }
};

const quickJoin = async (req, res, next) => {
  try {
    const { role = "SPECTATOR", teamId = null, name = "" } = req.body;

    const allowedRoles = ["AUCTIONEER", "TEAM_OWNER", "SPECTATOR"];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role",
      });
    }

    let team = null;
    let displayName = name.trim();

    if (role === "TEAM_OWNER") {
      if (!teamId) {
        return res.status(400).json({
          success: false,
          message: "Select a franchise to join as Team Owner",
        });
      }
      team = await Team.findById(teamId);
      if (!team) {
        return res.status(404).json({
          success: false,
          message: "Franchise not found",
        });
      }
      if (!displayName) displayName = `${team.shortName} Owner`;
    } else if (role === "AUCTIONEER") {
      if (!displayName) displayName = "Chief Auctioneer";
    } else {
      if (!displayName) displayName = "IPL Spectator";
    }

    const slug = `${role.toLowerCase()}-${team ? team.shortName.toLowerCase() : "room"}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const user = await User.create({
      name: displayName,
      email: `${slug}@demo.iplauction.local`,
      password: `demo_${Date.now()}_${Math.random()}`,
      role,
      team: team ? team._id : null,
      isDemoUser: true,
    });

    await user.populate("team");
    const token = signToken(user._id);

    res.status(200).json({
      success: true,
      token,
      user: formatUser(user),
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    user: formatUser(req.user),
  });
};

const selectTeam = async (req, res, next) => {
  try {
    const { teamId } = req.body;
    if (!teamId) {
      req.user.team = null;
      if (req.user.role === "TEAM_OWNER") {
        req.user.role = "SPECTATOR";
      }
      await req.user.save();
      return res.status(200).json({
        success: true,
        user: formatUser(req.user),
      });
    }

    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found",
      });
    }

    req.user.team = team._id;
    if (req.user.role === "SPECTATOR") {
      req.user.role = "TEAM_OWNER";
    }
    await req.user.save();
    await req.user.populate("team");

    res.status(200).json({
      success: true,
      user: formatUser(req.user),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  quickJoin,
  getMe,
  selectTeam,
};
