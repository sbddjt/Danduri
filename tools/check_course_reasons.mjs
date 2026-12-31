// Pure rendering checks for factual recommendation reasoning and brand icon.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const source=read("frontend/pocket/legacy-courses.js");
const publicRows=new Map();
const context=vm.createContext({
  S:name=>'<i data-icon="'+name+'"></i>',_:()=>"은평구",
  h:value=>String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;"),
  he:p=>p.name,le:{cafe:"카페",culture:"전시"},Q:(a,b)=>b.distance,
  Vt:n=>n+" m",ga:id=>publicRows.get(id),Dt:(p,a)=>p.area===a,Et:p=>({minutes:45,cost:p.group==="cafe"?18000:0}),placeThumbnail:()=>'<span class="place-thumb"></span>'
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
// Exact OSM identity; never trust a claimed source/ID with different coordinates.
const publicCafe={id:"osm-n123",name:"길고긴한글이름".repeat(8),group:"cafe",lat:37.555,lng:126.9,
  categoryLabel:"카페",neighborhood:"연남동",district:"마포구",area:"mapo",address:"서울특별시 마포구 연남로 123 <상가>",rating:4.9,reviews:500};
const publicShop={...publicCafe,id:"osm-n124",name:"소품 가게",group:"shop",categoryLabel:"문구점",distance:1.78};
publicRows.set(publicCafe.id,publicCafe);publicRows.set(publicShop.id,publicShop);
const exact=context.courseRecommendationCards([publicCafe,publicShop],{date:"2027-01-02",area:"mapo",groups:["cafe"]});
assert.match(exact,/연남동/);assert.match(exact,/연남로 123 &lt;상가&gt;/);
assert.match(exact,/요청 업종: 카페/);assert.match(exact,/요청 지역에서 첫 방문/);
assert.match(exact,/공개 주소 동일 · 직선 5m 미만/);assert.match(exact,/체류 약 45분 · 두 사람 약 18,000원 \(계획용\)/);assert.match(exact,/비용 확인 필요/);
assert.match(exact,/별점·방문 후기 데이터는 없어요/);assert.doesNotMatch(exact,/4\.9|500|무료|직선 0|<상가>/);
const forged=context.courseRecommendationCards([{...publicCafe,lat:37.7,address:"비공개 위치"},{...publicShop,custom:true,address:"내 위치"}],{date:"2027-01-02",area:"mapo",groups:["cafe"]});
assert.doesNotMatch(forged,/비공개 위치|내 위치|연남로|18,000원|요청 업종|공개 주소 동일/);
const nearby={...publicShop,address:"다른 건물"};publicRows.set(nearby.id,nearby);
assert.match(context.courseRecommendationCards([publicCafe,nearby]),/앞 장소에서 직선 5m 미만/);
assert.doesNotMatch(context.courseRecommendationCards([publicCafe,nearby]),/공개 주소 동일/);
assert.match(read("frontend/pocket/legacy-storage.js"),/danduriAI:.*#442843.*#AE3A66/);
console.log("Course reason presentation: proven criteria, honest distance, unknown fallback, escaped copy and original brand mark passed.");
