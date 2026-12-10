(() => {
  if (window.DanduriNative || !location.hostname.endsWith(".onrender.com")) return;

  async function request(path, options, screenshotSignal) {
    const abort = new AbortController();
    const cancel = () => abort.abort();
    const timer = setTimeout(cancel, 90_000);
    screenshotSignal?.addEventListener("abort", cancel, { once: true });
    if (screenshotSignal?.aborted) cancel();
    try {
      const response = await fetch(path, { ...options, cache: "no-store", credentials: "same-origin",
        redirect: "error", signal: abort.signal });
      if (path === "/v1/couple") return await response.json();
      if (path === "/v1/courses/recommend" && !response.ok) {
        const { detail } = await response.json().catch(() => ({}));
        const reason = detail === "couple_not_enabled" ? detail : {
          401: "beta_access_required", 403: "beta_access_required", 413: "invalid_input",
          422: "invalid_input", 429: "ai_quota_reached",
        }[response.status] || "provider_unavailable";
        return { status: "unavailable", reason, http_status: response.status };
      }
      if (response.status === 401 || response.status === 403) {
        const data = await response.json();
        return { reason: data.detail === "couple_not_enabled" ? data.detail : "beta_access_required" };
      }
      return response.ok ? await response.json() : { status: "unavailable", reason: "provider_unavailable" };
    } catch (error) {
      if (screenshotSignal && error.name === "AbortError") return { status: "unavailable", reason: "analysis_timeout" };
      return { status: "unavailable", reason: path === "/v1/courses/recommend" && error.name === "AbortError"
        ? "course_timeout" : "provider_unavailable" };
    } finally {
      clearTimeout(timer);
      screenshotSignal?.removeEventListener("abort", cancel);
    }
  }

  window.DanduriWeb = {
    analysisAvailable: () => true,
    remoteAnalysisAvailable: () => true,
    async analyzeImport(id, payload, screenshotSignal) {
      const result = await request("/v1/imports/analyze", { method: "POST", body: payload,
        headers: { "Content-Type": "application/json" } }, screenshotSignal);
      window.danduriImportResult?.(id, JSON.stringify(result));
    },
    async loadEvents(id) {
      const result = await request("/v1/events");
      window.danduriEventsResult?.(id, JSON.stringify(result));
    },
    async recommendCourse(id, payload) {
      const result = await request("/v1/courses/recommend", { method: "POST", body: payload,
        headers: { "Content-Type": "application/json" } });
      window.danduriCourseResult?.(id, JSON.stringify(result));
    },
    coupleRequest: payload => request("/v1/couple", payload ? { method: "POST", body: JSON.stringify(payload),
      headers: { "Content-Type": "application/json" } } : undefined),
  };

  navigator.serviceWorker?.register("./web-worker.js", { updateViaCache: "none" }).catch(() => {});
})();
