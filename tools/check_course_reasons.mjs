// Pure rendering checks for factual recommendation reasoning and brand icon.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const source=read("frontend/pocket/legacy-courses.js");
const context=vm.createContext({
  S:name=>'<i data-icon="'+name+'"></i>',_:()=>"은평구",
  h:value=>String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;"),
  he:p=>p.name,le:{cafe:"카페",culture:"전시"},Q:(a,b)=>b.distance,
  Vt:n=>n+" m",placeThumbnail:()=>'<span class="place-thumb"></span>'
});
vm.runInContext(source.slice(source.indexOf("function courseReasonSummary("),source.indexOf("async function Qa()")),context);
const places=[{name:"합성 카페",group:"cafe"},{name:"합성 전시",group:"culture",distance:350},{name:"확인 전 장소",group:"culture",distance:NaN}];
const summary=context.courseReasonSummary("eunpyeong",places,{reason:"실내 우선 · 짧은 직선 동선"});
assert.match(summary,/은평구에서 3곳을 골라봤어/);
assert.match(summary,/실내 우선/);
assert.match(summary,/영업시간과 가격은 확인이 필요/);
assert.match(summary,/danduriAI/);
assert.doesNotMatch(context.courseReasonSummary("",places,{reason:"<script>"}),/<script>/);
const cards=context.courseRecommendationCards(places);
assert.match(cards,/앞 장소에서 직선 350 m/);assert.match(cards,/이동 거리 확인 필요/);
assert.doesNotMatch(cards,/도보 \d|영업 중|확정 가격/);
assert.match(read("frontend/pocket/legacy-storage.js"),/danduriAI:.*#442843.*#AE3A66/);
console.log("Course reason presentation: proven criteria, honest distance, unknown fallback, escaped copy and original brand mark passed.");
