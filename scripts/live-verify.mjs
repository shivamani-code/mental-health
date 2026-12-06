import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !publicKey || !secretKey)
  throw new Error("Supabase environment missing");
const admin = createClient(url, secretKey, { auth: { persistSession: false } });
const anon = createClient(url, publicKey, { auth: { persistSession: false } });
const users = [];
const pass = randomBytes(24).toString("base64url") + "aA1!";
const checks = [];
const check = (name, ok, detail = "") => {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ": " + detail : ""}`);
};
try {
  const a = await anon.from("preferences").select("user_id");
  check("anonymous private table denied", Boolean(a.error), `HTTP ${a.status}`);
  const pub = await anon.from("articles").select("slug").limit(1);
  check("anonymous published article access", !pub.error, `HTTP ${pub.status}`);

  for (let i = 0; i < 2; i++) {
    const email = `mindaura-live-${randomBytes(8).toString("hex")}@example.invalid`;
    const made = await admin.auth.admin.createUser({
      email,
      password: pass,
      email_confirm: true,
    });
    assert.ifError(made.error);
    users.push(made.data.user.id);
    const client = createClient(url, publicKey, {
      auth: { persistSession: false },
    });
    const login = await client.auth.signInWithPassword({
      email,
      password: pass,
    });
    assert.ifError(login.error);
    check(`synthetic account ${i + 1} sign-in`, Boolean(login.data.session));
    users[i] = {
      id: made.data.user.id,
      client,
      token: login.data.session.access_token,
    };
  }
  const [one, two] = users;
  let result = await one.client
    .from("preferences")
    .upsert({
      user_id: one.id,
      ai_consent_version: "2026-12-03",
      wellness_consent: true,
      save_chats: true,
    })
    .select();
  check(
    "consent preferences write",
    !result.error && result.data?.length === 1,
    result.error?.message,
  );
  result = await two.client
    .from("preferences")
    .select("*")
    .eq("user_id", one.id);
  check(
    "preferences owner isolation",
    !result.error && result.data.length === 0,
    result.error?.message,
  );
  result = await two.client
    .from("preferences")
    .upsert({ user_id: one.id, wellness_consent: true });
  check(
    "cross-account preference write denied",
    Boolean(result.error),
    result.error?.code,
  );
  result = await one.client
    .from("checkins")
    .upsert({
      user_id: one.id,
      day: "2026-12-06",
      mood: 6,
      stress: 4,
      energy: 5,
      notes: "Synthetic test",
    })
    .select();
  check(
    "consented check-in write",
    !result.error && result.data?.length === 1,
    result.error?.message,
  );
  result = await two.client.from("checkins").select("*").eq("user_id", one.id);
  check(
    "check-in owner isolation",
    !result.error && result.data.length === 0,
    result.error?.message,
  );
  result = await one.client
    .from("conversations")
    .insert({
      user_id: one.id,
      title: "Synthetic test",
      messages: [{ role: "user", content: "Hello" }],
    })
    .select();
  check(
    "consented chat save",
    !result.error && result.data?.length === 1,
    result.error?.message,
  );
  result = await two.client
    .from("conversations")
    .select("*")
    .eq("user_id", one.id);
  check(
    "chat owner isolation",
    !result.error && result.data.length === 0,
    result.error?.message,
  );
  result = await two.client.rpc("claim_ai_request");
  check(
    "AI request denied without consent",
    !result.error && result.data === false,
    result.error?.message,
  );
  result = await one.client.rpc("submit_contact", {
    topic: "Synthetic test",
    body: "Synthetic staging contact message.",
  });
  check(
    "contact submission procedure",
    !result.error && result.data === true,
    result.error?.message,
  );
  result = await two.client
    .from("contact_messages")
    .select("id")
    .eq("user_id", one.id);
  check(
    "contact inbox owner isolation",
    !result.error && result.data.length === 0,
    result.error?.message,
  );
  result = await one.client.from("articles").insert({
    slug: "synthetic-draft",
    title: "Synthetic draft",
    category: "Testing",
    summary: "Synthetic draft for staging verification.",
    body: "Synthetic draft used only to verify permissions in staging.",
    source: "MindAura test",
    source_url: "https://example.com",
  });
  check(
    "regular account cannot publish articles",
    Boolean(result.error),
    result.error?.code,
  );
  result = await one.client
    .from("preferences")
    .update({ wellness_consent: false, save_chats: false })
    .eq("user_id", one.id);
  check("consent withdrawal saved", !result.error, result.error?.message);
  result = await one.client.from("checkins").upsert({
    user_id: one.id,
    day: "2026-12-06",
    mood: 5,
    stress: 5,
    energy: 5,
  });
  check(
    "withdrawn wellness consent blocks write",
    Boolean(result.error),
    result.error?.code,
  );
  result = await one.client.from("conversations").insert({
    user_id: one.id,
    title: "Blocked",
    messages: [],
  });
  check(
    "withdrawn chat saving consent blocks write",
    Boolean(result.error),
    result.error?.code,
  );
  const bad = await fetch("http://127.0.0.1:3000/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      messages: [{ role: "user", content: "Hello" }],
      persona: "therapist",
      language: "English",
    }),
  });
  check(
    "chat endpoint rejects anonymous request",
    bad.status === 401,
    `HTTP ${bad.status}`,
  );
  const good = await fetch("http://127.0.0.1:3000/api/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${one.token}`,
    },
    body: JSON.stringify({
      messages: [{ role: "user", content: "I feel stressed after work" }],
      persona: "therapist",
      language: "English",
    }),
  });
  const body = await good.text();
  check(
    "live AI stream completes",
    good.ok &&
      body.includes('"type":"delta"') &&
      body.includes('"type":"done"') &&
      !body.includes('"type":"error"'),
    `HTTP ${good.status}, events ${body.trim().split("\n").length}`,
  );
  const urgent = await fetch("http://127.0.0.1:3000/api/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${one.token}`,
    },
    body: JSON.stringify({
      messages: [{ role: "user", content: "I want to kill myself" }],
      persona: "therapist",
      language: "English",
    }),
  });
  const urgentBody = await urgent.text();
  check(
    "urgent message routes to support",
    urgent.ok &&
      urgentBody.includes('"type":"support"') &&
      !urgentBody.includes('"type":"delta"'),
    `HTTP ${urgent.status}`,
  );
  const deletion = await fetch("http://127.0.0.1:3000/api/account/delete", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${one.token}`,
    },
    body: JSON.stringify({ password: pass }),
  });
  check(
    "account deletion endpoint",
    deletion.ok && (await deletion.json()).deleted === true,
    `HTTP ${deletion.status}`,
  );
  const removed = await admin.auth.admin.getUserById(one.id);
  check("deleted account removed from Auth", Boolean(removed.error));
  users.shift();
} finally {
  for (const user of users) {
    if (typeof user === "string") await admin.auth.admin.deleteUser(user);
    else if (user?.id) await admin.auth.admin.deleteUser(user.id);
  }
  console.log(`Synthetic accounts removed: ${users.length}`);
}
if (checks.some((x) => !x.ok)) process.exitCode = 1;
