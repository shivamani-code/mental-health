import { AsyncLocalStorage } from "node:async_hooks";

export const requestNonce = new AsyncLocalStorage<string>();
export const readRequestNonce = () => requestNonce.getStore();
