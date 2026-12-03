import { createIsomorphicFn } from "@tanstack/react-start";
import { fetchPublished } from "./article-data.server";
import { withBuiltIn, type Article } from "./article-utils";

export const loadLibrary = createIsomorphicFn()
  .server(async () => withBuiltIn(await fetchPublished()))
  .client(async () => {
    try {
      const result = await fetch("/api/articles", {
        signal: AbortSignal.timeout(3500),
      });
      return withBuiltIn(result.ok ? ((await result.json()) as Article[]) : []);
    } catch {
      return withBuiltIn([]);
    }
  });
