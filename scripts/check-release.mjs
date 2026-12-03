import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

const skipped = new Set([
  "node_modules",
  "dist-test",
  ".task-runtime",
  ".git",
  ".tanstack",
  "test-results",
  "visual-evidence",
  "playwright-report",
  "licenses",
]);
const patterns = [
  /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/,
  /\b(?:sb_secret_|sk-(?:proj-)?|ghp_|github_pat_)[A-Za-z0-9_-]{22,}/,
  /\bAIza[A-Za-z0-9_-]{30,}/,
  /\bAKIA[A-Z0-9]{16}\b/,
  /\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{28,}\.[A-Za-z0-9_-]{28,}/,
];
const browserSecrets =
  /\b(?:SUPABASE_SERVICE_ROLE_KEY|AI_GATEWAY_KEY|AI_SAFETY_MODEL)\b/;

async function scan(dir, browser = false) {
  let found = 0;
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const name = item.name;
    const path = resolve(dir, name);
    if (item.isDirectory() && !skipped.has(name) && name !== "dist") {
      found += await scan(path, browser);
    } else if (
      item.isFile() &&
      name !== "check-release.mjs" &&
      !/^\.env(?!\.example$)/.test(name) &&
      /\.(?:json|md|ts|tsx|js|mjs|yml|yaml|sql|css|svg)$/.test(name)
    ) {
      const source = await readFile(path, "utf8");
      if (
        patterns.some((pattern) => pattern.test(source)) ||
        (browser && browserSecrets.test(source))
      ) {
        console.error(`Unexpected secret-like content in ${path}`);
        found += 1;
      }
    }
  }
  return found;
}
const checks = [scan(".")];
try {
  await readdir("dist/client");
  checks.push(scan("dist/client", true));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const findings = (await Promise.all(checks)).reduce(
  (total, value) => total + value,
  0,
);
if (findings) process.exitCode = 1;
else
  console.log(
    "No matching credential patterns or server-only names in scanned release files.",
  );
