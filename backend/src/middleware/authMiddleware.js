const jwt = require("jsonwebtoken");
const User = require("../models/User");

const getJwtSecret = () => {
  return process.env.JWT_SECRET || "ipl_auction_fallback_dev_secret";
};

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please log in or quick-join.",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, getJwtSecret());

    const user = await User.findById(decoded.id).populate("team");
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User session no longer exists",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id).populate("team");
      if (user) {
        req.user = user;
      }
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
};

const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${roles.join(" or ")}`,
      });
    }
    next();
  };
};

module.exports = {
  protect,
  optionalAuth,
  requireRole,
  getJwtSecret,
};
