const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGO_URI || process.env.MONGODB_URI;

    if (!mongoURI) {
      throw new Error("MONGO_URI is missing in .env");
    }

    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log("================================");
    console.log("MongoDB Connected!");
    console.log("Host:", mongoose.connection.host);
    console.log("Database:", mongoose.connection.name);
    console.log("================================");
  } catch (error) {
    console.error("MongoDB Connection Failed!");
    console.error(error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
