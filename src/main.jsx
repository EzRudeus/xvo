import { trackRotation } from "./camera.js";
import { observeStream } from "./performance.js";
import { capture } from "./quality.js";
import { RecordPanel, MapView, TextList } from "./Record.jsx";
import { observe } from "./coverage.js";
import { Pair, Phone, ReceivedPhoto } from "./phone.jsx";
import { Smartphone } from "lucide-react";
import { drawBody, lipShape, stableParts } from "./body.js";
import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Video,
  Upload,
  Play,
  Pause,
  ScanFace,
  Activity,
  Bookmark,
  Download,
  ShieldCheck,
  Trash2,
  RotateCcw,
  History,
  BookOpen,
  LayoutDashboard,
  X,
  Scan,
  SlidersHorizontal,
  FileText,
  ArrowUpRight,
  Square,
  Maximize,
  Clock3,
} from "lucide-react";
import "@fontsource/space-grotesk/latin-400.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./style.css";
import {
  Session,
  labels,
  colors,
  features,
  demo,
  transcript,
  csv,
} from "./signals.js";
import { draw, getDetector, prepare } from "./mesh.js";

const clock = (n) =>
  [Math.floor(n / 60), Math.floor(n % 60)]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
const historyKey = "xvo.sessions.v1";
const tabs = [
  ["Studio", LayoutDashboard],
  ["Sessions", History],
  ["Method", BookOpen],
];
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(historyKey) || "[]");
  } catch {
    return [];
  }
};
function download(rows) {
  const url = URL.createObjectURL(new Blob([csv(rows)], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "xvo-" + Date.now() + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
function chart(rows, i, time) {
  return rows
    .map(
      (row, k) =>
        (!k || row.gap || row.time - rows[k - 1].time > 0.4 ? "M" : "L") +
        ((row.time - time + 20) * 40).toFixed(1) +
        " " +
        (100 - row.values[i]),
    )
    .join(" ");
}
function Timeline({ rows, selected, onSelect, time }) {
  const recent = rows.slice(-420).filter((r) => r.time > time - 20);
  return (
    <section className="panel timeline">
      <div className="bar">
        <h2>
          <Activity />
          Movement timeline
        </h2>
        <small>LAST 20 S</small>
      </div>
      <div className="plot">
        <svg
          viewBox="0 0 800 100"
          preserveAspectRatio="none"
          aria-label="Movement scores over the last 20 seconds"
          role="img"
        >
          {labels.map((l, i) => (
            <path
              key={l}
              d={chart(recent, i, time)}
              stroke={colors[i]}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              fill="none"
              opacity={i === selected ? 1 : 0.19}
            />
          ))}
        </svg>
      </div>
      <div className="ticks">
        {["−20s", "−15s", "−10s", "−5s", "Now"].map((v) => (
          <span key={v}>{v}</span>
        ))}
      </div>
      <div className="legend">
        {labels.map((label, i) => (
          <button
            key={label}
            aria-pressed={selected === i}
            onClick={() => onSelect(i)}
          >
            <i style={{ background: colors[i] }} />
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
function Insights({ session, selected, onSelect, sample, state }) {
  return (
    <section className="panel measures">
      <div className="bar">
        <h2>
          <SlidersHorizontal />
          Movement signals
        </h2>
        <small>0 – 100</small>
      </div>
      <div className="signalList">
        {labels.map((label, i) => {
          const n = sample?.values[i];
          return (
            <button
              className="signal"
              aria-pressed={i === selected}
              key={label}
              onClick={() => onSelect(i)}
              style={{ "--tone": colors[i] }}
            >
              <span>
                <i />
                {label}
              </span>
              <strong>{n ?? "—"}</strong>
              <div className="track">
                <div style={{ width: (n || 0) + "%" }} />
                {sample && (
                  <b
                    title="Adaptive baseline"
                    style={{ left: sample.base[i] + "%" }}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
      <div className="base">
        <span>
          <ScanFace size={16} />
          Adaptive baseline
        </span>
        <small>
          {state ||
            (session.activeTime < 5
              ? Math.floor(session.activeTime * 20) + "%"
              : "ACTIVE")}
        </small>
      </div>
    </section>
  );
}
function Method() {
  return (
    <article className="panel docs">
      <h2>Reading a session</h2>
      <p>
        Use your own footage or get permission from everyone involved. Frame one
        face in even light. Camera access requires localhost or HTTPS. The demo
        is a synthetic preview with illustrative scores.
      </p>
      <h3>Body, hands and lips</h3>
      <p>
        Step back for legs and feet, or move closer for lip detail. Blue lines
        show estimated pose and amber lines show hands. Hold a fist, open palm,
        pointing finger, thumbs up or down, victory or I love you sign.
        Uncertain signs stay unclassified. Overlap is a screen-space estimate
        and cannot confirm touch. Lip opening measures shape only. Detected body
        regions and gestures appear in saved summaries. CSV contains facial
        signals only.
      </p>
      <h3>What the numbers mean</h3>
      <p>
        MediaPipe estimates facial landmarks and movement coefficients. XVO
        averages paired left and right coefficients, smooths them over 75 ms and
        scales them to 0–100. A high value describes a stronger estimated
        movement. It is not a probability of an emotion.
      </p>
      <p>
        White ticks represent your current session’s baseline. The first five
        tracked seconds establish a reference. After that, an exponential moving
        average adapts over about 25 seconds. An event appears when a signal
        rises above its baseline by more than 16 points and three times its
        average absolute deviation. It must fall below a lower threshold to
        trigger again. Repeated rises of the same signal within 0.8 seconds are
        grouped. The log shows the latest 12 events. These are exploratory
        settings, not validated clinical cutoffs.
      </p>
      <h3>What stays private</h3>
      <p>
        All frames are processed in this browser. XVO never records or sends
        your camera feed, microphone audio or transcript. Saving keeps only a
        summary, body coverage, captured text, optional self-report and recent
        events on this browser. Clear these on shared devices. CSV files contain
        timestamps and six scores. Uploaded footage plays muted.
      </p>
      <h3>Limitations and sources</h3>
      <p>
        Lighting, face angle, glasses and occlusion can change measurements.
        Missing or multiple faces suspend facial sampling. An expression alone
        cannot establish honesty, emotion or intent. Use this for voluntary
        observation, never to judge a person.
      </p>
      {[
        [
          "Google · MediaPipe Face Landmarker",
          "https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker",
        ],
        [
          "Barrett et al. · Emotional Expressions Reconsidered",
          "https://doi.org/10.1177/1529100619832930",
        ],
        [
          "Vrij et al. · Reading Lies",
          "https://doi.org/10.1146/annurev-psych-010418-103135",
        ],
      ].map(([label, url]) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          {label}
          <ArrowUpRight size={15} />
        </a>
      ))}
    </article>
  );
}
function exampleSession() {
  const data = new Session();
  for (let n = 0; n < 240; n++) {
    const t = n / 12;
    data.add(t, demo(t));
  }
  return data;
}
function DesktopNotice({ mobile = false }) {
  return (
    <main className="desktopNotice">
      <img src="/xvo.svg" width="46" alt="XVO" />
      <h1>
        {mobile ? "XVO requires a computer" : "Widen your browser window"}
      </h1>
      <p>
        {mobile
          ? "Open XVO on a desktop or laptop to use the expression studio."
          : "The desktop workspace needs at least 1,024 pixels of width. Maximize your browser or zoom out to continue."}
      </p>
    </main>
  );
}

const narrow = window.matchMedia("(max-width: 1023px)");
function App() {
  const [metrics, setMetrics] = useState("");
  const [remote, setRemote] = useState("");
  const [photo, setPhoto] = useState(null);
  const [pair, setPair] = useState(false),
    [missing, setMissing] = useState(false);
  useEffect(() => {
    const devices = navigator.mediaDevices;
    const check = async () => {
      try {
        setMissing(
          !(await devices?.enumerateDevices())?.some(
            (d) => d.kind === "videoinput",
          ),
        );
      } catch {}
    };
    check();
    devices?.addEventListener("devicechange", check);
    return () => devices?.removeEventListener("devicechange", check);
  }, []);
  const [blocked, setBlocked] = useState(narrow.matches);
  useEffect(() => {
    const changed = () => {
      if (narrow.matches) {
        modal.current?.close();
        setPair(false);
        if (["Camera", "Video", "Phone"].includes(runtime.current.mode)) stop();
      }
      setBlocked(narrow.matches);
    };
    narrow.addEventListener("change", changed);
    return () => narrow.removeEventListener("change", changed);
  }, []);
  const [tab, setTab] = useState("Studio"),
    [source, setSource] = useState("Demo"),
    [paused, setPaused] = useState(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [overlay, setOverlay] = useState(true);
  const [pending, setPending] = useState(""),
    [status, setStatus] = useState("Demo sequence"),
    [error, setError] = useState(""),
    [toast, setToast] = useState("");
  const [initial] = useState(exampleSession);
  const [frame, setFrame] = useState({ time: 20, sample: initial.rows.at(-1) }),
    [selected, select] = useState(0),
    [history, setHistory] = useState(read),
    [mood, setMood] = useState(""),
    [text, setText] = useState("");
  const video = useRef(),
    canvas = useRef(),
    file = useRef(),
    stage = useRef(),
    session = useRef(initial),
    runtime = useRef({ t: 20, mode: "Demo", generation: 0 }),
    modal = useRef();
  const run = runtime.current,
    current = session.current,
    synthetic = source === "Demo";
  const notify = (msg) => {
    setToast(msg);
    clearTimeout(run.toast);
    run.toast = setTimeout(() => setToast(""), 3500);
  };
  function release() {
    run.body = null;
    run.phone?.close();
    run.phone = null;
    run.capture = null;
    run.rotation = 0;
    setRemote("");
    setMetrics("");
    run.rate = null;
    run.deferBody = false;
    run.generation++;
    run.loading = false;
    run.stream?.getTracks().forEach((track) => track.stop());
    run.stream = null;
    const v = video.current;
    if (v) {
      v.pause();
      v.srcObject = null;
      v.removeAttribute("src");
      v.load();
    }
    if (run.url) URL.revokeObjectURL(run.url);
    run.url = null;
  }
  function clearData() {
    session.current = new Session();
    run.t = 0;
    run.points = null;
    run.lastVideo = -1;
    setFrame({ time: 0 });
    setText("");
    setMood("");
  }
  function reset() {
    release();
    clearData();
    run.mode = "Demo";
    setSource("Demo");
    setStatus("Demo sequence");
    setPending("");
    setPaused(false);
    setError("");
  }
  function stop() {
    release();
    run.mode = "Stopped";
    run.points = null;
    if (document.fullscreenElement === stage.current)
      void document.exitFullscreen().catch(() => {});
    setSource("Stopped");
    setStatus("Session ended");
    setPaused(true);
    canvas.current
      .getContext("2d")
      .clearRect(0, 0, canvas.current.width, canvas.current.height);
  }
  async function pause() {
    const v = video.current;
    if (paused && source === "Video" && v.ended) {
      session.current = new Session();
      run.lastVideo = -1;
      v.currentTime = 0;
    }
    if (!synthetic) {
      const track = run.stream?.getVideoTracks()[0];
      if (paused) {
        try {
          run.phone?.pause(false);
          if (track) track.enabled = true;
          await v.play();
          setStatus("Finding face…");
        } catch {
          run.phone?.pause(true);
          if (track) track.enabled = false;
          setError("Playback unavailable. Try a different video.");
          return;
        }
      } else {
        v.pause();
        run.phone?.pause(true);
        if (track) track.enabled = false;
        session.current.add(run.t, null);
      }
    }
    setPaused(!paused);
  }
  function choose(kind) {
    setError("");
    setPending(kind);
    modal.current.showModal();
  }
  async function start(kind, clip, connection) {
    if (narrow.matches || (!clip && kind === "Video")) return;
    release();
    clearData();
    setPhoto(null);
    setError("");
    setPending("");
    setSource(kind);
    run.mode = kind;
    run.origin = kind;
    setPaused(true);
    setStatus("Loading tracker…");
    run.loading = true;
    const id = run.generation;
    try {
      const v = video.current;
      if (kind === "Phone") {
        run.phone = connection;
        connection.session.rate = setRemote;
        connection.session.photo = setPhoto;
        connection.lost = (msg) => {
          if (id === run.generation) {
            stop();
            notify(msg);
          }
        };
        run.stream = clip;
        v.srcObject = clip;
      } else if (kind === "Camera") {
        if (!navigator.mediaDevices?.getUserMedia)
          throw Error("Camera requires HTTPS or localhost.");
        const stream = await capture("user", 1920);
        if (id !== run.generation) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        run.stream = stream;
        v.srcObject = stream;
        stream.getVideoTracks()[0].onended = () => {
          if (id === run.generation) stop();
        };
      } else {
        run.url = URL.createObjectURL(clip);
        v.src = run.url;
      }
      const detector = await getDetector();
      if (id !== run.generation) return;
      run.detector = detector;
      await v.play();
      if (id !== run.generation) return;
      run.loading = false;
      setPaused(false);
      setStatus("Finding face…");
    } catch (e) {
      if (id !== run.generation) return;
      reset();
      setError(
        e.name === "NotFoundError"
          ? "No webcam found. Choose Phone camera to connect over Wi-Fi."
          : e.name === "NotAllowedError"
            ? "Camera or playback permission was denied. Allow access or choose Phone camera."
            : e.name === "NotSupportedError"
              ? "Unsupported video. Try an MP4 or WebM file."
              : e.message || "Could not open source.",
      );
    }
  }
  function navigate(name) {
    if (
      tab === "Studio" &&
      name !== "Studio" &&
      !synthetic &&
      source !== "Stopped"
    )
      stop();
    setTab(name);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) setPair(false);
      if (document.hidden && ["Camera", "Phone"].includes(runtime.current.mode))
        stop();
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", hidden);
    return () => {
      release();
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", hidden);
    };
  }, []);
  useEffect(() => {
    if (blocked || tab !== "Studio" || source === "Stopped") return;
    let id,
      last = 0,
      before = 0;
    const v = video.current;
    const layout = () => {
      const side = run.rotation === 90 || run.rotation === 270;
      const { clientWidth: w, clientHeight: h } = v.parentElement;
      Object.assign(v.style, {
        width: (side ? h : w) + "px",
        height: (side ? w : h) + "px",
        left: "50%",
        top: "50%",
        transform:
          "translate(-50%,-50%) rotate(" + (run.rotation || 0) + "deg)",
      });
    };
    const unrotate =
      source === "Phone" && run.phone
        ? trackRotation(v, run.phone.session, (angle) => {
            run.rotation = angle;
            layout();
          })
        : null;
    const unwatch =
      source === "Phone" && !paused && run.phone
        ? observeStream(v, run.phone, setMetrics)
        : null;
    const paint = () => {
      draw(
        canvas.current,
        run.points,
        synthetic ? null : run.capture || v,
        run.t,
        demo(run.t),
        overlay,
      );
      if (!synthetic && overlay && run.capture)
        drawBody(canvas.current, run.capture, run.body);
    };
    const resize = new ResizeObserver(() => {
      layout();
      paint();
    });
    resize.observe(canvas.current);
    prepare()
      .then(paint)
      .catch(() => setError("Preview mesh unavailable."));
    function tick(now) {
      if (paused || run.mode !== source) return;
      id = requestAnimationFrame(tick);
      if (document.hidden) {
        before = 0;
        return;
      }
      if (!synthetic && (v.readyState < 2 || run.lastVideo === v.currentTime))
        return;
      const cadence = 1000 / (synthetic ? 12 : 24);
      if (now - last < cadence) return;
      // Retain the fractional frame budget on 60, 90 and 120 Hz displays.
      last = now - Math.min((now - last) % cadence, cadence / 2);
      run.t =
        source === "Video"
          ? v.currentTime
          : run.t + (before ? (now - before) / 1000 : 0);
      before = now;
      let values;
      try {
        if (synthetic) values = demo(run.t);
        else {
          run.lastVideo = v.currentTime;
          const frames = v.getVideoPlaybackQuality?.().totalVideoFrames;
          if (!run.rate || now - run.rate.time >= 1000) {
            const old = run.rate;
            run.rate = {
              frames,
              time: now,
              fps:
                old && Number.isFinite(frames)
                  ? Math.round(
                      (1000 * (frames - old.frames)) / (now - old.time),
                    )
                  : null,
            };
          }

          const img = (run.capture ??= document.createElement("canvas"));
          const side = run.rotation === 90 || run.rotation === 270;
          const scale = Math.min(
            1,
            960 / Math.max(v.videoWidth, v.videoHeight),
          );
          const width = Math.round(
              (side ? v.videoHeight : v.videoWidth) * scale,
            ),
            height = Math.round((side ? v.videoWidth : v.videoHeight) * scale);
          if (!width || !height) return;
          if (img.width !== width || img.height !== height) {
            img.width = width;
            img.height = height;
            run.body = null;
          }
          img.videoWidth = width;
          img.videoHeight = height;
          const ctx = img.getContext("2d", { alpha: false });
          ctx.setTransform(1, 0, 0, 1, width / 2, height / 2);
          ctx.rotate(((run.rotation || 0) * Math.PI) / 180);
          const w = side ? height : width,
            h = side ? width : height;
          ctx.drawImage(v, -w / 2, -h / 2, w, h);
          const input = img;
          const result = run.detector.detectForVideo(input, now);
          const count = result.faceLandmarks.length;
          run.points = count === 1 ? result.faceLandmarks[0] : null;
          if (count > 1) run.body = null;
          else if (
            !run.body ||
            (!run.deferBody && now - run.body.time >= 125)
          ) {
            const prior = run.body;
            run.body = {
              ...run.detector.scan(input, now, run.points),
              time: now,
            };
            run.body.confirmed = stableParts(
              prior && now - prior.time < 600 ? prior.parts : [],
              run.body.parts,
            );
          }
          run.deferBody = run.body?.time === now;
          if (run.body?.time === now)
            observe(session.current.map, run.body, !!run.points, run.t);
          run.rounded = result.faceBlendshapes[0]?.categories.some(
            (c) =>
              ["mouthPucker", "mouthFunnel"].includes(c.categoryName) &&
              c.score > 0.6,
          );
          values = run.points
            ? features(result.faceBlendshapes[0].categories)
            : null;
          setStatus(
            count === 1
              ? "Tracking one face"
              : count
                ? "Multiple faces · paused"
                : "No face detected",
          );
        }
        const sample = session.current.add(run.t, values);
        if (session.current.rows.length >= 36000) {
          stop();
          notify("Sample limit reached. Export your session.");
          return;
        }
        paint();
        setFrame({
          time: run.t,
          sample,
          body: run.body,
          lips: run.points
            ? lipShape(run.points, run.capture.width / run.capture.height) +
              (run.rounded ? " · Rounded" : "")
            : "Unavailable",
        });
      } catch {
        stop();
        setError(
          "Tracking stopped. Check video compatibility or reload the page.",
        );
      }
    }
    id = requestAnimationFrame(tick);
    return () => {
      unrotate?.();
      unwatch?.();
      resize.disconnect();
      cancelAnimationFrame(id);
    };
  }, [source, paused, overlay, tab, blocked]);
  function storeHistory(items) {
    try {
      localStorage.setItem(historyKey, JSON.stringify(items));
      setHistory(items);
      return true;
    } catch {
      setError("Browser storage unavailable. Export a CSV instead.");
      return false;
    }
  }
  function save() {
    const rows = current.rows;
    if (!rows.length && !current.map.frames && !current.map.texts.length)
      return;
    const summary = {
      id: Date.now(),
      type: synthetic ? "Demo" : source === "Stopped" ? run.origin : source,
      time: frame.time,
      mood,
      count: rows.length,
      map: structuredClone(current.map),
      events: current.events.slice(0, 10),
      means: !rows.length
        ? []
        : labels.map((_, i) =>
            Math.round(rows.reduce((s, r) => s + r.values[i], 0) / rows.length),
          ),
    };
    if (storeHistory([summary, ...history]))
      notify("Summary saved on this device");
  }
  const stats = React.useMemo(() => transcript(text), [text]);
  const stopped = source === "Stopped";
  const finished = status === "Video finished";
  const frozen = paused && !stopped && !run.loading && !finished;
  const baselineState =
    stopped || finished
      ? "ENDED"
      : frozen
        ? "PAUSED"
        : !frame.sample
          ? "WAITING"
          : null;
  const recent = current.rows.slice(-13);
  const span = frame.time - recent[0]?.time;
  const rate =
    span > 0 && frame.sample && !paused
      ? Math.round((recent.length - 1) / span)
      : 0;
  return (
    <>
      {pair && (
        <Pair
          cancel={() => setPair(false)}
          accept={(stream, c) => {
            setPair(false);
            start("Phone", stream, c);
          }}
        />
      )}
      {blocked && <DesktopNotice />}
      <header hidden={blocked}>
        <div className="wrap header">
          <a
            href="#studio"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              navigate("Studio");
            }}
          >
            <img src="/xvo.svg" width="34" alt="" />
            XVO
          </a>
          <nav>
            {tabs.map(([name, Icon]) => (
              <button
                aria-current={tab === name ? "page" : undefined}
                key={name}
                onClick={() => navigate(name)}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <span className="privacy">
            <ShieldCheck />
            On-device
          </span>
        </div>
      </header>
      <main className="wrap" hidden={blocked}>
        <div className="intro">
          <div>
            <h1>
              {tab === "Studio"
                ? "Expression studio"
                : tab === "Sessions"
                  ? "Saved sessions"
                  : "How XVO works"}
            </h1>
            <p>
              {tab === "Studio"
                ? "Track face, body and hand movements over time."
                : tab === "Sessions"
                  ? "Summaries stored only in this browser."
                  : "A guide to the signals, methods and limits."}
            </p>
          </div>
          {tab === "Studio" && (
            <div className="actions">
              <button
                className={missing ? "primary" : ""}
                onClick={() => setPair(true)}
              >
                <Smartphone />
                Phone camera
              </button>
              <button onClick={() => choose("Video")}>
                <Upload />
                Upload video
              </button>
              <button
                className={missing ? "" : "primary"}
                onClick={() => choose("Camera")}
              >
                <Video />
                Start camera
              </button>
            </div>
          )}
        </div>
        {tab === "Studio" && missing && source !== "Phone" && (
          <p className="missing">
            No webcam detected. Choose Phone camera and scan the code on the
            same Wi-Fi.
          </p>
        )}
        {error && (
          <div role="alert">
            {error}
            <button aria-label="Dismiss" onClick={() => setError("")}>
              <X />
            </button>
          </div>
        )}
        <div hidden={tab !== "Studio"}>
          <div className="grid">
            <section className="panel player">
              <div className="stage" ref={stage}>
                <video
                  ref={video}

                  playsInline
                  muted
                  hidden={synthetic || stopped}
                  onEnded={() => {
                    setPaused(true);
                    setStatus("Video finished");
                  }}
                  onError={() => {
                    if (
                      run.mode === "Video" &&
                      run.url &&
                      video.current?.error
                    ) {
                      stop();
                      setError(
                        "Video could not be decoded. Try another MP4 or WebM file.",
                      );
                    }
                  }}
                />
                <canvas
                  ref={canvas}
                  aria-label="Face, hand and pose landmarks"
                />
                {!synthetic && !stopped && frame.body && (
                  <div className="scanReadout">
                    <div>
                      <b>BODY</b>
                      {frame.body.confirmed.join(" · ") ||
                        (frame.body.parts.length ? "Checking…" : "No pose")}
                    </div>
                    <div>
                      <b>HANDS {frame.body.labels.length}</b>
                      {frame.body.labels.join(" / ") || "None detected"}
                    </div>
                    <div>
                      <b>LIPS</b>
                      {frame.lips}
                    </div>
                    {frame.body.overlap && (
                      <strong>Hand overlaps face · 2D</strong>
                    )}
                  </div>
                )}
                <div className="corners">
                  <b />
                  <b />
                  <b />
                  <b />
                </div>
                <div className="badge">
                  <i />
                  {frozen ? "Paused" : status}
                </div>
                <span className="stamp">
                  {!synthetic &&
                    !stopped &&
                    video.current?.videoWidth > 0 &&
                    video.current.videoWidth +
                      "×" +
                      video.current.videoHeight +
                      (run.rate?.fps != null && !paused
                        ? " · " + run.rate.fps + " fps"
                        : "") +
                      " · "}
                  {clock(frame.time)}
                </span>
                {synthetic && <span className="synthetic">SIMULATED DATA</span>}
                {stopped && (
                  <div className="ended">
                    <ScanFace />
                    <p>Session ended</p>
                    <button onClick={reset}>Return to demo</button>
                  </div>
                )}
              </div>
              {source === "Phone" && !paused && (
                <small style={{ padding: "8px 14px" }}>
                  {remote} {metrics}
                </small>
              )}
              <div className="controls">
                <button
                  className="circle"
                  disabled={stopped || (!synthetic && run.loading)}
                  aria-label={paused ? "Play" : "Pause"}
                  onClick={pause}
                >
                  {paused ? <Play /> : <Pause />}
                </button>
                <div className="source">
                  <strong>{synthetic ? "Demo face" : source}</strong>
                  <small>
                    {synthetic
                      ? "Synthetic preview"
                      : current.rows.length +
                        " samples" +
                        (rate ? " · " + rate + " Hz" : "")}
                  </small>
                </div>
                {!synthetic && !stopped && (
                  <button
                    title="Stop and release source"
                    aria-label="Stop"
                    onClick={stop}
                  >
                    <Square />
                  </button>
                )}
                <button
                  title={
                    synthetic
                      ? "Restart demo"
                      : "Reset baseline and measurements"
                  }
                  aria-label="Reset baseline"
                  disabled={stopped}
                  onClick={() => {
                    session.current = new Session();
                    if (synthetic) run.t = 0;
                    setFrame({ time: run.t });
                  }}
                >
                  <RotateCcw />
                </button>
                {!synthetic && !stopped && (
                  <button
                    aria-label="Toggle mesh"
                    aria-pressed={overlay}
                    onClick={() => setOverlay(!overlay)}
                  >
                    <Scan />
                  </button>
                )}
                {document.fullscreenEnabled && (
                  <button
                    title="Fullscreen"
                    aria-label="Fullscreen"
                    onClick={() =>
                      stage.current
                        .requestFullscreen()
                        .catch(() => notify("Fullscreen unavailable"))
                    }
                  >
                    <Maximize />
                  </button>
                )}
              </div>
            </section>
            <Insights
              session={current}
              sample={frame.sample}
              state={baselineState}
              selected={selected}
              onSelect={select}
            />
            <Timeline
              selected={selected}
              onSelect={select}
              rows={current.rows}
              time={frame.time}
            />
            <section className="panel events">
              <div className="bar">
                <h2>
                  <Clock3 />
                  Movement log
                </h2>
                <small>{current.eventCount} EVENTS</small>
              </div>
              <div className="log">
                {current.events.map((event, k) => (
                  <div key={k}>
                    <small>{clock(event.time)}</small>
                    <i style={{ background: colors[event.index] }} />
                    {labels[event.index]}
                    <em>+{event.delta}</em>
                  </div>
                ))}
                {!current.events.length && (
                  <p>
                    {current.activeTime < 5
                      ? "Learning the baseline from five seconds of movement."
                      : "No large increases detected yet."}
                  </p>
                )}
              </div>
            </section>
          </div>
          {!synthetic && (
            <RecordPanel
              key={run.generation}
              session={current}
              run={run}
              video={video}
              paused={paused}
              stopped={stopped}
              refresh={() => setFrame((f) => ({ ...f }))}
            />
          )}
          <section className="panel notes">
            <h2>
              <FileText />
              Session notes
            </h2>
            <p>
              Add your own description of how you felt. XVO measures movement
              and does not determine feelings, honesty or thoughts.
            </p>
            <div className="fields">
              <label>
                Self-report (optional)
                <input
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  maxLength="100"
                  placeholder="How did you feel?"
                />
              </label>
              <label>
                Transcript (optional, never saved)
                <textarea
                  rows="2"
                  value={text}
                  maxLength="12000"
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Paste spoken words for a word count and repeated terms…"
                />
              </label>
            </div>
            {text && (
              <p>
                {stats.words} words · {stats.unique} unique · Repeated terms (4+
                characters){" "}
                {stats.top.map(([w, n]) => w + " ×" + n).join(", ") || "—"}
              </p>
            )}
            <div className="actions">
              <button
                disabled={!current.rows.length}
                onClick={() => download(current.rows)}
              >
                <Download />
                Export CSV
              </button>
              <button
                disabled={
                  !current.rows.length &&
                  !current.map.frames &&
                  !current.map.texts.length
                }
                onClick={save}
              >
                <Bookmark />
                Save summary
              </button>
            </div>
          </section>
        </div>
        {tab === "Method" && <Method />}
        {tab === "Sessions" && (
          <div className="history">
            {!history.length && (
              <section className="panel empty">
                <History />
                <h2>No saved sessions</h2>
                <p>Choose Save summary in Studio to keep your results here.</p>
                <button onClick={() => navigate("Studio")}>Open studio</button>
              </section>
            )}
            {history.map((item) => (
              <section className="panel inside" key={item.id}>
                <div className="bar">
                  <h2>
                    {item.type} · {clock(item.time)}
                  </h2>
                  <button
                    aria-label="Delete summary"
                    onClick={() => {
                      if (confirm("Delete this saved summary?"))
                        storeHistory(history.filter((x) => x.id !== item.id));
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
                <p>
                  {new Date(item.id).toLocaleString()} · {item.count} facial
                  samples
                </p>
                <MapView map={item.map} />
                <TextList map={item.map} />
                {item.mood && <p>Self-report · {item.mood}</p>}
                <details>
                  <summary>Average scores and events</summary>
                  {!item.count && <p>No face samples in this session.</p>}
                  {item.means.map((n, i) => (
                    <p key={i}>
                      {labels[i]} · {n}
                    </p>
                  ))}
                  {item.events.map((ev, k) => (
                    <p key={k}>
                      {clock(ev.time)} · {labels[ev.index]} +{ev.delta}
                    </p>
                  ))}
                </details>
              </section>
            ))}
          </div>
        )}
        {tab === "Studio" && (
          <ReceivedPhoto blob={photo} clear={() => setPhoto(null)} />
        )}
        <footer>
          <span>XVO / MOVEMENT ANALYSIS</span>
          <button onClick={() => navigate("Method")}>
            Privacy &amp; methodology <ArrowUpRight />
          </button>
        </footer>
      </main>
      <input
        ref={file}
        type="file"
        accept="video/*"
        hidden
        onChange={(e) => {
          const clip = e.target.files[0];
          e.target.value = "";
          if (clip) start("Video", clip);
        }}
      />
      <dialog ref={modal}>
        <h2>
          <ShieldCheck />
          Before you start
        </h2>
        <p>
          Use your own footage or get permission from everyone involved. Keep
          one person in view. XVO processes face, pose and hands locally. Frames
          stay on this device. Starting a new source replaces unsaved
          measurements.
        </p>
        <div className="actions">
          <button onClick={() => modal.current.close()}>Cancel</button>
          <button
            className="primary"
            onClick={() => {
              modal.current.close();
              if (pending === "Camera") start("Camera");
              else file.current.click();
            }}
          >
            {pending === "Camera" ? "Allow camera" : "Choose file"}
          </button>
        </div>
      </dialog>
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </>
  );
}
const mobile =
  navigator.userAgentData?.mobile ||
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
createRoot(document.getElementById("root")).render(
  location.pathname === "/phone" ? (
    <Phone />
  ) : mobile ? (
    <DesktopNotice mobile />
  ) : (
    <App />
  ),
);
