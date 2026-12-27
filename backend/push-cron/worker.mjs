export default {
  async scheduled(_controller, env) {
    if (!env.DB || !env.PUSH_DRAIN_SECRET || !env.PUSH_DRAIN_URL) return;
    const now = Date.now();
    const due = await env.DB.prepare("SELECT 1 FROM duo_push_outbox WHERE next<=? AND expires>? AND attempts<5 LIMIT 1")
      .bind(now, now).first();
    if (!due) return;
    const url = new URL(env.PUSH_DRAIN_URL);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".onrender.com") ||
        url.pathname !== "/v1/push/drain" || url.search || url.hash || url.username || url.password)
      throw new Error("Invalid push drain endpoint");
    const response = await fetch(url, { method:"POST", redirect:"error",
      headers:{ Authorization:"Bearer " + env.PUSH_DRAIN_SECRET }, signal:AbortSignal.timeout(90_000) });
    if (!response.ok) throw new Error("Push drain HTTP " + response.status);
  },
};
