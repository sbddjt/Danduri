import { serveDuo } from "./lib/duo";
import { serveSocial } from "./social";

export default {
  async fetch(request: Request, env: {DB: D1Database; DANDURI_SOCIAL_SECRET: string;
    STAGING_MODE?: string; STAGING_SEED_SECRET?: string; DANDURI_VAPID_PRIVATE_KEY?: string}) {
    if (env.STAGING_MODE !== "1") return new Response(null, {status:404});
    const url = new URL(request.url);
    if (url.pathname === "/api/duo/social" && env.DANDURI_SOCIAL_SECRET)
      return serveSocial(request, env.DB, env.DANDURI_SOCIAL_SECRET, serveDuo, env.DANDURI_VAPID_PRIVATE_KEY);
    if (url.pathname !== "/api/duo") return new Response(null, {status:404});
    if (request.method === "POST") {
      const body = await request.clone().json<{action?:string}>().catch(() => null);
      if (body?.action === "signup" && (!env.STAGING_SEED_SECRET ||
          request.headers.get("Authorization") !== "Bearer " + env.STAGING_SEED_SECRET))
        return new Response(null, {status:403});
    }
    return serveDuo(request, env.DB);
  },
};
