// Only these reviewed public identifiers can resolve a local photograph.
// Exact, independently verified OSM aliases are listed explicitly; no name or area matching.
const placePhotoFiles = new Map([
  ["seoul-museum-of-craft-art",["anguk-craft-museum.webp","culture","서울공예박물관"]],
  ["osm-w237615585",["anguk-craft-museum.webp","culture","서울공예박물관"]],
  ["mmca-seoul",["anguk-mmca-exterior.webp","culture","국립현대미술관 서울","국립현대미술관 서울관"]],
  ["osm-w421742876",["anguk-mmca-exterior.webp","culture","국립현대미술관 서울관"]],
  ["seoul-forest",["seongsu-seoul-forest.webp","walk","서울숲"]],
  ["gyeongui-line-forest-yeonnam",["yeonnam-gyeongui-forest.webp","walk","경의선숲길 연남동 구간"]],
  ["seoul-park-5e402eac1739",["gangseo-botanic-skywalk.webp","walk","서울식물원"]],
  ["osm-w357948956",["hakrim-dabang.webp","cafe","학림다방"]],
  ["osm-n4459966889",["imun-seolnongtang.webp","food","이문설농탕"]],
]);
function ea(place) {
  if (!place || place.custom || place.source === "KAKAO" || place.source === "manual") return undefined;
  const entry = placePhotoFiles.get(place.id);
  if (!entry) return undefined;
  const [file,group,...names] = entry;
  if (place.group !== group || !names.includes(place.name)) return undefined;
  return Ge.find(photo => photo.file === file);
}
function placeThumbnail(place, extra = "", informative = false) {
  const photo = ea(place);
  const group = place?.group;
  const icon = Object.hasOwn(Wa,group) ? group : "pin";
  return '<span class="place-thumb '+O(extra)+'"><span class="place-thumb-icon" aria-hidden="true">'+S(icon,23)+'</span>'+
    (photo ? '<img data-place-photo loading="lazy" decoding="async" src="./photos/'+O(photo.file)+'" alt="'+
      O(informative ? photo.caption : "")+'">' : '')+'</span>';
}
function placePhotoDetail(place) {
  const photo = ea(place);
  if (!photo) return "";
  return '<figure class="place-photo-detail">'+placeThumbnail(place,"place-photo-large",true)+
    '<figcaption>'+h(photo.caption)+' · '+h(photo.credit)+' · '+T(photo.sourceUrl,"원본 사진")+
    ' · '+T(photo.licenseUrl,photo.license)+'<br>'+h(photo.changes)+'</figcaption></figure>';
}
function placePhotoEvent(event) {
  const image=event.target;
  if (!image?.matches?.("img[data-place-photo]")) return;
  if (event.type === "load" && image.naturalWidth > 0) image.classList.add("loaded");
  else if (event.type === "error") image.remove();
}
function bindPlacePhotos() {
  document.addEventListener("load",placePhotoEvent,true);
  document.addEventListener("error",placePhotoEvent,true);
}
