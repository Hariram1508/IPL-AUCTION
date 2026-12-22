const roundVal = (n) => Math.round(Number(n) * 100) / 100;

const getLetterGrade = (score) => {
  if (score >= 90) return { grade: "S", label: "Championship Favorite" };
  if (score >= 82) return { grade: "A+", label: "Title Contender" };
  if (score >= 74) return { grade: "A", label: "Playoff Stronghold" };
  if (score >= 64) return { grade: "B+", label: "Balanced Challenger" };
  if (score >= 50) return { grade: "B", label: "Developing Unit" };
  return { grade: "C", label: "Needs Reinforcements" };
};

const evaluateTeamSquad = (team) => {
  const players = team.players || [];
  const count = players.length;

  const batsmen = players.filter((p) => p.role === "Batsman");
  const bowlers = players.filter((p) => p.role === "Bowler");
  const allRounders = players.filter((p) => p.role === "All-Rounder");
  const keepers = players.filter((p) => p.role === "Wicket-Keeper");
  const overseas = players.filter((p) => p.isOverseas);
  const marquee = players.filter((p) => p.category === "Marquee");

  if (count === 0) {
    return {
      teamId: team.teamId,
      shortName: team.shortName,
      name: team.name,
      primaryColor: team.primaryColor,
      secondaryColor: team.secondaryColor,
      remainingPurse: team.remainingPurse,
      totalPurse: team.totalPurse,
      squadCount: 0,
      overseasCount: 0,
      score: 0,
      grade: "-",
      verdict: "No Signings Yet",
      scoutReport: "Squad has not signed any players yet.",
      roleCounts: {
        Batsman: 0,
        Bowler: 0,
        "All-Rounder": 0,
        "Wicket-Keeper": 0,
      },
      topSigning: null,
      bestXI: [],
    };
  }

  // 1. Squad Depth (25 pts) — optimal 15+ players
  const depthScore = Math.min(25, Math.round((count / 15) * 25));

  // 2. Role Balance (30 pts)
  const wkScore = keepers.length >= 2 ? 8 : keepers.length === 1 ? 6 : 0;
  const batScore = Math.min(8, batsmen.length * 2);
  const bowlScore = Math.min(8, bowlers.length * 2);
  const arScore = Math.min(6, allRounders.length * 2.5);
  const balanceScore = Math.min(30, Math.round(wkScore + batScore + bowlScore + arScore));

  // 3. Star Power & Performance (25 pts)
  const battingPool = [...batsmen, ...allRounders, ...keepers];
  const avgSR =
    battingPool.length > 0
      ? battingPool.reduce((s, p) => s + (p.strikeRate || 130), 0) / battingPool.length
      : 120;
  const bowlingPool = [...bowlers, ...allRounders];
  const bowlEconItems = bowlingPool.filter((p) => (p.economy || 0) > 0);
  const avgEcon =
    bowlEconItems.length > 0
      ? bowlEconItems.reduce((s, p) => s + p.economy, 0) / bowlEconItems.length
      : 8.2;

  const marqueePts = Math.min(10, marquee.length * 3.5);
  const srPts = Math.min(8, Math.max(0, ((avgSR - 120) / 30) * 8));
  const econPts = Math.min(7, Math.max(0, ((9.0 - avgEcon) / 2.0) * 7));
  const impactScore = Math.min(25, Math.round(marqueePts + srPts + econPts));

  // 4. Purse Efficiency (20 pts)
  const spent = roundVal(team.totalPurse - team.remainingPurse);
  const avgPrice = count > 0 ? spent / count : 0;
  const valuePts = avgPrice <= 8 ? 14 : Math.max(6, 14 - (avgPrice - 8));
  const bufferPts = team.remainingPurse >= 5 || count >= 15 ? 6 : 3;
  const efficiencyScore = Math.min(20, Math.round(valuePts + bufferPts));

  const totalScore = Math.min(
    99,
    Math.max(18, depthScore + balanceScore + impactScore + efficiencyScore)
  );
  const { grade, label } = getLetterGrade(totalScore);

  // Top signing
  const sortedByPrice = [...players].sort(
    (a, b) => (b.soldPrice || 0) - (a.soldPrice || 0)
  );
  const topSigning = sortedByPrice[0] || null;

  // Build Best Playing XI (max 4 overseas)
  const bestXI = [];
  let overseasInXI = 0;
  const tryAdd = (p) => {
    if (bestXI.length >= 11) return;
    if (bestXI.some((x) => x.playerId === p.playerId)) return;
    if (p.isOverseas && overseasInXI >= 4) return;
    bestXI.push(p);
    if (p.isOverseas) overseasInXI += 1;
  };

  // Pick 1 WK, 3-4 Bat, 2 AR, 3-4 Bowl first, then fill
  keepers.slice(0, 1).forEach(tryAdd);
  batsmen.slice(0, 4).forEach(tryAdd);
  allRounders.slice(0, 3).forEach(tryAdd);
  bowlers.slice(0, 4).forEach(tryAdd);
  sortedByPrice.forEach(tryAdd);

  // Dynamic Scout Report
  const strengths = [];
  if (batsmen.length >= 3 && avgSR >= 140) strengths.push("explosive batting firepower");
  else if (batsmen.length >= 3) strengths.push("solid top-order batting depth");
  if (bowlers.length >= 3 && avgEcon <= 7.9) strengths.push("stingy wicket-taking bowling");
  else if (bowlers.length >= 3) strengths.push("well-stocked bowling attack");
  if (allRounders.length >= 2) strengths.push("versatile all-rounder flexibility");

  const gaps = [];
  if (keepers.length === 0) gaps.push("missing a specialist wicket-keeper");
  if (bowlers.length < 3) gaps.push("thin specialist bowling options");
  if (batsmen.length < 3) gaps.push("needs more frontline batting cover");
  if (count < 12) gaps.push("short on bench depth");

  const strengthText =
    strengths.length > 0
      ? `Built around ${strengths.join(" and ")}${topSigning ? `, anchored by ${topSigning.name} (₹${topSigning.soldPrice.toFixed(2)} Cr)` : ""}.`
      : `Led by ${topSigning ? topSigning.name : "emerging signings"} across ${count} squad slots.`;

  const gapText =
    gaps.length > 0
      ? ` Watch-out: ${gaps.join(", ")}.`
      : ` Well-balanced 11-ready unit with smart overseas distribution (${overseas.length}/8).`;

  return {
    teamId: team.teamId,
    shortName: team.shortName,
    name: team.name,
    primaryColor: team.primaryColor,
    secondaryColor: team.secondaryColor,
    remainingPurse: team.remainingPurse,
    totalPurse: team.totalPurse,
    spentPurse: spent,
    squadCount: count,
    overseasCount: overseas.length,
    score: totalScore,
    grade,
    verdict: label,
    scoutReport: `${strengthText}${gapText}`,
    roleCounts: {
      Batsman: batsmen.length,
      Bowler: bowlers.length,
      "All-Rounder": allRounders.length,
      "Wicket-Keeper": keepers.length,
    },
    breakdown: {
      depth: depthScore,
      balance: balanceScore,
      impact: impactScore,
      efficiency: efficiencyScore,
    },
    topSigning,
    bestXI,
  };
};

const evaluateRoomSquads = (room) => {
  const ratings = (room.teams || []).map(evaluateTeamSquad);
  ratings.sort((a, b) => b.score - a.score || b.squadCount - a.squadCount);
  return ratings;
};

module.exports = {
  evaluateTeamSquad,
  evaluateRoomSquads,
};
