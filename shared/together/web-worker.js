importScripts("./shell-assets.js");

const { revision, assets } = self.DANDURI_SHELL;
const cacheName = "danduri-shell-v70-" + revision;
const scope = new URL(self.registration.scope);
const urls = new Map(Object.entries(assets).map(([name, digest]) => [
  new URL(name, scope).href, digest,
]));
const lazyUrls = new Map(Object.entries(self.DANDURI_SHELL.lazy || {}).map(([name, hash]) =>
  [new URL(name,scope).href,hash]));
const indexUrl = new URL("index.html", scope).href;

async function verifiedAsset(url, expectedHash) {
  const response = await fetch(url, { cache: "reload", credentials: "same-origin", redirect: "error" });
  if (!response.ok) throw new Error("Could not load shell asset");
  const bytes = await response.clone().arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const actual = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  if (actual !== expectedHash) throw new Error("Inconsistent shell version");
  return response;
}

self.addEventListener("install", event => {
  // Verify all files before writing the new snapshot. Keep the active version
  // for open tabs until they close instead of replacing assets page by page.
  event.waitUntil((async () => {
    const verified = await Promise.all([...urls].map(async ([url, hash]) => [url, await verifiedAsset(url, hash)]));
    const cache = await caches.open(cacheName);
    await Promise.all(verified.map(([url, response]) => cache.put(url, response)));
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith("danduri-shell-") && key !== cacheName)
    .map(key => caches.delete(key)))));
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  const appNavigation = event.request.mode === "navigate" &&
    requestUrl.origin === scope.origin &&
    (requestUrl.pathname === scope.pathname || requestUrl.pathname === new URL(indexUrl).pathname);
  const url = appNavigation ? indexUrl : requestUrl.href;
  const lazyHash=lazyUrls.get(url);
  if(lazyHash) {
    event.respondWith((async()=>{
      const cache=await caches.open(cacheName).catch(()=>null);
      const saved=await cache?.match(url).catch(()=>null);
      if(saved) return saved;
      const response=await verifiedAsset(url,lazyHash);
      if(cache) await cache.put(url,response.clone()).catch(()=>{});
      return response;
    })());
    return;
  }
  const hash = urls.get(url);
  if (!hash) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(url)) || verifiedAsset(url, hash);
  })().catch(() => Response.error()));
});

const notificationText = {
  "feedback.new": "새 오류 및 개선 의견이 도착했어요",
  "proposal.new": "함께 가고 싶은 곳이 생겼어요",
  "proposal.accepted": "우리 둘 다 가고 싶은 곳이 생겼어요!",
};

self.addEventListener("push", event => {
  event.waitUntil((async () => {
    let value;
    try { value = event.data?.json(); } catch { return; }
    if (!value || !Object.hasOwn(notificationText, value.kind) || !/^[a-f0-9]{24}$/.test(value.id) ||
        !/^[a-f0-9]{64}$/.test(value.proposal) || !/^[a-zA-Z0-9-]{2,80}$/.test(value.space) ||
        !Number.isFinite(Number(value.expires)) || Number(value.expires) <= Date.now()) return;
    const cache = await caches.open("danduri-push-receipts");
    const receipt = new URL("./__push/" + value.id, scope).href;
    if (await cache.match(receipt)) return;
    await self.registration.showNotification("단둘이", {
      body: notificationText[value.kind],
      tag: "danduri-" + value.id,
      icon: new URL("app-icon.png", scope).href,
      data: { target: value.kind === "feedback.new" ? "feedback" : value.space + ":" + value.proposal },
    });
    await cache.put(receipt, new Response("", { headers: { "X-Expires": value.expires } }));
    for (const key of await cache.keys()) {
      const marked = await cache.match(key);
      if (Number(marked?.headers.get("X-Expires")) <= Date.now()) await cache.delete(key);
    }
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = event.notification.data?.target;
  if (target !== "feedback" && !/^[a-zA-Z0-9-]{2,80}:[a-f0-9]{64}$/.test(target || "")) return;
  const url = new URL(scope.href);
  url.hash = "notification=" + target;
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const tab = tabs.find((client) => {
      const current = new URL(client.url);
      return current.origin === scope.origin && current.pathname.startsWith(scope.pathname);
    });
    if (tab) {
      try { const navigated = await tab.navigate(url.href); if (navigated) return navigated.focus(); }
      catch { /* open the app if the old tab is no longer usable */ }
    }
    return self.clients.openWindow(url.href);
  })());
});
