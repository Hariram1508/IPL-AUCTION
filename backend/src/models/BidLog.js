const mongoose = require("mongoose");

const bidLogSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      default: "main",
      index: true,
    },
    player: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
      required: true,
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    bidderName: {
      type: String,
      default: "Franchise Owner",
    },
    isAI: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

bidLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model("BidLog", bidLogSchema);
