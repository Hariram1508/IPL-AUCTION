require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./config/db");
const AuctionRoom = require("./models/AuctionRoom");
const User = require("./models/User");

const DEMO_ROOM_CODES = ["DEMO26", "SHOW26"];

const cleanupDemoData = async () => {
  try {
    await connectDB();

    const roomResult = await AuctionRoom.deleteMany({
      roomCode: { $in: DEMO_ROOM_CODES },
    });

    const demoUsers = await User.find({
      email: /@demo\.iplauction\.local$/,
    }).select("_id");

    let deletedUsers = 0;
    let retainedUsers = 0;

    for (const user of demoUsers) {
      const isInActiveRoom = await AuctionRoom.exists({
        roomCode: { $nin: DEMO_ROOM_CODES },
        "roomTeams.ownerUserId": String(user._id),
      });

      if (isInActiveRoom) {
        retainedUsers += 1;
        continue;
      }

      await User.deleteOne({ _id: user._id });
      deletedUsers += 1;
    }

    console.log(`Deleted ${roomResult.deletedCount} seeded demo rooms.`);
    console.log(`Deleted ${deletedUsers} unused quick-join accounts.`);
    if (retainedUsers > 0) {
      console.log(`Kept ${retainedUsers} quick-join accounts used by other rooms.`);
    }
  } catch (error) {
    console.error("Demo data cleanup failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

cleanupDemoData();
