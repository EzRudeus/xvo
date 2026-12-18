import assert from "node:assert/strict";
import test from "node:test";
import { openCamera } from "./src/camera.js";

test("camera quality prefers a large native mode without requiring it or enabling audio", async () => {
  const stream = { width: 640 };
  const devices = {
    getSupportedConstraints: () => ({ resizeMode: true }),
    getUserMedia: async (constraints) => {
      assert.deepEqual(constraints, {
        video: {
          width: { ideal: 16384 },
          height: { ideal: 16384 },
          facingMode: { ideal: "user" },
          resizeMode: { ideal: "none" },
        },
        audio: false,
      });
      return stream;
    },
  };
  assert.equal(await openCamera(devices, "user"), stream);
});

test("phone preserves facing and frame-rate preferences on browsers without resizeMode", async () => {
  const devices = { getUserMedia: async (constraints) => constraints };
  const constraints = await openCamera(devices, "environment", { ideal: 24, max: 30 });
  assert.deepEqual(constraints.video.facingMode, { ideal: "environment" });
  assert.deepEqual(constraints.video.frameRate, { ideal: 24, max: 30 });
  assert.equal("resizeMode" in constraints.video, false);
  assert.equal(constraints.audio, false);
});
