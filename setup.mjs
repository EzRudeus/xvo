import { mkdir, cp, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
await mkdir("public", { recursive: true });
const assets = [
  [
    "gesture_recognizer.task",
    "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
    "97952348cf6a6a4915c2ea1496b4b37ebabc50cbbf80571435643c455f2b0482",
  ],
  [
    "pose_landmarker.task",
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
    "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a",
  ],
  [
    "face.task",
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
    "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff",
  ],
  [
    "mesh.obj",
    "https://raw.githubusercontent.com/google-ai-edge/mediapipe/4898baa0c4458a1badb35cf005f44a12cc7ce1c0/mediapipe/modules/face_geometry/data/canonical_face_model.obj",
    "8bac80443397e113f41a8b565ea72c59390bc031d9defab289dba7bc0c54e618",
  ],
];
const digest = (b) => createHash("sha256").update(b).digest("hex");
for (const [name, url, sha] of assets) {
  const file = "public/" + name;
  const cached = await readFile(file).catch(() => null);
  if (cached && digest(cached) === sha) continue;
  const response = await fetch(url);
  if (!response.ok) throw Error("Failed to download " + name);
  const data = Buffer.from(await response.arrayBuffer());
  if (digest(data) !== sha) throw Error("Unexpected checksum for " + name);
  await writeFile(file, data);
}
await cp("node_modules/@mediapipe/tasks-vision/wasm", "public/wasm", {
  recursive: true,
});

await mkdir("public/ocr", { recursive: true });
for (const f of [
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm.js",
]) {
  await cp("node_modules/tesseract.js-core/" + f, "public/ocr/" + f);
}
await cp(
  "node_modules/tesseract.js/dist/worker.min.js",
  "public/ocr/worker.min.js",
);
await cp(
  "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "public/ocr/eng.traineddata.gz",
);
