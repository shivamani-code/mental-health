import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
const output = process.env.MINDAURA_TEST_BUILD === "1" ? "dist-test" : "dist";
const { default: app } = await import("../" + output + "/server/server.js");

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";
const mime = {
  js: "text/javascript; charset=utf-8",
  json: "application/json",
  bin: "application/octet-stream",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
  webp: "image/webp",
  png: "image/png",
  woff2: "font/woff2",
};
const server = createServer(async (incoming, outgoing) => {
  const controller = new AbortController();
  outgoing.once("close", () => controller.abort());
  try {
    if (
      !incoming.url?.startsWith("/") ||
      incoming.url.startsWith("//") ||
      incoming.url.includes("\\")
    ) {
      outgoing.writeHead(400).end();
      return;
    }
    const url = new URL(incoming.url, `http://localhost:${port}`);
    const asset =
      /^\/assets\/[a-zA-Z0-9_.-]+\.(js|css|svg|webp|png|woff2)$/.exec(
        url.pathname,
      );
    const faceAsset =
      /^\/face-assets\/(face-api\.js|models\/[A-Za-z0-9_.-]+\.(bin|json))$/.exec(
        url.pathname,
      );
    if (asset || faceAsset || url.pathname === "/favicon.svg") {
      if (!["GET", "HEAD"].includes(incoming.method)) {
        outgoing.writeHead(405, { Allow: "GET, HEAD" }).end();
        return;
      }
      const path = fileURLToPath(
        new URL(`../${output}/client${url.pathname}`, import.meta.url),
      );
      const file = await stat(path).catch(() => null);
      if (!file?.isFile()) {
        outgoing.writeHead(404).end();
        return;
      }
      outgoing.writeHead(200, {
        "Content-Type":
          mime[asset?.[1] ?? (faceAsset ? (faceAsset[2] ?? "js") : "svg")],
        "Content-Length": file.size,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": asset
          ? "public, max-age=31536000, immutable"
          : "public, max-age=3600",
      });
      if (incoming.method === "HEAD") outgoing.end();
      else
        await pipeline(createReadStream(path), outgoing, {
          signal: controller.signal,
        });
      return;
    }

    const headers = new Headers();
    for (let i = 0; i < incoming.rawHeaders.length; i += 2)
      headers.append(incoming.rawHeaders[i], incoming.rawHeaders[i + 1]);
    const init = {
      method: incoming.method,
      headers,
      signal: controller.signal,
    };
    if (!["GET", "HEAD"].includes(incoming.method)) {
      init.body = Readable.toWeb(incoming);
      init.duplex = "half";
    }
    const response = await app.fetch(new Request(url, init));
    for (const [name, value] of response.headers) {
      if (name !== "set-cookie") outgoing.setHeader(name, value);
    }
    const cookies = response.headers.getSetCookie();
    if (cookies.length) outgoing.setHeader("set-cookie", cookies);
    outgoing.writeHead(response.status);
    if (response.body && incoming.method !== "HEAD") {
      await pipeline(Readable.fromWeb(response.body), outgoing, {
        signal: controller.signal,
      });
    } else {
      await response.body?.cancel();
      outgoing.end();
    }
  } catch {
    if (outgoing.destroyed) return;
    if (outgoing.headersSent) outgoing.destroy();
    else
      outgoing
        .writeHead(500, {
          "Content-Type": "text/plain",
          "Cache-Control": "no-store",
        })
        .end("Request could not be completed.");
  }
});
server.requestTimeout = 45000;
server.headersTimeout = 10000;
server.listen(port, host, () =>
  console.log(`MindAura listening on http://${host}:${port}`),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.close());
