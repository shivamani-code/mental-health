import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArticleLayout } from "@/components/article-layout";
import { Button } from "@/components/ui/button";
import { useCamera } from "@/hooks/use-camera";

export const Route = createFileRoute("/face-mood")({
  head: () => ({
    meta: [
      { title: "Facial expression estimates | MindAura AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: FaceMoodPage,
});

type FaceApi = {
  nets: {
    tinyFaceDetector: { loadFromUri(url: string): Promise<unknown> };
    faceExpressionNet: { loadFromUri(url: string): Promise<unknown> };
  };
  TinyFaceDetectorOptions: new (options: {
    inputSize: number;
    scoreThreshold: number;
  }) => unknown;
  detectAllFaces(
    video: HTMLVideoElement,
    options: unknown,
  ): {
    withFaceExpressions(): Promise<
      Array<{ expressions: Record<string, number> }>
    >;
  };
};
const enabled = import.meta.env.VITE_ENABLE_FACE_ESTIMATION === "true";
let loadingModels: Promise<FaceApi> | null = null;
const windowApi = () => (window as Window & { faceapi?: FaceApi }).faceapi;

async function loadModels(onProgress: (text: string) => void) {
  if (loadingModels) return loadingModels;
  loadingModels = (async () => {
    onProgress("Loading on-device analysis software…");
    if (!windowApi())
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        const timer = window.setTimeout(() => {
          script.remove();
          reject(new Error("Script timeout"));
        }, 10000);
        script.src = "/face-assets/face-api.js";
        script.onload = () => {
          window.clearTimeout(timer);
          resolve();
        };
        script.onerror = () => {
          window.clearTimeout(timer);
          script.remove();
          reject(new Error("Script unavailable"));
        };
        document.head.append(script);
      });
    const library = windowApi();
    if (!library) throw new Error("Analysis software unavailable");
    const deadline = AbortSignal.timeout(15000);
    const timed = new Promise<never>((_resolve, reject) =>
      deadline.addEventListener("abort", () => reject(deadline.reason), {
        once: true,
      }),
    );
    onProgress("Loading face detector…");
    await Promise.race([
      library.nets.tinyFaceDetector.loadFromUri("/face-assets/models"),
      timed,
    ]);
    onProgress("Loading expression model…");
    await Promise.race([
      library.nets.faceExpressionNet.loadFromUri("/face-assets/models"),
      timed,
    ]);
    return library;
  })().catch((error) => {
    loadingModels = null;
    throw error;
  });
  return loadingModels;
}

function FaceMoodPage() {
  const camera = useCamera();
  const [consent, setConsent] = useState(false);
  const [progress, setProgress] = useState("");
  const [library, setLibrary] = useState<FaceApi | null>(null);
  const [message, setMessage] = useState("");
  const [running, setRunning] = useState(false);
  const [scores, setScores] = useState<Array<[string, number]>>([]);
  const generation = useRef(0);
  const { video, status, stop } = camera;
  useEffect(
    () => () => {
      generation.current += 1;
    },
    [],
  );

  useEffect(() => {
    if (!library || status !== "on") return;
    let active = true;
    let timer: number;
    const options = new library.TinyFaceDetectorOptions({
      inputSize: 224,
      scoreThreshold: 0.55,
    });
    const analyze = async () => {
      try {
        const frame = video.current;
        const results =
          frame && frame.readyState >= 2
            ? await library.detectAllFaces(frame, options).withFaceExpressions()
            : [];
        if (!active) return;
        setMessage(
          results.length === 1
            ? ""
            : results.length === 0
              ? "No face in view."
              : "More than one face in view. Only one face can be analyzed at a time.",
        );
        setScores(
          results.length === 1
            ? Object.entries(results[0].expressions)
                .filter(([, n]) => Number.isFinite(n) && n >= 0 && n <= 1)
                .sort((a, b) => b[1] - a[1])
            : [],
        );
        timer = window.setTimeout(analyze, 350);
      } catch {
        if (!active) return;
        setScores([]);
        setMessage("Expression analysis stopped. Try again.");
        setRunning(false);
        stop();
      }
    };
    void analyze();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [library, status, video, stop]);

  async function start() {
    if (!consent || !enabled || running) return;
    const run = ++generation.current;
    setRunning(true);
    setMessage("");
    try {
      const model = await loadModels((label) => {
        if (generation.current === run) setProgress(label);
      });
      if (generation.current !== run) return;
      setLibrary(model);
      setProgress("");
      const started = await camera.start();
      if (!started && generation.current === run) setRunning(false);
    } catch {
      if (generation.current !== run) return;
      setProgress("");
      setRunning(false);
      setMessage("The expression models could not load. Try again later.");
    }
  }
  function cancel() {
    generation.current += 1;
    camera.stop();
    setProgress("");
    setScores([]);
    setMessage("");
    setRunning(false);
  }
  return (
    <ArticleLayout>
      <h1 className="section-heading">Facial expression estimates</h1>
      <p>
        Camera frames are processed on your device. The model estimates visible
        expressions. Its scores cannot tell how you feel or whether you have a
        mental health condition.
      </p>
      {!enabled ? (
        <p>
          Expression estimation is unavailable on this deployment.{" "}
          <Link to="/video-session" className="underline">
            Open a local camera preview
          </Link>
          .
        </p>
      ) : (
        <>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              disabled={running}
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />{" "}
            I agree to on-device analysis of the camera preview.
          </label>
          <Button
            disabled={!consent}
            onClick={() => (running ? cancel() : void start())}
          >
            {running ? "Stop analysis" : "Start analysis"}
          </Button>
          <p role="status">{progress || camera.issue || message}</p>
          <video
            ref={video}
            aria-label="Local expression analysis preview"
            muted
            playsInline
            autoPlay
            className="aspect-video w-full rounded-xl bg-muted object-contain"
          />
          {status === "on" && scores.length > 0 && (
            <ul aria-label="Model confidence scores">
              {scores.map(([label, value]) => (
                <li key={label}>
                  {label} {Math.round(value * 100)}%
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </ArticleLayout>
  );
}
