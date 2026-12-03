import { z } from "zod";

export const CONSENT_VERSION = "2026-12-03";
export const PERSONAS = {
  therapist: "Wellness guide",
  mother: "Mother inspired",
  father: "Father inspired",
  grandmother: "Grandmother inspired",
  grandfather: "Grandfather inspired",
  sister: "Sister inspired",
  brother: "Brother inspired",
  partner: "Partner inspired",
  friend: "Friend inspired",
} as const;
export const LANGUAGES = {
  auto: "Auto detect",
  English: "English",
  Hindi: "हिन्दी",
  Hinglish: "Hinglish",
  Telugu: "తెలుగు",
  Tamil: "தமிழ்",
  Bengali: "বাংলা",
  Marathi: "मराठी",
  Gujarati: "ગુજરાતી",
  Urdu: "اردو",
  Kannada: "ಕನ್ನಡ",
  Odia: "ଓଡ଼ିଆ",
  Malayalam: "മലയാളം",
  Punjabi: "ਪੰਜਾਬੀ",
  Assamese: "অসমীয়া",
  Maithili: "मैथिली",
  Santali: "ᱥᱟᱱᱛᱟᱲᱤ",
  Kashmiri: "کٲشُر",
  Nepali: "नेपाली",
  Konkani: "कोंकणी",
  Sindhi: "سنڌي",
  Dogri: "डोगरी",
  Manipuri: "Manipuri",
  Bodo: "बड़ो",
  Bhojpuri: "भोजपुरी",
  Haryanvi: "हरियाणवी",
  Rajasthani: "राजस्थानी",
  Tulu: "ತುಳು",
} as const;
export type Persona = keyof typeof PERSONAS;
export type Language = keyof typeof LANGUAGES;
export const MessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(4000),
});
export type Message = z.infer<typeof MessageSchema>;

export const ChatRequestSchema = z
  .object({
    messages: z.array(MessageSchema).min(1).max(21),
    persona: z.enum(PERSONAS_KEYS()),
    language: z.enum(Object.keys(LANGUAGES) as [Language, ...Language[]]),
  })
  .strict()
  .refine(
    ({ messages }) =>
      messages.at(-1)?.role === "user" &&
      messages.reduce((n, msg) => n + msg.content.length, 0) <= 12000,
  );

function PERSONAS_KEYS() {
  return Object.keys(PERSONAS) as [Persona, ...Persona[]];
}

export type ChatEvent =
  | { type: "delta"; text: string }
  | { type: "done" }
  | { type: "error"; text: string }
  | { type: "support" };

export function chatContext(messages: Message[]) {
  const context: Message[] = [];
  let characters = 0;
  for (const message of messages.slice(-21).reverse()) {
    if (characters + message.content.length > 12000) break;
    characters += message.content.length;
    context.unshift(message);
  }
  return context;
}

export async function* readLines(
  body: ReadableStream<Uint8Array>,
  maxLineLength = 16384,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let pending = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      pending += done
        ? decoder.decode()
        : decoder.decode(value, { stream: true });
      let end: number;
      while ((end = pending.indexOf("\n")) !== -1) {
        if (end > maxLineLength) throw new Error("Stream line exceeded limit");
        yield pending.slice(0, end).replace(/\r$/, "");
        pending = pending.slice(end + 1);
      }
      if (pending.length > maxLineLength)
        throw new Error("Stream line exceeded limit");
      if (done) {
        if (pending) yield pending;
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
