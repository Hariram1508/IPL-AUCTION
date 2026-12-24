const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { getJwtSecret } = require("../middleware/authMiddleware");
const auctionService = require("../services/auctionService");
const roomService = require("../services/roomService");

const connectedUsers = new Map(); // socket.id -> { userId, name, role, teamId, teamShortName, roomId }
const roomPresenceMap = new Map(); // socket.id -> { roomCode, name, teamShortName }

const broadcastRoomPresence = (io, roomId = auctionService.ROOM_ID) => {
  const usersInRoom = [];
  const humanTeamIds = [];

  for (const info of connectedUsers.values()) {
    if (info.roomId === roomId) {
      usersInRoom.push({
        name: info.name,
        role: info.role,
        teamId: info.teamId,
        teamShortName: info.teamShortName,
      });
      if (info.role === "TEAM_OWNER" && info.teamId) {
        humanTeamIds.push(info.teamId);
      }
    }
  }

  auctionService.setHumanTeamPresence(humanTeamIds);

  io.to(roomId).emit("room-presence", {
    totalOnline: usersInRoom.length,
    users: usersInRoom,
    activeTeamIds: [...new Set(humanTeamIds)],
  });
};

const broadcastCodeRoomPresence = (io, roomCode) => {
  const code = String(roomCode).toUpperCase();
  const members = [];
  for (const entry of roomPresenceMap.values()) {
    if (entry.roomCode === code) {
      members.push({ name: entry.name, teamShortName: entry.teamShortName });
    }
  }
  roomService.setRoomOnlineCount(code, members.length);
  io.to(`room:${code}`).emit("code-room-presence", {
    roomCode: code,
    totalOnline: members.length,
    members,
  });
};

