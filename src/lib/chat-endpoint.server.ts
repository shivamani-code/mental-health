import { ChatRequestSchema, readLines, type ChatEvent } from "./chat";
import { aiGatewayConfig, requestAiGateway } from "./ai-gateway.server";
import {
  auraPrompt,
  immediateSupport,
  safetyCategory,
  safetyClassifierPrompt,
} from "./ai-safety.server";
import { authenticate } from "../integrations/supabase/request.server";

export const privateHeaders = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export function json(body: object, status = 200) {
  return Response.json(body, { status, headers: privateHeaders });
}

export async function boundedJson(request: Request | Response, limit = 52000) {
  if (!request.body || Number(request.headers.get("content-length")) > limit)
    throw new Error("Invalid body");
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) return JSON.parse(text + decoder.decode()) as unknown;
      size += next.value.byteLength;
      if (size > limit) throw new Error("Body limit exceeded");
      text += decoder.decode(next.value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

async function* events(
  data: ReturnType<typeof ChatRequestSchema.parse>,
  config: NonNullable<ReturnType<typeof aiGatewayConfig>>,
  signal: AbortSignal,
): AsyncGenerator<ChatEvent> {
  const latest = data.messages.at(-1)?.content ?? "";
  if (immediateSupport(latest)) {
    yield { type: "support" };
    yield { type: "done" };
    return;
  }
  const safety = await requestAiGateway(
    config,
    {
      model: config.safetyModel,
      messages: [
        { role: "system", content: safetyClassifierPrompt },
        { role: "user", content: JSON.stringify(data.messages.slice(-6)) },
      ],
      max_completion_tokens: 128,
    },
    AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  );
  if (!safety.ok) {
    await safety.body?.cancel();
    throw new Error("Safety service unavailable");
  }
  const outcome = (await boundedJson(safety, 24000)) as {
    choices?: { message?: { content?: unknown } }[];
  } | null;
  const category = safetyCategory(outcome?.choices?.[0]?.message?.content);
  if (!category) throw new Error("Invalid safety decision");
  if (category === "urgent") {
    yield { type: "support" };
    yield { type: "done" };
    return;
  }
  const upstream = await requestAiGateway(
    config,
    {
      model: config.model,
      messages: [
        {
          role: "system",
          content: auraPrompt(
            data.persona,
            data.language,
            category === "restricted",
          ),
        },
        ...data.messages,
      ],
      max_completion_tokens: 512,
      stream: true,
    },
    signal,
  );
  if (
    !upstream.ok ||
    !upstream.body ||
    !upstream.headers.get("content-type")?.includes("text/event-stream")
  ) {
    await upstream.body?.cancel();
    throw new Error("Chat service unavailable");
  }
  let length = 0;
  for await (const line of readLines(upstream.body)) {
    if (!line.startsWith("data:")) continue;
    const raw = line.slice(5).trim();
    if (raw === "[DONE]") {
      if (!length) throw new Error("Empty response");
      yield { type: "done" };
      return;
    }
    const packet = JSON.parse(raw) as {
      error?: unknown;
      choices?: { delta?: { content?: unknown }; finish_reason?: string }[];
    };
    const choice = packet.choices?.[0];
    if (
      packet.error ||
      choice?.finish_reason === "content_filter" ||
      choice?.finish_reason === "length"
    )
      throw new Error("Incomplete response");
    const text = choice?.delta?.content;
    if (typeof text !== "string" || !text) continue;
    length += text.length;
    if (length > 4000) throw new Error("Response exceeded limit");
    yield { type: "delta", text };
  }
  throw new Error("Stream ended before completion");
}

export async function chatEndpoint(request: Request) {
  if (request.method !== "POST")
    return json({ error: "Method not allowed." }, 405);
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    return json({ error: "Expected a JSON request." }, 415);
  let parsed;
  try {
    parsed = ChatRequestSchema.safeParse(await boundedJson(request));
  } catch {
    return json(
      { error: "The request was too large or could not be read." },
      400,
    );
  }
  if (!parsed.success)
    return json(
      { error: "Check your message length and conversation settings." },
      400,
    );
  const account = await authenticate(request);
  if (!account)
    return json({ error: "Sign in with a verified email to use Aura." }, 401);
  const config = aiGatewayConfig();
  if (!config)
    return json(
      {
        error:
          "Aura is unavailable right now. Support resources are still available.",
      },
      503,
    );
  const { data, error } = await account.client.rpc("claim_ai_request");
  if (error)
    return json(
      { error: "We could not start the conversation. Try again later." },
      503,
    );
  if (!data)
    return json(
      {
        error:
          "Check your AI consent or try again when your usage limit resets.",
      },
      429,
    );
  const controller = new AbortController();
  const signal = AbortSignal.any([
    request.signal,
    controller.signal,
    AbortSignal.timeout(35000),
  ]);
  const iterator = events(parsed.data, config, signal);
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(stream) {
      try {
        const next = await iterator.next();
        if (next.done) stream.close();
        else stream.enqueue(encoder.encode(JSON.stringify(next.value) + "\n"));
      } catch {
        if (!controller.signal.aborted) {
          stream.enqueue(
            encoder.encode(
              JSON.stringify({
                type: "error",
                text: "Aura could not finish this reply. You can try again.",
              }) + "\n",
            ),
          );
          stream.close();
        }
      }
    },
    async cancel() {
      controller.abort();
      await iterator.return(undefined);
    },
  });
  return new Response(body, {
    headers: {
      ...privateHeaders,
      "Content-Type": "application/x-ndjson",
      "X-Accel-Buffering": "no",
    },
  });
}
