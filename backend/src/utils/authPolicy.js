const isAuctioneerEmailAllowed = (
  email,
  allowedEmails = process.env.AUCTIONEER_EMAILS || ""
) =>
  allowedEmails
    .split(",")
    .map((allowedEmail) => allowedEmail.trim().toLowerCase())
    .filter(Boolean)
    .includes(String(email || "").trim().toLowerCase());

const isRoomHost = (room, userId) =>
  Boolean(room && userId && String(room.hostUserId) === String(userId));

const getOwnedRoomTeam = (room, userId) =>
  room?.roomTeams?.find(
    (team) => !team.isBot && team.ownerUserId === String(userId)
  ) || null;

module.exports = {
  isAuctioneerEmailAllowed,
  isRoomHost,
  getOwnedRoomTeam,
};
