export const formatCr = (amount) => {
  const num = Number(amount) || 0;
  return `₹${num.toFixed(2)} Cr`;
};

export const formatLakhOrCr = (amount) => {
  const num = Number(amount) || 0;
  if (num > 0 && num < 1) {
    return `₹${Math.round(num * 100)} L`;
  }
  return `₹${num.toFixed(2)} Cr`;
};

export const roundCr = (val) => Math.round(Number(val) * 100) / 100;

export const getInitials = (name = "") => {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
};

const COUNTRY_META = {
  India: { flag: "🇮🇳", code: "IND" },
  Australia: { flag: "🇦🇺", code: "AUS" },
  England: { flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", code: "ENG" },
  "South Africa": { flag: "🇿🇦", code: "SA" },
  "New Zealand": { flag: "🇳🇿", code: "NZ" },
  "West Indies": { flag: "🌴", code: "WI" },
  Afghanistan: { flag: "🇦🇫", code: "AFG" },
  "Sri Lanka": { flag: "🇱🇰", code: "SL" },
  Bangladesh: { flag: "🇧🇩", code: "BAN" },
};

export const getCountryMeta = (country = "") => {
  return (
    COUNTRY_META[country] || {
      flag: "🌍",
      code: country.slice(0, 3).toUpperCase() || "INT",
    }
  );
};

export const ROLE_COLORS = {
  Batsman: {
    bg: "bg-sky-500/15",
    text: "text-sky-300",
    border: "border-sky-500/30",
    hex: "#38bdf8",
  },
  Bowler: {
    bg: "bg-rose-500/15",
    text: "text-rose-300",
    border: "border-rose-500/30",
    hex: "#fb7185",
  },
  "All-Rounder": {
    bg: "bg-emerald-500/15",
    text: "text-emerald-300",
    border: "border-emerald-500/30",
    hex: "#34d399",
  },
  "Wicket-Keeper": {
    bg: "bg-amber-500/15",
    text: "text-amber-300",
    border: "border-amber-500/30",
    hex: "#fbbf24",
  },
};

export const CATEGORY_COLORS = {
  Marquee: "bg-amber-500/20 text-amber-300 border-amber-400/40",
  Capped: "bg-indigo-500/20 text-indigo-300 border-indigo-400/35",
  Uncapped: "bg-teal-500/20 text-teal-300 border-teal-400/35",
};
