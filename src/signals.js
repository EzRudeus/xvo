import { coverage } from "./coverage.js";
export const labels = [
  "Lip corner lift",
  "Brow raise",
  "Eye closure",
  "Jaw opening",
  "Lip pucker",
  "Cheek squint",
];
export const colors = [
  "#bcf76a",
  "#b39bff",
  "#65ddef",
  "#ffb56c",
  "#ff89b0",
  "#72a4ff",
];
export const clamp = (n) => Math.max(0, Math.min(1, n));
export function features(categories) {
  const b = Object.fromEntries(
    categories.map((x) => [x.categoryName, x.score]),
  );
  const pair = (k) => (b[k + "Left"] + b[k + "Right"]) / 2;
  return [
    pair("mouthSmile"),
    (pair("browOuterUp") + b.browInnerUp) / 2,
    pair("eyeBlink"),
    b.jawOpen,
    b.mouthPucker,
    pair("cheekSquint"),
  ].map(clamp);
}
export function demo(t) {
  const pulse = (period, phase, power) =>
    Math.pow((1 + Math.sin((t * 2 * Math.PI) / period + phase)) / 2, power);
  return [
    0.13 + 0.65 * pulse(8, 0, 2),
    0.12 + 0.58 * pulse(5, 2, 3),
    0.04 + 0.88 * pulse(3, -1, 50),
    0.09 + 0.36 * pulse(2, 1, 2) + 0.1 * Math.sin(t * 9) ** 2,
    0.07 + 0.42 * pulse(7, 3, 3),
    0.12 + 0.35 * pulse(8, 0, 2),
  ].map(clamp);
}
export class Session {
  map = coverage();
  constructor() {
    this.rows = [];
    this.events = [];
    this.eventCount = 0;
    this.lastEvent = [];
    this.activeTime = 0;
    this.last = [];
    this.mean = [];
    this.spread = [];
    this.high = [];
    this.prev = null;
  }
  add(t, values) {
    const dt =
      this.prev === null ? 0 : Math.min(0.25, Math.max(0, t - this.prev));
    this.prev = values ? t : null;
    if (!values) {
      this.last = [];
      // Keep the latch until an observed low value actually rearms it.
      return null;
    }
    if (values.some((v) => !Number.isFinite(v)))
      throw Error("Invalid measurements");
    this.activeTime += dt;
    const warm = this.activeTime < 5;
    const row = values.map((v, i) => {
      const smoothed =
        this.last[i] === undefined
          ? v
          : this.last[i] + (v - this.last[i]) * (1 - Math.exp(-dt / 0.075));
      const mean = this.mean[i] ?? smoothed;
      const diff = smoothed - mean;
      const spread = this.spread[i] ?? 0.06;
      const alpha = 1 - Math.exp(-dt / (warm ? 1.5 : 25));
      if (!warm && diff > Math.max(0.16, spread * 3) && !this.high[i]) {
        this.high[i] = true;
        // Count one rise per burst, even if tracking briefly drops out.
        if (dt > 0 && t - (this.lastEvent[i] ?? -Infinity) >= 0.8) {
          this.lastEvent[i] = t;
          this.eventCount++;
          this.events.unshift({
            time: t,
            index: i,
            delta: Math.round(diff * 100),
          });
          this.events.length = Math.min(12, this.events.length);
        }
      } else if (diff < Math.max(0.08, spread * 1.5)) this.high[i] = false;
      this.mean[i] = mean + alpha * diff;
      this.spread[i] = spread + alpha * (Math.abs(diff) - spread);
      return smoothed;
    });
    this.last = row;
    const sample = {
      time: t,
      gap: dt === 0,
      values: row.map((v) => Math.round(v * 100)),
      base: this.mean.map((v) => Math.round(v * 100)),
    };
    this.rows.push(sample);
    return sample;
  }
}
export function transcript(text) {
  const words =
    text.toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) || [];
  const counts = new Map();
  for (const w of words)
    if (w.length >= 4) counts.set(w, (counts.get(w) || 0) + 1);
  return {
    words: words.length,
    unique: new Set(words).size,
    top: [...counts]
      .filter(([, n]) => n > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5),
  };
}
export const csv = (rows) =>
  [
    "seconds," +
      labels.map((l) => l.toLowerCase().replaceAll(" ", "_")).join(","),
    ...rows.map((r) => [r.time.toFixed(3), ...r.values].join(",")),
  ].join("\n") + "\n";
