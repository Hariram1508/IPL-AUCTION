const auctionService = require("../services/auctionService");
const Player = require("../models/Player");
const Team = require("../models/Team");
const BidLog = require("../models/BidLog");

const getAuctionState = async (req, res, next) => {
  try {
    const state = await auctionService.serializeAuctionState();
    res.status(200).json({
      success: true,
      auctionState: state,
    });
  } catch (error) {
    next(error);
  }
};

const bringNextPlayer = async (req, res, next) => {
  try {
    const { playerId, role, category } = req.body || {};
    const auctionState = await auctionService.bringNextPlayer({
      playerId,
      role,
      category,
    });
    res.status(200).json({
      success: true,
      message: "Player brought to auction podium",
      auctionState,
    });
  } catch (error) {
    next(error);
  }
};

const placeBid = async (req, res, next) => {
  try {
    const { amount, teamId: bodyTeamId } = req.body || {};

    let teamId = null;
    if (req.user.role === "TEAM_OWNER") {
      teamId = req.user.team?._id || req.user.team;
      if (!teamId) {
        return res.status(400).json({
          success: false,
          message: "Please select a franchise before placing bids",
        });
      }
    } else if (req.user.role === "AUCTIONEER" && bodyTeamId) {
      teamId = bodyTeamId;
    } else {
      return res.status(403).json({
        success: false,
        message: "Only Team Owners (or Auctioneer on behalf of a team) can place bids",
      });
    }

    const auctionState = await auctionService.placeBid({
      teamId,
      amount,
      bidderName: req.user.name,
      isAI: false,
    });

    res.status(200).json({
      success: true,
      auctionState,
    });
  } catch (error) {
    next(error);
  }
};

const hammerCurrentPlayer = async (req, res, next) => {
  try {
    const { forcedStatus } = req.body || {};
    const result = await auctionService.hammerCurrentPlayer(forcedStatus || null);
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

const pauseAuction = async (req, res, next) => {
  try {
    const auctionState = await auctionService.pauseAuction();
    res.status(200).json({
      success: true,
      auctionState,
    });
  } catch (error) {
    next(error);
  }
};

const resumeAuction = async (req, res, next) => {
  try {
    const auctionState = await auctionService.resumeAuction();
    res.status(200).json({
      success: true,
      auctionState,
    });
  } catch (error) {
    next(error);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const auctionState = await auctionService.updateSettings(req.body || {});
    res.status(200).json({
      success: true,
      auctionState,
    });
  } catch (error) {
    next(error);
  }
};

const requeueUnsold = async (req, res, next) => {
  try {
    const result = await auctionService.requeueUnsoldPlayers();
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

const undoLastHammer = async (req, res, next) => {
  try {
    const auctionState = await auctionService.undoLastHammer();
    res.status(200).json({
      success: true,
      message: "Last hammer action undone",
      auctionState,
    });
  } catch (error) {
    next(error);
  }
};

const resetAuction = async (req, res, next) => {
  try {
    const auctionState = await auctionService.resetAuction();
    res.status(200).json({
      success: true,
      message: "Auction reset completely",
      auctionState,
    });
  } catch (error) {
    next(error);
  }
};

const getBidHistory = async (req, res, next) => {
  try {
    const limit = Math.min(100, Number(req.query.limit) || 30);
    const logs = await BidLog.find({ roomId: auctionService.ROOM_ID })
      .populate("player", "name role country basePrice")
      .populate("team", "name shortName primaryColor")
      .sort({ createdAt: -1 })
      .limit(limit);

    res.status(200).json({
      success: true,
      count: logs.length,
      logs,
    });
  } catch (error) {
    next(error);
  }
};

const getAnalytics = async (req, res, next) => {
  try {
    const [teams, soldPlayers, statusCounts] = await Promise.all([
      Team.find().populate("players").sort({ shortName: 1 }),
      Player.find({ status: "SOLD" })
        .populate("soldTo", "name shortName primaryColor secondaryColor")
        .sort({ soldPrice: -1 }),
      Player.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const teamSpending = teams.map((t) => ({
      shortName: t.shortName,
      name: t.name,
      primaryColor: t.primaryColor,
      totalPurse: t.totalPurse,
      remainingPurse: t.remainingPurse,
      spentPurse: auctionService.roundCr(t.totalPurse - t.remainingPurse),
      squadCount: t.players.length,
      overseasCount: t.players.filter((p) => p.isOverseas).length,
    }));

    const roleSpendingMap = {
      Batsman: { role: "Batsman", count: 0, totalSpent: 0 },
      Bowler: { role: "Bowler", count: 0, totalSpent: 0 },
      "All-Rounder": { role: "All-Rounder", count: 0, totalSpent: 0 },
      "Wicket-Keeper": { role: "Wicket-Keeper", count: 0, totalSpent: 0 },
    };

    for (const p of soldPlayers) {
      if (roleSpendingMap[p.role]) {
        roleSpendingMap[p.role].count += 1;
        roleSpendingMap[p.role].totalSpent = auctionService.roundCr(
          roleSpendingMap[p.role].totalSpent + (p.soldPrice || 0)
        );
      }
    }

    const totalMoneySpent = auctionService.roundCr(
      soldPlayers.reduce((sum, p) => sum + (p.soldPrice || 0), 0)
    );

    const statusSummary = {
      AVAILABLE: 0,
      IN_AUCTION: 0,
      SOLD: 0,
      UNSOLD: 0,
    };
    for (const item of statusCounts) {
      statusSummary[item._id] = item.count;
    }

    res.status(200).json({
      success: true,
      analytics: {
        totalMoneySpent,
        topBuys: soldPlayers.slice(0, 10),
        teamSpending,
        roleSpending: Object.values(roleSpendingMap),
        statusSummary,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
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
};
