// Direct discovery is independent of the ephemeral assistant conversation.
// Local navigation only on entry; provider/search requests start after user choice.
function discoverRootPage() {
  const draft=pairReady()?storedDateDraft():null;
  personalPage("둘러보기",
    '<form id="discover-root-search" role="search">'+
    '<label class="visually-hidden" for="discover-root-query">장소 검색</label>'+
    '<input id="discover-root-query" type="search" autocomplete="off" maxlength="85" placeholder="동네, 장소, 업종 검색">'+
    '<button type="submit" class="primary" aria-label="장소 검색">'+S("search",22)+'</button></form>'+
    '<div class="discover-root-list">'+
      personalRow("explore","지도에서 장소 찾기","맛집 · 카페 · 놀거리","pin")+
      personalRow("movies","영화","요즘 상영 중인 영화","experience")+
      personalRow("events","공연·행사","전시, 공연, 축제","culture")+'</div>'+
    '<div class="discover-root-saved">'+personalRow("saved","저장한 장소","","bookmark")+'</div>'+
    (draft?'<div class="discover-draft-card">'+personalRow("dateReviewDraft","작성 중인 데이트"+
      (draft.body.stops.length?" · "+draft.body.stops.length+"곳":""),"일정 확인하기 · 아직 공유 전","calendar")+'</div>':""),"",true);
  k("#discover-root-search").onsubmit=event=>{
    event.preventDefault();
    gt("",k("#discover-root-query").value.trim());
  };
  const map=Ue.querySelector('[data-act="explore"]');
  if(map)map.onclick=event=>{event.stopPropagation();resetExplorer();H("explore");};
}
