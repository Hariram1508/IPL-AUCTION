
require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./config/db");
const Team = require("./models/Team");

const teams = [
  {
    name: "Chennai Super Kings",
    shortName: "CSK",
    city: "Chennai",
    primaryColor: "#F9CD05",
    secondaryColor: "#0081E9",
  },
  {
    name: "Mumbai Indians",
    shortName: "MI",
    city: "Mumbai",
    primaryColor: "#004BA0",
    secondaryColor: "#D1AB3E",
  },
  {
    name: "Royal Challengers Bengaluru",
    shortName: "RCB",
    city: "Bengaluru",
    primaryColor: "#D71920",
    secondaryColor: "#111111",
  },
  {
    name: "Kolkata Knight Riders",
    shortName: "KKR",
    city: "Kolkata",
    primaryColor: "#3A225D",
    secondaryColor: "#D4AF37",
  },
  {
    name: "Delhi Capitals",
    shortName: "DC",
    city: "Delhi",
    primaryColor: "#17479E",
    secondaryColor: "#EF1B23",
  },
  {
    name: "Punjab Kings",
    shortName: "PBKS",
    city: "Punjab",
    primaryColor: "#ED1B24",
    secondaryColor: "#A7A9AC",
  },
  {
    name: "Rajasthan Royals",
    shortName: "RR",
    city: "Jaipur",
    primaryColor: "#EA1A85",
    secondaryColor: "#254AA5",
  },
  {
    name: "Sunrisers Hyderabad",
    shortName: "SRH",
    city: "Hyderabad",
    primaryColor: "#F26522",
    secondaryColor: "#000000",
  },
  {
    name: "Gujarat Titans",
    shortName: "GT",
    city: "Ahmedabad",
    primaryColor: "#1C1C1C",
    secondaryColor: "#B7A16A",
  },
  {
    name: "Lucknow Super Giants",
    shortName: "LSG",
    city: "Lucknow",
    primaryColor: "#00AEEF",
    secondaryColor: "#FFCC00",
  },
];

const seedTeams = async () => {
  try {
    await connectDB();

    for (const team of teams) {
      await Team.findOneAndUpdate(
        { shortName: team.shortName },
        {
          $set: {
            name: team.name,
            city: team.city,
            primaryColor: team.primaryColor,
            secondaryColor: team.secondaryColor,
          },
          $setOnInsert: {
            shortName: team.shortName,
            totalPurse: 120,
            remainingPurse: 120,
            players: [],
          },
        },
        {
          upsert: true,
          returnDocument: "after",
        }
      );
    }

    console.log("10 IPL franchises seeded successfully!");

    const count = await Team.countDocuments();
    console.log("Total teams in database:", count);

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Team seeding failed:", error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
};

seedTeams();
