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
  Menu,
  X,
  BookOpen,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { soundFX } from "../utils/sound";

const Navbar = () => {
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
    { to: "/", label: "Arena", icon: Home },
    { to: "/lobby/DEMO26", label: "Demo Lobby", icon: Gavel },
    { to: "/summary/SHOW26", label: "Scout Showcase", icon: Sparkles },
    { to: "/teams", label: "Franchises", icon: Trophy },
    { to: "/players", label: "Players", icon: Users },
    { to: "/analytics", label: "Stats", icon: BarChart3 },
    { to: "/guide", label: "Guide", icon: BookOpen },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3 shrink-0 group">
          <div className="h-9 w-9 rounded-xl bg-white text-black flex items-center justify-center shadow-[0_8px_24px_rgba(255,255,255,0.12)] group-hover:scale-105 transition-transform">
            <Gavel className="h-4 w-4" />
          </div>
          <div>
            <div className="font-pixel text-sm tracking-tight text-white leading-none">
              CRICK<span className="text-slate-400">AUCTION</span>
            </div>
            <div className="text-[10px] text-slate-500 font-medium tracking-wider uppercase mt-1">
              IPL Mega Simulator
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-white text-black"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`
              }
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleSound}
            title={muted ? "Unmute sound effects" : "Mute sound effects"}
            className="p-2 rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-slate-500" />
            ) : (
              <Volume2 className="h-4 w-4 text-white" />
            )}
          </button>

          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/10 bg-[#0e1015] text-xs">
                {user.team ? (
                  <span
                    className="px-1.5 py-0.5 rounded font-black text-[10px] text-black"
                    style={{ backgroundColor: user.team.primaryColor || "#fff" }}
                  >
                    {user.team.shortName}
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded font-pixel text-[9px] bg-white/10 text-white">
                    {user.role === "AUCTIONEER" ? "HOST" : "FAN"}
                  </span>
                )}
                <span className="font-medium text-slate-200 max-w-24 truncate">
                  {user.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
                title="Sign out"
                className="p-2 rounded-xl border border-white/10 bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-200 text-black font-bold text-xs transition"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-xl border border-white/10 bg-white/5 text-slate-300 cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#08090c] px-4 py-3 space-y-1.5">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium ${
                  isActive
                    ? "bg-white text-black font-bold"
                    : "text-slate-300 hover:bg-white/5"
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
