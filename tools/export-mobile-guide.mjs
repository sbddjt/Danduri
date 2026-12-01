import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// Build an offline edition from the same source as the published web application.
const web = path.resolve(process.argv[2] || "../ohu-collect");
const share = fileURLToPath(new URL("../shared/", import.meta.url));
const esbuild = createRequire(path.join(web, "package.json"))("esbuild");
const {outputFiles} = await esbuild.build({
  stdin: { resolveDir: web, loader: "ts", contents: `
    import { samples, reportedCourses } from "./lib/outing";
    import { fieldNotes, placeFieldNotes } from "./lib/field-notes";
    import { activities, fitsActivity } from "./lib/discover";
    import { northPlaces } from "./lib/places-north";
    import { westPlaces } from "./lib/places-west";
    import { walkPlaces } from "./lib/places-walks";
    export const places = Object.fromEntries(Object.entries({...northPlaces, ...westPlaces, ...walkPlaces}).map(([name,value]) => [
      name, {...value, story: placeFieldNotes[name] || fieldNotes.find(n=>n.stops.includes(name))}
    ]));
    export const routes = [...reportedCourses, ...samples].map(c=>({
      ...c, activities:activities.filter(a=>fitsActivity(c,a.name)).map(a=>a.name),
      sourceArticle:fieldNotes.find(n=>n.id===c.id),
      stops:c.stops.map(s=>({...s,guide:places[s.name]}))
    }));
  ` },
  write: false, format: "esm", bundle: true, platform: "node"
});
const data = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64"));
for (const [name,payload] of [["courses",data.routes],["places",data.places]]) {
  fs.writeFileSync(path.join(share,name+".json"),JSON.stringify(payload,null,2)+"\n");
}
