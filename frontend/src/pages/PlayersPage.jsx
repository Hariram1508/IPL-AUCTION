import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Trash2,
  Edit3,
  Plane,
  Users,
  X,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  CATEGORY_COLORS,
  ROLE_COLORS,
  formatCr,
  getCountryMeta,
} from "../utils/formatters";

const EMPTY_FORM = {
  name: "",
  country: "India",
  role: "Batsman",
  category: "Capped",
  basePrice: 1,
  isOverseas: false,
  setNumber: 1,
  age: 25,
  battingStyle: "Right-Hand Bat",
  bowlingStyle: "None",
  iplMatches: 0,
  runs: 0,
  wickets: 0,
  strikeRate: 130,
};

const PlayersPage = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isAuctioneer = user?.role === "AUCTIONEER";

  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("set");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadPlayers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (role) params.set("role", role);
      if (status) params.set("status", status);
      if (category) params.set("category", category);
      if (sort && sort !== "set") params.set("sort", sort);

      const { data } = await api.get(`/players?${params.toString()}`);
      setPlayers(data.players || []);
    } catch (err) {
      addToast(err.response?.data?.message || "Failed to load players", "error");
    } finally {
      setLoading(false);
    }
  }, [search, role, status, category, sort, addToast]);

  useEffect(() => {
    const timer = setTimeout(loadPlayers, 200);
    return () => clearTimeout(timer);
  }, [loadPlayers]);

  const openCreateModal = () => {
    setEditingPlayer(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (player) => {
    setEditingPlayer(player);
    setForm({
      name: player.name,
      country: player.country,
      role: player.role,
      category: player.category || "Capped",
      basePrice: player.basePrice,
      isOverseas: Boolean(player.isOverseas),
      setNumber: player.setNumber || 1,
      age: player.age || 26,
      battingStyle: player.battingStyle || "Right-Hand Bat",
      bowlingStyle: player.bowlingStyle || "None",
      iplMatches: player.iplMatches || 0,
      runs: player.runs || 0,
      wickets: player.wickets || 0,
      strikeRate: player.strikeRate || 0,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingPlayer) {
        await api.put(`/players/${editingPlayer._id}`, form);
        addToast("Player updated!", "success");
      } else {
        await api.post("/players", form);
        addToast("Player added to auction pool!", "success");
      }
      setModalOpen(false);
      loadPlayers();
    } catch (err) {
      addToast(err.response?.data?.message || "Failed to save player", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (player) => {
    try {
      await api.delete(`/players/${player._id}`);
      addToast(`Deleted ${player.name}`, "success");
      loadPlayers();
    } catch (err) {
      addToast(err.response?.data?.message || "Cannot delete player", "error");
    }
  };

  const statusBadge = (st) => {
    if (st === "SOLD") return "bg-emerald-500/15 text-emerald-300 border-emerald-500/40";
    if (st === "UNSOLD") return "bg-rose-500/15 text-rose-300 border-rose-500/40";
    if (st === "IN_AUCTION") return "bg-amber-500/20 text-amber-300 border-amber-500/50 animate-pulse";
    return "bg-sky-500/15 text-sky-300 border-sky-500/35";
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <Users className="h-6 w-6 text-sky-400" />
            Auction Player Registry ({players.length})
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Browse marquee, capped, and uncapped cricketers available for bidding
          </p>
        </div>

        {isAuctioneer && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add New Player
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search player name..."
            className="w-full rounded-xl bg-slate-950 border border-slate-700 pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
          />
        </div>

        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-200 focus:outline-none"
        >
          <option value="">All Roles</option>
          <option value="Batsman">Batsman</option>
          <option value="Bowler">Bowler</option>
          <option value="All-Rounder">All-Rounder</option>
          <option value="Wicket-Keeper">Wicket-Keeper</option>
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-200 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="AVAILABLE">Available</option>
          <option value="IN_AUCTION">In Auction</option>
          <option value="SOLD">Sold</option>
          <option value="UNSOLD">Unsold</option>
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-200 focus:outline-none"
        >
          <option value="">All Categories</option>
          <option value="Marquee">Marquee</option>
          <option value="Capped">Capped</option>
          <option value="Uncapped">Uncapped</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-200 focus:outline-none"
        >
          <option value="set">Sort: Set Order</option>
          <option value="price_desc">Base Price: High → Low</option>
          <option value="price_asc">Base Price: Low → High</option>
          <option value="sold_desc">Sold Price: High → Low</option>
          <option value="name_asc">Name: A → Z</option>
        </select>
      </div>

      {/* Players Grid */}
      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading players...</div>
      ) : players.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-12 text-center text-slate-400">
          No players match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {players.map((p) => {
            const c = getCountryMeta(p.country);
            const rs = ROLE_COLORS[p.role] || ROLE_COLORS.Batsman;
            const cs = CATEGORY_COLORS[p.category] || CATEGORY_COLORS.Capped;

            return (
              <div
                key={p._id}
                className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 flex flex-col justify-between gap-3 hover:border-slate-700 transition"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base">{c.flag}</span>
                        <h3 className="font-bold text-base text-white">{p.name}</h3>
                        {p.isOverseas && (
                          <Plane className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {p.country} • Set {p.setNumber || 1} •{" "}
                        {p.statsAvailable === false
                          ? "Career stats unavailable"
                          : `${p.iplMatches || 0} IPL Matches`}
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${statusBadge(
                        p.status
                      )}`}
                    >
                      {p.status}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${rs.bg} ${rs.text} ${rs.border}`}
                    >
                      {p.role}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${cs}`}
                    >
                      {p.category}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="text-slate-400">
                      {p.status === "SOLD" ? "Sold Price: " : "Base Price: "}
                    </span>
                    <strong className="text-amber-300 tabular-nums">
                      {formatCr(p.status === "SOLD" ? p.soldPrice : p.basePrice)}
                    </strong>
                    {p.status === "SOLD" && p.soldTo && (
                      <span
                        className="ml-2 px-1.5 py-0.5 rounded font-bold text-[10px] text-slate-950"
                        style={{
                          backgroundColor: p.soldTo.primaryColor || "#f59e0b",
                        }}
                      >
                        {p.soldTo.shortName}
                      </span>
                    )}
                  </div>

                  {isAuctioneer && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        title="Edit player"
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {p.status !== "SOLD" && p.status !== "IN_AUCTION" && (
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          title="Delete player"
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Player Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-white">
                {editingPlayer ? "Edit Player" : "Add Player to Pool"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="block text-slate-300 font-semibold mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Country</label>
                <input
                  type="text"
                  required
                  value={form.country}
                  onChange={(e) => {
                    const c = e.target.value;
                    setForm({
                      ...form,
                      country: c,
                      isOverseas: c.trim().toLowerCase() !== "india",
                    });
                  }}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Role</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="Batsman">Batsman</option>
                  <option value="Bowler">Bowler</option>
                  <option value="All-Rounder">All-Rounder</option>
                  <option value="Wicket-Keeper">Wicket-Keeper</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="Marquee">Marquee</option>
                  <option value="Capped">Capped</option>
                  <option value="Uncapped">Uncapped</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Base Price (Cr)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.2"
                  required
                  value={form.basePrice}
                  onChange={(e) =>
                    setForm({ ...form, basePrice: Number(e.target.value) })
                  }
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  IPL Matches
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.iplMatches}
                  onChange={(e) =>
                    setForm({ ...form, iplMatches: Number(e.target.value) })
                  }
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Runs</label>
                <input
                  type="number"
                  min="0"
                  value={form.runs}
                  onChange={(e) =>
                    setForm({ ...form, runs: Number(e.target.value) })
                  }
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Wickets</label>
                <input
                  type="number"
                  min="0"
                  value={form.wickets}
                  onChange={(e) =>
                    setForm({ ...form, wickets: Number(e.target.value) })
                  }
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                />
              </div>

              <div className="flex items-center gap-2 pt-4">
                <input
                  id="overseasCheck"
                  type="checkbox"
                  checked={form.isOverseas}
                  onChange={(e) =>
                    setForm({ ...form, isOverseas: e.target.checked })
                  }
                />
                <label htmlFor="overseasCheck" className="text-slate-200 font-semibold">
                  Overseas Player
                </label>
              </div>

              <div className="col-span-2 pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold cursor-pointer"
                >
                  {saving ? "Saving..." : editingPlayer ? "Update Player" : "Create Player"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlayersPage;
