import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";

const fixtureUrl = "http://127.0.0.1:4217";
const appOrigin = "http://127.0.0.1:4189";
const existing = new Map();
const rows = {
  preferences: [],
  conversations: [],
  checkins: [],
  contact_messages: [],
  audit_events: [],
  articles: [],
};

function seed(email, password, role = "user") {
  const account = {
    id: randomUUID(),
    aud: "authenticated",
    role,
    email,
    email_confirmed_at: new Date().toISOString(),
    app_metadata: { provider: "email" },
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  existing.set(email, { account, password });
  return account;
}
const admin = seed("admin@example.test", "Fixture-admin-pass", "admin");
seed("regular@example.test", "Fixture-user-pass");

function makeSession(user) {
  const payload = Buffer.from(
    JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }),
  ).toString("base64url");
  return {
    user,
    access_token: `eyJhbGciOiJIUzI1NiJ9.${payload}.fixture_only`,
    refresh_token: user.id,
    expires_in: 3600,
    token_type: "bearer",
  };
}

async function body(request) {
  return JSON.parse(
    Buffer.concat(await Array.fromAsync(request)).toString("utf8") || "{}",
  );
}

const server = createServer(async (request, response) => {
  const path = new URL(request.url, fixtureUrl);
  response.setHeader("Access-Control-Allow-Origin", appOrigin);
  response.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PATCH, DELETE, PUT, OPTIONS",
  );
  response.setHeader(
    "Access-Control-Allow-Headers",
    request.headers["access-control-request-headers"] || "*",
  );
  const send = (value, status = 200) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(value));
  };
  if (request.method === "OPTIONS") {
    response.writeHead(204).end();
    return;
  }

  let actor;
  try {
    const encoded = request.headers.authorization?.split(".")[1];
    const id = JSON.parse(
      Buffer.from(encoded ?? "", "base64url").toString(),
    ).sub;
    actor = [...existing.values()]
      .map(({ account }) => account)
      .find((account) => account.id === id);
  } catch {
    /* An invalid fixture token represents an anonymous request. */
  }
  try {
    if (path.pathname === "/v1/chat/completions") {
      const input = await body(request);
      const latest = input.messages.at(-1).content;
      if (!input.stream) {
        if (latest.includes("classifier-offline"))
          return send({ error: "fixture outage" }, 503);
        return send({
          choices: [
            {
              message: {
                content: latest.includes("everything to be over")
                  ? "URGENT"
                  : "SUPPORT",
              },
            },
          ],
        });
      }
      if (latest.includes("gateway-offline"))
        return send({ error: "fixture outage" }, 503);
      response.writeHead(200, { "Content-Type": "text/event-stream" });
      const packet = (text) =>
        "data: " +
        JSON.stringify({ choices: [{ delta: { content: text } }] }) +
        "\n\n";
      if (latest.includes("malformed-stream"))
        return response.end("data: invalid JSON\n\n");
      response.write(packet("Let’s take one moment at a time. "));
      if (latest.includes("drop-stream")) return response.end();
      const timeout = setTimeout(
        () =>
          response.end(
            packet("What would feel manageable right now?") +
              "data: [DONE]\n\n",
          ),
        latest.includes("slow-reply") ? 3500 : 35,
      );
      response.on("close", () => clearTimeout(timeout));
      return;
    }
    if (path.pathname === "/auth/v1/token") {
      const fields = await body(request);
      const record = existing.get(fields.email);
      if (!record || record.password !== fields.password)
        return send(
          { message: "Invalid login", error_code: "invalid_credentials" },
          400,
        );
      return send(makeSession(record.account));
    }
    if (path.pathname === "/auth/v1/signup") {
      const fields = await body(request);
      const account = seed(fields.email, fields.password);
      account.user_metadata = fields.data;
      return send(account);
    }
    if (path.pathname === "/auth/v1/recover") return send({});
    if (path.pathname === "/auth/v1/user") {
      if (!actor)
        return send({ message: "Invalid session", error_code: "bad_jwt" }, 401);
      if (request.method === "PUT") {
        const fields = await body(request);
        if (fields.data) Object.assign(actor.user_metadata, fields.data);
        if (fields.password)
          existing.get(actor.email).password = fields.password;
      }
      return send(actor);
    }
    if (path.pathname === "/auth/v1/logout") return send({});
    if (path.pathname.startsWith("/auth/v1/admin/users/")) {
      if (request.headers.apikey !== "fixture-service-key")
        return send({ error: "Not allowed" }, 403);
      const id = path.pathname.split("/").at(-1);
      const record = [...existing.values()].find(
        (item) => item.account.id === id,
      );
      if (!record) return send({ message: "Fixture user not found" }, 404);
      if (request.method === "GET") return send(record.account);
      if (request.method !== "DELETE")
        return send({ message: "Unsupported method" }, 405);
      existing.delete(record.account.email);
      for (const records of Object.values(rows)) {
        for (let i = records.length - 1; i >= 0; i--)
          if (records[i].user_id === id) records.splice(i, 1);
      }
      return send({});
    }
    if (path.pathname === "/rest/v1/articles" && !actor)
      return send(rows.articles.filter((item) => item.published_at));
    if (!actor) return send({ message: "Not authenticated" }, 401);
    const target = path.pathname.split("/").at(-1);
    const own = (item) => item.user_id === actor.id;
    if (target === "is_admin") return send(actor.id === admin.id);
    if (target === "claim_ai_request")
      return send(
        rows.preferences.some(
          (record) => own(record) && record.ai_consent_version === "2026-12-03",
        ),
      );
    if (target === "submit_contact") {
      const { topic, body: message } = await body(request);
      rows.contact_messages.push({
        id: randomUUID(),
        user_id: actor.id,
        subject: topic,
        message,
        read: false,
        created_at: new Date().toISOString(),
      });
      return send(true);
    }
    if (target === "write_article") {
      if (actor.id !== admin.id) return send(null);
      const payload = await body(request);
      const article = {
        id: payload.article_id ?? randomUUID(),
        slug: payload.article_slug,
        title: payload.article_title,
        category: payload.article_category,
        summary: payload.article_summary,
        body: payload.article_body,
        source: payload.article_source,
        source_url: payload.article_url,
        published_at: payload.publish ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      };
      const current = rows.articles.findIndex((item) => item.id === article.id);
      if (current < 0) rows.articles.push(article);
      else rows.articles[current] = article;
      return send(article.id);
    }
    if (target === "manage_contact") {
      if (actor.id !== admin.id) return send(false);
      const { target: id, operation } = await body(request);
      const record = rows.contact_messages.find((item) => item.id === id);
      if (!record) return send(false);
      if (operation === "delete")
        rows.contact_messages.splice(rows.contact_messages.indexOf(record), 1);
      else record.read = operation === "read";
      rows.audit_events.push({
        id: randomUUID(),
        action: "contact." + operation,
        created_at: new Date().toISOString(),
        target_id: id,
      });
      return send(true);
    }
    if (!Object.hasOwn(rows, target))
      return send({ message: "Unknown test route" }, 404);
    const records = rows[target];
    const allowed = (item) =>
      own(item) ||
      (actor.id === admin.id &&
        ["contact_messages", "audit_events", "articles"].includes(target));
    const matches = (item) =>
      allowed(item) &&
      [...path.searchParams.entries()].every(([key, filter]) => {
        if (
          filter.startsWith("eq.") &&
          !["limit", "offset", "order", "select"].includes(key)
        )
          return String(item[key]) === filter.slice(3);
        if (filter.startsWith("gte.")) return item[key] >= filter.slice(4);
        if (filter.startsWith("lte.")) return item[key] <= filter.slice(4);
        if (filter.startsWith("ilike."))
          return item[key]
            .toLowerCase()
            .includes(filter.slice(6).replace(/%/g, "").toLowerCase());
        return true;
      });
    let result = records.filter(matches);
    if (request.method === "POST") {
      const payload = await body(request);
      const current = records.find(
        (item) =>
          own(item) &&
          (target === "preferences" ||
            (payload.day && payload.day === item.day) ||
            (payload.id && payload.id === item.id)),
      );
      if (current) Object.assign(current, payload, { user_id: actor.id });
      else {
        const defaults =
          target === "preferences"
            ? {
                save_chats: false,
                wellness_consent: false,
                ai_consent_version: null,
                persona: "therapist",
                language: "auto",
                reminder_time: null,
              }
            : { id: randomUUID(), created_at: new Date().toISOString() };
        result = [{ ...defaults, ...payload, user_id: actor.id }];
        records.push(result[0]);
      }
      if (current) result = [current];
    } else if (request.method === "PATCH") {
      const payload = await body(request);
      result.forEach((item) => Object.assign(item, payload));
    } else if (request.method === "DELETE") {
      result.forEach((item) => records.splice(records.indexOf(item), 1));
    } else {
      const offset = Number(path.searchParams.get("offset") ?? 0);
      result = result.slice(
        offset,
        offset + Number(path.searchParams.get("limit") ?? result.length),
      );
    }
    return send(
      request.headers.accept?.includes("pgrst.object")
        ? (result[0] ?? null)
        : result,
    );
  } catch {
    return send({ message: "Invalid fixture request" }, 500);
  }
});

