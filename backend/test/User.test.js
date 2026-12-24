const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../src/models/User");

test("new Google-only users pass auth-method validation", async () => {
  const user = new User({
    name: "Google User",
    email: "google@example.com",
    googleId: "google-subject",
  });

  await assert.doesNotReject(user.validate());
});

test("new users without a password or Google account fail validation", async () => {
  const user = new User({
    name: "No Auth",
    email: "no-auth@example.com",
  });

  await assert.rejects(user.validate(), /password or Google account is required/i);
});
