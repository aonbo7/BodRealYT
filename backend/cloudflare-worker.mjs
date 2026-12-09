/**
 * Cloudflare Worker Entry Point for Bod Real Backend API
 * Uses Workers AI (`env.AI`), Cloudflare KV (`env.BOD_STORE`), and Production Observability.
 */
import { handleChatRequest } from "./bod-brain.mjs";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const bodyText = method === "POST" ? await request.text() : "";
    const clientIp =
      request.headers.get("CF-Connecting-IP") ||
      request.headers.get("X-Forwarded-For") ||
      "worker-client";

    const result = await handleChatRequest({
      method,
      path: url.pathname,
      headers: { origin: request.headers.get("Origin") || "" },
      bodyText,
      clientIp,
      env,
      ctx,
    });

    return new Response(result.body, {
      status: result.status,
      headers: result.headers,
    });
  },
};
