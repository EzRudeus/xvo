import { mkdir, cp, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
await mkdir("public", { recursive: true });
const assets = [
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
