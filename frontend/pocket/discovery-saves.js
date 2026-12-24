const discoverySavesKey = 'danduri:discovery-saves:v1';
function saveDiscovery(kind, item, place) {
  const entry = {kind, id:String(item.id), title:String(item.title).slice(0,180),
    date:item.start || '', end:item.end || '', url:mapDiscoveryUrl(item.detail_url || item.url || '')};
  if (kind === 'event' && place && place.source !== 'KAKAO') entry.venue = couplePlacePayload(place);
  const old = readSearchList(discoverySavesKey).filter(p => !(p.kind === kind && p.id === entry.id));
  try { localStorage.setItem(discoverySavesKey,JSON.stringify([entry,...old].slice(0,100))); N('관심 목록에 저장했어요. 저장 탭에서 일정으로 이어갈 수 있어요.'); }
  catch { N('저장 공간을 확인해 주세요.'); }
}
function mapDiscoveryUrl(value) {
  try { const url=new URL(value); return ['https:','http:'].includes(url.protocol) && !url.username && !url.password ? url.href : ''; }
  catch { return ''; }
}
function openDiscoverySaves() {
  const entries=readSearchList(discoverySavesKey).filter(p => ['movie','event'].includes(p.kind) && typeof p.title==='string');
  E('관심 영화·행사', '<p class="meta">이 기기에 보관한 관심 목록이에요. 영화관이나 행사장을 골라 데이트 일정으로 이어가세요.</p>' +
    (entries.length ? entries.map((p,i) => '<article class="venue-result"><strong>' + h(p.title) + '</strong><p class="meta">' + h(p.kind==='movie'?'영화':'행사') + '</p>' +
      '<button type="button" class="primary" data-discovery-plan="' + i + '">데이트 일정 만들기</button>' +
      '<button type="button" class="textlink" data-discovery-remove="' + i + '">저장 취소</button></article>').join('') : '<p class="personal-empty">둘러보기에서 보고 싶은 영화와 행사를 담아 보세요.</p>'),'discoverySaves');
  F.querySelectorAll('[data-discovery-plan]').forEach(button => button.onclick = () => {
    const entry=entries[Number(button.dataset.discoveryPlan)];
    if (!pairReady()) return coupleState?.signed ? openCouplePartner() : openCoupleLogin();
    if (entry.kind === 'event' && entry.end && entry.end < seoulDay()) return N('이미 종료된 행사예요.');
    if (entry.kind === 'event' && entry.venue) return pickPlanForPlace(entry.venue, {...entry,start:entry.date});
    editCouplePlan(null,{title:entry.title.slice(0,72),date:entry.date && entry.date>fe()?entry.date:fe(),
      note:mapDiscoveryUrl(entry.url),placeHint:entry.kind==='movie'?'관람할 영화관을 검색해 골라 주세요.':'행사장을 검색해 골라 주세요.'});
  });
  F.querySelectorAll('[data-discovery-remove]').forEach(button => button.onclick = () => {
    try { localStorage.setItem(discoverySavesKey,JSON.stringify(entries.filter((_,i)=>i!==Number(button.dataset.discoveryRemove)))); openDiscoverySaves(); }
    catch { N('저장 목록을 수정하지 못했어요.'); }
  });
}
