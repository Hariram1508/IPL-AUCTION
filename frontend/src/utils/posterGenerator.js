import { formatCr } from "./formatters";

const drawRoundedRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

export const downloadSquadPoster = (team, rating = null) => {
  const width = 1400;
  const height = 1800;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const primary = team.primaryColor || "#f59e0b";

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#0b132b");
  bgGrad.addColorStop(0.5, "#060913");
  bgGrad.addColorStop(1, "#04060d");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle franchise radial glow
  const glow = ctx.createRadialGradient(1150, 220, 40, 1150, 220, 650);
  glow.addColorStop(0, `${primary}44`);
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Top Accent Bar
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, width, 16);

  // Header Badge
  drawRoundedRect(ctx, 70, 65, 160, 160, 28);
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.fillStyle = "#090d16";
  ctx.font = "900 54px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(team.shortName, 150, 148);

  // Team Name & Subtitle
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fbbf24";
  ctx.font = "700 22px Inter, system-ui, sans-serif";
  ctx.fillText("IPL AUCTION OFFICIAL SQUAD POSTER", 265, 105);

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 54px Inter, system-ui, sans-serif";
  ctx.fillText(team.name, 265, 168);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 24px Inter, system-ui, sans-serif";
  ctx.fillText(`${team.city || "India"} • Season 2026 Draft`, 265, 212);

  // Scout Rating Card (top right)
  if (rating && rating.grade && rating.grade !== "-") {
    drawRoundedRect(ctx, 1070, 65, 260, 160, 24);
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = primary;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 18px Inter, system-ui, sans-serif";
    ctx.fillText("SCOUT GRADE", 1200, 104);

    ctx.fillStyle = "#fbbf24";
    ctx.font = "900 62px Inter, system-ui, sans-serif";
    ctx.fillText(rating.grade, 1200, 168);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 20px Inter, system-ui, sans-serif";
    ctx.fillText(`${rating.score}/100 • ${rating.verdict}`, 1200, 204);
  }

  // KPI Strip
  const players = team.players || [];
  const overseasCount = players.filter((p) => p.isOverseas).length;
  const spent = Math.max(0, (team.totalPurse || 120) - (team.remainingPurse || 0));
  const kpis = [
    { label: "REMAINING PURSE", value: formatCr(team.remainingPurse) },
    { label: "TOTAL SPENT", value: formatCr(spent) },
    { label: "SQUAD SIZE", value: `${players.length} / 25` },
    { label: "OVERSEAS", value: `${overseasCount} / 8` },
  ];

  kpis.forEach((kpi, i) => {
    const x = 70 + i * 320;
    drawRoundedRect(ctx, x, 270, 295, 110, 20);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 17px Inter, system-ui, sans-serif";
    ctx.fillText(kpi.label, x + 24, 310);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 32px Inter, system-ui, sans-serif";
    ctx.fillText(kpi.value, x + 24, 354);
  });

  // Top Signing Banner
  const sorted = [...players].sort((a, b) => (b.soldPrice || 0) - (a.soldPrice || 0));
  const topBuy = sorted[0];
  if (topBuy) {
    drawRoundedRect(ctx, 70, 410, 1260, 105, 22);
    ctx.fillStyle = `${primary}22`;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `${primary}88`;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#fbbf24";
    ctx.font = "800 18px Inter, system-ui, sans-serif";
    ctx.fillText(
      topBuy.isRetained ? "MARQUEE RETENTION" : "TOP AUCTION SIGNING",
      100,
      448
    );

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 34px Inter, system-ui, sans-serif";
    ctx.fillText(`${topBuy.name} (${topBuy.role})`, 100, 492);

    ctx.textAlign = "right";
    ctx.fillStyle = "#fbbf24";
    ctx.font = "900 38px Inter, system-ui, sans-serif";
    ctx.fillText(formatCr(topBuy.soldPrice), 1300, 482);
  }

  // Roster Grid by Role (2x2)
  const roleGroups = [
    { title: "BATSMEN", items: players.filter((p) => p.role === "Batsman"), color: "#38bdf8" },
    { title: "ALL-ROUNDERS", items: players.filter((p) => p.role === "All-Rounder"), color: "#34d399" },
    { title: "WICKET-KEEPERS", items: players.filter((p) => p.role === "Wicket-Keeper"), color: "#fbbf24" },
    { title: "BOWLERS", items: players.filter((p) => p.role === "Bowler"), color: "#fb7185" },
  ];

  roleGroups.forEach((group, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const boxX = 70 + col * 645;
    const boxY = 550 + row * 500;
    const boxW = 615;
    const boxH = 470;

    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 22);
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(51, 65, 85, 0.8)";
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = group.color;
    ctx.font = "800 22px Inter, system-ui, sans-serif";
    ctx.fillText(`${group.title} (${group.items.length})`, boxX + 26, boxY + 46);

    ctx.fillStyle = "rgba(51, 65, 85, 0.7)";
    ctx.fillRect(boxX + 26, boxY + 64, boxW - 52, 2);

    if (group.items.length === 0) {
      ctx.fillStyle = "#64748b";
      ctx.font = "500 20px Inter, system-ui, sans-serif";
      ctx.fillText("No players signed in this role", boxX + 26, boxY + 115);
    } else {
      group.items.slice(0, 8).forEach((p, pIdx) => {
        const y = boxY + 104 + pIdx * 44;
        ctx.textAlign = "left";
        ctx.fillStyle = "#f1f5f9";
        ctx.font = "700 21px Inter, system-ui, sans-serif";
        const tag = `${p.isOverseas ? "✈ " : ""}${p.name}${p.isRetained ? " [RET]" : ""}`;
        ctx.fillText(tag, boxX + 26, y);

        ctx.textAlign = "right";
        ctx.fillStyle = "#fbbf24";
        ctx.font = "800 21px Inter, system-ui, sans-serif";
        ctx.fillText(formatCr(p.soldPrice || p.basePrice), boxX + boxW - 26, y);
      });
    }
  });

  // Scout Report Footer
  drawRoundedRect(ctx, 70, 1580, 1260, 145, 22);
  ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(71, 85, 105, 0.7)";
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#38bdf8";
  ctx.font = "800 18px Inter, system-ui, sans-serif";
  ctx.fillText("SCOUT ASSESSMENT", 100, 1618);

  const report =
    rating?.scoutReport ||
    `${team.name} completed the auction with ${players.length} players and ${formatCr(team.remainingPurse)} remaining.`;

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "500 22px Inter, system-ui, sans-serif";
  // Simple word-wrap across 2 lines
  const words = report.split(" ");
  let line1 = "";
  let line2 = "";
  for (const w of words) {
    if ((line1 + " " + w).length <= 92) {
      line1 = line1 ? `${line1} ${w}` : w;
    } else {
      line2 = line2 ? `${line2} ${w}` : w;
    }
  }
  ctx.fillText(line1, 100, 1658);
  if (line2) ctx.fillText(line2.slice(0, 96), 100, 1692);

  // Trigger download
  const link = document.createElement("a");
  link.download = `${team.shortName}-IPL-Squad-Poster.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
};
