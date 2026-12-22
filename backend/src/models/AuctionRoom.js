const mongoose = require("mongoose");

const roomPlayerSchema = new mongoose.Schema(
  {
    playerId: { type: String, required: true },
    name: { type: String, required: true },
    country: { type: String, required: true },
    role: { type: String, required: true },
    isOverseas: { type: Boolean, default: false },
    basePrice: { type: Number, required: true },
    category: { type: String, default: "Capped" },
    setNumber: { type: Number, default: 1 },
    age: { type: Number, default: 26 },
    battingStyle: { type: String, default: "Right-Hand Bat" },
    bowlingStyle: { type: String, default: "None" },
    iplMatches: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    strikeRate: { type: Number, default: 0 },
    economy: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["AVAILABLE", "IN_AUCTION", "SOLD", "UNSOLD"],
      default: "AVAILABLE",
    },
    soldToTeamId: { type: String, default: null },
    soldToShortName: { type: String, default: null },
    soldToColor: { type: String, default: null },
    soldPrice: { type: Number, default: null },
    isRetained: { type: Boolean, default: false },
  },
  { _id: false }
);

const roomTeamSquadPlayerSchema = new mongoose.Schema(
  {
    playerId: { type: String, required: true },
    name: { type: String, required: true },
    country: { type: String, required: true },
    role: { type: String, required: true },
    isOverseas: { type: Boolean, default: false },
    category: { type: String, default: "Capped" },
    basePrice: { type: Number, default: 0 },
    soldPrice: { type: Number, default: 0 },
    isRetained: { type: Boolean, default: false },
    iplMatches: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    strikeRate: { type: Number, default: 0 },
    economy: { type: Number, default: 0 },
  },
  { _id: false }
);

const roomTeamSchema = new mongoose.Schema(
  {
    teamId: { type: String, required: true },
    name: { type: String, required: true },
    shortName: { type: String, required: true },
    city: { type: String, default: "India" },
    primaryColor: { type: String, default: "#2563eb" },
    secondaryColor: { type: String, default: "#ffffff" },
    totalPurse: { type: Number, default: 120 },
    remainingPurse: { type: Number, default: 120 },
    maxSquadSize: { type: Number, default: 25 },
    maxOverseas: { type: Number, default: 8 },
    claimedByUserId: { type: String, default: null },
    claimedByName: { type: String, default: null },
    players: { type: [roomTeamSquadPlayerSchema], default: [] },
  },
  { _id: false }
);

const bidEntrySchema = new mongoose.Schema(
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

const hammerResultSchema = new mongoose.Schema(
  {
    playerId: String,
    playerName: String,
    playerRole: String,
    playerCountry: String,
    status: { type: String, enum: ["SOLD", "UNSOLD"] },
    teamId: { type: String, default: null },
    teamName: { type: String, default: null },
    teamShortName: { type: String, default: null },
    teamColor: { type: String, default: null },
    price: { type: Number, default: 0 },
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
    },
    roomName: {
      type: String,
      default: "IPL Mega Auction Arena",
      trim: true,
    },
    mode: {
      type: String,
      enum: ["SOLO", "MULTIPLAYER"],
      default: "MULTIPLAYER",
    },
    format: {
      type: String,
      enum: ["MEGA", "MINI"],
      default: "MEGA",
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
    teams: {
      type: [roomTeamSchema],
      default: [],
    },
    playerPool: {
      type: [roomPlayerSchema],
      default: [],
    },
    currentPlayerId: {
      type: String,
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
    bidCount: {
      type: Number,
      default: 0,
    },
    timerDuration: {
      type: Number,
      default: 15,
      min: 5,
      max: 60,
    },
    resetTimerOnBid: {
      type: Number,
      default: 8,
      min: 3,
      max: 30,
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
    autoAdvance: {
      type: Boolean,
      default: true,
    },
    passedTeamIds: {
      type: [String],
      default: [],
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

auctionRoomSchema.index({ isPublic: 1, updatedAt: -1 });

module.exports = mongoose.model("AuctionRoom", auctionRoomSchema);
