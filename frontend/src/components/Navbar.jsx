import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Gavel,
  Trophy,
  Users,
  BarChart3,
  Home,
  Volume2,
  VolumeX,
  LogOut,
  LogIn,
  Radio,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { soundFX } from "../utils/sound";

const Navbar = ({
  auctionStatus = "WAITING",
  onlineCount = 0,
  activeRoomCode = "MAIN",
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [muted, setMuted] = useState(soundFX.isMuted());
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleSound = () => {
    const next = !muted;
    soundFX.setMuted(next);
    setMuted(next);
  };

  const navItems = [
    { to: "/", label: "Lobby", icon: Home },
    { to: `/room/${activeRoomCode}`, label: "Live Arena", icon: Gavel },
    { to: `/teams?room=${activeRoomCode}`, label: "Franchises", icon: Trophy },
    { to: "/players", label: "Player Pool", icon: Users },
    { to: `/analytics?room=${activeRoomCode}`, label: "Scout & Analytics", icon: BarChart3 },
  ];

  const statusPill =
    {
      LIVE: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
      PAUSED: "bg-amber-500/15 text-amber-300 border-amber-500/40",
      COMPLETED: "bg-purple-500/15 text-purple-300 border-purple-500/40",
      WAITING: "bg-slate-700/50 text-slate-300 border-slate-600/50",
    }[auctionStatus] || "bg-slate-700/50 text-slate-300 border-slate-600/50";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070b16]/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
            <Gavel className="h-5 w-5 text-slate-950" />
          </div>
          <div>
            <div className="font-extrabold tracking-tight text-base leading-none text-white">
              IPL <span className="text-amber-400">AUCTION</span>
            </div>
            <div className="text-[11px] text-slate-400 font-medium flex items-center gap-1.5 mt-0.5">
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full border text-[10px] font-semibold ${statusPill}`}
              >
                {auctionStatus === "LIVE" && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                )}
                {auctionStatus}
              </span>
              <span className="text-[10px] font-bold text-amber-300/90">
                {activeRoomCode}
              </span>
              {onlineCount > 0 && (
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Radio className="h-3 w-3 text-sky-400" />
                  {onlineCount}
                </span>
              )}
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          {navItems.map(({ to, label, icon: Icon }) => {
            const baseRoute = to.split("?")[0];
            return (
              <NavLink
                key={label}
                to={to}
                end={baseRoute === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                      : "text-slate-300 hover:text-white hover:bg-slate-800/70"
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleSound}
            title={muted ? "Unmute sound effects" : "Mute sound effects"}
            className="p-2 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white hover:border-slate-700 transition cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-slate-500" />
            ) : (
              <Volume2 className="h-4 w-4 text-amber-400" />
            )}
          </button>

          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              <div
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 text-xs"
                style={
                  user.team?.primaryColor
                    ? { borderColor: `${user.team.primaryColor}66` }
                    : undefined
                }
              >
                {user.team ? (
                  <span
                    className="px-1.5 py-0.5 rounded font-bold text-[11px]"
                    style={{
                      backgroundColor: user.team.primaryColor,
                      color: "#0f172a",
                    }}
                  >
                    {user.team.shortName}
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded font-bold text-[11px] bg-amber-500/20 text-amber-300">
                    {user.role === "AUCTIONEER" ? "AUCTIONEER" : "VIEWER"}
                  </span>
                )}
                <span className="font-medium text-slate-200 max-w-28 truncate">
                  {user.name}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
                title="Switch role / Log out"
                className="p-2 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg border border-slate-800 bg-slate-900/70 text-slate-300 cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-800 bg-[#070b16] px-4 py-3 space-y-1.5">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={label}
              to={to}
              end={to === "/"}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isActive
                    ? "bg-amber-500/15 text-amber-300"
                    : "text-slate-300 hover:bg-slate-800/70"
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </div>
      )}
    </header>
  );
};

export default Navbar;
