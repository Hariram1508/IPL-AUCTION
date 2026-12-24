const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getOwnedRoomTeam,
  isAuctioneerEmailAllowed,
  isRoomHost,
} = require("../src/utils/authPolicy");

test("auctioneer registration requires an allowlisted email", () => {
  assert.equal(isAuctioneerEmailAllowed("HOST@example.com", "host@example.com"), true);
  assert.equal(isAuctioneerEmailAllowed("other@example.com", "host@example.com"), false);
  assert.equal(isAuctioneerEmailAllowed("host@example.com", ""), false);
});

test("room host identity must match the authenticated user", () => {
  const room = { hostUserId: "host-1" };
  assert.equal(isRoomHost(room, "host-1"), true);
  assert.equal(isRoomHost(room, "guest-1"), false);
  assert.equal(isRoomHost(room, null), false);
});

test("only the user's non-bot franchise can be used for human actions", () => {
  const ownerTeam = { teamId: "team-1", ownerUserId: "owner-1", isBot: false };
  const botTeam = { teamId: "team-2", ownerUserId: "bot-2", isBot: true };
  const room = { roomTeams: [ownerTeam, botTeam] };

  assert.equal(getOwnedRoomTeam(room, "owner-1"), ownerTeam);
  assert.equal(getOwnedRoomTeam(room, "other-owner"), null);
  assert.equal(getOwnedRoomTeam(room, "bot-2"), null);
  assert.equal(getOwnedRoomTeam(null, "owner-1"), null);
});
