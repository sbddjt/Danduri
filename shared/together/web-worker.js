importScripts("./shell-assets.js");

const { revision, assets } = self.DANDURI_SHELL;
const cacheName = "danduri-shell-v70-" + revision;
const scope = new URL(self.registration.scope);
const urls = new Map(Object.entries(assets).map(([name, digest]) => [
  new URL(name, scope).href, digest,
]));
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
  const hash = urls.get(url);
  if (!hash) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(url)) || verifiedAsset(url, hash);
  })().catch(() => Response.error()));
});
