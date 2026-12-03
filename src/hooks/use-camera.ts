import { useCallback, useEffect, useRef, useState } from "react";

export function useCamera() {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const [status, setStatus] = useState<"off" | "starting" | "on">("off");
  const [issue, setIssue] = useState("");

  const release = useCallback(() => {
    generation.current += 1;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);

  const stop = useCallback(() => {
    release();
    setStatus("off");
  }, [release]);

  useEffect(() => release, [release]);

  async function start() {
    release();
    const attempt = generation.current;
    setIssue("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setIssue(
        "Camera access requires a supported browser and a secure connection.",
      );
      return false;
    }

    setStatus("starting");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 } },
        audio: false,
      });
      if (attempt !== generation.current || !video.current) {
        media.getTracks().forEach((track) => track.stop());
        return false;
      }
      stream.current = media;
      video.current.srcObject = media;
      await video.current.play();
      if (attempt !== generation.current) return false;
      media.getVideoTracks().forEach((track) =>
        track.addEventListener(
          "ended",
          () => {
            if (generation.current !== attempt) return;
            stop();
            setIssue("Your camera disconnected. Reconnect it and try again.");
          },
          { once: true },
        ),
      );
      setStatus("on");
      return true;
    } catch (error) {
      if (attempt !== generation.current) return false;
      stop();
      setIssue(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Camera permission was denied. The camera stays off until you allow it."
          : "Could not start the camera. Check that it is connected and available.",
      );
      return false;
    }
  }
  return { video, status, issue, start, stop };
}
