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
