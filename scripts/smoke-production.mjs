import { spawn } from "node:child_process";
import { once } from "node:events";
import { match, equal } from "node:assert/strict";

const port = 4273;
const origin = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, ["scripts/serve.mjs"], {
  env: {
    ...process.env,
    NODE_ENV: "production",
    HOST: "127.0.0.1",
    PORT: String(port),
    MINDAURA_TEST_BUILD: "",
    SITE_URL: "https://mindaura.example.test",
    PUBLIC_INDEXING_ENABLED: "true",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
let exit;
try {
  exit = once(child, "exit");
  await Promise.race([
    once(child.stdout, "data").then(([chunk]) =>
      match(chunk.toString(), /MindAura listening/),
    ),
    exit.then(([code]) => {
      throw new Error("Server exited before listening: " + code);
    }),
  ]);
  for (const [path, heading] of [
    ["/", "Make space for"],
    ["/blog", "Wellness library"],
    ["/article/a-grounding-break", "Take a grounding break"],
    ["/dashboard", "Your wellness dashboard"],
    ["/account", "Account settings"],
  ]) {
    const response = await fetch(origin + path);
    equal(response.status, 200);
    const body = await response.text();
    match(body, new RegExp(heading));
    const nonce = /nonce-([a-z0-9+/=]+)/i.exec(
      response.headers.get("content-security-policy") ?? "",
    )?.[1];
    equal(body.includes('nonce="' + nonce + '"'), true);
    if (path === "/dashboard" || path === "/account") {
      equal(response.headers.get("cache-control"), "no-store");
      equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
    } else {
      equal(response.headers.get("link")?.includes('rel="canonical"'), true);
    }
  }
  const robots = await fetch(origin + "/robots.txt");
  const robotText = await robots.text();
  match(robotText, /Disallow: \/dashboard/);
  match(robotText, /Sitemap: https:\/\/mindaura\.example\.test\/sitemap\.xml/);
  const sitemap = await fetch(origin + "/sitemap.xml");
  match(await sitemap.text(), /\/article\/a-grounding-break/);
  equal((await fetch(origin + "/healthz")).status, 200);
  equal((await fetch(origin + "/readyz")).status, 503);
  equal((await fetch(origin + "/missing")).status, 404);
  equal((await fetch(origin + "/favicon.svg")).status, 200);
  equal((await fetch(origin + "/api/chat")).status, 405);
  equal((await fetch(origin + "/api/account/delete")).status, 405);
  console.log("Production HTTP smoke checks passed.");
} finally {
  child.kill();
  await exit;
}
