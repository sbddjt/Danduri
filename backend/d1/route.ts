import { env } from "cloudflare:workers";
import { serveSocial } from "../../../../lib/danduri-social";
import { serveDuo } from "../../../../lib/duo";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const key = (env as unknown as { DANDURI_SOCIAL_SECRET?: string }).DANDURI_SOCIAL_SECRET;
  if (!env.DB || !key) return Response.json({ error: "unavailable" }, {
    status: 503, headers: { "Cache-Control": "no-store" }
  });
  return serveSocial(request, env.DB, key, serveDuo);
}
