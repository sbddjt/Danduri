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

  if (!navigator.serviceWorker?.register) return;
  function updateStatus(status) {
    if (window.DanduriUpdateStatus === status) return;
    window.DanduriUpdateStatus = status;
    window.dispatchEvent(new Event("danduri-update-status"));
  }
  updateStatus("idle");
  const registrationReady = navigator.serviceWorker.register("./web-worker.js", { updateViaCache: "none" }).then(registration => {
    let pendingCheck = null, installFailed = false;
    const installing = () => registration.installing && registration.installing.state !== "redundant";
    function sync(fallback) {
      const ready=Boolean(registration.active && registration.waiting?.state==="installed");
      if(window.DanduriUpdateReady!==ready){
        window.DanduriUpdateReady=ready;
        window.dispatchEvent(new Event("danduri-update-ready"));
      }
      const prior=window.DanduriUpdateStatus;
      updateStatus(ready?"ready":installing()?"installing":pendingCheck?"checking":
        fallback||(prior==="ready"||prior==="installing"?"idle":prior));
    }
    function watch() {
      const worker = registration.installing || registration.waiting;
      worker?.addEventListener("statechange", () => {
        if(worker.state==="redundant")installFailed=true;
        sync(worker.state==="redundant"?"error":undefined);
      });
      sync();
    }
    // Installed iOS PWAs can return to an already-open document without a
    // navigation-driven service-worker update check. Keep automatic checks
    // throttled; an explicit inbox check can run sooner but never activates.
    const checkInterval = 5 * 60_000;
    let lastCheck = Date.now();
    function check(manual) {
      sync();
      if(pendingCheck)return pendingCheck;
      if(registration.waiting||installing())return Promise.resolve();
      if(navigator.onLine===false){if(manual)updateStatus("offline");return Promise.resolve();}
      if(!registration.active||typeof registration.update!=="function"){
        if(manual)updateStatus("error");
        return Promise.resolve();
      }
      const now=Date.now();
      if(!manual&&(document.visibilityState!=="visible"||
          (now>=lastCheck&&now-lastCheck<checkInterval)))return Promise.resolve();
      lastCheck=now;
      installFailed=false;
      let outcome="none";
      pendingCheck=Promise.resolve().then(()=>registration.update()).catch(()=>{
        outcome=navigator.onLine===false?"offline":"error";
      }).finally(()=>{
        pendingCheck=null;sync(installFailed?"error":outcome);
      });
      sync();
      return pendingCheck;
    }
    function resume(){void check(false);}
    registration.addEventListener("updatefound", watch);
    window.addEventListener("pageshow", resume);
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    watch();
    return check;
  }).catch(()=>{updateStatus("unavailable");return null;});
  window.DanduriCheckUpdate=async()=>{
    const check=await registrationReady;
    if(check)await check(true);
  };
})();
