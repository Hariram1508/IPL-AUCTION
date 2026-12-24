const mongoose = require("mongoose");

const playerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    image: {
      type: String,
      default: "",
    },

    country: {
      type: String,
      required: true,
      trim: true,
    },

    role: {
      type: String,
      enum: ["Batsman", "Bowler", "All-Rounder", "Wicket-Keeper"],
      required: true,
    },

    isOverseas: {
      type: Boolean,
      default: false,
    },

    basePrice: {
      type: Number,
      required: true,
      min: 0.2,
    },

    currentBid: {
      type: Number,
      default: 0,
      min: 0,
    },

    status: {
      type: String,
      enum: ["AVAILABLE", "IN_AUCTION", "SOLD", "UNSOLD"],
      default: "AVAILABLE",
    },

    soldTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      default: null,
    },

    soldPrice: {
      type: Number,
      default: null,
      min: 0,
    },

    category: {
      type: String,
      enum: ["Marquee", "Capped", "Uncapped"],
      default: "Capped",
    },

    setNumber: {
      type: Number,
      default: 1,
      min: 1,
    },

    age: {
      type: Number,
      default: 26,
      min: 15,
      max: 50,
    },

    battingStyle: {
      type: String,
      default: "Right-Hand Bat",
    },

    bowlingStyle: {
      type: String,
      default: "None",
    },

    iplMatches: {
      type: Number,
      default: 0,
      min: 0,
    },

    runs: {
      type: Number,
      default: 0,
      min: 0,
    },

    wickets: {
      type: Number,
      default: 0,
      min: 0,
    },

    strikeRate: {
      type: Number,
      default: 0,
      min: 0,
    },

    economy: {
      type: Number,
      default: 0,
      min: 0,
    },

    statsAvailable: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

playerSchema.index({ status: 1, setNumber: 1, basePrice: -1 });
playerSchema.index({ role: 1, category: 1 });

module.exports = mongoose.model("Player", playerSchema);
