const mongoose = require("mongoose");

const bidEntrySchema = new mongoose.Schema(
  {
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true,
    },
    teamName: {
      type: String,
      required: true,
    },
    teamShortName: {
      type: String,
      required: true,
    },
    teamColor: {
      type: String,
      default: "#2563eb",
    },
    amount: {
      type: Number,
      required: true,
    },
    bidderName: {
      type: String,
      default: "Franchise Owner",
    },
    isAI: {
      type: Boolean,
      default: false,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const hammerResultSchema = new mongoose.Schema(
  {
    playerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
    },
    playerName: String,
    playerRole: String,
    playerCountry: String,
    status: {
      type: String,
      enum: ["SOLD", "UNSOLD"],
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      default: null,
    },
    teamName: {
      type: String,
      default: null,
    },
    teamShortName: {
      type: String,
      default: null,
    },
    teamColor: {
      type: String,
      default: null,
    },
    price: {
      type: Number,
      default: 0,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const auctionStateSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      default: "main",
      unique: true,
    },
    status: {
      type: String,
      enum: ["WAITING", "LIVE", "PAUSED", "COMPLETED"],
      default: "WAITING",
    },
    currentPlayer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
      default: null,
    },
    currentBid: {
      type: Number,
      default: 0,
    },
    highestBidder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      default: null,
    },
    bidCount: {
      type: Number,
      default: 0,
    },
    timerDuration: {
      type: Number,
      default: 20,
      min: 5,
      max: 120,
    },
    resetTimerOnBid: {
      type: Number,
      default: 10,
      min: 3,
      max: 60,
    },
    timerEndsAt: {
      type: Date,
      default: null,
    },
    remainingTimeOnPause: {
      type: Number,
      default: null,
    },
    aiAutoBidEnabled: {
      type: Boolean,
      default: false,
    },
    maxSquadSize: {
      type: Number,
      default: 25,
    },
    maxOverseas: {
      type: Number,
      default: 8,
    },
    bidHistory: {
      type: [bidEntrySchema],
      default: [],
    },
    lastHammerResult: {
      type: hammerResultSchema,
      default: null,
    },
    roundNumber: {
      type: Number,
      default: 1,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("AuctionState", auctionStateSchema);
