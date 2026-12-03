export function aiGatewayConfig() {
  const endpoint = process.env.AI_GATEWAY_URL?.trim();
  const apiKey = process.env.AI_GATEWAY_KEY?.trim();
  const model = process.env.AI_CHAT_MODEL?.trim();
  const safetyModel = process.env.AI_SAFETY_MODEL?.trim() || model;
  if (!endpoint || !apiKey || !model || !safetyModel) return null;
  try {
    const url = new URL(endpoint);
    const localHttp =
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      (!localHttp && url.protocol !== "https:") ||
      url.username ||
      url.password ||
      url.hash ||
      url.search
    )
      return null;
    return { url, apiKey, model, safetyModel };
  } catch {
    return null;
  }
}

export function requestAiGateway(
  config: NonNullable<ReturnType<typeof aiGatewayConfig>>,
  payload: object,
  signal: AbortSignal,
) {
  return fetch(config.url, {
    method: "POST",
    redirect: "error",
    signal,
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}
