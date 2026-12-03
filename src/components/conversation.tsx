import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import Markdown from "react-markdown";
import { getSupabase } from "@/integrations/supabase/client";

import type {
  ConversationRow,
  Preferences,
} from "@/integrations/supabase/types";
import { loadPreferences, savePreferences } from "@/lib/preferences";
import {
  chatContext,
  CONSENT_VERSION,
  LANGUAGES,
  MessageSchema,
  PERSONAS,
  readLines,
  type ChatEvent,
  type Language,
  type Message,
  type Persona,
} from "@/lib/chat";
import { useVoice } from "@/hooks/use-voice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const adultSupport =
  "I’m glad you reached out. If you may be in immediate danger, contact local emergency services now. If you can, reach out to someone nearby you trust and ask them to stay with you.";
const locale: Partial<Record<Language, string>> = {
  Hindi: "hi-IN",
  Hinglish: "hi-IN",
  Tamil: "ta-IN",
  Telugu: "te-IN",
  Urdu: "ur-IN",
  Kannada: "kn-IN",
  Bengali: "bn-IN",
  Marathi: "mr-IN",
  Gujarati: "gu-IN",
  Malayalam: "ml-IN",
  Punjabi: "pa-IN",
  Odia: "or-IN",
  Nepali: "ne-NP",
};
const selectClass =
  "min-h-11 min-w-0 max-w-full rounded-lg border border-border bg-background px-3 text-sm";

