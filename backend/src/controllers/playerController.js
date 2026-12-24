const Player = require("../models/Player");

// GET all players
const getAllPlayers = async (req, res, next) => {
  try {
    const { role, status, country, category, isOverseas, search, sort } = req.query;

    const filter = {};

    if (role) filter.role = role;
    if (status) filter.status = status;
    if (country) filter.country = country;
    if (category) filter.category = category;
    if (isOverseas !== undefined && isOverseas !== "") {
      filter.isOverseas = isOverseas === "true";
    }

    if (search) {
      filter.name = {
        $regex: search.trim(),
        $options: "i",
      };
    }

    let sortObj = { setNumber: 1, basePrice: -1, name: 1 };
    if (sort === "price_desc") sortObj = { basePrice: -1, name: 1 };
    else if (sort === "price_asc") sortObj = { basePrice: 1, name: 1 };
    else if (sort === "sold_desc") sortObj = { soldPrice: -1, name: 1 };
    else if (sort === "name_asc") sortObj = { name: 1 };

    const players = await Player.find(filter)
      .populate("soldTo", "name shortName primaryColor secondaryColor")
      .sort(sortObj);

    res.status(200).json({
      success: true,
      count: players.length,
      players,
    });
  } catch (error) {
    next(error);
  }
};

// GET player by ID
const getPlayerById = async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.id).populate(
      "soldTo",
      "name shortName primaryColor secondaryColor"
    );

    if (!player) {
      return res.status(404).json({
        success: false,
        message: "Player not found",
      });
    }

    res.status(200).json({
      success: true,
      player,
    });
  } catch (error) {
    next(error);
  }
};

// CREATE player
const createPlayer = async (req, res, next) => {
  try {
    const {
      name,
      image,
      country,
      role,
      isOverseas,
      basePrice,
      category,
      setNumber,
      age,
      battingStyle,
      bowlingStyle,
      iplMatches,
      runs,
      wickets,
      strikeRate,
      economy,
    } = req.body;

    if (!name || !country || !role || basePrice === undefined) {
      return res.status(400).json({
        success: false,
        message: "Name, country, role and basePrice are required",
      });
    }

    if (!Number.isFinite(Number(basePrice)) || Number(basePrice) < 0.2) {
      return res.status(400).json({
        success: false,
        message: "Base price must be at least 0.2 Cr",
      });
    }

    const overseasFlag =
      isOverseas !== undefined
        ? Boolean(isOverseas)
        : country.trim().toLowerCase() !== "india";

    const player = await Player.create({
      name: name.trim(),
      image: image || "",
      country: country.trim(),
      role,
      isOverseas: overseasFlag,
      basePrice: Number(basePrice),
      category: category || "Capped",
      setNumber: setNumber ? Number(setNumber) : 1,
      age: age ? Number(age) : 26,
      battingStyle: battingStyle || "Right-Hand Bat",
      bowlingStyle: bowlingStyle || "None",
      iplMatches: iplMatches ? Number(iplMatches) : 0,
      runs: runs ? Number(runs) : 0,
      wickets: wickets ? Number(wickets) : 0,
      strikeRate: strikeRate ? Number(strikeRate) : 0,
      economy: economy ? Number(economy) : 0,
      statsAvailable: true,
    });

    res.status(201).json({
      success: true,
      message: "Player created successfully",
      player,
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE player
const updatePlayer = async (req, res, next) => {
  try {
    const existing = await Player.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Player not found",
      });
    }

    if (existing.status === "IN_AUCTION") {
      return res.status(409).json({
        success: false,
        message: "Cannot edit a player while they are live in auction",
      });
    }

    const allowedFields = [
      "name",
      "image",
      "country",
      "role",
      "isOverseas",
      "basePrice",
      "category",
      "setNumber",
      "age",
      "battingStyle",
      "bowlingStyle",
      "iplMatches",
      "runs",
      "wickets",
      "strikeRate",
      "economy",
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const player = await Player.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({
      success: true,
      message: "Player updated successfully",
      player,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE player
const deletePlayer = async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.id);

    if (!player) {
      return res.status(404).json({
        success: false,
        message: "Player not found",
      });
    }

    if (player.status === "SOLD" || player.status === "IN_AUCTION") {
      return res.status(409).json({
        success: false,
        message: `Cannot delete a ${player.status.toLowerCase()} player`,
      });
    }

    await player.deleteOne();

    res.status(200).json({
      success: true,
      message: "Player deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllPlayers,
  getPlayerById,
  createPlayer,
  updatePlayer,
  deletePlayer,
};
