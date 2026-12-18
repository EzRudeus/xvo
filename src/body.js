export function filterPose(points) {
  const core = [11, 12, 23, 24].filter((i) => visible(points[i]));
  const limb = [13, 14, 15, 16, 25, 26, 27, 28].some((i) => visible(points[i]));
  return core.length >= 2 && limb ? points : [];
}
export function visible(p) {
  return (
    p &&
    p.x >= 0 &&
    p.x <= 1 &&
    p.y >= 0 &&
    p.y <= 1 &&
    (p.visibility ?? 1) >= 0.65
  );
}
export function gesture(c) {
  return c && c.score >= 0.65 && c.categoryName !== "None"
    ? c.categoryName.replaceAll("_", " ")
    : "Unclassified";
}
export function lipShape(face, ratio) {
  if (!face) return "Unavailable";
  const dist = (a, b) =>
    Math.hypot((face[a].x - face[b].x) * ratio, face[a].y - face[b].y);
  const width = dist(61, 291);
  if (!width) return "Unavailable";
  const gap = dist(13, 14) / width;
  return gap < 0.05 ? "Closed" : gap < 0.22 ? "Parted" : "Open";
}
export function overlaps(face, hands) {
  if (!face) return false;
  const cx = (face[234].x + face[454].x) / 2,
    cy = (face[10].y + face[152].y) / 2;
  const rx = Math.abs(face[234].x - face[454].x) / 2,
    ry = Math.abs(face[10].y - face[152].y) / 2;
  return hands.some((hand) =>
    hand.some(
      (p) => visible(p) && Math.hypot((p.x - cx) / rx, (p.y - cy) / ry) <= 1,
    ),
  );
}
export async function createBody(files) {
  const { PoseLandmarker, GestureRecognizer } =
    await import("@mediapipe/tasks-vision");
  const options = (name) => ({
    baseOptions: { modelAssetPath: "/" + name + ".task" },
    runningMode: "VIDEO",
  });
  const pose = await PoseLandmarker.createFromOptions(
    files,
    options("pose_landmarker"),
  );
  let hands;
  try {
    hands = await GestureRecognizer.createFromOptions(files, {
      ...options("gesture_recognizer"),
      numHands: 2,
    });
  } catch (error) {
    pose.close();
    throw error;
  }
  return (v, now, face) => {
    const joints = filterPose(pose.detectForVideo(v, now).landmarks[0] || []);
    const result = hands.recognizeForVideo(v, now);
    const palms = result.landmarks;
    const parts = [];
    for (const [label, indexes] of [
      ["Torso", [11, 12, 23, 24]],
      ["Arms", [13, 14, 15, 16]],
      ["Legs", [25, 26, 27, 28]],
      ["Feet", [29, 30, 31, 32]],
    ]) {
      if (indexes.some((i) => visible(joints[i]))) parts.push(label);
    }
    const labels = palms.map((_, i) => gesture(result.gestures[i]?.[0]));
    return {
      joints,
      palms,
      parts,
      labels,
      overlap: overlaps(face, palms),
      layers: [
        [joints, PoseLandmarker.POSE_CONNECTIONS, "#81dcff"],
        ...palms.map((p) => [p, GestureRecognizer.HAND_CONNECTIONS, "#ffd289"]),
      ],
    };
  };
}
export function drawBody(canvas, video, body) {
  if (!body || !video.videoWidth) return;
  const ctx = canvas.getContext("2d"),
    w = canvas.clientWidth,
    h = canvas.clientHeight;
  const scale = Math.min(w / video.videoWidth, h / video.videoHeight);
  for (const [points, edges, color] of body.layers) {
    const point = (p) => [
      (p.x - 0.5) * video.videoWidth * scale + w / 2,
      (p.y - 0.5) * video.videoHeight * scale + h / 2,
    ];
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (const { start, end } of edges) {
      if (points === body.joints && (start < 11 || end < 11)) continue;
      if (!visible(points[start]) || !visible(points[end])) continue;
      ctx.moveTo(...point(points[start]));
      ctx.lineTo(...point(points[end]));
    }
    ctx.stroke();
    points.forEach((p, i) => {
      if (visible(p) && (points !== body.joints || i >= 11)) {
        ctx.beginPath();
        ctx.arc(...point(p), 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
}

export function stableParts(previous, current) {
  return current.filter((part) => previous?.includes(part));
}
