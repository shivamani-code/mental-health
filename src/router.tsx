import { createRouter } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { readRequestNonce } from "./lib/request-nonce.server";
import { routeTree } from "./routeTree.gen";

const nonce = createIsomorphicFn().server(readRequestNonce);

export const getRouter = () =>
  createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    ssr: { nonce: nonce() },
  });
