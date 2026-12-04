import assert from "node:assert/strict";
import test from "node:test";
import { parseNewParty } from "../lib/party-input";
import { formatPhone, normalizePhone } from "../lib/phone";
import { createSessionToken, hostPin, pinsMatch, verifyToken } from "../lib/session";
import { joinedWaitlistMessage, joinedWaitlistSmsHref, tableReadyMessage, tableReadySmsHref } from "../lib/sms";
import { textingMode } from "../lib/texting";
import { formatAdded, formatWaited, isOverdue, waitedMinutes } from "../lib/time";

const READY = "Hi Sam, your table at Brooklyn Joes Pizza is ready! Please come to the host stand.";

test("table-ready text uses the guest's first name", () => {
  assert.equal(tableReadyMessage("Sam"), READY);
  assert.equal(tableReadyMessage("Sam Rivera"), READY);
  assert.equal(
    tableReadyMessage("Priya Shah"),
    "Hi Priya, your table at Brooklyn Joes Pizza is ready! Please come to the host stand.",
  );
});

test("joined waitlist text includes the quoted wait and skips a missing one", () => {
  const withQuote =
    "Hi Sam, you're on the waitlist at Brooklyn Joes Pizza! Your quoted wait is about 15 minutes. We'll text you when your table is ready.";
  assert.equal(joinedWaitlistMessage("Sam Rivera", 15), withQuote);
  assert.equal(
    joinedWaitlistMessage("Priya Shah", 1),
    "Hi Priya, you're on the waitlist at Brooklyn Joes Pizza! Your quoted wait is about 1 minute. We'll text you when your table is ready.",
  );
  const withoutQuote =
    "Hi Sam, you're on the waitlist at Brooklyn Joes Pizza! We'll text you when your table is ready.";
  assert.equal(joinedWaitlistMessage("Sam", 0), withoutQuote);
  assert.equal(joinedWaitlistMessage("Sam", null), withoutQuote);
  assert.equal(joinedWaitlistMessage("Sam"), withoutQuote);
  const href = joinedWaitlistSmsHref("+17185550148", "Sam Rivera", 15);
  assert.equal(href.startsWith("sms:+17185550148?&body="), true);
  assert.equal(decodeURIComponent(href.slice("sms:+17185550148?&body=".length)), withQuote);
});

test("sms link opens the host messaging app with that text", () => {
  const href = tableReadySmsHref("+17185550148", "Sam Rivera");
  assert.equal(href.startsWith("sms:+17185550148?&body="), true);
  const body = decodeURIComponent(href.slice("sms:+17185550148?&body=".length));
  assert.equal(body, READY);
});

test("phone numbers accept a local number or a full international number", () => {
  assert.equal(normalizePhone("(718) 555-0148"), "+17185550148");
  assert.equal(normalizePhone("17185550148"), "+17185550148");
  assert.equal(normalizePhone("+44 20 7946 0958"), "+442079460958");
  assert.equal(normalizePhone("555-0148"), null);
  assert.equal(formatPhone("+17185550148"), "(718) 555-0148");
  assert.equal(formatPhone("+442079460958"), "+442079460958");
});

test("a party is past the quote only after the quoted minutes have elapsed", () => {
  const created = 1_700_000_000_000;
  assert.equal(isOverdue(created, 15, created + 15 * 60_000), false);
  assert.equal(isOverdue(created, 15, created + 15 * 60_000 + 1), true);
  assert.equal(waitedMinutes(created, created + 15 * 60_000 + 1), 15);
  assert.equal(formatWaited(created, created + 30_000), "Just added");
  assert.equal(formatWaited(created, created + 22 * 60_000), "22 min");
  assert.equal(formatWaited(created, created + 60 * 60_000), "1 hr");
  assert.equal(formatWaited(created, created + 65 * 60_000), "1 hr 5 min");
});

test("added time is shown in Brooklyn local time", () => {
  const sixPm = Date.UTC(2026, 11, 4, 23, 0, 0);
  assert.equal(formatAdded(sixPm, sixPm), "6:00 PM");
  assert.match(formatAdded(sixPm, sixPm + 24 * 60 * 60 * 1000), /^Dec 4 · 6:00 PM$/);
});

test("new parties require a name, a real phone number, and a quoted wait", () => {
  assert.equal(parseNewParty({ name: "  ", phone: "7185550100", quotedMinutes: 15 }).ok, false);
  assert.equal(parseNewParty({ name: "Sam", phone: "555", quotedMinutes: 15 }).ok, false);
  assert.equal(parseNewParty({ name: "Sam", phone: "7185550100", quotedMinutes: 0 }).ok, false);
  const parsed = parseNewParty({
    name: "  Sam\nRivera  ",
    phone: "(718) 555-0148",
    quotedMinutes: "20",
    partySize: "",
  });
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.value.name, "Sam Rivera");
    assert.equal(parsed.value.phone, "+17185550148");
    assert.equal(parsed.value.quotedMinutes, 20);
    assert.equal(parsed.value.partySize, null);
  }
  const sized = parseNewParty({ name: "Sam", phone: "7185550100", quotedMinutes: 10, partySize: 4 });
  assert.equal(sized.ok, true);
  if (sized.ok) assert.equal(sized.value.partySize, 4);
});

test("the host PIN is four to eight digits and the session cookie is signed", () => {
  const previousPin = process.env.HOST_PIN;
  const previousSecret = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = "unit-test-secret";
  process.env.HOST_PIN = "12";
  assert.throws(() => hostPin(), /4 to 8/);
  process.env.HOST_PIN = "839261";
  assert.equal(hostPin(), "839261");
  assert.equal(pinsMatch("839261", "839261"), true);
  assert.equal(pinsMatch("839262", "839261"), false);
  assert.equal(pinsMatch("8392611", "839261"), false);
  const token = createSessionToken(Date.now() + 60_000);
  assert.equal(verifyToken(token), true);
  assert.equal(verifyToken(createSessionToken(Date.now() - 10)), false);
  assert.equal(verifyToken(`${token}x`), false);
  process.env.HOST_PIN = previousPin;
  process.env.AUTH_SECRET = previousSecret;
});

test("texts stay on the phone unless every Twilio variable is set", () => {
  const previous = {
    sid: process.env.TWILIO_ACCOUNT_SID,
    token: process.env.TWILIO_AUTH_TOKEN,
    from: process.env.TWILIO_FROM_NUMBER,
  };
  delete process.env.TWILIO_ACCOUNT_SID;
  delete process.env.TWILIO_AUTH_TOKEN;
  delete process.env.TWILIO_FROM_NUMBER;
  assert.equal(textingMode(), "device");
  process.env.TWILIO_ACCOUNT_SID = "AC123";
  process.env.TWILIO_AUTH_TOKEN = "secret";
  assert.equal(textingMode(), "device");
  process.env.TWILIO_FROM_NUMBER = "+17185550100";
  assert.equal(textingMode(), "twilio");
  process.env.TWILIO_ACCOUNT_SID = previous.sid;
  process.env.TWILIO_AUTH_TOKEN = previous.token;
  process.env.TWILIO_FROM_NUMBER = previous.from;
});
