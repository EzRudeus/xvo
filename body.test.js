import test from "node:test";
import assert from "node:assert/strict";
import {
  filterPose,
  gesture,
  lipShape,
  overlaps,
  visible,
} from "./src/body.js";
const pt = (x, y) => ({ x, y });
test("reject isolated torso, off-screen and occluded landmarks", () => {
  const pose = [];
  pose[11] = pt(0.2, 0.4);
  pose[12] = pt(0.6, 0.4);
  assert.deepEqual(filterPose(pose), []);
  pose[13] = pt(0.1, 0.5);
  assert.equal(filterPose(pose), pose);
  assert.equal(visible(pt(1.2, 0.4)), false);
  assert.equal(visible({ ...pose[13], visibility: 0.2 }), false);
});
test("gesture rejects weak and unknown predictions", () => {
  assert.equal(
    gesture({ categoryName: "Victory", score: 0.6 }),
    "Unclassified",
  );
  assert.equal(gesture({ categoryName: "None", score: 0.95 }), "Unclassified");
  assert.equal(gesture({ categoryName: "Thumb_Up", score: 0.9 }), "Thumb Up");
});
test("hand overlap requires visible point inside projected face", () => {
  const face = [];
  face[234] = pt(0.3, 0.5);
  face[454] = pt(0.7, 0.5);
  face[10] = pt(0.5, 0.2);
  face[152] = pt(0.5, 0.8);
  assert.equal(overlaps(face, [[pt(0.49, 0.51)]]), true);
  assert.equal(overlaps(face, [[pt(0.1, 0.5)]]), false);
  assert.equal(overlaps(null, [[pt(0.5, 0.5)]]), false);
});
test("lip gap accounts for frame aspect ratio", () => {
  const f = [];
  f[61] = pt(0.4, 0.5);
  f[291] = pt(0.6, 0.5);
  f[13] = pt(0.5, 0.5);
  f[14] = pt(0.5, 0.56);
  assert.equal(lipShape(f, 1), "Open");
  assert.equal(lipShape(f, 2), "Parted");
  f[14] = f[13];
  assert.equal(lipShape(f, 1), "Closed");
});

import { stableParts } from "./src/body.js";
test("transient body labels stay hidden and disappear on loss", () => {
  assert.deepEqual(stableParts(["Arms"], ["Arms", "Feet"]), ["Arms"]);
  assert.deepEqual(stableParts(["Arms"], []), []);
});
