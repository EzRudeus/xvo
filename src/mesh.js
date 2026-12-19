import { createBody } from "./body.js";
let geometry;
export async function prepare() {
  if (geometry) return;
  const response = await fetch("/mesh.obj");
  if (!response.ok) throw Error("Mesh unavailable");
  const points = [],
    edges = new Set();
  for (const line of (await response.text()).split("\n")) {
    const [type, ...data] = line.trim().split(/\s+/);
    if (type === "v") points.push(data.map(Number));
    if (type === "f") {
      const f = data.map((x) => parseInt(x) - 1);
      f.forEach((i, k) => {
        const j = f[(k + 1) % 3];
        edges.add(Math.min(i, j) * 500 + Math.max(i, j));
      });
    }
  }
  geometry = {
    points,
    edges: Array.from(edges, (e) => [Math.floor(e / 500), e % 500]),
  };
}
export function draw(canvas, landmarks, video, t, signals, enabled) {
  if (!canvas || (!geometry && !video)) return;
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    dpr = Math.min(devicePixelRatio || 1, 2);
  const ctx = canvas.getContext("2d");
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (video && (!enabled || !video.videoWidth)) return;
  const scale = video
    ? Math.min(w / video.videoWidth, h / video.videoHeight)
    : Math.min(w / 19, h / 23);
  if(video&&!landmarks)return;
  const turn = 0.28 * Math.sin(t * 0.6) - 0.16;
  const points = video
    ? landmarks.map((p) => [
        (p.x - 0.5) * video.videoWidth * scale + w / 2,
        (p.y - 0.5) * video.videoHeight * scale + h / 2,
        1,
      ])
    : geometry.points.map(([x, y, z]) => {
        const lift =
          signals[0] *
          Math.exp(-((Math.abs(x) - 2.6) ** 2 + (y + 4.2) ** 2) * 0.9);
        const brow =
          signals[1] *
          Math.exp(-((y - 3.2) ** 2)) *
          Math.min(1, Math.abs(x) / 2);
        const jaw = signals[3] * Math.max(0, -y - 4) * 0.26;
        return [
          w / 2 + (x * Math.cos(turn) + (z - 4) * Math.sin(turn)) * scale,
          h / 2 - (y - 0.36 + lift + brow - jaw) * scale,
          z,
        ];
      });
  ctx.lineWidth = video ? 0.85 : 0.85;
  ctx.beginPath();
  for (const [a, b] of geometry?.edges || []) {
    const p = points[a],
      q = points[b];
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
  }
  ctx.strokeStyle = video ? "#bcff994a" : "#b7fc757d";
  ctx.stroke();
  ctx.fillStyle = video ? "#e2ffb7a0" : "#c3ff84";
  for (const [x, y, z] of points) {
    const r = video ? 1.05 : Math.max(0.7, 1 + z * 0.1);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  if (!video) {
    const y = h * (0.5 + 0.31 * Math.sin(t * 0.85));
    const g = ctx.createLinearGradient(0, y - 42, 0, y);
    g.addColorStop(0, "#befd7500");
    g.addColorStop(1, "#befd751c");
    ctx.fillStyle = g;
    ctx.fillRect(w * 0.16, y - 42, w * 0.68, 42);
    ctx.fillStyle = "#ccff8e80";
    ctx.fillRect(w * 0.16, y, w * 0.68, 1);
  }
}
let model;
export async function getDetector() {
  if (model) return model;
  const { FilesetResolver, FaceLandmarker } =
    await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks("/wasm");
  const face = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: "/face.task", delegate: "CPU" },
    runningMode: "VIDEO",
    numFaces: 2,
    outputFaceBlendshapes: true,
  });
  try {
    model = {
      detectForVideo: (v, t) => face.detectForVideo(v, t),
      scan: await createBody(files),
    };
  } catch (e) {
    face.close();
    throw e;
  }
  return model;
}
