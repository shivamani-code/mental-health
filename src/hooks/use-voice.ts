import { useCallback, useEffect, useRef, useState } from "react";

type Result = { results: ArrayLike<{ 0: { transcript: string } }> };
type Recognition = {
  lang: string;
  start(): void;
  abort(): void;
  onresult: ((event: Result) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

export function useVoice(
  language: string,
  onTranscript: (text: string) => void,
) {
  const [state, setState] = useState<
    "idle" | "listening" | "speaking" | "paused"
  >("idle");
  const [notice, setNotice] = useState("");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceId, setVoiceId] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);

  const cancel = useCallback(() => {
    if (recognition.current) {
      const active = recognition.current;
      recognition.current = null;
      active.onresult = active.onend = active.onerror = null;
      active.abort();
    }
    if (utterance.current) {
      utterance.current = null;
      window.speechSynthesis?.cancel();
    }
  }, []);

  const stop = useCallback(() => {
    cancel();
    setState("idle");
  }, [cancel]);

  useEffect(() => {
    const synthesis = window.speechSynthesis;
    const refresh = () => setVoices(synthesis?.getVoices() ?? []);
    refresh();
    synthesis?.addEventListener("voiceschanged", refresh);
    return () => {
      synthesis?.removeEventListener("voiceschanged", refresh);
      cancel();
    };
  }, [cancel]);

  function listen() {
    stop();
    setNotice("");
    const browser = window as SpeechWindow;
    const Recognizer =
      browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Recognizer)
      return setNotice(
        "This browser does not support dictation. You can type your message.",
      );
    const active = new Recognizer();
    recognition.current = active;
    active.lang = language;
    active.onresult = ({ results }) => {
      if (recognition.current === active)
        onTranscript(results[0]?.[0]?.transcript ?? "");
    };
    active.onend = () => {
      if (recognition.current === active) stop();
    };
    active.onerror = ({ error }) => {
      if (recognition.current !== active) return;
      stop();
      setNotice(
        error === "not-allowed"
          ? "Microphone permission was denied. You can still type."
          : "Dictation stopped. Try again or type your message.",
      );
    };
    try {
      active.start();
      setState("listening");
    } catch {
      stop();
      setNotice("Dictation could not start. You can still type.");
    }
  }

  function speak(text: string, complete?: () => void) {
    stop();
    setNotice("");
    if (!window.speechSynthesis)
      return setNotice("Spoken replies are unavailable in this browser.");
    const item = new SpeechSynthesisUtterance(text);
    const voice = voices.find((candidate) => candidate.voiceURI === voiceId);
    item.lang = voice?.lang ?? language;
    if (voice) item.voice = voice;
    utterance.current = item;
    item.onend = () => {
      if (utterance.current !== item) return;
      stop();
      complete?.();
    };
    item.onerror = () => {
      if (utterance.current !== item) return;
      stop();
      setNotice(
        "Audio playback stopped. The reply is available in the conversation.",
      );
    };
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(item);
    setState("speaking");
  }

  function pauseOrResume() {
    if (state === "speaking") {
      window.speechSynthesis.pause();
      setState("paused");
    } else if (state === "paused") {
      window.speechSynthesis.resume();
      setState("speaking");
    }
  }
  return {
    state,
    notice,
    listen,
    speak,
    stop,
    pauseOrResume,
    voices,
    voiceId,
    setVoiceId,
  };
}
