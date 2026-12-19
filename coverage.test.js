import test from "node:test";
import assert from "node:assert/strict";
import { coverage, observe, recordText } from "./src/coverage.js";
test("coverage counts confirmed regions and groups repeated gestures without a face", () => {
  const map = coverage(),
    body = {
      confirmed: ["Arms"],
      palms: [{}],
      joints: [],
      labels: ["Victory", "Victory"],
    };
  body.joints[13] = { x: 0.5, y: 0.5 };
  observe(map, body, false, 0);
  observe(map, body, false, 0.3);
  assert.equal(map.counts.Arms.n, 2);
  assert.equal(map.counts.Face, undefined);
  assert.equal(map.counts.Victory.n, 2);
  assert.equal(map.events.length, 3);
  observe(map, body, true, 2);
  assert.equal(map.events.length, 7);
  assert.equal(map.frames, 3);
});
test("uncertain and duplicate readings stay out of history", () => {
  const map = coverage();
  recordText(map, "blurry", 20, 1);
  recordText(map, "Hello   world", 92, 3);
  recordText(map, "HELLO world", 92, 5);
  assert.deepEqual(map.texts, [
    { text: "Hello world", confidence: 92, time: 3 },
  ]);
});
test("a saved snapshot is unaffected by subsequent scans", () => {
  const map = coverage();
  observe(map, null, true, 0);
  const snapshot = structuredClone(map);
  observe(map, null, false, 2);
  recordText(map, "New page", 85, 3);
  assert.equal(snapshot.frames, 1);
  assert.equal(snapshot.texts.length, 0);
});