const auctionSocket = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (token) {
        const decoded = jwt.verify(token, getJwtSecret());
        const user = await User.findById(decoded.id).populate("team");
        if (user) {
          socket.user = user;
        }
      }
    } catch {
      // Allow guest socket connections
    }
    next();
  });

  io.on("connection", (socket) => {
    // ── Legacy global "main" room handlers ─────────────────────────────────────
    socket.on("join-auction-room", async (roomId = auctionService.ROOM_ID) => {
      if (typeof roomId !== "string" || !roomId.trim()) {
        socket.emit("auction-error", { message: "Invalid auction room ID" });
        return;
      }

      const targetRoom = roomId.trim();
      socket.join(targetRoom);

      connectedUsers.set(socket.id, {
        userId: socket.user ? String(socket.user._id) : null,
        name: socket.user ? socket.user.name : "Guest Viewer",
        role: socket.user ? socket.user.role : "SPECTATOR",
        teamId: socket.user?.team ? String(socket.user.team._id || socket.user.team) : null,
        teamShortName: socket.user?.team?.shortName || null,
        roomId: targetRoom,
      });

      socket.emit("room-joined", {
        success: true,
        roomId: targetRoom,
        message: "Joined auction room successfully",
      });

      try {
        const state = await auctionService.serializeAuctionState();
        socket.emit("auction-state", state);
      } catch (err) {
        socket.emit("auction-error", { message: err.message });
      }

      broadcastRoomPresence(io, targetRoom);
    });

    socket.on("place-bid", async (payload = {}) => {
      try {
        if (!socket.user) {
          socket.emit("auction-error", {
            message: "Please sign in as a Team Owner to bid",
          });
          return;
        }

        const teamId = socket.user.role === "TEAM_OWNER"
          ? socket.user.team?._id || socket.user.team
          : null;

        if (!teamId) {
          socket.emit("auction-error", {
            message: "Select a franchise to place bids",
          });
          return;
        }

        await auctionService.placeBid({
          teamId,
          amount: payload.amount,
          bidderName: socket.user.name,
          isAI: false,
        });
      } catch (err) {
        socket.emit("auction-error", {
          message: err.message || "Failed to place bid",
        });
      }
    });

    // ── Multi-Room (CrickAuction-style) handlers ───────────────────────────────
    socket.on("join-code-room", async ({ roomCode, name = "Manager", teamShortName = null } = {}) => {
      if (!roomCode || typeof roomCode !== "string") return;
      const code = roomCode.toUpperCase().trim();

      const prev = roomPresenceMap.get(socket.id);
      if (prev && prev.roomCode !== code) {
        socket.leave(`room:${prev.roomCode}`);
        broadcastCodeRoomPresence(io, prev.roomCode);
      }

      socket.join(`room:${code}`);
      roomPresenceMap.set(socket.id, {
        roomCode: code,
        name: socket.user?.name || name || "Manager",
        teamShortName: teamShortName || socket.user?.team?.shortName || null,
      });

      try {
        const roomState = await roomService.getRoom(code);
        socket.emit("room-state", roomState);
      } catch (err) {
        socket.emit("auction-error", { message: err.message });
      }

      broadcastCodeRoomPresence(io, code);
    });

    socket.on("room-bid", async ({ roomCode, teamId, amount, bidderName } = {}) => {
      try {
        if (!roomCode || !teamId) return;
        if (!socket.user || socket.user.role !== "TEAM_OWNER") {
          socket.emit("auction-error", {
            message: "Sign in as a Team Owner to bid",
          });
          return;
        }
        await roomService.placeBid(roomCode, {
          teamId,
          amount,
          bidderName: socket.user.name,
          userId: String(socket.user._id),
          isAI: false,
        });
      } catch (err) {
        socket.emit("auction-error", { message: err.message || "Bid rejected" });
      }
    });

    socket.on("room-pass", async ({ roomCode, teamId } = {}) => {
      try {
        if (!roomCode || !teamId) return;
        if (!socket.user || socket.user.role !== "TEAM_OWNER") {
          socket.emit("auction-error", {
            message: "Sign in as a Team Owner to pass",
          });
          return;
        }
        await roomService.passCurrentLot(roomCode, {
          teamId,
          userId: String(socket.user._id),
        });
      } catch (err) {
        socket.emit("auction-error", { message: err.message || "Pass failed" });
      }
    });

    socket.on("room-chat", ({ roomCode, message, sender, teamShortName } = {}) => {
      const text = typeof message === "string" ? message.trim() : "";
      if (!text || text.length > 240 || !roomCode) return;
      const code = roomCode.toUpperCase().trim();
      const meta = roomPresenceMap.get(socket.id);

      io.to(`room:${code}`).emit("room-chat-message", {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sender: sender || meta?.name || socket.user?.name || "Manager",
        teamShortName: teamShortName || meta?.teamShortName || null,
        message: text,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on("room-reaction", ({ roomCode, emoji, sender } = {}) => {
      const allowed = ["🔥", "🔨", "💰", "👏", "🤯", "🏏"];
      if (!allowed.includes(emoji) || !roomCode) return;
      const code = roomCode.toUpperCase().trim();
      const meta = roomPresenceMap.get(socket.id);

      io.to(`room:${code}`).emit("room-reaction", {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        emoji,
        sender: sender || meta?.teamShortName || meta?.name || "Fan",
      });
    });

    socket.on("send-chat", (data = {}) => {
      const text = typeof data.message === "string" ? data.message.trim() : "";
      if (!text || text.length > 240) return;

      const userInfo = connectedUsers.get(socket.id);
      const roomId = userInfo?.roomId || auctionService.ROOM_ID;

      io.to(roomId).emit("chat-message", {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sender: userInfo?.name || "Spectator",
        role: userInfo?.role || "SPECTATOR",
        teamShortName: userInfo?.teamShortName || null,
        message: text,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on("send-reaction", (data = {}) => {
      const allowed = ["🔥", "🔨", "💰", "👏", "🤯", "🏏"];
      if (!allowed.includes(data.emoji)) return;

      const userInfo = connectedUsers.get(socket.id);
      const roomId = userInfo?.roomId || auctionService.ROOM_ID;

      io.to(roomId).emit("auction-reaction", {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        emoji: data.emoji,
        sender: userInfo?.teamShortName || userInfo?.name || "Fan",
      });
    });

    socket.on("disconnect", () => {
      const info = connectedUsers.get(socket.id);
      connectedUsers.delete(socket.id);
      if (info) {
        broadcastRoomPresence(io, info.roomId);
      }

      const roomEntry = roomPresenceMap.get(socket.id);
      roomPresenceMap.delete(socket.id);
      if (roomEntry) {
        broadcastCodeRoomPresence(io, roomEntry.roomCode);
      }
    });
  });
};

module.exports = auctionSocket;
