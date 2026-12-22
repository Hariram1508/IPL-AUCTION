import { useState } from "react";
import { Send, MessageSquare, History, Bot, ListOrdered } from "lucide-react";
import { ROLE_COLORS, formatCr, getCountryMeta } from "../utils/formatters";

const REACTIONS = ["🔥", "🔨", "💰", "👏", "🤯", "🏏"];

const LiveFeedAndChat = ({
  bidHistory = [],
  chatMessages = [],
  upcomingPlayers = [],
  onSendChat,
  onSendReaction,
}) => {
  const [activeTab, setActiveTab] = useState("bids");
  const [message, setMessage] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    onSendChat(message.trim());
    setMessage("");
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 flex flex-col h-[475px] overflow-hidden">
      {/* Tabs */}
      <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60 p-1 gap-1">
        <button
          type="button"
          onClick={() => setActiveTab("bids")}
          className={`flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
            activeTab === "bids"
              ? "bg-slate-800 text-amber-300"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Bids ({bidHistory.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("queue")}
          className={`flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
            activeTab === "queue"
              ? "bg-slate-800 text-emerald-300"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <ListOrdered className="h-3.5 w-3.5" />
          Queue ({upcomingPlayers.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("chat")}
          className={`flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
            activeTab === "chat"
              ? "bg-slate-800 text-sky-300"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Chat ({chatMessages.length})
        </button>
      </div>

      {/* Content */}
      {activeTab === "bids" ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {bidHistory.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 px-4">
              <History className="h-7 w-7 mb-2 opacity-40" />
              No bids placed for this player yet.
            </div>
          ) : (
            bidHistory.map((bid, idx) => (
              <div
                key={`${bid.teamShortName}-${bid.amount}-${idx}`}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                  idx === 0
                    ? "bg-slate-800/90 border-amber-500/40"
                    : "bg-slate-950/60 border-slate-800/80"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="px-2 py-0.5 rounded font-black text-[11px] text-slate-950 shrink-0"
                    style={{ backgroundColor: bid.teamColor || "#f59e0b" }}
                  >
                    {bid.teamShortName}
                  </span>
                  <div className="truncate">
                    <div className="font-semibold text-slate-200 flex items-center gap-1 truncate">
                      {bid.bidderName}
                      {bid.isAI && (
                        <Bot className="h-3 w-3 text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {new Date(bid.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </div>
                  </div>
                </div>
                <span className="font-extrabold text-amber-300 tabular-nums shrink-0">
                  {formatCr(bid.amount)}
                </span>
              </div>
            ))
          )}
        </div>
      ) : activeTab === "queue" ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {upcomingPlayers.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 px-4">
              <ListOrdered className="h-7 w-7 mb-2 opacity-40" />
              No upcoming players left in queue.
            </div>
          ) : (
            upcomingPlayers.map((p, idx) => {
              const rs = ROLE_COLORS[p.role] || ROLE_COLORS.Batsman;
              const c = getCountryMeta(p.country);
              return (
                <div
                  key={p.playerId || p._id || idx}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-200 truncate flex items-center gap-1.5">
                      <span>{c.flag}</span>
                      <span>{p.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[10px]">
                      <span className={rs.text}>{p.role}</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-slate-400">Set {p.setNumber}</span>
                    </div>
                  </div>
                  <span className="font-extrabold text-amber-300 tabular-nums shrink-0">
                    {formatCr(p.basePrice)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {chatMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 px-4">
                <MessageSquare className="h-7 w-7 mb-2 opacity-40" />
                Chat with other franchise owners and spectators!
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-xl bg-slate-950/70 border border-slate-800/80 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="font-bold text-sky-300">
                      {msg.teamShortName ? `[${msg.teamShortName}] ` : ""}
                      {msg.sender}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="text-slate-200 break-words">{msg.message}</p>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-2.5 border-t border-slate-800 flex items-center gap-2 bg-slate-950/60"
          >
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={240}
              placeholder="Send a message..."
              className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 transition cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Quick Emoji Reactions Footer */}
      <div className="border-t border-slate-800 bg-slate-950/80 px-3 py-2 flex items-center justify-between">
        <span className="text-[11px] text-slate-400 font-medium">React:</span>
        <div className="flex items-center gap-1.5">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onSendReaction(emoji)}
              className="h-7 w-7 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center justify-center text-sm transition hover:scale-110 cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default LiveFeedAndChat;
