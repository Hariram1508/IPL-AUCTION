const mongoose = require("mongoose");

const squadPlayerSchema = new mongoose.Schema(
  {
    playerId: { type: mongoose.Schema.Types.ObjectId, ref: "Player", required: true },
    name: { type: String, required: true },
    country: { type: String, required: true },
    role: { type: String, required: true },
    category: { type: String, default: "Capped" },
    isOverseas: { type: Boolean, default: false },
    basePrice: { type: Number, required: true },
    soldPrice: { type: Number, required: true },
    setNumber: { type: Number, default: 1 },
    iplMatches: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    strikeRate: { type: Number, default: 0 },
    economy: { type: Number, default: 0 },
    statsAvailable: { type: Boolean, default: true },
  },
  { _id: false }
);

const roomTeamSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: "Team", required: true },
    name: { type: String, required: true },
    shortName: { type: String, required: true },
    city: { type: String, default: "" },
    primaryColor: { type: String, default: "#ffffff" },
    secondaryColor: { type: String, default: "#000000" },
    totalPurse: { type: Number, default: 120 },
    remainingPurse: { type: Number, default: 120 },
    ownerUserId: { type: String, default: null },
    ownerName: { type: String, default: null },
    isBot: { type: Boolean, default: false },
    squad: { type: [squadPlayerSchema], default: [] },
  },
  { _id: false }
);

const currentPlayerSnapshotSchema = new mongoose.Schema(
  {
    playerId: { type: mongoose.Schema.Types.ObjectId, ref: "Player" },
    name: String,
    country: String,
    role: String,
    category: String,
    isOverseas: Boolean,
    basePrice: Number,
    setNumber: Number,
    age: Number,
    battingStyle: String,
    bowlingStyle: String,
    iplMatches: Number,
    runs: Number,
    wickets: Number,
    strikeRate: Number,
    economy: Number,
    statsAvailable: { type: Boolean, default: true },
  },
  { _id: false }
);

const roomBidEntrySchema = new mongoose.Schema(
  {
    teamId: String,
    teamName: String,
    teamShortName: String,
    teamColor: String,
    amount: Number,
    bidderName: String,
    isAI: { type: Boolean, default: false },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const auctionRoomSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      default: "IPL Mega Auction",
    },
    mode: {
      type: String,
      enum: ["mini", "mega", "hundred", "sprint11", "sprint5"],
      default: "mega",
    },
    playType: {
      type: String,
      enum: ["solo", "multiplayer"],
      default: "multiplayer",
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    hostUserId: {
      type: String,
      default: null,
    },
    hostName: {
      type: String,
      default: "Host",
    },
    status: {
      type: String,
      enum: ["WAITING", "LIVE", "PAUSED", "COMPLETED"],
      default: "WAITING",
    },
    totalBudget: {
      type: Number,
      default: 120,
    },
    maxSquadSize: {
      type: Number,
      default: 25,
    },
    maxOverseas: {
      type: Number,
      default: 8,
    },
    roomTeams: {
      type: [roomTeamSchema],
      default: [],
    },
    availablePlayerIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }],
      default: [],
    },
    unsoldPlayerIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Player" }],
      default: [],
    },
    soldCount: {
      type: Number,
      default: 0,
    },
    currentPlayer: {
      type: currentPlayerSnapshotSchema,
      default: null,
    },
    currentBid: {
      type: Number,
      default: 0,
    },
    highestBidderTeamId: {
      type: String,
      default: null,
    },
    highestBidderShortName: {
      type: String,
      default: null,
    },
    bidCount: {
      type: Number,
      default: 0,
    },
    bidHistory: {
      type: [roomBidEntrySchema],
      default: [],
    },
    passedTeamIds: {
      type: [String],
      default: [],
    },
    lastHammerResult: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    lastUndoSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    timerDuration: {
      type: Number,
      default: 20,
      min: 5,
      max: 120,
    },
    resetTimerOnBid: {
      type: Number,
      default: 8,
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
      default: true,
    },
    roundNumber: {
      type: Number,
      default: 1,
    },
    scoutReport: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

auctionRoomSchema.index({ isPublic: 1, status: 1, updatedAt: -1 });

module.exports = mongoose.model("AuctionRoom", auctionRoomSchema);
