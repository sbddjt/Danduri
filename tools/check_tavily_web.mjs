import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const ctx=vm.createContext({URL,AbortController,fetch:()=>{throw Error("unexpected network");}});
vm.runInContext(readFileSync(new URL("../frontend/pocket/tavily-web.js",import.meta.url),"utf8"),ctx);
assert.equal(ctx.tavilyPublicQuery("마포구","cafe"),"서울 마포구 카페");
assert.equal(ctx.tavilyPublicQuery("내 주소","cafe"),"");
assert.equal(ctx.tavilyPublicQuery("마포구","비밀번호"),"");
assert.equal(ctx.tavilyPropose("open_explore","카페 검색해줘"),true);
assert.equal(ctx.tavilyPropose("none","카페 검색해줘"),false);
assert.equal(ctx.tavilyPropose("open_explore","내 주소 찾아줘"),false);
for(const url of ["javascript:alert(1)","http://seoul.go.kr","https://127.0.0.1","https://localhost",
  "https://x.local","https://map.naver.com/x","https://kko.to/x","https://x@seoul.go.kr","https://x.com:4433",
  "https://x.com\\a","https://a.com/a\n"])assert.equal(ctx.tavilySafeSourceUrl(url),"",url);
const proof=()=>Math.floor(Date.now()/1000)+"."+"a".repeat(32)+"."+"b".repeat(64);
const inputs={district:"마포구",category:"cafe",consent:true,signal:new AbortController().signal};
const calls=[];
const post=async(path,init)=>{calls.push({path,init,body:JSON.parse(init.body)});
 return {ok:true,json:async()=>calls.at(-1).body.mode==="preview"?{query:"서울 마포구 카페",ticket:proof()}:
 {query:"서울 마포구 카페",status:"ok",sources:[{title:"합성 출처",url:"https://tour.seoul.go.kr/fixture",snippet:"공개 안내"}]}};};
assert.equal((await ctx.tavilyWebRequest({...inputs,mode:"preview",consent:false,post})).status,"invalid");
assert.equal(calls.length,0);
const preview=await ctx.tavilyWebRequest({...inputs,mode:"preview",post});
assert.equal(preview.status,"ok");assert.equal(calls.length,1);
assert.deepEqual(calls[0].body,{mode:"preview",district:"마포구",category:"cafe",consent:true,consentVersion:1});
assert.equal(calls[0].path,"/v1/tavily-search");assert.equal(calls[0].init.redirect,"error");
assert.equal((await ctx.tavilyWebRequest({...inputs,mode:"search",post})).status,"invalid");
const search=await ctx.tavilyWebRequest({...inputs,mode:"search",ticket:preview.ticket,post});
assert.equal(search.status,"ok");assert.equal(search.sources.length,1);assert.equal(calls.length,2);
const rejected=await ctx.tavilyWebRequest({...inputs,mode:"preview",post:async()=>({ok:false,status:404,json:()=>{throw Error("must not read error body");}})});
assert.equal(rejected.status,"disabled");
const bad=ctx.tavilyValidateResult({query:"서울 마포구 카페",status:"ok",sources:[{title:"<script>",url:"https://seoul.go.kr",snippet:""}]},"search","서울 마포구 카페");
assert.equal(bad,null);
let resolve;
const abort=new AbortController();
const late=ctx.tavilyWebRequest({...inputs,mode:"preview",signal:abort.signal,post:()=>new Promise(r=>{resolve=r;})});
abort.abort();resolve({ok:true,json:()=>({query:"서울 마포구 카페",ticket:proof()})});
assert.equal((await late).status,"cancelled");
console.log("PASS strict optional public search intent, safe source validation, explicit consent, preview and confirmed dispatch, stale cancellation.");
