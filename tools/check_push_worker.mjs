import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const handlers = new Map();
const notices = [];
const links = [];
const saved = new Map();
const scope = "https://danduri.test/together/";
const self = {
  DANDURI_SHELL: { revision: "test", assets: {} },
  registration: {
    scope,
    async showNotification(title, options) { notices.push({ title, ...options }); },
  },
  clients: {
    async matchAll() { return []; },
    async openWindow(url) { links.push(url); },
  },
  addEventListener(type, listener) { handlers.set(type, listener); },
};
runInNewContext(await readFile(new URL("../shared/together/web-worker.js", import.meta.url), "utf8"), {
  self, URL, Response, importScripts() {},
  caches: { async open() { return {
    match: (url) => saved.get(url), put: (url, value) => saved.set(url, value),
    keys: () => [...saved.keys()], delete: (url) => saved.delete(url),
  }; } },
});
function fire(type, event) {
  let done;
  handlers.get(type)({ ...event, waitUntil(promise) { done = promise; } });
  return done;
}
const data = { id:"a".repeat(24), kind:"proposal.new", space:"qa-space", proposal:"b".repeat(64), expires:Date.now()+10_000 };
await fire("push", { data: { json: () => data } });
await fire("push", { data: { json: () => data } });
await fire("push", { data: { json: () => ({ ...data, id:"c".repeat(24), expires:0 }) } });
assert.equal(notices.length, 1);
assert.equal(notices[0].body, "함께 가고 싶은 곳이 생겼어요");
await fire("notificationclick", { notification: { ...notices[0], close() {} } });
assert.deepEqual(links, [scope + "#notification=qa-space:" + data.proposal]);
await fire("notificationclick", { notification: { data: { target:"https://external.test/" }, close() {} } });
assert.equal(links.length, 1);
console.log("Web Push worker: duplicate suppression, expiry and same-origin notification click passed.");
