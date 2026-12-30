(() => {
  if (window.DanduriNative || !location.hostname.endsWith(".onrender.com")) return;

  async function request(path, options, timeout = 90_000) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeout);
    try {
      const response = await fetch(path, { ...options, cache: "no-store", credentials: "same-origin",
        redirect: "error", signal: abort.signal });
      if (path === "/v1/couple") return await response.json();
      if (response.status === 401 || response.status === 403) {
        const data = await response.json();
        return { reason: data.detail === "couple_not_enabled" ? data.detail : "beta_access_required" };
      }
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
    async recommendCourse(id, payload) {
      const result = await request("/v1/courses/recommend", { method: "POST", body: payload,
        headers: { "Content-Type": "application/json" } });
      window.danduriCourseResult?.(id, JSON.stringify(result));
    },
    coupleRequest: payload => request("/v1/couple", payload ? { method: "POST", body: JSON.stringify(payload),
      headers: { "Content-Type": "application/json" } } : undefined, ["venueSearch","courseOptions","searchCatalog"].includes(payload?.action) ? 6500 : 90_000),
  };

  navigator.serviceWorker?.register("./web-worker.js", { updateViaCache: "none" }).then(registration => {
    const sync = () => {
      const ready=Boolean(registration.active && registration.waiting?.state==="installed");
      if(window.DanduriUpdateReady===ready)return;
      window.DanduriUpdateReady=ready;
      window.dispatchEvent(new Event("danduri-update-ready"));
    };
    function watch() {
      const worker = registration.installing || registration.waiting;
      worker?.addEventListener("statechange", sync);
      sync();
    }
    // Installed iOS PWAs can return to an already-open document without a
    // navigation-driven service-worker update check. Check only on a visible
    // return or reconnect, never poll or force activation/reload.
    const checkInterval = 5 * 60_000;
    let lastCheck = Date.now(), checking = false;
    function resume() {
      sync();
      const now = Date.now();
      if (document.visibilityState !== "visible" || navigator.onLine === false ||
          !registration.active || registration.installing || registration.waiting ||
          typeof registration.update !== "function" || checking ||
          (now >= lastCheck && now - lastCheck < checkInterval)) return;
      lastCheck = now;
      checking = true;
      Promise.resolve().then(() => registration.update()).catch(() => {})
        .finally(() => { checking = false; sync(); });
    }
    registration.addEventListener("updatefound", watch);
    window.addEventListener("pageshow", resume);
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    watch();
  }).catch(() => {});
})();
