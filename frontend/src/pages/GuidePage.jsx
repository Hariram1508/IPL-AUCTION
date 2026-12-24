import { Link } from "react-router-dom";
import { Gavel, Bot, Sparkles, Download, ArrowLeftRight, Shield } from "lucide-react";

const GuidePage = () => {
  const rules = [
    {
      icon: Gavel,
      title: "1. Formats & Budgets",
      body: "Choose IPL Mega Auction (25 players, ₹120 Cr, max 8 overseas), 11-Player Classic (11 players, ₹80 Cr, max 4 overseas), or 5-Player Sprint (5 players, ₹40 Cr, max 2 overseas).",
    },
    {
      icon: Bot,
      title: "2. Solo vs AI & Multiplayer",
      body: "Play Solo instantly against 9 autonomous AI franchises with realistic marquee/capped valuations, or create a Multiplayer Room with a 6-character code for friends.",
    },
    {
      icon: Shield,
      title: "3. Official Bid Increments & Pass Consensus",
      body: "Bids step up automatically (+₹0.10 Cr under 1 Cr, +₹0.20 Cr up to 2 Cr, +₹0.25 Cr up to 5 Cr, +₹0.50 Cr above 5 Cr). Use Pass Lot to skip unwanted players immediately.",
    },
    {
      icon: Sparkles,
      title: "4. AI Scout Ratings (0–100)",
      body: "Once an auction completes, the Scout Engine evaluates every roster across wicketkeeping, bowling depth, batting balance, overseas quota, and purse efficiency to crown a champion.",
    },
    {
      icon: Download,
      title: "5. High-Res Squad Poster PNG",
      body: "Export any team's full squad or custom Playing XI as a crisp high-resolution PNG poster directly from the Auction Summary.",
    },
    {
      icon: ArrowLeftRight,
      title: "6. Post-Auction Player Trading",
      body: "Swap players or run cash transfers between franchises post-auction with real-time purse validation and automatic Scout Score updates.",
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      <div className="space-y-2">
        <span className="font-pixel text-[10px] px-2.5 py-1 rounded bg-white/10 text-slate-300 uppercase">
          Rulebook & Demo Guide
        </span>
        <h1 className="font-pixel text-2xl sm:text-3xl text-white uppercase">
          How CrickAuction Works
        </h1>
        <p className="text-sm text-slate-400">
          Everything you need to run a smooth live IPL Mega Auction demo.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rules.map(({ icon: Icon, title, body }) => (
          <div key={title} className="surface-card rounded-2xl p-5 space-y-2">
            <div className="flex items-center gap-2.5 text-white font-bold text-sm">
              <Icon className="h-4 w-4 text-white" />
              {title}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">{body}</p>
          </div>
        ))}
      </div>

      <div className="surface-main rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-bold text-white">Ready to test the full flow?</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Launch a 5-Player Sprint solo room or view the completed #SHOW26 Scout Summary.
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link
            to="/"
            className="px-4 py-2.5 rounded-xl bg-white text-black font-black text-xs uppercase"
          >
            Go to Arena Hub
          </Link>
          <Link
            to="/summary/SHOW26"
            className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-white font-bold text-xs"
          >
            View #SHOW26
          </Link>
        </div>
      </div>
    </div>
  );
};

export default GuidePage;
