import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gavel, LogIn, UserPlus } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const AuthPage = () => {
  const { login, register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState("login");
  const [teams, setTeams] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("TEAM_OWNER");
  const [teamId, setTeamId] = useState("");

  useEffect(() => {
    api
      .get("/teams")
      .then(({ data }) => {
        const list = data.teams || [];
        setTeams(list);
        if (list.length > 0) setTeamId(list[0]._id);
      })
      .catch(() => {});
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
      navigate("/auction");
    } catch (err) {
      addToast(err.response?.data?.message || "Authentication failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-7 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-2xl bg-amber-500 flex items-center justify-center">
            <Gavel className="h-5 w-5 text-slate-950" />
          </div>
          <div>
            <h1 className="text-xl font-black text-white">
              {mode === "login" ? "Sign In" : "Create Franchise Account"}
            </h1>
            <p className="text-xs text-slate-400">
              Join multiplayer IPL Mega Auction sessions
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 mb-6">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === "login"
                ? "bg-amber-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === "register"
                ? "bg-amber-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., MS Dhoni / Rahul"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@franchise.com"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          {mode === "register" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="TEAM_OWNER">Franchise Owner (Bidder)</option>
                  <option value="AUCTIONEER">Chief Auctioneer (Host)</option>
                  <option value="SPECTATOR">Spectator (Viewer)</option>
                </select>
              </div>

              {role === "TEAM_OWNER" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Select Franchise
                  </label>
                  <select
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  >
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

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm transition cursor-pointer mt-2"
          >
            {submitting
              ? "Please wait..."
              : mode === "login"
              ? "Sign In & Enter Arena"
              : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AuthPage;
