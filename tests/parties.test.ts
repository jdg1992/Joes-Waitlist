import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { isOverdue } from "../lib/time";

const dir = mkdtempSync(path.join(tmpdir(), "bj-waitlist-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
process.env.SEED_DEMO = "false";
process.env.AUTH_SECRET = "unit-test-secret";
process.env.HOST_PIN = "4821";
delete process.env.TURSO_DATABASE_URL;
delete process.env.TURSO_AUTH_TOKEN;
delete process.env.TWILIO_ACCOUNT_SID;
delete process.env.TWILIO_AUTH_TOKEN;
delete process.env.TWILIO_FROM_NUMBER;

test("parties stay in arrival order and leave the list when seated or removed", async () => {
  const dbMod = await import("../lib/db");
  const parties = await import("../lib/parties");
  const guard = await import("../lib/login-guard");

  await dbMod.ready();
  const db = await dbMod.getDb();
  await db.run("DELETE FROM parties");
  await db.run("DELETE FROM app_meta WHERE key = 'seeded'");
  process.env.SEED_DEMO = "true";
  await dbMod.seedIfNeeded();
  await dbMod.seedIfNeeded();

  const seeded = await parties.listParties();
  assert.deepEqual(
    seeded.map((party) => party.name),
    ["Sam Rivera", "Priya Shah", "Chris Alvarez"],
  );
  const sam = seeded[0];
  const priya = seeded[1];
  assert.ok(sam && priya);
  assert.equal(sam.phoneDisplay, "(718) 555-0148");
  assert.equal(sam.partySize, 4);
  assert.equal(priya.partySize, null);
  assert.equal(isOverdue(sam.createdAt, sam.quotedMinutes), true);
  assert.equal(isOverdue(priya.createdAt, priya.quotedMinutes), false);
  assert.equal(sam.readyMessage, "Hi Sam, your table at Brooklyn Joes Pizza is ready! Please come to the host stand.");
  assert.equal(
    sam.joinedMessage,
    "Hi Sam, you're on the waitlist at Brooklyn Joes Pizza! Your quoted wait is about 15 minutes. We'll text you when your table is ready.",
  );
  assert.equal(decodeURIComponent(sam.joinedSmsHref.split("?&body=")[1] ?? ""), sam.joinedMessage);
  assert.equal(sam.smsHref.startsWith("sms:+17185550148?&body="), true);
  assert.equal(decodeURIComponent(sam.smsHref.split("?&body=")[1] ?? ""), sam.readyMessage);
  assert.equal(seeded.length, 3);

  await db.run("DELETE FROM parties");
  const ada = await parties.createParty({
    name: "Ada Lovelace",
    phone: "(212) 555-0199",
    quotedMinutes: 10,
    partySize: 2,
  });
  const lin = await parties.createParty({ name: "Lin Miles", phone: "6465550177", quotedMinutes: 45 });
  assert.equal(ada.ok, true);
  assert.equal(lin.ok, true);
  if (!ada.ok || !lin.ok) return;
  assert.deepEqual(
    lin.parties.map((party) => party.name),
    ["Ada Lovelace", "Lin Miles"],
  );
  assert.equal(lin.parties[0]?.phoneDisplay, "(212) 555-0199");
  assert.equal(lin.parties[0]?.partySize, 2);
  assert.equal(lin.parties[1]?.partySize, null);
  assert.equal(
    lin.parties[0]?.readyMessage,
    "Hi Ada, your table at Brooklyn Joes Pizza is ready! Please come to the host stand.",
  );
  assert.equal(
    lin.parties[0]?.joinedMessage,
    "Hi Ada, you're on the waitlist at Brooklyn Joes Pizza! Your quoted wait is about 10 minutes. We'll text you when your table is ready.",
  );

  const adaId = lin.parties[0]?.id ?? "";
  const linId = lin.parties[1]?.id ?? "";
  const seated = await parties.closeParty(adaId, "seated");
  assert.equal(seated.ok, true);
  if (seated.ok) assert.deepEqual(seated.parties.map((party) => party.name), ["Lin Miles"]);
  const again = await parties.closeParty(adaId, "seated");
  assert.equal(again.ok, false);

  const restored = await parties.reopenParty(adaId);
  assert.equal(restored.ok, true);
  if (restored.ok) assert.deepEqual(restored.parties.map((party) => party.name), ["Ada Lovelace", "Lin Miles"]);

  const removed = await parties.closeParty(linId, "removed");
  assert.equal(removed.ok, true);
  if (removed.ok) assert.deepEqual(removed.parties.map((party) => party.name), ["Ada Lovelace"]);

  const invalid = await parties.createParty({ name: "Nope", phone: "123", quotedMinutes: 10 });
  assert.equal(invalid.ok, false);

  for (let attempt = 0; attempt < 4; attempt += 1) await guard.recordLoginFailure("test-lock");
  await guard.assertCanAttempt("test-lock");
  await guard.recordLoginFailure("test-lock");
  await assert.rejects(() => guard.assertCanAttempt("test-lock"), /Too many tries/);
  await guard.clearLoginFailures("test-lock");
  await guard.assertCanAttempt("test-lock");
});
