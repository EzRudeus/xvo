import test from "node:test";
import assert from "node:assert/strict";
import { Session, features, transcript, csv, demo } from "./src/signals.js";
const values = (n) => [n, 0, 0, 0, 0, 0];
const add = (s, n, from, to) => {
  for (let k = from; k <= to; k++) s.add(k / 10, values(n));
};
test("baseline learns from tracked intervals only", () => {
  const s = new Session();
  add(s, 0.2, 0, 30);
  s.add(3.1, null);
  s.add(40, null);
  s.add(41, values(0.7));
  assert.ok(Math.abs(s.activeTime - 3) < 0.01);
  assert.equal(s.events.length, 0);
  assert.equal(s.rows.length, 32);
});
test("one sustained rise produces one event, a second rise can rearm", () => {
  const s = new Session();
  add(s, 0.1, 0, 60);
  add(s, 0.9, 61, 80);
  assert.equal(s.events.length, 1);
  assert.ok(s.mean[0] > 0.1 && s.mean[0] < 0.5);
  add(s, 0.1, 81, 100);
  add(s, 0.98, 101, 105);
  assert.equal(s.events.length, 2);
});
test("small jitter never triggers a large movement", () => {
  const s = new Session();
  for (let i = 0; i < 300; i++)
    s.add(i / 12, values(0.12 + 0.04 * Math.sin(i)));
  assert.equal(s.events.length, 0);
});
test("symmetric coefficients and ranges", () => {
  const entries = Object.entries({
    mouthSmileLeft: 0.4,
    mouthSmileRight: 0.6,
    browOuterUpLeft: 0.2,
    browOuterUpRight: 0.2,
    browInnerUp: 0.8,
    eyeBlinkLeft: 1,
    eyeBlinkRight: 0,
    jawOpen: 0.2,
    mouthPucker: 0.7,
    cheekSquintLeft: 0,
    cheekSquintRight: 0,
  }).map(([categoryName, score]) => ({ categoryName, score }));
  assert.deepEqual(features(entries), [0.5, 0.5, 0.5, 0.2, 0.7, 0]);
});
test("export contains numeric samples only", () => {
  const s = new Session();
  s.add(0, demo(0));
  const line = csv(s.rows).trim().split("\n")[1];
  assert.equal(line.split(",").length, 7);
  assert.ok(line.split(",").every((n) => Number.isFinite(Number(n))));
});
test("transcript counts repeated terms without assigning meaning", () => {
  assert.deepEqual(transcript("Hello, hello. Yes!"), {
    words: 3,
    unique: 2,
    top: [["hello", 2]],
  });
});

test("rapid repeats are grouped but every measurement remains available", () => {
  const s = new Session();
  add(s, 0, 0, 60);
  s.add(6.1, values(0.9));
  add(s, 0, 62, 64);
  s.add(6.5, values(1));
  assert.equal(s.eventCount, 1);
  assert.equal(s.rows.length, 66);
  add(s, 0, 66, 70);
  s.add(7.1, values(1));
  assert.equal(s.eventCount, 2);
});
test("reacquiring a face breaks the timeline without creating a false event", () => {
  const s = new Session();
  add(s, 0, 0, 60);
  s.add(6.1, null);
  assert.equal(s.add(6.2, values(1)).gap, true);
  s.add(6.3, values(1));
  assert.equal(s.eventCount, 0);
  add(s, 0, 64, 70);
  s.add(7.1, values(1));
  assert.equal(s.eventCount, 1);
});
test("event total continues when the display history fills", () => {
  const s = new Session();
  add(s, 0, 0, 60);
  for (let n = 0; n < 20; n++) {
    const start = 61 + n * 20;
    s.add(start / 10, values(1));
    add(s, 0, start + 1, start + 19);
  }
  assert.equal(s.events.length, 12);
  assert.equal(s.eventCount, 20);
});
