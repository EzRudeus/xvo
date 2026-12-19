import React, { useState, useEffect, useRef } from "react";
import { recordText } from "./coverage.js";
const stamp = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const shapes = {
  Face: <circle cx="65" cy="20" r="13" />,
  Torso: <path d="M65 34V43M36 46L65 42L94 46L80 104H50L36 46M65 43V103" />,
  Arms: <path d="M36 46L21 76L13 104M94 46L109 76L117 104" />,
  Hands: (
    <>
      <circle cx="12" cy="111" r="6" />
      <circle cx="118" cy="111" r="6" />
    </>
  ),
  Legs: <path d="M50 104L44 142L39 179M80 104L86 142L91 179" />,
  Feet: <path d="M39 179L28 185H40M91 179L102 185H90" />,
};
export function MapView({ map }) {
  if (!map?.frames) return null;
  return (
    <div className="coverage">
      <svg
        viewBox="0 0 130 194"
        role="img"
        aria-label="Body regions seen during this session"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        {Object.entries(shapes).map(([k, s]) => (
          <g key={k} stroke={map.counts[k] ? "#bcf76a" : "#39424b"}>
            <title>{k}</title>
            {s}
          </g>
        ))}
      </svg>
      <div>
        <h3>Body coverage</h3>
        <small>{map.frames} checks · share visible</small>
        {Object.keys(shapes).map((k) => {
          const pct = (100 * (map.counts[k]?.n || 0)) / map.frames;
          return (
            <div className="meterRow" key={k}>
              <span>{k}</span>
              <meter min="0" max="100" value={pct} />
              {pct > 0 && pct < 1 ? "<1" : Math.round(pct)}%
            </div>
          );
        })}
      </div>
      {map.events.length > 0 && (
        <details>
          <summary>Recent detections · {map.events.length}</summary>
          {map.events.map((e, i) => (
            <p key={i}>
              {stamp(e.time)} · {e.key}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
export function TextList({ map, remove }) {
  return map?.texts?.length ? (
    <div className="readings">
      <h3>Captured text</h3>
      {map.texts.map((x, i) => (
        <p key={i}>
          {stamp(x.time)} · {x.text}{" "}
          {remove && <button onClick={() => remove(i)}>Remove</button>}
        </p>
      ))}
    </div>
  ) : null;
}
let reader;
async function readPage(image) {
  if (!reader)
    reader = import("tesseract.js")
      .then(async ({ createWorker }) => {
        const w = await createWorker("eng", 1, {
          workerPath: location.origin + "/ocr/worker.min.js",
          corePath: location.origin + "/ocr",
          langPath: location.origin + "/ocr",
          workerBlobURL: false,
        });
        await w.setParameters({ tessedit_pageseg_mode: "11" });
        return w;
      })
      .catch((e) => {
        reader = null;
        throw e;
      });
  return (await (await reader).recognize(image)).data;
}
export function RecordPanel({ session, run, video, paused, stopped, refresh }) {
  const [auto, setAuto] = useState(false),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const task = useRef(false);
  const map = session.map;
  async function scan() {
    const v = video.current;
    if (
      task.current ||
      run.loading ||
      run.mode === "Stopped" ||
      !v?.videoWidth ||
      v.readyState < 2
    )
      return;
    const id = run.generation,
      time = run.t;
    task.current = true;
    setBusy(true);
    setMessage("Reading locally…");
    try {
      const c = document.createElement("canvas");
      c.width = Math.min(1600, v.videoWidth);
      c.height = Math.round((c.width * v.videoHeight) / v.videoWidth);
      const w=c.width,h=c.height;if(run.rotation%180){c.width=h;c.height=w}const ctx=c.getContext("2d");ctx.translate(c.width/2,c.height/2);ctx.rotate((run.rotation||0)*Math.PI/180);ctx.drawImage(v,-w/2,-h/2,w,h);
      const result = await readPage(c);
      if (id === run.generation) {
        setMessage(recordText(map, result.text, result.confidence, time));
        refresh();
      }
    } catch {
      setMessage("Could not read text. Check the local OCR files.");
    } finally {
      setBusy(false);
      task.current = false;
    }
  }
  useEffect(() => {
    if (!auto || paused || stopped) return;
    const id = setInterval(scan, 3000);
    return () => clearInterval(id);
  }, [auto, paused, stopped, session]);
  return (
    <section className="panel notes recordPanel">
      <MapView map={map} />
      <div>
        <h2>Document reader</h2>
        <p>
          Hold printed English text close to the camera. Review results before
          saving. No photos are stored.
        </p>
        {!stopped && (
          <div className="actions">
            <button disabled={busy || run.loading} onClick={scan}>
              Read text
            </button>
            <label>
              <input
                type="checkbox"
                checked={auto}
                onChange={(e) => setAuto(e.target.checked)}
              />{" "}
              Auto-read · 3s
            </label>
          </div>
        )}
        <small role="status">{message}</small>
        <TextList
          map={map}
          remove={(i) => {
            map.texts.splice(i, 1);
            refresh();
          }}
        />
      </div>
    </section>
  );
}
