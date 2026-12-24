const MODE_MIN_SQUAD = {
  mini: 18,
  mega: 11,
  hundred: 11,
  sprint11: 11,
  sprint5: 5,
};

const toGrade = (score) => {
  if (score >= 90) return "A+";
  if (score >= 82) return "A";
  if (score >= 74) return "B+";
  if (score >= 65) return "B";
  if (score >= 52) return "C+";
  return "C";
};

const evaluateSingleTeam = (team, mode = "mega", totalBudget = 120) => {
  const squad = team.squad || [];
  const minRequired = MODE_MIN_SQUAD[mode] || 11;

  if (squad.length === 0) {
    return {
      teamId: String(team.teamId),
      shortName: team.shortName,
      name: team.name,
      primaryColor: team.primaryColor,
      score: 0,
      grade: "N/A",
      disqualified: true,
      disqualifyReason: "No players drafted",
      verdict: "Empty roster — no players acquired during the auction.",
      strengths: [],
      gaps: ["Zero signings completed"],
      squadCount: 0,
      overseasCount: 0,
      spentPurse: 0,
      roleCounts: { Batsman: 0, Bowler: 0, "All-Rounder": 0, "Wicket-Keeper": 0 },
    };
  }

  const roleCounts = {
    Batsman: 0,
    Bowler: 0,
    "All-Rounder": 0,
    "Wicket-Keeper": 0,
  };

  let overseasCount = 0;
  let marqueeCount = 0;
  let totalRuns = 0;
  let totalWickets = 0;
  let totalMatches = 0;
  let playersWithStats = 0;

  for (const p of squad) {
    if (roleCounts[p.role] !== undefined) roleCounts[p.role] += 1;
    if (p.isOverseas) overseasCount += 1;
    if (p.category === "Marquee") marqueeCount += 1;
    if (p.statsAvailable === false) continue;
    playersWithStats += 1;
    totalRuns += Number(p.runs) || 0;
    totalWickets += Number(p.wickets) || 0;
    totalMatches += Number(p.iplMatches) || 0;
  }

  const spent = Math.round((totalBudget - (team.remainingPurse ?? totalBudget)) * 100) / 100;
  const disqualified = squad.length < minRequired;

  // Component scores (out of 100)
  // 1. Playing XI / Core Depth (30 pts)
  const targetSize =
    mode === "sprint5" ? 5 :
    mode === "hundred" ? 15 :
    mode === "sprint11" ? 11 :
    mode === "mini" ? 18 :
    18;
  const depthRatio = Math.min(1, squad.length / targetSize);
  let score = depthRatio * 30;

  // 2. Role Balance (30 pts)
  const hasWK = roleCounts["Wicket-Keeper"] >= 1;
  const bowlingOptions = roleCounts.Bowler + roleCounts["All-Rounder"];
  const battingOptions = roleCounts.Batsman + roleCounts["Wicket-Keeper"] + roleCounts["All-Rounder"];

  if (hasWK) score += 8;
  score += Math.min(11, bowlingOptions * (mode === "sprint5" ? 5.5 : 2.2));
  score += Math.min(11, battingOptions * (mode === "sprint5" ? 3.7 : 1.8));

  // 3. Star Quality & Experience (25 pts)
  const avgMatches = totalMatches / Math.max(1, playersWithStats);
  if (playersWithStats > 0) {
    score += Math.min(12, (avgMatches / 75) * 12);
    score += Math.min(5, (totalRuns / 10000) * 3 + (totalWickets / 400) * 2);
  }
  score += Math.min(8, marqueeCount * 3.5);

  // 4. Purse & Overseas Efficiency (15 pts)
  const purseUtilization = spent / Math.max(1, totalBudget);
  if (purseUtilization >= 0.65 && purseUtilization <= 0.99) score += 10;
  else score += Math.min(10, purseUtilization * 11);

  if (overseasCount >= 1 && overseasCount <= (mode === "sprint5" ? 2 : mode === "sprint11" ? 4 : 8)) {
    score += 5;
  }

  const finalScore = Math.max(25, Math.min(98, Math.round(score)));

  const strengths = [];
  const gaps = [];

  if (hasWK) strengths.push("Reliable wicket-keeping option secured");
  else gaps.push("Missing a specialist Wicket-Keeper");

  if (bowlingOptions >= (mode === "sprint5" ? 2 : 5)) {
    strengths.push(`Strong ${bowlingOptions}-option bowling attack`);
  } else {
    gaps.push("Thin bowling depth for 20-over phases");
  }

  if (marqueeCount >= 2) strengths.push(`${marqueeCount} marquee match-winners`);
  if (roleCounts["All-Rounder"] >= 2) strengths.push("Flexible all-rounder balance");
  if (battingOptions < (mode === "sprint5" ? 3 : 6)) gaps.push("Needs stronger top/middle-order batting");
  if (disqualified) gaps.push(`Under minimum ${minRequired} players (${squad.length} drafted)`);

  const verdict = disqualified
    ? `Incomplete ${mode.toUpperCase()} squad (${squad.length}/${minRequired} min). Strong core pieces, needs full XI depth.`
    : finalScore >= 85
    ? `Title-contender roster with ${marqueeCount} marquee stars, ${bowlingOptions} bowling options, and sharp purse efficiency.`
    : finalScore >= 72
    ? `Balanced ${squad.length}-player squad with competitive batting depth and reliable multi-phase bowling.`
    : `Value-driven squad with solid pieces, though thin in ${gaps[0]?.toLowerCase() || "specialized depth"}.`;

  return {
    teamId: String(team.teamId),
    shortName: team.shortName,
    name: team.name,
    primaryColor: team.primaryColor,
    score: finalScore,
    grade: toGrade(finalScore),
    disqualified,
    disqualifyReason: disqualified ? `Below minimum ${minRequired} players` : null,
    verdict,
    strengths: strengths.slice(0, 3),
    gaps: gaps.slice(0, 2),
    squadCount: squad.length,
    overseasCount,
    spentPurse: spent,
    roleCounts,
  };
};

const generateScoutReport = (room) => {
  const rankings = (room.roomTeams || [])
    .map((team) => evaluateSingleTeam(team, room.mode, room.totalBudget))
    .sort((a, b) => {
      if (a.disqualified !== b.disqualified) return a.disqualified ? 1 : -1;
      if (b.score !== a.score) return b.score - a.score;
      return b.squadCount - a.squadCount;
    });

  const winner = rankings.find((r) => !r.disqualified) || rankings[0] || null;

  return {
    generatedAt: new Date().toISOString(),
    mode: room.mode,
    winnerTeamId: winner?.teamId || null,
    winnerShortName: winner?.shortName || null,
    winnerName: winner?.name || null,
    winnerScore: winner?.score || 0,
    winnerVerdict: winner
      ? `${winner.name} (${winner.shortName}) tops the Scout Index at ${winner.score}/100 (${winner.grade}) — ${winner.verdict}`
      : "No eligible squads evaluated yet.",
    rankings,
  };
};

module.exports = {
  generateScoutReport,
  evaluateSingleTeam,
};
