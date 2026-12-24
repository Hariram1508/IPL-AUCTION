import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import {
  ArrowRight,
  Gavel,
  LockKeyhole,
  LogIn,
  Mail,
  Radio,
  ShieldCheck,
  Trophy,
  UserPlus,
  UserRound,
  UsersRound,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const AuthPage = () => {
  const { login, register, googleAuth } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState("login");
  const [teams, setTeams] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [teamsLoading, setTeamsLoading] = useState(true);
  const [googleButtonWidth, setGoogleButtonWidth] = useState(340);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("TEAM_OWNER");
  const [teamId, setTeamId] = useState("");
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    api
      .get("/teams")
      .then(({ data }) => {
        const list = data.teams || [];
        setTeams(list);
        if (list.length > 0) setTeamId(list[0]._id);
      })
      .catch((err) => {
        addToast(err.response?.data?.message || "Could not load franchises.", "error");
      })
      .finally(() => setTeamsLoading(false));
  }, [addToast]);

  useEffect(() => {
    const updateGoogleButtonWidth = () => {
      setGoogleButtonWidth(Math.max(200, Math.min(340, window.innerWidth - 96)));
    };

    updateGoogleButtonWidth();
    window.addEventListener("resize", updateGoogleButtonWidth);
    return () => window.removeEventListener("resize", updateGoogleButtonWidth);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
        addToast("Welcome back to the auction arena!", "success");
      } else {
        await register({
          name,
          email,
          password,
          role,
          teamId: role === "TEAM_OWNER" ? teamId : null,
        });
        addToast("Account created! Entering arena...", "success");
      }
      navigate("/");
    } catch (err) {
      addToast(err.response?.data?.message || "Authentication failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (response) => {
    if (!response.credential) {
      addToast("Google did not return a sign-in credential.", "error");
      return;
    }

    setSubmitting(true);
    try {
      await googleAuth({
        credential: response.credential,
        intent: mode,
        ...(mode === "register"
          ? {
              name: name.trim(),
              role,
              teamId: role === "TEAM_OWNER" ? teamId : null,
            }
          : {}),
      });
      addToast(
        mode === "register" ? "Google account connected! Entering arena..." : "Welcome back to the auction arena!",
        "success"
      );
      navigate("/");
    } catch (err) {
      addToast(err.response?.data?.message || "Google authentication failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12">
      <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-5 lg:gap-7 items-stretch">
        <section className="relative min-h-[420px] overflow-hidden rounded-[2rem] border border-white/10 bg-[#080b10] p-7 sm:p-10 flex flex-col justify-between shadow-2xl">
          <div
            aria-hidden="true"
            className="absolute -top-32 -right-28 h-96 w-96 rounded-full bg-amber-400/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-48 -left-20 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-48 opacity-20"
            style={{
              background:
                "repeating-linear-gradient(165deg, transparent 0 25px, rgba(255,255,255,0.12) 26px 27px)",
              maskImage: "linear-gradient(to top, black, transparent)",
            }}
          />

          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-amber-300">
              <Radio className="h-3.5 w-3.5" />
              Franchise Draft • Season 2027
            </div>

            <div className="mt-14 sm:mt-20">
              <p className="font-pixel text-[10px] uppercase tracking-[0.28em] text-slate-500">
                Your team. Your strategy.
              </p>
              <h1 className="mt-4 max-w-xl text-5xl sm:text-6xl xl:text-7xl font-black uppercase leading-[0.94] tracking-tight text-white">
                Build a
                <span className="block text-amber-300">champion</span>
                <span className="block">squad.</span>
              </h1>
              <p className="mt-5 max-w-md text-sm leading-6 text-slate-400">
                Step into the auction room, outbid your rivals, and shape the
                franchise you want to lead.
              </p>
            </div>
          </div>

          <div className="relative mt-12 grid grid-cols-3 gap-2 sm:gap-3">
            {[
              { icon: Trophy, value: "10", label: "Franchises" },
              { icon: Radio, value: "LIVE", label: "Bidding" },
              { icon: UsersRound, value: "AI + You", label: "Solo / multiplayer" },
            ].map(({ icon: Icon, value, label }) => (
              <div
                key={label}
                className="rounded-2xl border border-white/10 bg-black/35 p-3 sm:p-4 backdrop-blur"
              >
                <Icon className="h-4 w-4 text-amber-300" />
                <div className="mt-3 text-lg sm:text-xl font-black text-white">
                  {value}
                </div>
                <div className="mt-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {label}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[2rem] border border-white/10 bg-[#0b0d12]/95 p-6 sm:p-8 lg:p-9 shadow-2xl backdrop-blur-xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)]" />
                Player access
              </div>
              <h2 className="mt-3 text-2xl sm:text-3xl font-black text-white">
                {mode === "login" ? "Welcome back." : "Join the auction."}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                {mode === "login"
                  ? "Sign in and get back to your franchise."
                  : "Create your account and choose your role."}
              </p>
            </div>
            <div className="hidden sm:flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/20 bg-amber-300/10">
              <Gavel className="h-5 w-5 text-amber-300" />
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Account access"
            className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-black/60 border border-white/10 mt-7 mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => setMode("login")}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                mode === "login"
                  ? "bg-amber-300 text-black shadow-[0_6px_20px_rgba(252,211,77,0.15)]"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <LogIn className="h-4 w-4" />
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => setMode("register")}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                mode === "register"
                  ? "bg-amber-300 text-black shadow-[0_6px_20px_rgba(252,211,77,0.15)]"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <UserPlus className="h-4 w-4" />
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2"
              >
                Manager name
              </label>
              <div className="relative">
                <UserRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl bg-black/50 border border-white/10 pl-10 pr-3.5 py-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-amber-300/70 focus:ring-2 focus:ring-amber-300/10"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2"
            >
              Email address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl bg-black/50 border border-white/10 pl-10 pr-3.5 py-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-amber-300/70 focus:ring-2 focus:ring-amber-300/10"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2"
            >
              Password
            </label>
            <div className="relative">
              <LockKeyhole className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl bg-black/50 border border-white/10 pl-10 pr-3.5 py-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-amber-300/70 focus:ring-2 focus:ring-amber-300/10"
              />
            </div>
          </div>

          {mode === "register" && (
            <>
              <div>
                <label
                  htmlFor="auth-role"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2"
                >
                  Choose your role
                </label>
                <select
                  id="auth-role"
                  name="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-xl bg-black/50 border border-white/10 px-3.5 py-3 text-sm text-white focus:outline-none focus:border-amber-300/70"
                >
                  <option value="TEAM_OWNER">Franchise Owner (Bidder)</option>
                  <option value="SPECTATOR">Spectator (Viewer)</option>
                  <option value="AUCTIONEER">Auctioneer (authorized email only)</option>
                </select>
              </div>

              {role === "TEAM_OWNER" && (
                <div>
                  <label
                    htmlFor="auth-team"
                    className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2"
                  >
                    Pick your franchise
                  </label>
                  <select
                    id="auth-team"
                    name="teamId"
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                    required
                    disabled={teamsLoading || teams.length === 0}
                    className="w-full rounded-xl bg-black/50 border border-white/10 px-3.5 py-3 text-sm text-white focus:outline-none focus:border-amber-300/70 disabled:opacity-50"
                  >
                    {teams.length === 0 && (
                      <option value="">
                        {teamsLoading ? "Loading franchises..." : "No franchises available"}
                      </option>
                    )}
                    {teams.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.shortName} — {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          {mode === "login" && (
            <div className="flex items-center gap-2 rounded-xl border border-white/5 bg-white/[0.025] px-3 py-2.5 text-[10px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Secure sign-in • Your franchise progress stays yours
            </div>
          )}

          <button
            type="submit"
            disabled={
              submitting ||
              (mode === "register" &&
                role === "TEAM_OWNER" &&
                (teamsLoading || teams.length === 0))
            }
            className="group mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-300 py-3.5 text-sm font-black text-black shadow-[0_10px_30px_rgba(252,211,77,0.12)] transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              "Entering the arena..."
            ) : (
              <>
                {mode === "login" ? "Enter the arena" : "Create player account"}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </>
            )}
          </button>

          <p className="pt-1 text-center text-[10px] leading-5 text-slate-600">
            By continuing, you agree to play fair and respect every bid.
          </p>
          </form>

          <div className="my-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-600">
            <span className="h-px flex-1 bg-white/10" />
            or continue with
            <span className="h-px flex-1 bg-white/10" />
          </div>

          {googleClientId ? (
            <div className="flex justify-center">
              <GoogleOAuthProvider clientId={googleClientId}>
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => addToast("Google sign-in was not completed.", "error")}
                  text={mode === "register" ? "signup_with" : "signin_with"}
                  theme="filled_black"
                  shape="rectangular"
                  width={googleButtonWidth}
                />
              </GoogleOAuthProvider>
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-center text-xs text-slate-500">
              Google is optional. Email and password sign-in works above.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default AuthPage;
