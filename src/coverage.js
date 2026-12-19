import { visible } from "./body.js";
export function coverage() {
  return { frames: 0, counts: {}, events: [], texts: [] };
}
export function observe(map, body, face, time) {
  const hits = [];
  if (face) hits.push("Face");
  const points = body?.joints || [];
  for (const [name, indices] of Object.entries({
    Torso: [11, 12, 23, 24],
    Arms: [13, 14, 15, 16],
    Legs: [25, 26, 27, 28],
    Feet: [29, 30, 31, 32],
  })) {
    if (
      body?.confirmed.includes(name) &&
      indices.some((i) => visible(points[i]))
    )
      hits.push(name);
  }
  if (body?.palms.length) hits.push("Hands");
  if (body?.overlap && face) hits.push("Face overlap");
  for (const sign of new Set(body?.labels || []))
    if (sign !== "Unclassified") hits.push(sign);
  map.frames++;
  for (const key of hits) {
    const entry = (map.counts[key] ??= { n: 0, first: time, last: time });
    if (!entry.n || time - entry.last > 1) {
      map.events.unshift({ key, time });
      map.events.length = Math.min(map.events.length, 60);
    }
    entry.n++;
    entry.last = time;
  }
}
export function recordText(map, text, confidence, time) {
  const clean = text.trim().replace(/\s+/g, " ").slice(0, 600);
  if (
    !Number.isFinite(confidence) ||
    confidence < 65 ||
    !/[a-z0-9]{3}/i.test(clean)
  )
    return "No clear text. Hold the page steady in good light.";
  if (map.texts.some((t) => t.text.toLowerCase() === clean.toLowerCase()))
    return "Already captured";
  if (map.texts.length >= 30) return "Text limit reached";
  map.texts.push({ text: clean, time, confidence: Math.round(confidence) });
  return "Text captured · review before saving";
}