server.listen(4217, "127.0.0.1");
await once(server, "listening");
const env = {
  ...process.env,
  NODE_ENV: "production",
  PORT: "4189",
  HOST: "127.0.0.1",
  MINDAURA_TEST_BUILD: "1",
  VITE_SUPABASE_URL: fixtureUrl,
  SUPABASE_URL: fixtureUrl,
  VITE_SUPABASE_PUBLISHABLE_KEY: "fixture-public-key",
  SUPABASE_PUBLISHABLE_KEY: "fixture-public-key",
  SUPABASE_SERVICE_ROLE_KEY: "fixture-service-key",
  AI_GATEWAY_URL: fixtureUrl + "/v1/chat/completions",
  AI_GATEWAY_KEY: "fixture-only-key",
  AI_CHAT_MODEL: "fixture-chat",
  AI_SAFETY_MODEL: "fixture-triage",
  SITE_URL: "",
  VITE_ENABLE_FACE_ESTIMATION: "",
};
let processChild;
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    processChild?.kill();
    server.close();
  });
processChild = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "build"],
  { env, stdio: "inherit" },
);
const [status] = await once(processChild, "exit");
if (status !== 0) {
  server.close();
  process.exitCode = status ?? 1;
} else {
  processChild = spawn(process.execPath, ["scripts/serve.mjs"], {
    env,
    stdio: "inherit",
  });
  const [exit] = await once(processChild, "exit");
  server.close();
  process.exitCode = exit ?? 0;
}
