require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./config/db");
const AuctionRoom = require("./models/AuctionRoom");
const AuctionState = require("./models/AuctionState");
const Player = require("./models/Player");
const Team = require("./models/Team");
const players = require("./data/ipl2027AuctionPlayers.json");
const legacySampleNames = require("./data/legacySamplePlayerNames.json");

const seedPlayers = async () => {
  try {
    await connectDB();

    const [activeRoom, activeMainAuction] = await Promise.all([
      AuctionRoom.exists({ status: { $in: ["WAITING", "LIVE", "PAUSED"] } }),
      AuctionState.exists({ roomId: "main", status: { $in: ["LIVE", "PAUSED"] } }),
    ]);

    if (activeRoom || activeMainAuction) {
      throw new Error("Finish or close active auctions before refreshing the player pool.");
    }

    const officialNames = new Set(players.map((player) => player.name.toLowerCase()));
    const obsoleteNames = legacySampleNames.filter(
      (name) => !officialNames.has(name.toLowerCase())
    );
    const obsoletePlayers = await Player.find(
      { name: { $in: obsoleteNames } },
      "_id"
    );
    const obsoleteIds = obsoletePlayers.map((player) => player._id);

    if (obsoleteIds.length > 0) {
      await Team.updateMany(
        { players: { $in: obsoleteIds } },
        { $pull: { players: { $in: obsoleteIds } } }
      );
      await Player.deleteMany({ _id: { $in: obsoleteIds } });
    }

    for (const player of players) {
      await Player.findOneAndUpdate(
        { name: player.name },
        {
          $set: {
            ...player,
            status: "AVAILABLE",
            currentBid: 0,
            soldTo: null,
            soldPrice: null,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
        }
      );
    }

    console.log("IPL 2027 auction player pool refreshed.");
    console.log(`Official auction players loaded: ${players.length}`);
    console.log(`Legacy sample players removed: ${obsoleteIds.length}`);
    console.log("Player source: https://www.iplt20.com/auction/2027/sold");
  } catch (error) {
    console.error("Player pool refresh failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedPlayers();
