const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { getJwtSecret } = require("../middleware/authMiddleware");
const roomService = require("../services/roomService");

const connectedUsers = new Map(); // socket.id -> { userId, name, role, teamId, teamShortName, roomCode }

const broadcastRoomPresence = (io, roomCode = "MAIN") => {
  const code = String(roomCode || "MAIN").toUpperCase();
  const usersInRoom = [];
  const humanTeamIds = [];

  for (const info of connectedUsers.values()) {
    if (info.roomCode === code) {
      usersInRoom.push({
        name: info.name,
        role: info.role,
        teamId: info.teamId,
        teamShortName: info.teamShortName,
      });
      if (info.teamId) {
        humanTeamIds.push(info.teamId);
      }
    }
  }

  roomService.setHumanTeamPresence(code, humanTeamIds);

  io.to(code).emit("room-presence", {
    roomCode: code,
    totalOnline: usersInRoom.length,
    users: usersInRoom,
    activeTeamIds: [...new Set(humanTeamIds)],
  });
};

const resolveRoomTeamForSocket = (room, socket, payloadTeamId) => {
  if (socket.user?.role === "AUCTIONEER" && payloadTeamId) {
    return String(payloadTeamId);
  }
  const claimed = (room.teams || []).find(
    (t) => socket.user && t.claimedByUserId === String(socket.user._id)
  );
  if (claimed) return claimed.teamId;
  if (socket.user?.team) return String(socket.user.team._id || socket.user.team);
  return null;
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
      // Allow spectator socket connection
    }
    next();
  });

  io.on("connection", (socket) => {
    socket.on("join-auction-room", async (rawRoomCode = "MAIN") => {
      if (typeof rawRoomCode !== "string" || !rawRoomCode.trim()) {
        socket.emit("auction-error", { message: "Invalid auction room code" });
        return;
      }

      const code = rawRoomCode.trim().toUpperCase();
      const prevInfo = connectedUsers.get(socket.id);
      if (prevInfo && prevInfo.roomCode !== code) {
        socket.leave(prevInfo.roomCode);
      }

      socket.join(code);

      try {
        const doc = await roomService.getRoomOrThrow(code);
        const serialized = roomService.serializeRoom(doc);

        const claimed = socket.user
          ? (doc.teams || []).find(
              (t) => t.claimedByUserId === String(socket.user._id)
            )
          : null;

        const effectiveTeamId = claimed
          ? claimed.teamId
          : socket.user?.team
          ? String(socket.user.team._id || socket.user.team)
          : null;

        const effectiveShortName = claimed
          ? claimed.shortName
          : socket.user?.team?.shortName || null;

        connectedUsers.set(socket.id, {
          userId: socket.user ? String(socket.user._id) : null,
          name: socket.user ? socket.user.name : "Guest Viewer",
          role: socket.user ? socket.user.role : "SPECTATOR",
          teamId: effectiveTeamId,
          teamShortName: effectiveShortName,
          roomCode: code,
        });

        socket.emit("room-joined", {
          success: true,
          roomId: code,
          roomCode: code,
          message: `Joined room ${code}`,
        });
        socket.emit("auction-state", serialized);
        broadcastRoomPresence(io, code);
        if (prevInfo && prevInfo.roomCode !== code) {
          broadcastRoomPresence(io, prevInfo.roomCode);
        }
      } catch (err) {
        socket.emit("auction-error", { message: err.message });
      }
    });

    socket.on("place-bid", async (payload = {}) => {
      try {
        if (!socket.user) {
          socket.emit("auction-error", {
            message: "Please sign in or claim a franchise to bid",
          });
          return;
        }

        const info = connectedUsers.get(socket.id);
        const code = (payload.roomCode || info?.roomCode || "MAIN").toUpperCase();
        const doc = await roomService.getRoomOrThrow(code);
        const teamId = resolveRoomTeamForSocket(doc, socket, payload.teamId);

        if (!teamId) {
          socket.emit("auction-error", {
            message: "Claim a franchise in this room before placing bids",
          });
          return;
        }

        await roomService.placeBid(code, {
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

    socket.on("pass-lot", async (payload = {}) => {
      try {
        if (!socket.user) {
          socket.emit("auction-error", { message: "Sign in to pass a lot" });
          return;
        }

        const info = connectedUsers.get(socket.id);
        const code = (payload.roomCode || info?.roomCode || "MAIN").toUpperCase();
        const doc = await roomService.getRoomOrThrow(code);
        const teamId = resolveRoomTeamForSocket(doc, socket, payload.teamId);

        if (!teamId) {
          socket.emit("auction-error", { message: "Claim a franchise first" });
          return;
        }

        await roomService.passCurrentLot(code, { teamId });
      } catch (err) {
        socket.emit("auction-error", {
          message: err.message || "Failed to pass lot",
        });
      }
    });

    socket.on("send-chat", (data = {}) => {
      const text = typeof data.message === "string" ? data.message.trim() : "";
      if (!text || text.length > 240) return;

      const userInfo = connectedUsers.get(socket.id);
      const code = (data.roomCode || userInfo?.roomCode || "MAIN").toUpperCase();

      io.to(code).emit("chat-message", {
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
      const code = (data.roomCode || userInfo?.roomCode || "MAIN").toUpperCase();

      io.to(code).emit("auction-reaction", {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        emoji: data.emoji,
        sender: userInfo?.teamShortName || userInfo?.name || "Fan",
      });
    });

    socket.on("disconnect", () => {
      const info = connectedUsers.get(socket.id);
      connectedUsers.delete(socket.id);
      if (info) {
        broadcastRoomPresence(io, info.roomCode);
      }
    });
  });
};

module.exports = auctionSocket;
