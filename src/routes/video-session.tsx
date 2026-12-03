import { createFileRoute, Link } from "@tanstack/react-router";
import { ArticleLayout } from "@/components/article-layout";
import { ChatSection } from "@/components/sections/chat";
import { Button } from "@/components/ui/button";
import { useCamera } from "@/hooks/use-camera";

export const Route = createFileRoute("/video-session")({
  head: () => ({
    meta: [
      { title: "Camera and voice session | MindAura AI" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: VideoSessionPage,
});

function VideoSessionPage() {
  const camera = useCamera();
  return (
    <ArticleLayout>
      <h1 className="section-heading">Camera and voice session</h1>
      <p className="text-muted-foreground">
        Your camera preview stays on this device. Aura receives text after you
        send a message. Dictation has a separate permission prompt.
      </p>
      <div className="relative aspect-video overflow-hidden rounded-xl border bg-muted">
        <video
          ref={camera.video}
          muted
          autoPlay
          playsInline
          aria-label="Local camera preview"
          className="size-full object-contain"
        />
        {camera.status !== "on" && (
          <div className="absolute inset-0 grid place-items-center p-3 text-center">
            {camera.status === "starting"
              ? "Waiting for camera permission…"
              : "Camera is off"}
          </div>
        )}
      </div>
      <Button
        onClick={() =>
          camera.status === "off" ? void camera.start() : camera.stop()
        }
      >
        {camera.status === "on"
          ? "Turn camera off"
          : camera.status === "starting"
            ? "Cancel camera request"
            : "Turn camera on"}
      </Button>
      {camera.issue && <p role="status">{camera.issue}</p>}
      <p>
        <Link to="/face-mood" className="underline">
          Facial expression estimates
        </Link>
      </p>
      <ChatSection embedded />
    </ArticleLayout>
  );
}
