import { randomBytes } from "node:crypto";
import { requestNonce } from "./lib/request-nonce.server";
import { articles } from "./lib/articles";
import { fetchPublished } from "./lib/article-data.server";
import entry from "@tanstack/react-start/server-entry";
import { chatEndpoint, json } from "./lib/chat-endpoint.server";
import { deleteAccount } from "./lib/account-endpoint.server";
import { aiGatewayConfig } from "./lib/ai-gateway.server";
import { supabaseEnvironment } from "./integrations/supabase/request.server";
import { renderErrorPage } from "./lib/error-page";

const privatePaths = new Set([
  "/dashboard",
  "/account",
  "/admin",
  "/login",
  "/signup",
  "/reset-password",
  "/video-session",
  "/face-mood",
]);
const publicPaths = [
  "/",
  "/blog",
  "/privacy",
  "/terms",
  "/disclaimer",
  "/guidelines",
  "/data-deletion",
  "/cookies",
  ...articles.map((article) => "/article/" + article.slug),
];

function canonicalOrigin() {
  try {
    const url = new URL(process.env.SITE_URL ?? "");
    return url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === "/healthz") return json({ status: "ok" });
      if (pathname === "/readyz") {
        const ready = Boolean(
          supabaseEnvironment() &&
          aiGatewayConfig() &&
          process.env.SUPABASE_SERVICE_ROLE_KEY &&
          canonicalOrigin(),
        );
        return json(
          { status: ready ? "configured" : "setup-required" },
          ready ? 200 : 503,
        );
      }
      if (pathname === "/robots.txt") {
        const origin = canonicalOrigin();
        const indexingEnabled = process.env.PUBLIC_INDEXING_ENABLED === "true";
        const rules = [
          "User-agent: *",
          ...(!origin || !indexingEnabled
            ? ["Disallow: /"]
            : [
                "Disallow: /api/",
                ...Array.from(privatePaths, (path) => `Disallow: ${path}`),
                `Sitemap: ${origin}/sitemap.xml`,
              ]),
        ];
        return new Response(rules.join("\n") + "\n", {
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
      if (pathname === "/sitemap.xml") {
        const origin = canonicalOrigin();
        if (!origin || process.env.PUBLIC_INDEXING_ENABLED !== "true")
          return new Response(null, { status: 404 });
        const published = (await fetchPublished()).map(
          ({ slug }) => "/article/" + slug,
        );
        const urls = [...publicPaths, ...published]
          .map((path) => `<url><loc>${origin}${path}</loc></url>`)
          .join("");
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
          { headers: { "Content-Type": "application/xml" } },
        );
      }
      if (pathname.startsWith("/api/")) {
        if (request.headers.get("sec-fetch-site") === "cross-site")
          return json({ error: "Forbidden." }, 403);
        if (pathname === "/api/articles" && request.method === "GET")
          return Response.json(await fetchPublished(), {
            headers: { "Cache-Control": "public, max-age=60" },
          });
        if (pathname === "/api/chat") return await chatEndpoint(request);
        if (pathname === "/api/account/delete")
          return await deleteAccount(request);
        return json({ error: "Not found." }, 404);
      }

      const nonce = randomBytes(16).toString("base64");
      const response = await requestNonce.run(nonce, () =>
        entry.fetch(request),
      );
      const headers = new Headers(response.headers);
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("X-Frame-Options", "DENY");
      headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      headers.set(
        "Permissions-Policy",
        "camera=(self), microphone=(self), geolocation=()",
      );
      if (import.meta.env.PROD) {
        const supabase = supabaseEnvironment();
        const provider = supabase ? new URL(supabase.url).origin : "";
        const directives = [
          "default-src 'self'",
          "base-uri 'self'",
          "object-src 'none'",
          "frame-ancestors 'none'",
          "form-action 'self'",
          "script-src 'self' 'nonce-" + nonce + "'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "media-src 'self' blob:",
          "connect-src 'self' " + provider,
        ];
        headers.set("Content-Security-Policy", directives.join("; "));
      }
      const origin = canonicalOrigin();
      if (
        origin &&
        (publicPaths.includes(pathname) ||
          /^\/article\/[a-z0-9-]+$/.test(pathname)) &&
        response.status === 200
      ) {
        headers.append("Link", "<" + origin + pathname + '>; rel="canonical"');
      }
      if (privatePaths.has(pathname.replace(/\/$/, "")) || !canonicalOrigin()) {
        headers.set("Cache-Control", "no-store");
        headers.set("X-Robots-Tag", "noindex, nofollow");
      }
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    } catch {
      if (pathname.startsWith("/api/"))
        return json({ error: "This service is temporarily unavailable." }, 503);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
  },
};
