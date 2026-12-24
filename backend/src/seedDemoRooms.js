require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./config/db");
const AuctionRoom = require("./models/AuctionRoom");
const Team = require("./models/Team");
const Player = require("./models/Player");
const { generateScoutReport } = require("./services/scoutService");

const seedDemoRooms = async () => {
  try {
    await connectDB();

    const [teams, players] = await Promise.all([
      Team.find().sort({ shortName: 1 }),
      Player.find().sort({ setNumber: 1, basePrice: -1, name: 1 }),
    ]);

    if (teams.length < 10 || players.length < 50) {
      throw new Error("Please run `npm run seed:all` first to seed teams and players.");
    }

    // 1. Live Public Multiplayer Demo Lobby (DEMO26)
    await AuctionRoom.findOneAndUpdate(
      { roomCode: "DEMO26" },
      {
        $set: {
          roomCode: "DEMO26",
          title: "IPL 2026 Mega Auction • Public Arena",
          mode: "mega",
          playType: "multiplayer",
          isPublic: true,
          hostUserId: "demo_host",
          hostName: "Stadium Host",
          status: "WAITING",
          totalBudget: 120,
          maxSquadSize: 25,
          maxOverseas: 8,
          roomTeams: teams.map((t, idx) => ({
            teamId: t._id,
            name: t.name,
            shortName: t.shortName,
            city: t.city,
            primaryColor: t.primaryColor,
            secondaryColor: t.secondaryColor,
            totalPurse: 120,
            remainingPurse: 120,
            ownerUserId: idx >= 2 ? `bot_${t.shortName}` : null,
            ownerName: idx >= 2 ? `${t.shortName} Bot` : null,
            isBot: idx >= 2,
            squad: [],
          })),
          availablePlayerIds: players.map((p) => p._id),
          unsoldPlayerIds: [],
          soldCount: 0,
          currentPlayer: null,
          currentBid: 0,
          highestBidderTeamId: null,
          aiAutoBidEnabled: true,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    // 2. Completed 5-Player Sprint Showcase Room (SHOW26) with AI Scout Report
    const sprintBudget = 40;
    const sprintSquadSize = 5;
    const sprintOverseas = 2;

    const showcaseTeams = teams.map((t) => ({
      teamId: t._id,
      name: t.name,
      shortName: t.shortName,
      city: t.city,
      primaryColor: t.primaryColor,
      secondaryColor: t.secondaryColor,
      totalPurse: sprintBudget,
      remainingPurse: sprintBudget,
      ownerUserId: `bot_${t.shortName}`,
      ownerName: t.shortName === "CSK" ? "Demo Champion" : `${t.shortName} Bot`,
      isBot: t.shortName !== "CSK",
      squad: [],
    }));

    // Distribute top 50 players cleanly across 10 teams (5 each, respecting max 2 overseas)
    let playerIdx = 0;
    for (let round = 0; round < sprintSquadSize; round++) {
      for (const team of showcaseTeams) {
        while (playerIdx < players.length) {
          const p = players[playerIdx++];
          const osCount = team.squad.filter((x) => x.isOverseas).length;
          if (p.isOverseas && osCount >= sprintOverseas) continue;

          const price = Math.min(
            Math.round((p.basePrice * (round === 0 ? 3.5 : 2.1)) * 100) / 100,
            Math.max(0.5, team.remainingPurse - (sprintSquadSize - team.squad.length - 1))
          );

          team.squad.push({
            playerId: p._id,
            name: p.name,
            country: p.country,
            role: p.role,
            category: p.category,
            isOverseas: Boolean(p.isOverseas),
            basePrice: p.basePrice,
            soldPrice: Math.max(p.basePrice, Math.round(price * 100) / 100),
            setNumber: p.setNumber,
            iplMatches: p.iplMatches,
            runs: p.runs,
            wickets: p.wickets,
            strikeRate: p.strikeRate,
            economy: p.economy,
          });
          team.remainingPurse =
            Math.round(Math.max(0, team.remainingPurse - Math.max(p.basePrice, price)) * 100) /
            100;
          break;
        }
      }
    }

    const showcasePayload = {
      roomCode: "SHOW26",
      title: "5-Player Sprint Showcase • Final Scout Report",
      mode: "sprint5",
      playType: "solo",
      isPublic: false,
      hostUserId: "demo_host",
      hostName: "Demo Champion",
      status: "COMPLETED",
      totalBudget: sprintBudget,
      maxSquadSize: sprintSquadSize,
      maxOverseas: sprintOverseas,
      roomTeams: showcaseTeams,
      availablePlayerIds: [],
      unsoldPlayerIds: [],
      soldCount: 50,
      bidCount: 185,
      currentPlayer: null,
      aiAutoBidEnabled: true,
    };

    showcasePayload.scoutReport = generateScoutReport(showcasePayload);

    await AuctionRoom.findOneAndUpdate(
      { roomCode: "SHOW26" },
      { $set: showcasePayload },
      { upsert: true, returnDocument: "after" }
    );

    console.log("Demo rooms seeded successfully: DEMO26 (Public Lobby) & SHOW26 (Completed Summary)");
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Demo room seeding failed:", error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
};

seedDemoRooms();