export default function Conversation({
  userId,
  token,
}: {
  userId: string;
  token: string;
}) {
  const api = getSupabase();
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [rows, setRows] = useState<ConversationRow[]>([]);
  const [id, setId] = useState("");
  const [title, setTitle] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [partial, setPartial] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [speakOn, setSpeakOn] = useState(false);
  const shouldSpeak = useRef(false);
  const [handsFree, setHandsFree] = useState(false);
  const handsFreeActive = useRef(false);
  const [voiceSession, setVoiceSession] = useState(false);
  const restartListening = useRef<(() => void) | null>(null);
  const [support, setSupport] = useState(false);
  const [settingsRetry, setSettingsRetry] = useState(0);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const active = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement | null>(null);
  const persona = (
    prefs?.persona && Object.hasOwn(PERSONAS, prefs.persona)
      ? prefs.persona
      : "therapist"
  ) as Persona;
  const language = (
    prefs?.language && Object.hasOwn(LANGUAGES, prefs.language)
      ? prefs.language
      : "auto"
  ) as Language;
  const voice = useVoice(locale[language] ?? "en-IN", (text) => {
    const transcript = text.trim().slice(0, 4000);
    if (handsFreeActive.current && transcript) {
      void generate([...messages, { role: "user", content: transcript }]);
    } else {
      setInput((value) => (value + " " + transcript).trim().slice(0, 4000));
    }
  });
  useEffect(() => {
    restartListening.current = voice.listen;
  }, [voice.listen]);
  function endVoice() {
    handsFreeActive.current = false;
    setVoiceSession(false);
    voice.stop();
  }

  useEffect(() => {
    let alive = true;
    loadPreferences(userId)
      .then((value) => {
        if (alive) setPrefs(value);
      })
      .catch(() => {
        if (alive) setStatus("Could not load chat settings.");
      });
    return () => {
      alive = false;
    };
  }, [userId, settingsRetry]);

  useEffect(() => {
    let alive = true;
    async function loadHistory() {
      const result = await api
        ?.from("conversations")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(50);
      if (!alive) return;
      if (!result || result.error)
        setStatus("Could not load saved conversations.");
      else setRows(result.data);
    }
    void loadHistory();
    return () => {
      alive = false;
    };
  }, [api, userId, settingsRetry]);

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    void log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages, partial]);

  async function updatePrefs(values: Partial<Preferences>) {
    setSettingsBusy(true);
    try {
      setPrefs(await savePreferences(userId, values));
      setStatus("Settings saved.");
    } catch {
      setStatus("Could not save your settings. Try again.");
    } finally {
      setSettingsBusy(false);
    }
  }

  function open(row?: ConversationRow) {
    endVoice();
    setId(row?.id ?? "");
    setTitle(row?.title ?? "");
    setSupport(false);
    setPartial("");
    setInput("");
    setRenameOpen(false);
    setDeleteOpen(false);
    setMessages(
      MessageSchema.array()
        .max(80)
        .safeParse(row?.messages ?? []).data ?? [],
    );
    setStatus("");
  }

  async function storeMessages(next: Message[]) {
    if (!prefs?.save_chats || !api) return true;
    const rowId = id || crypto.randomUUID();
    const result = await api
      .from("conversations")
      .upsert({
        id: rowId,
        user_id: userId,
        title: title || next[0].content.slice(0, 76) || "Conversation",
        messages: next.slice(-80),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (result.error) return false;
    setId(result.data.id);
    setTitle(result.data.title);
    setRows((history) =>
      [result.data, ...history.filter((row) => row.id !== rowId)].slice(0, 50),
    );
    return true;
  }

  async function generate(next: Message[]) {
    if (active.current || prefs?.ai_consent_version !== CONSENT_VERSION) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setStatus("Aura is preparing a reply.");
    setMessages(next);
    setPartial("");
    setSupport(false);
    voice.stop();
    let reply = "";
    let completed = false;
    let showSupport = false;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: chatContext(next),
          persona,
          language,
        }),
      });
      if (!response.ok || !response.body) {
        const error = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(error?.error || "Aura is unavailable. Try again.");
      }
      for await (const line of readLines(response.body)) {
        if (!line) continue;
        const event = JSON.parse(line) as ChatEvent;
        if (event.type === "delta") {
          reply += event.text;
          setPartial(reply);
        } else if (event.type === "error") throw new Error(event.text);
        else if (event.type === "support") showSupport = true;
        else if (event.type === "done") {
          completed = true;
          break;
        }
      }
      if (!completed || (!reply.trim() && !showSupport))
        throw new Error("The connection ended before the reply finished.");
      if (showSupport) {
        reply = adultSupport;
        setSupport(true);
      }
      const finished: Message[] = [
        ...next,
        { role: "assistant", content: reply.trim() },
      ];
      setMessages(finished);
      setPartial("");
      const saved = await storeMessages(finished);
      setStatus(
        saved
          ? "Reply ready."
          : "Reply ready, but it could not be saved. Keep this page open to retain it.",
      );
      if (shouldSpeak.current && !controller.signal.aborted)
        voice.speak(
          reply,
          handsFreeActive.current && !showSupport
            ? () => {
                if (handsFreeActive.current) restartListening.current?.();
              }
            : undefined,
        );
      if (showSupport) {
        handsFreeActive.current = false;
        setVoiceSession(false);
      }
    } catch (error) {
      endVoice();
      setStatus(
        controller.signal.aborted
          ? "Generation stopped."
          : error instanceof Error
            ? error.message
            : "Could not finish this reply.",
      );
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  async function rename(event: React.FormEvent) {
    event.preventDefault();
    if (!api || !id || !title.trim()) return;
    const result = await api
      .from("conversations")
      .update({ title: title.trim() })
      .eq("id", id)
      .eq("user_id", userId)
      .select()
      .single();
    if (result.error) return setStatus("Could not rename this conversation.");
    setRows((history) =>
      history.map((row) => (row.id === id ? result.data : row)),
    );
    setRenameOpen(false);
    setStatus("Conversation renamed.");
  }

  async function remove() {
    const result = await api
      ?.from("conversations")
      .delete()
      .eq("id", id)
      .eq("user_id", userId)
      .select("id")
      .single();
    if (!result || result.error)
      return setStatus("Could not delete this conversation.");
    setRows((history) => history.filter((row) => row.id !== id));
    open();
    setStatus("Conversation deleted.");
  }

  return (
    <Card className="mt-5 min-w-0 p-4 sm:p-6">
      {!prefs && (
        <p className="text-sm">
          {status || "Loading chat settings…"}{" "}
          {status && (
            <Button
              variant="outline"
              onClick={() => setSettingsRetry((n) => n + 1)}
            >
              Try again
            </Button>
          )}
        </p>
      )}
      {prefs && (
        <>
          {prefs.ai_consent_version !== CONSENT_VERSION ? (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (consentChecked)
                  void updatePrefs({ ai_consent_version: CONSENT_VERSION });
              }}
            >
              <p className="max-w-prose">
                Aura sends your messages and recent context to the configured AI
                provider for safety review and reply generation. You can
                withdraw consent in account settings.{" "}
                <Link to="/privacy" className="underline">
                  Read the privacy information
                </Link>
                .
              </p>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  required
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                />{" "}
                I agree to this AI processing.
              </label>
              <Button disabled={!consentChecked || settingsBusy}>
                Continue to chat
              </Button>
            </form>
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-3">
                <label className="grid min-w-0 gap-1 text-sm">
                  Conversation style
                  <select
                    className={selectClass}
                    value={persona}
                    disabled={busy || settingsBusy}
                    onChange={(e) =>
                      void updatePrefs({ persona: e.target.value })
                    }
                  >
                    {Object.entries(PERSONAS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid min-w-0 gap-1 text-sm">
                  Requested reply language
                  <select
                    className={selectClass}
                    value={language}
                    disabled={busy || settingsBusy}
                    onChange={(e) =>
                      void updatePrefs({ language: e.target.value })
                    }
                  >
                    {Object.entries(LANGUAGES).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  variant="outline"
                  type="button"
                  disabled={busy}
                  onClick={() => open()}
                >
                  New chat
                </Button>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={prefs.save_chats}
                  disabled={settingsBusy || busy}
                  onChange={(e) =>
                    void updatePrefs({ save_chats: e.target.checked })
                  }
                />{" "}
                Save future replies to my account
              </label>
              {rows.length > 0 && (
                <label className="grid min-w-0 gap-1 text-sm">
                  Saved conversations
                  <select
                    className={selectClass}
                    value={id}
                    disabled={busy}
                    onChange={(e) =>
                      open(rows.find((row) => row.id === e.target.value))
                    }
                  >
                    <option value="">Unsaved conversation</option>
                    {rows.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {id && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    disabled={busy || !prefs.save_chats}
                    onClick={() => setRenameOpen(!renameOpen)}
                  >
                    Rename
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => setDeleteOpen(!deleteOpen)}
                  >
                    Delete conversation
                  </Button>
                </div>
              )}
              {renameOpen && (
                <form className="flex flex-wrap gap-2" onSubmit={rename}>
                  <input
                    className={selectClass}
                    aria-label="Conversation title"
                    required
                    maxLength={80}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <Button disabled={busy || !prefs.save_chats}>
                    Save name
                  </Button>
                </form>
              )}
              {deleteOpen && (
                <div className="rounded-lg border p-3">
                  <p className="mb-2">
                    Permanently delete this saved conversation?
                  </p>
                  <Button variant="destructive" onClick={() => void remove()}>
                    Confirm deletion
                  </Button>
                  <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
                    Cancel
                  </Button>
                </div>
              )}

              <div
                ref={log}
                aria-label="Conversation messages"
                tabIndex={0}
                className="min-h-36 max-h-[26rem] space-y-3 overflow-auto rounded-lg bg-muted p-3"
              >
                {messages.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    What’s on your mind today?
                  </p>
                )}
                {messages.map((message, index) => (
                  <div
                    key={index}
                    dir="auto"
                    className={`max-w-[94%] rounded-lg p-3 text-sm [overflow-wrap:anywhere] ${message.role === "user" ? "ml-auto bg-secondary" : "bg-card"}`}
                  >
                    <p className="mb-1 text-xs font-semibold">
                      {message.role === "user" ? "You" : "Aura AI"}
                    </p>
                    {message.role === "user" ? (
                      <p className="whitespace-pre-wrap">{message.content}</p>
                    ) : (
                      <>
                        <div className="chat-markdown">
                          <Markdown
                            skipHtml
                            disallowedElements={["a", "img"]}
                            unwrapDisallowed
                          >
                            {message.content}
                          </Markdown>
                        </div>
                        <button
                          type="button"
                          className="min-h-8 text-xs underline"
                          onClick={() => {
                            void navigator.clipboard
                              .writeText(message.content)
                              .then(() => setStatus("Reply copied."))
                              .catch(() =>
                                setStatus("Could not copy this reply."),
                              );
                          }}
                        >
                          Copy reply
                        </button>
                      </>
                    )}
                  </div>
                ))}
                {partial && (
                  <p
                    dir="auto"
                    className="whitespace-pre-wrap rounded-lg bg-card p-3 text-sm [overflow-wrap:anywhere]"
                  >
                    {partial}
                  </p>
                )}
              </div>
              {support && (
                <p className="rounded-lg border p-3">
                  <Link
                    to="/"
                    hash="emergency"
                    className="font-semibold underline"
                  >
                    Open emergency resources
                  </Link>
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                Browser dictation may send audio to your browser’s speech
                service. Audio playback and available voices depend on your
                device.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (voiceSession || voice.state !== "idle") {
                      endVoice();
                      return;
                    }
                    handsFreeActive.current = handsFree;
                    setVoiceSession(handsFree);
                    voice.listen();
                  }}
                  disabled={busy && !voiceSession}
                >
                  {voiceSession
                    ? "End voice session"
                    : voice.state === "listening"
                      ? "Stop microphone"
                      : handsFree
                        ? "Start voice session"
                        : "Start dictation"}
                </Button>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={speakOn}
                    onChange={(e) => {
                      if (!e.target.checked) {
                        endVoice();
                        setHandsFree(false);
                      }
                      shouldSpeak.current = e.target.checked;
                      setSpeakOn(e.target.checked);
                    }}
                  />{" "}
                  Speak future replies
                </label>
                {speakOn && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={handsFree}
                      disabled={busy}
                      onChange={(e) => {
                        endVoice();
                        setHandsFree(e.target.checked);
                      }}
                    />{" "}
                    Send dictation automatically in a voice session
                  </label>
                )}
                {voice.voices.length > 0 && speakOn && (
                  <select
                    aria-label="Playback voice"
                    className={selectClass}
                    value={voice.voiceId}
                    onChange={(e) => voice.setVoiceId(e.target.value)}
                  >
                    <option value="">Device default</option>
                    {voice.voices.map((item) => (
                      <option key={item.voiceURI} value={item.voiceURI}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                )}
                {(voice.state === "speaking" || voice.state === "paused") && (
                  <>
                    <Button variant="outline" onClick={voice.pauseOrResume}>
                      {voice.state === "paused"
                        ? "Resume speech"
                        : "Pause speech"}
                    </Button>
                    <Button variant="outline" onClick={endVoice}>
                      Stop speech
                    </Button>
                  </>
                )}
              </div>
              {voice.notice && (
                <p role="status" className="text-sm">
                  {voice.notice}
                </p>
              )}
              <form
                className="grid gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!input.trim() || busy) return;
                  void generate([
                    ...messages,
                    { role: "user", content: input.trim() },
                  ]);
                  setInput("");
                }}
              >
                <label htmlFor="aura-message" className="font-medium">
                  Message Aura
                </label>
                <textarea
                  id="aura-message"
                  dir="auto"
                  rows={2}
                  maxLength={4000}
                  className="min-w-0 rounded-lg border bg-background p-2"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  {busy ? (
                    <Button
                      type="button"
                      onClick={() => active.current?.abort()}
                    >
                      Stop generation
                    </Button>
                  ) : (
                    <>
                      <Button disabled={!input.trim()}>Send message</Button>
                      {messages.length > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            void generate(
                              messages.at(-1)?.role === "assistant"
                                ? messages.slice(0, -1)
                                : messages,
                            )
                          }
                        >
                          {messages.at(-1)?.role === "user"
                            ? "Retry reply"
                            : "Regenerate reply"}
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </form>
            </>
          )}
          <p className="text-sm text-muted-foreground" role="status">
            {status}
          </p>
        </>
      )}
    </Card>
  );
}
