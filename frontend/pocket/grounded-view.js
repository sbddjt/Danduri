// Format already validated official calendar days without timezone conversion.
function groundedDisplayDay(value,includeYear=false){
  if(!tavilyEventDay(value))return value;
  const [year,month,day]=value.split("-");
  return (includeYear?year+"년 ":"")+Number(month)+"월 "+Number(day)+"일";
}
// Draws one grounded turn under its chat message. All server text is plain text.
// actions: consent, decline, confirm, cancel, open(card, plan) — every button
// is an explicit user step; nothing here sends or saves on its own.
function renderGroundedTurn(container,entry,{closed,expired=false,live,actions}){
  const section=document.createElement("section");
  section.className="discover-course-preview discover-web-search discover-grounded web-event-results";
  section.setAttribute("aria-label",entry?.result?.status==="no_verified"?"웹·서울시 자료 확인 · AI 비교 없음":"행사 검색과 AI 비교");
  const add=(tag,text,parent=section,className="")=>{
    const node=document.createElement(tag);node.textContent=text;if(className)node.className=className;
    parent.append(node);return node;
  };
  const button=(text,className,action,parent=section)=>{
    const node=add("button",text,parent,className);node.type="button";
    node.onclick=event=>{if(live()&&node.isConnected)return action(event);};return node;
  };
  const link=(text,url,parent,label)=>{
    const node=add("a",text,parent);node.href=url;node.target="_blank";node.rel="noopener noreferrer";
    node.referrerPolicy="no-referrer";if(label)node.setAttribute("aria-label",label);return node;
  };
  const status=text=>add("p",text).setAttribute("role","status");
  if(closed){
    status("결과 카드는 닫혔어요. 필요하면 다시 물어봐 주세요.");
  }else if(entry.phase==="consent"){
    add("strong","행사 검색과 AI 비교 동의",section,"web-tool-heading");
    add("p",groundedDisclosure);
    add("p",groundedDataNote,section,"meta");
    button("동의하고 검색어 확인","primary wide",actions.consent);
    button("취소","secondary wide",actions.decline);
  }else if(entry.phase==="offering"){
    status("AI가 검색을 제안하는 중이에요. 아직 검색하지 않았어요.");
    button("취소","secondary wide",actions.cancel);
  }else if(entry.phase==="offered"){
    section.setAttribute("data-grounded-offer","");
    add("p","보낼 검색어",section,"meta");
    add("strong",entry.query,section,"web-query");
    add("p","선택한 구 전체에서 검색해요. 정확한 동네 반경 검색은 아니에요.",section,"meta");
    add("p",entry.semantic?"승인하면 웹 검색을 한 번 하고, 서울시 자료와 일치한 후보가 있으면 AI가 한 번 더 비교해요. ‘응’이나 ‘찾아줘’라고 답해도 돼요.":
      "웹 검색 후 서울시 자료와 일치한 행사만 AI로 비교할까요? ‘응 찾아줘’라고 답해도 돼요.");
    button("응, 찾아줘","primary wide",actions.confirm);
    button("취소","secondary wide",actions.cancel);
  }else if(entry.phase==="running"){
    add("strong",entry.query,section,"web-query");
    status("공개 검색 → 서울시 자료 대조 → AI 비교를 진행하고 있어요…");
    button("취소","secondary wide",actions.cancel);
  }else if(entry.phase==="cancelled"){
    status("취소했어요. 이 검색의 결과는 표시하지 않아요.");
  }else if(entry.phase==="failed"){
    status(Object.hasOwn(groundedErrors,entry.error)?groundedErrors[entry.error]:groundedErrors.unavailable);
  }else if(entry.phase==="done"){
    const result=entry.result;
    section.classList.add("grounded-results");
    const card=(row,ranked)=>{
      const item=add("article","",section,"discover-web-source web-official");
      item.setAttribute("data-event",row.id);
      const facts=add("div","",item,"grounded-facts");
      if(ranked)add("small",result.verified.length>1?"AI 추천 "+row.rank+"순위":"AI 추천",facts,"grounded-rank");
      add("strong",row.title,facts,"web-event-title");
      const dates=add("div","",facts,"grounded-period");
      const period=add("p","",dates,"grounded-date");
      const includeYear=row.start.slice(0,4)!==result.asOf.slice(0,4)||
        row.end.slice(0,4)!==row.start.slice(0,4);
      const day=value=>{
        const text=add("time",groundedDisplayDay(value,includeYear),period);
        text.setAttribute("datetime",value);
        text.setAttribute("aria-label",groundedDisplayDay(value,true));
      };
      day(row.start);
      if(row.start!==row.end){add("span"," – ",period);day(row.end);}
      add("small",row.price,dates,"grounded-price");
      const place=add("div","",facts,"grounded-place");
      add("p",row.venue,place,"grounded-venue");
      add("p",row.district+" · "+row.kind,place,"grounded-location");
      if(ranked)add("p",row.reasonText,item,"web-reason");
      const buttons=add("div","",item,"web-event-actions");
      if(!expired){
        button("상세·지도 보기","secondary",()=>actions.open(row,false),buttons);
        button("일정에 담기","primary",()=>actions.open(row,true),buttons);
      }
      const footer=add("div","",item,"web-event-footer");
      add("small",ranked?"웹 검색과 서울시 자료 일치":"웹 일치·AI 추천 아님",footer);
      link("서울시 원문 ↗",row.sourceUrl,footer,row.title+" 서울시 원문 보기");
    };
    for(const row of result.verified)card(row,true);
    if(result.independent.length){
      add("strong","서울시 자료에서 따로 찾은 행사",section,"web-tool-heading");
      for(const row of result.independent)card(row,false);
    }
    if(result.leads.length){
      const box=add("details","");
      add("summary","미확인 웹 단서 "+result.leads.length+"개",box);
      for(const url of result.leads){
        const row=add("article","",box,"discover-web-source");
        add("small",new URL(url).hostname,row,"web-source-host");
        link("원문 보기 ↗",url,row,"미확인 웹 단서 열기").className="web-original-link";
      }
    }
    add("p",result.asOf+" 서울시 자료 기준. 당일 운영, 잔여석, 평점, 후기, 인기는 확인하지 않았어요. 담거나 저장하려면 카드 버튼을 눌러 주세요.",section,"meta");
    add("p",expired?"확인 시간이 지났거나 연결 상태가 바뀌었어요. 다시 물어봐 주세요.":"",section,"meta grounded-note").setAttribute("role","status");
  }
  container.append(section);
}

