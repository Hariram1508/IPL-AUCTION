const Team = require("../models/Team");

const enrichTeam = (teamDoc) => {
  const team = teamDoc.toObject();
  const players = team.players || [];
  const overseasCount = players.filter((p) => p.isOverseas).length;

  const roleBreakdown = {
    Batsman: 0,
    Bowler: 0,
    "All-Rounder": 0,
    "Wicket-Keeper": 0,
  };

  for (const player of players) {
    if (roleBreakdown[player.role] !== undefined) {
      roleBreakdown[player.role] += 1;
    }
  }

  return {
    ...team,
    squadCount: players.length,
    overseasCount,
    spentPurse: Math.round((team.totalPurse - team.remainingPurse) * 100) / 100,
    roleBreakdown,
  };
};

// GET all teams
const getAllTeams = async (req, res, next) => {
  try {
    const teams = await Team.find()
      .populate("players")
      .sort({ shortName: 1 });

    res.status(200).json({
      success: true,
      count: teams.length,
      teams: teams.map(enrichTeam),
    });
  } catch (error) {
    next(error);
  }
};

// GET team by ID
const getTeamById = async (req, res, next) => {
  try {
    const team = await Team.findById(req.params.id).populate("players");

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found",
      });
    }

    res.status(200).json({
      success: true,
      team: enrichTeam(team),
    });
  } catch (error) {
    next(error);
  }
};

// PATCH update team settings (e.g., totalPurse / isActive)
const updateTeam = async (req, res, next) => {
  try {
    const { totalPurse, isActive } = req.body;
    const team = await Team.findById(req.params.id).populate("players");

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found",
      });
    }

    if (totalPurse !== undefined) {
      const parsed = Number(totalPurse);
      if (!Number.isFinite(parsed) || parsed < 10) {
        return res.status(400).json({
          success: false,
          message: "Total purse must be at least 10 Cr",
        });
      }
      const spent = team.totalPurse - team.remainingPurse;
      if (parsed < spent) {
        return res.status(400).json({
          success: false,
          message: `Total purse cannot be less than already spent (₹${spent.toFixed(2)} Cr)`,
        });
      }
      team.totalPurse = parsed;
      team.remainingPurse = Math.round((parsed - spent) * 100) / 100;
    }

    if (isActive !== undefined) {
      team.isActive = Boolean(isActive);
    }

    await team.save();
    res.status(200).json({
      success: true,
      team: enrichTeam(team),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllTeams,
  getTeamById,
  updateTeam,
};
