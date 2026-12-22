const mongoose = require("mongoose");

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    shortName: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },

    city: {
      type: String,
      required: true,
      trim: true,
    },

    primaryColor: {
      type: String,
      default: "#2563eb",
    },

    secondaryColor: {
      type: String,
      default: "#ffffff",
    },

    logo: {
      type: String,
      default: "",
    },

    totalPurse: {
      type: Number,
      default: 120,
      min: 0,
    },

    remainingPurse: {
      type: Number,
      default: 120,
      min: 0,
    },

    maxSquadSize: {
      type: Number,
      default: 25,
      min: 1,
    },

    maxOverseas: {
      type: Number,
      default: 8,
      min: 0,
    },

    players: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Player",
      },
    ],

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Team", teamSchema);
