# XVO

A desktop browser studio for tracking face, hand and body movement. Use a camera, a local video or the simulated demo. Click a signal to highlight its timeline. Save a summary on your device or export measurements as CSV.

## Run

Use a desktop or laptop with at least 1,024 CSS pixels of browser width, Node.js 22.12+ and npm. Narrowing the window stops camera and video tracking. The mobile and tablet notice uses browser device hints, which are not tamper-proof.

```sh
npm ci
npm run dev
```

For a production build, run `npm run build` and `npm start`. Open http://127.0.0.1:4180. You can also serve the generated dist directory on an HTTPS host. Camera access requires a secure context. Run `npm test` for the signal tests.

The first build downloads the [MediaPipe Face Landmarker model](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) and [canonical mesh](https://github.com/google-ai-edge/mediapipe/blob/4898baa0c4458a1badb35cf005f44a12cc7ce1c0/mediapipe/modules/face_geometry/data/canonical_face_model.obj). The setup script also downloads Pose Landmarker Lite and Gesture Recognizer and checks all assets against pinned SHA-256 digests. MediaPipe's [license](public/mediapipe-license.txt) is distributed with the app. Visuals and fonts load locally.

## Phone camera

Open [XVO](https://xvo.vercel.app/) on a computer and choose **Phone camera**. Scan the code with a phone on the same Wi-Fi, compare the numbers and approve sharing on both devices. The hosted site uses PeerJS Cloud for discovery and Cloudflare STUN for network traversal. These services can see connection metadata. Video travels directly between devices. There is no TURN relay, so networks with client isolation or restrictive firewalls may block video.

The QR secret stays in the URL fragment and is used for a two-way pairing check. Keep it private. HTTPS production deployments use the Vite build and the /phone rewrite in vercel.json.

### Local Node server

Run **npm run build** then **npm start** on the computer. This mode works without a public signaling service. Use the Node production server for local pairing.

1. Connect both devices to the same private Wi-Fi. Open http://127.0.0.1:4180 on the computer and select **Phone camera**.
2. Scan the QR code using the phone camera within five minutes. Keep the link private. The phone needs to trust the HTTPS certificate for the computer's LAN address.
3. Match the six digits on both screens and approve on the desktop. Choose front or rear on the phone, tap **Share camera** and grant camera permission.
4. Keep both pages visible. Stop on either screen to disconnect. A new connection requires a fresh QR code.

The desktop app listens on loopback. Pairing temporarily opens HTTPS on a private IPv4 interface, normally Wi-Fi port 4443. Set XVO_IP or XVO_PORT before starting Node to override it. Guest networks, client isolation, VPNs or a firewall may prevent direct connections. Video uses WebRTC with no external signaling, STUN or TURN servers. Only camera video goes to the paired desktop. No GPS or microphone permission is requested.

By default XVO generates a temporary self-signed certificate. Some phones will reject it. For trusted HTTPS, supply a PEM certificate with the computer's LAN IP in the subject alternative names and a matching private key, signed by an issuer already trusted by the phone. Keep both files outside the project. Example for PowerShell:

    $env:XVO_CERT = 'C:\certs\xvo-chain.pem'
    $env:XVO_KEY = 'C:\certs\xvo-key.pem'
    npm start

Do not disable browser certificate checks. If the address changes, update the certificate.

### Android Chrome without a Wi-Fi certificate

For a computer and phone you control, use [Chrome USB port forwarding](https://developer.chrome.com/docs/devtools/remote-debugging/local-server). Forward phone port 4443 to localhost:4443 on the computer. Select **Android USB** in the pairing dialog and scan the new localhost QR code with Chrome. Keep both devices on the same private Wi-Fi for direct WebRTC media. This mode binds the pairing page only to computer loopback. Remove forwarding and disconnect USB after the session.

## Session map and document reader

The map highlights regions detected at least once. Percentages count checks with a region visible, not time or accuracy. The most recent 60 detection starts are listed. Use **Read text** or enable **Auto-read** to scan printed English every three seconds while playing. English OCR runs locally via Tesseract.js. Results can contain mistakes. Remove unwanted readings before saving. Up to 30 distinct snippets of 600 characters can be saved per summary. Images are never stored. Facial CSV does not include text or coverage.

## Offline report

With JDK 17 or newer installed, run `java Report.java session.csv` on a downloaded CSV. The report lists the mean, maximum and first peak timestamp per signal. Means weight each tracked sample equally. Missing frames are excluded. Java is optional for the browser interface.

## Data and limits

Use footage with permission. The site requests video only and plays uploads muted. The Node server serves static files and accepts no uploads. Frames, landmarks and text stay in the browser. Leaving Studio stops a camera or video session. Saved summaries include the source type, timestamp, sample count, average scores, recent events, captured text, body coverage and optional self-report. Anyone using the same browser profile can read them. CSV files are separate from saved summaries.

The demo starts with 20 seconds of synthetic data. Real sessions begin empty. [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) supplies movement coefficients. XVO combines paired signals, smooths them and adapts a session-only baseline. No identity matching or persistent training occurs. Five seconds of tracked movement initialize the baseline. Spikes above both 16 points and three moving absolute deviations trigger a log entry. The log groups repeated rises on the same channel within 800 ms. Missing frames and pause gaps break the plotted line. The total counts all logged events, with the most recent 12 shown. Up to 36,000 tracked samples are retained per session. The app samples during playback, so very brief movements may be missed. The transcript panel counts words in manually supplied text. Its simple tokenizer works best with space-separated words.

Scores measure estimated movement, not emotion, intent, honesty or clinical status. The thresholds are exploratory. Do not use them to evaluate people. See [Barrett et al. on interpreting facial movement](https://doi.org/10.1177/1529100619832930) and [Vrij et al. on deception research](https://doi.org/10.1146/annurev-psych-010418-103135).

## Live tracking

Frame one person at a time. Move back for a full-body view or closer for lip detail. Blue lines mark estimated pose, amber lines mark hands. The app checks pose and up to two hands at most once every 125 ms, with a face-only frame between checks. It hides uncertain or offscreen joints and requires two torso points plus a limb to show a pose. A cropped torso can disappear. Hand gestures below 0.65 stay unclassified. This threshold is not an accuracy estimate.

The lip label uses inner lip separation divided by mouth width, with cutoffs at 0.05 and 0.22. Pucker or funnel scores over 0.6 add a rounding indicator. A hand point inside the projected face ellipse flags possible overlap. Neither depth nor physical contact is measured. These live overlays do not transcribe speech, translate sign language or identify feelings. Session exports still cover facial signals only.

See [BlazePose](https://arxiv.org/abs/2006.10204), [MediaPipe Hands](https://arxiv.org/abs/2006.10214) and [Gesture Recognizer](https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer).
