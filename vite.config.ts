import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";

export default defineConfig(({ mode }) => {
  const envDir = "config";
  const env = loadEnv(mode, envDir, "");
  for (const key of [
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "AI_GATEWAY_URL",
    "AI_GATEWAY_KEY",
    "AI_CHAT_MODEL",
    "AI_SAFETY_MODEL",
    "SITE_URL",
  ]) {
    if (!process.env[key] && env[key]) process.env[key] = env[key];
  }
  return {
    build: {
      outDir: process.env.MINDAURA_TEST_BUILD === "1" ? "dist-test" : "dist",
    },
    envDir,
    resolve: { tsconfigPaths: true },
    plugins: [
      tanstackStart({ server: { entry: "server" } }),
      ...(process.env.VERCEL ? [nitro()] : []),
      react(),
      tailwindcss(),
    ],
    optimizeDeps: {
      exclude: [
        "@tanstack/react-start",
        "@tanstack/start-server-core",
        "@tanstack/start-client-core",
        "@tanstack/start-plugin-core",
        "@tanstack/react-start-server",
        "@tanstack/react-start-client",
        "@tanstack/start-server-functions-server",
        "@tanstack/start-server-functions-client",
      ],
    },
  };
});
