// Ask for the largest native video mode, without making it a requirement.
export function openCamera(mediaDevices, facingMode, frameRate) {
  const video = {
    facingMode: { ideal: facingMode },
    width: { ideal: 16384 },
    height: { ideal: 16384 },
  };
  if (mediaDevices.getSupportedConstraints?.().resizeMode) {
    video.resizeMode = { ideal: "none" };
  }
  if (frameRate) video.frameRate = frameRate;
  return mediaDevices.getUserMedia({ video, audio: false });
}
