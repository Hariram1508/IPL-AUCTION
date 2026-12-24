const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const Team = require("../models/Team");
const { getJwtSecret } = require("../middleware/authMiddleware");
const { isAuctioneerEmailAllowed } = require("../utils/authPolicy");

const googleClient = new OAuth2Client();

const signToken = (userId) => {
  return jwt.sign({ id: userId }, getJwtSecret(), { expiresIn: "7d" });
};

const formatUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  team: user.team || null,
});

const validateRegistrationRole = (role, email, res) => {
  if (!["AUCTIONEER", "TEAM_OWNER", "SPECTATOR"].includes(role)) {
    res.status(400).json({
      success: false,
      message: "Invalid role specified",
    });
    return false;
  }

  if (role === "AUCTIONEER" && !isAuctioneerEmailAllowed(email)) {
    res.status(403).json({
      success: false,
      message: "Auctioneer accounts must be created with an authorized email",
    });
    return false;
  }

  return true;
};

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

    const normalizedEmail = email.toLowerCase().trim();
    if (!validateRegistrationRole(role, normalizedEmail, res)) return;

    const existing = await User.findOne({ email: normalizedEmail });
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
      email: normalizedEmail,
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

const googleAuth = async (req, res, next) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const { credential, intent, role = "TEAM_OWNER", teamId = null, name } = req.body;

    if (!clientId) {
      return res.status(503).json({
        success: false,
        message: "Google sign-in is not configured",
      });
    }

    if (!credential || !["login", "register"].includes(intent)) {
      return res.status(400).json({
        success: false,
        message: "A Google credential and valid sign-in intent are required",
      });
    }

    let ticket;
    try {
      ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
    } catch {
      return res.status(401).json({
        success: false,
        message: "Google credential is invalid or expired",
      });
    }

    const profile = ticket.getPayload();

    if (!profile?.sub || !profile.email || profile.email_verified !== true) {
      return res.status(401).json({
        success: false,
        message: "Google did not provide a verified email address",
      });
    }

    const email = profile.email.toLowerCase().trim();
    let user = await User.findOne({ googleId: profile.sub }).select("+googleId");

    if (!user) {
      user = await User.findOne({ email }).select("+googleId");

      if (user?.googleId && user.googleId !== profile.sub) {
        return res.status(409).json({
          success: false,
          message: "This email is already linked to a different Google account",
        });
      }

      if (!user && intent === "login") {
        return res.status(404).json({
          success: false,
          message: "No account found. Switch to Create Account to choose your role and franchise.",
        });
      }

      if (!user) {
        if (!validateRegistrationRole(role, email, res)) return;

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

        user = await User.create({
          name: String(name || profile.name || profile.given_name || email.split("@")[0]).trim(),
          email,
          googleId: profile.sub,
          role,
          team: validTeam ? validTeam._id : null,
        });
      } else {
        user.googleId = profile.sub;
        await user.save();
      }
    }

    await user.populate("team");

    res.status(200).json({
      success: true,
      token: signToken(user._id),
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
  googleAuth,
  getMe,
  selectTeam,
};
