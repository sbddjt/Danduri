import { readdir, readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { build } from "esbuild";
import { Miniflare } from "miniflare";

const here = fileURLToPath(new URL(".", import.meta.url));
const dir = resolve(here, "../../.handoff/push-qa/d1");
const migrations = resolve(here, "drizzle");
const { DANDURI_SOCIAL_SECRET, STAGING_SEED_SECRET } = process.env;
if (![DANDURI_SOCIAL_SECRET, STAGING_SEED_SECRET].every(key => /^[a-f0-9]{64}$/.test(key || "")))
  throw new Error("Load the QA bridge and seed secrets from the local encrypted files first");
await mkdir(dir, { recursive:true });
const worker = await build({
  entryPoints:[resolve(here,"push-staging-worker.ts")], bundle:true, write:false, format:"esm", external:["node:crypto"],
});
const instance = new Miniflare({
  modules:true, script:worker.outputFiles[0].text, compatibilityDate:"2026-05-15",
  compatibilityFlags:["nodejs_compat"], host:"127.0.0.1", port:8787,
  bindings:{ STAGING_MODE:"1", DANDURI_SOCIAL_SECRET, STAGING_SEED_SECRET },
  d1Databases:["DB"], d1Persist:dir,
});
const db = await instance.getD1Database("DB");
await db.prepare("CREATE TABLE IF NOT EXISTS qa_migrations (name TEXT PRIMARY KEY)").run();
for (const file of (await readdir(migrations)).filter(name => name.endsWith(".sql")).sort()) {
  if (await db.prepare("SELECT 1 FROM qa_migrations WHERE name=?").bind(file).first()) continue;
  const sql = (await readFile(resolve(migrations,file),"utf8")).split("--> statement-breakpoint").filter(chunk => chunk.trim());
  await db.batch([...sql.map(chunk => db.prepare(chunk.trim())),
    db.prepare("INSERT INTO qa_migrations VALUES(?)").bind(file)]);
}
console.log("Push QA D1 ready on loopback port 8787.");
for (const signal of ["SIGTERM","SIGINT"]) process.once(signal, async () => { await instance.dispose(); });
