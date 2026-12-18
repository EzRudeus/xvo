import React, { useEffect, useRef, useState } from "react";
import qr from "qrcode-generator";
import { Smartphone } from "lucide-react";

function link(sender, update, receive, fail) {
  const token = location.hash.slice(1);
  const ws = new WebSocket(
    sender
      ? "wss://" + location.host + "/join/" + token
      : "ws://" + location.host + "/pair",
  );
  const peer = new RTCPeerConnection({ iceServers: [] });
  let local,
    closed = false,
    timer;
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    local?.getTracks().forEach((t) => t.stop());
    peer.close();
    ws.close();
  }
  function end(message) {
    if (!closed) {
      close();
      fail(message);
    }
  }
  function send(data) {
    if (ws.readyState === 1) ws.send(JSON.stringify(data));
  }
  peer.onicecandidate = (e) => {
    if (e.candidate) send({ ice: e.candidate });
  };
  peer.onconnectionstatechange = () => {
    if (["failed", "disconnected"].includes(peer.connectionState))
      end("Video disconnected. Pair again.");
    if (peer.connectionState === "connected") {
      clearTimeout(timer);
      update({ live: true });
    }
  };
  peer.ontrack = (e) => {
    if (!sender && e.track.kind === "video")
      receive(new MediaStream([e.track]));
  };
  ws.onclose = () =>
    end(
      sender
        ? "Link expired or desktop disconnected. Scan a new QR code."
        : "Phone pairing unavailable. Use npm start and close other pairings.",
    );
  let chain = Promise.resolve();
  ws.onmessage = (e) => {
    chain = chain
      .then(async () => {
        if (closed) return;
        const m = JSON.parse(e.data);
        if (m.error) return end(m.error);
        if (m.url && !sender) {
          const q = qr(0, "M");
          q.addData(m.url);
          q.make();
          update({ ...m, img: q.createDataURL(5, 20) });
        } else if (m.code) update({ code: m.code });
        else if (sender && m.approved) update({ approved: true });
        else if (m.sdp && m.sdp.type === (sender ? "answer" : "offer")) {
          await peer.setRemoteDescription(m.sdp);
          if (!sender) {
            await peer.setLocalDescription(await peer.createAnswer());
            send({ sdp: peer.localDescription });
          }
        } else if (m.ice) await peer.addIceCandidate(m.ice);
        else if (sender && typeof m.pause === "boolean") {
          local?.getVideoTracks().forEach((t) => (t.enabled = !m.pause));
          update({ paused: m.pause });
        }
      })
      .catch(() =>
        end("Video connection failed. Check your Wi-Fi and pair again."),
      );
  };
  return {
    close,
    approve: () => {
      ws.send("approve");
      timer = setTimeout(
        () => end("Phone did not connect. Pair again."),
        90000,
      );
    },
    pause: (pause) => send({ pause }),
    async share(facingMode) {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Error();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 960 },
            frameRate: { ideal: 24, max: 30 },
          },
          audio: false,
        });
        if (closed) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        local = stream;
        receive(stream);
        const track = stream.getVideoTracks()[0];
        track.onended = () => end("Camera stopped.");
        peer.addTrack(track, stream);
        await peer.setLocalDescription(await peer.createOffer());
        send({ sdp: peer.localDescription });
        timer = setTimeout(
          () => end("Could not reach the desktop. Check Wi-Fi isolation."),
          20000,
        );
      } catch {
        end(
          "Camera unavailable. Check HTTPS trust and camera permission, then pair again.",
        );
      }
    },
  };
}

export function Pair({ accept, cancel }) {
  const ref = useRef(),
    conn = useRef(),
    taken = useRef(false);
  const [data, set] = useState({});
  useEffect(() => {
    ref.current.showModal();
    const update = (patch) => set((old) => ({ ...old, ...patch }));
    const c = link(
      false,
      update,
      (stream) => {
        taken.current = true;
        accept(stream, c);
      },
      (error) => {
        if (taken.current) c.lost?.(error);
        else update({ error });
      },
    );
    conn.current = c;
    return () => {
      if (!taken.current) c.close();
    };
  }, []);
  return (
    <dialog className="pair" ref={ref} onCancel={cancel}>
      <h2>
        <Smartphone /> Phone camera
      </h2>
      {data.error ? (
        <p role="alert">{data.error}</p>
      ) : data.code ? (
        <>
          <p>Check that your phone shows the same number before you approve.</p>
          <strong>{data.code}</strong>
          {data.allowed && (
            <p>Tap Share camera on your phone. Keep both pages open.</p>
          )}
        </>
      ) : data.img ? (
        <>
          <p>
            Join the same private Wi-Fi. Scan this one-time code with your phone
            within two minutes.
          </p>
          <img src={data.img} alt="Pair phone with this desktop" />
          <small>{data.url.split("#")[0]}</small>
          {data.temporary && (
            <details>
              <summary>Local certificate · SHA-256</summary>
              <small>{data.fingerprint}</small>
              <p>
                If the phone blocks HTTPS, configure a trusted certificate using
                the README.
              </p>
            </details>
          )}
          <p>
            Sharing replaces unsaved measurements. Only approve your own phone.
          </p>
        </>
      ) : (
        <p>Preparing local connection…</p>
      )}
      <div className="actions">
        <button onClick={cancel}>Cancel</button>
        {data.code && !data.allowed && !data.error && (
          <button
            className="primary"
            onClick={() => {
              conn.current.approve();
              set({ ...data, allowed: true });
            }}
          >
            Approve phone
          </button>
        )}
      </div>
    </dialog>
  );
}

export function Phone() {
  const video = useRef(),
    conn = useRef();
  const [d, set] = useState({}),
    [rear, toggle] = useState(false);
  useEffect(() => {
    if (!/^[\w-]{32}$/.test(location.hash.slice(1))) {
      set({ error: "Scan a new code from Phone camera on your computer." });
      return;
    }
    const c = link(
      true,
      (p) => set((old) => ({ ...old, ...p })),
      (s) => {
        video.current.srcObject = s;
        video.current.play().catch(() => {});
      },
      (error) => set({ error }),
    );
    conn.current = c;
    const stop = () => {
      c.close();
      set({ error: "Sharing ended. Scan a new code to reconnect." });
    };
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      c.close();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
    };
  }, []);
  return (
    <main className="phoneView">
      <h2>
        <Smartphone /> XVO / Phone camera
      </h2>
      {d.error ? (
        <p>{d.error}</p>
      ) : (
        <>
          <p>
            {d.paused
              ? "Paused by desktop"
              : d.live
                ? "Live · Video only"
                : d.busy
                  ? "Connecting…"
                  : d.approved
                    ? "Share video with your paired computer for movement analysis. Keep this page visible. No microphone or GPS."
                    : d.code
                      ? "Match this number on your computer and approve the phone."
                      : "Connecting to desktop…"}
          </p>
          {d.code && !d.busy && <strong>{d.code}</strong>}
          <video ref={video} hidden={!d.busy} playsInline autoPlay muted />
          <div className="actions">
            {d.approved && !d.busy && (
              <>
                <button onClick={() => toggle(!rear)}>
                  {rear ? "Rear" : "Front"} camera · Switch
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    set({ ...d, busy: true });
                    conn.current.share(rear ? "environment" : "user");
                  }}
                >
                  Share camera
                </button>
              </>
            )}
            <button
              onClick={() => {
                conn.current.close();
                set({ error: "Disconnected. Camera off." });
              }}
            >
              {d.busy ? "Stop sharing" : "Cancel"}
            </button>
          </div>
        </>
      )}
    </main>
  );
}
