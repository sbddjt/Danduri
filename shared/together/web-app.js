(() => {
  if (window.DanduriNative || !location.hostname.endsWith(".onrender.com")) return;

  async function request(path, options) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 90_000);
    try {
      const response = await fetch(path, { ...options, cache: "no-store", credentials: "same-origin",
        redirect: "error", signal: abort.signal });
      if (response.status === 401 || response.status === 403) return { reason: "beta_access_required" };
      return response.ok ? await response.json() : { status: "unavailable", reason: "provider_unavailable" };
    } catch {
      return { status: "unavailable", reason: "provider_unavailable" };
    } finally {
      clearTimeout(timer);
    }
  }

  window.DanduriWeb = {
    analysisAvailable: () => true,
    remoteAnalysisAvailable: () => true,
    async analyzeImport(id, payload) {
      const result = await request("/v1/imports/analyze", { method: "POST", body: payload,
        headers: { "Content-Type": "application/json" } });
      window.danduriImportResult?.(id, JSON.stringify(result));
    },
    async loadEvents(id) {
      const result = await request("/v1/events");
      window.danduriEventsResult?.(id, JSON.stringify(result));
    },
    enterCode: code => request("/v1/web/session", { method: "POST", body: code }),
    disconnect: () => request("/v1/web/session", { method: "DELETE" }),
  };

  navigator.serviceWorker?.register("./web-worker.js").catch(() => {});
})();
