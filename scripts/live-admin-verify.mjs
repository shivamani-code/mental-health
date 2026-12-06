import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const statePath = "config/live-admin-state.json";
const state = JSON.parse(await readFile(statePath, "utf8"));
const url = process.env.SUPABASE_URL;
const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !publicKey || !secretKey)
  throw new Error("Supabase environment missing");
const owner = createClient(url, secretKey, { auth: { persistSession: false } });
const admin = createClient(url, publicKey, { auth: { persistSession: false } });
const anon = createClient(url, publicKey, { auth: { persistSession: false } });
const checks = [];
const check = (name, ok, detail = "") => {
  checks.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ": " + detail : ""}`);
};
const login = await admin.auth.signInWithPassword({
  email: state.email,
  password: state.password,
});
assert.ifError(login.error);
const role = await admin.rpc("is_admin");
check(
  "database-owner-assigned admin role works",
  !role.error && role.data === true,
);

let ordinaryId;
try {
  const email = `mindaura-contact-${randomBytes(8).toString("hex")}@example.invalid`;
  const password = randomBytes(24).toString("base64url") + "aA1!";
  const made = await owner.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  assert.ifError(made.error);
  ordinaryId = made.data.user.id;
  const ordinary = createClient(url, publicKey, {
    auth: { persistSession: false },
  });
  const ordinaryLogin = await ordinary.auth.signInWithPassword({
    email,
    password,
  });
  assert.ifError(ordinaryLogin.error);
  let result = await ordinary
    .from("preferences")
    .insert({ user_id: ordinaryId, wellness_consent: true });
  check(
    "ordinary user can create preferences",
    !result.error,
    result.error?.message,
  );
  result = await ordinary.from("checkins").insert({
    user_id: ordinaryId,
    day: "2026-12-06",
    mood: 6,
    stress: 4,
    energy: 5,
  });
  check(
    "ordinary user can create check-in",
    !result.error,
    result.error?.message,
  );
  result = await admin
    .from("checkins")
    .select("user_id")
    .eq("user_id", ordinaryId);
  check(
    "admin cannot read another user's wellness data",
    !result.error && result.data.length === 0,
  );
  result = await ordinary.rpc("submit_contact", {
    topic: "Synthetic admin test",
    body: "Synthetic message for admin inbox verification.",
  });
  check(
    "ordinary user can submit contact",
    !result.error && result.data === true,
  );
  result = await admin
    .from("contact_messages")
    .select("id,read")
    .eq("user_id", ordinaryId);
  const contactId = result.data?.[0]?.id;
  check("admin can view contact inbox", !result.error && Boolean(contactId));
  result = await admin.rpc("manage_contact", {
    target: contactId,
    operation: "read",
  });
  check("admin can mark contact read", !result.error && result.data === true);
  result = await admin
    .from("audit_events")
    .select("action")
    .eq("target_id", contactId);
  check(
    "contact moderation is audited",
    !result.error && result.data.some((row) => row.action === "contact.read"),
  );
  const slug = `synthetic-${randomBytes(6).toString("hex")}`;
  const article = {
    article_id: null,
    article_slug: slug,
    article_title: "Synthetic staging article",
    article_category: "Testing",
    article_summary: "Synthetic article used to verify publishing controls.",
    article_body:
      "This synthetic text verifies the article workflow in staging and will be removed immediately after the check.",
    article_source: "MindAura test",
    article_url: "https://example.com",
    publish: false,
  };
  result = await admin.rpc("write_article", article);
  const articleId = result.data;
  check(
    "admin can create draft",
    !result.error && Boolean(articleId),
    result.error?.message,
  );
  result = await anon.from("articles").select("slug").eq("slug", slug);
  check(
    "anonymous user cannot see draft",
    !result.error && result.data.length === 0,
  );
  result = await admin.rpc("write_article", {
    ...article,
    article_id: articleId,
    publish: true,
  });
  check(
    "admin can publish article",
    !result.error && result.data === articleId,
    result.error?.message,
  );
  result = await anon.from("articles").select("slug").eq("slug", slug);
  check(
    "anonymous user can see published article",
    !result.error && result.data.length === 1,
  );
  result = await admin
    .from("audit_events")
    .select("action")
    .eq("target_id", articleId);
  check(
    "article publishing is audited",
    !result.error &&
      result.data.some((row) => row.action === "article.publish"),
  );
  await writeFile(statePath, JSON.stringify({ ...state, articleId, slug }));
  console.log(`Synthetic article for owner cleanup: ${slug}`);
} finally {
  if (ordinaryId) await owner.auth.admin.deleteUser(ordinaryId);
}

if (checks.some((row) => !row.ok)) process.exitCode = 1;