// ---- /v1/assistant cards. One layout for every result kind: a kind only maps
// its own validated fields to numbered rows. Nothing here sends or saves. ----
// notes: [label, text] above the rows. foot: plain text and source links below.
const turnViews=Object.freeze({places:result=>({
  rows:result.items.map(row=>({item:row,number:row.n,title:row.name,tag:row.categoryLabel,place:row.address||"등록된 주소 없음",
    source:row.sourceLabel+" · "+row.id,url:row.sourceUrl,actions:[]})),
  notes:[...(result.relaxed&&result.items.length?[["","‘"+result.keyword+"’에 맞는 곳은 찾지 못했어요. 아래는 그 말을 빼고 찾은 다른 후보예요."]]:[]),
    ...(result.explanation?[["AI 설명",result.explanation]]:[])],
  states:[],links:[],foot:result.more?"이 밖에도 더 있어요":"",
  source:result.items.some(row=>row.source==="OpenStreetMap")?{label:"© OpenStreetMap contributors",url:"https://www.openstreetmap.org/copyright"}:null
}),events:result=>({
  rows:result.verified.map(row=>({item:row,number:row.rank,title:row.title,start:row.start,end:row.end,tag:row.price,place:row.venue,
    detail:row.district+" · "+row.kind,reason:row.reasonText,source:result.official.source,url:row.sourceUrl,
    actions:[["상세·지도 보기","secondary",false],["일정에 담기","primary",true]]})),
  notes:[],states:[{ok:"",empty:"서울시 자료: 맞는 행사 없음",unavailable:"서울시 자료: 확인하지 못함"}[result.official.status],
  {not_needed:"",ok:"",not_allowed:"웹: 찾지 않음",empty:"웹: 쓸 만한 링크 없음",limited:"웹: 한도로 찾지 못함",unavailable:"웹: 확인하지 못함"}[result.web.status]],
  links:result.web.items,
  foot:result.official.status==="ok"?result.asOf+" 기준 · 전체 "+result.official.total+"개 중 "+result.verified.length+"개":"",
  source:{label:result.official.source+" ↗",url:result.official.sourceUrl}
})});
function renderTurnCard(container,card,{expired=false,live,actions}){
  const section=document.createElement("section");
  section.className="discover-course-preview discover-web-search discover-grounded web-event-results";
  const add=(tag,text,parent=section,className="")=>{
    const node=document.createElement(tag);node.textContent=text;if(className)node.className=className;parent.append(node);return node;
  };
  const button=(text,className,action,parent=section)=>{
    const node=add("button",text,parent,className);node.type="button";
    node.onclick=event=>{if(live()&&node.isConnected)return action(event);};return node;
  };
  const link=(text,url,parent,label,className="")=>{
    const node=add("a",text,parent,className);node.href=url;node.target="_blank";node.rel="noopener noreferrer";
    node.referrerPolicy="no-referrer";node.setAttribute("aria-label",label);
  };
  container.append(section);
  if(card.phase!=="done"){
    section.setAttribute("aria-label","검색 확인");
    if(card.phase==="confirm"){
      section.setAttribute("data-grounded-offer","");
      add("strong",card.label,section,"web-query");
      button(card.once?"이번 한 번 웹에서도 찾기":"찾아보기","primary wide",actions.confirm);
      button("안 할래요","secondary wide",actions.cancel);
    }else add("p",card.text||"이 확인은 끝났어요.").setAttribute("role","status");
    return;
  }
  const view=turnViews[card.result.kind](card.result);
  section.classList.add("grounded-results");section.setAttribute("aria-label","검색 결과");
  for(const [label,text] of view.notes){
    const note=add("p","",section,"turn-note");
    if(label)add("small",label,note);
    add("span",text,note);
  }
  for(const row of view.rows){
    const item=add("article","",section,"discover-web-source web-official");item.setAttribute("data-item",row.item.id);
    const facts=add("div","",item,"grounded-facts");
    add("small",String(row.number),facts,"grounded-rank").setAttribute("aria-label",row.number+"번");
    add("strong",row.title,facts,"web-event-title");
    if(row.start||row.tag){
      const line=add("div","",facts,"grounded-period");
      if(row.start){
        const period=add("p","",line,"grounded-date"),year=row.start.slice(0,4)!==card.result.asOf.slice(0,4)||row.end.slice(0,4)!==row.start.slice(0,4);
        const day=value=>{
          const node=add("time",groundedDisplayDay(value,year),period);
          node.setAttribute("datetime",value);node.setAttribute("aria-label",groundedDisplayDay(value,true));
        };
        day(row.start);if(row.end!==row.start){add("span"," – ",period);day(row.end);}
      }
      if(row.tag)add("small",row.tag,line,"grounded-price");
    }
    const place=add("div","",facts,"grounded-place");
    add("p",row.place,place,"grounded-venue");if(row.detail)add("p",row.detail,place,"grounded-location");
    if(row.reason)add("p",row.reason,item,"web-reason");
    if(!expired&&row.actions.length){
      const buttons=add("div","",item,"web-event-actions");
      for(const [text,style,plan] of row.actions)button(text,style,()=>actions.open(row.item,plan),buttons);
    }
    const foot=add("div","",item,"web-event-footer");
    add("small",row.source,foot);if(row.url)link("원문 ↗",row.url,foot,row.title+" 원문 보기");
  }
  const states=view.states.filter(Boolean);
  if(states.length)add("p",states.join(" · "),section,"meta turn-sources");
  if(view.links.length){
    const box=add("div","",section,"web-links-only");
    add("strong","웹 링크 · 내용은 확인하지 않았어요",box,"web-tool-heading");
    for(const row of view.links){
      const item=add("article","",box,"discover-web-source");
      if(row.title)add("strong",row.title,item);
      add("small",row.host,item,"web-source-host");link("원문 ↗",row.url,item,(row.title||row.host)+" 원문 보기","web-original-link");
    }
  }
  if(view.foot||view.source){
    const foot=add("p",view.foot+(view.foot&&view.source?" · ":""),section,"meta turn-origin");
    if(view.source)link(view.source.label,view.source.url,foot,view.source.label+" 출처 보기");
  }
  add("p",expired?"확인 시간이 지났어요. 다시 물어봐 주세요.":"",section,"meta grounded-note").setAttribute("role","status");
}
// The server's own notice, whole, on one screen. Each purpose has its own box,
// none is ticked for the user, and one button saves them together.
function renderTurnConsent(container,consent,open,draft,actions){
  container.replaceChildren();
  const {state,notice,purposes}=consent,listed=["choose","paused","saving"].includes(state)||open&&["on","off"].includes(state);
  container.hidden=!listed&&state!=="error";
  if(container.hidden)return;
  const box=document.createElement("section");box.className="workers-chat-consent turn-consent";container.append(box);
  const add=(tag,text,parent=box,className="")=>{
    const node=document.createElement(tag);node.textContent=text;if(className)node.className=className;parent.append(node);return node;
  };
  const button=(text,className,action,parent)=>{
    const node=add("button",text,parent,className);node.type="button";node.disabled=state==="saving";
    node.onclick=event=>{if(node.isConnected)return action(event);};return node;
  };
  if(state==="error"){
    add("p",consent.text).setAttribute("role","status");button("다시 확인","secondary",actions.retry,box);return;
  }
  const first=state==="choose",title=add("strong",first?"AI를 어떻게 쓸지 골라 주세요":"AI 설정");
  title.id="turn-consent-title";box.setAttribute("aria-labelledby",title.id);
  const row=document.createElement("div");
  let save=null;
  const sync=()=>{save.disabled=state==="saving"||first&&notice.purposes.some(item=>item.required&&!draft[item.id]);};
  for(const item of notice.purposes){
    const label=add("label","",box,"turn-purpose"),input=add("input","",label),text=add("span","",label);
    input.type="checkbox";input.id="turn-purpose-"+item.id;input.disabled=state==="saving";
    input.checked=Object.hasOwn(draft,item.id)?draft[item.id]:!first&&purposes[item.id].granted;
    input.onchange=()=>{draft[item.id]=input.checked===true;sync();};
    add("b",item.title+(item.required?" (AI 대화에 필요)":" (선택)"),text);
    add("span",item.purpose,text);
    add("small",item.data+(item.recipient?" → "+item.recipient:"")+(item.overseas?" · 해외 처리":""),text);
  }
  add("p","언제든 AI 설정에서 체크를 풀고 저장하면 꺼져요.",box,"meta");
  if(consent.note||state==="paused")
    add("p",consent.note||"지난번 중지를 확인하지 못해 이 기기에서 AI를 멈춰 뒀어요. 지금 선택을 저장해 주세요.",box,"turn-consent-note").setAttribute("role","status");
  box.append(row);
  button(first?"나중에":"닫기","secondary",first?actions.later:actions.close,row);
  save=button(state==="saving"?"저장 중…":first?"선택한 대로 시작":"변경 저장","primary",actions.save,row);sync();
}
