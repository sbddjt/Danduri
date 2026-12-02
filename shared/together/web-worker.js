const CACHE = "danduri-shell-v10";
const SHELL = ["./", "./compat.js", "./pocket.js", "./web-app.js", "./pocket.css", "./brand.svg", "./mark.svg", "./app-icon.png", "./fonts/SUIT-Variable.woff2",
  "./welcome-date.webp", "./auth-kakao.svg", "./auth-google.png", "./auth-naver.png", "./social-policy.html"];
const staticURLs = new Set(SHELL.map(path => new URL(path, self.registration.scope).href));

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll(SHELL.map(path => new Request(new URL(path, self.registration.scope), {cache: "reload"})))));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("danduri-shell-") && key !== CACHE).map(key => caches.delete(key)))));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !staticURLs.has(request.url)) return;
  event.respondWith(fetch(request, {cache: "no-cache"}).then(response => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)));
    }
    return response;
  }).catch(() => caches.match(request).then(response => response || Response.error())));
});
