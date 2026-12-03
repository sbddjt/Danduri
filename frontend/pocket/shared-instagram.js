function sharedItems(kind) {
  return (coupleState?.space?.items || []).filter((item) => item.kind === kind);
}
function sharedPlaces() {
  const posts = sharedPostsSpace === coupleState?.space?.id ? sharedPosts || [] : [];
  const places = [
    ...posts.flatMap((post) => post.places).filter((place) => place.source !== "manual"),
    ...sharedItems("heart").map((item) => item.body.place),
  ];
  return [...new Map(places.map((place) => [place.id, place])).values()];
}
let postRefresh = null;
let postsLoadedAt = 0;
async function refreshSharedPosts(force = false) {
  const space = coupleState?.space;
  if (space?.people?.length !== 2) return;
  if (postRefresh?.space === space.id) {
    if (!force) return postRefresh.promise;
    await postRefresh.promise;
    if (coupleState?.space?.id !== space.id) return;
  }
  if (!force && sharedPostsSpace === space.id && Date.now() - postsLoadedAt < 15_000) return;
  const request = ++sharedPostsRequest;
  const promise = coupleRequest({ action: "listInstagramPosts" }).catch(() => null);
  postRefresh = { space: space.id, promise };
  const result = await promise;
  if (postRefresh?.promise === promise) postRefresh = null;
  if (request !== sharedPostsRequest || coupleState?.space?.id !== space.id) return;
  if (sharedPostsSpace !== space.id) sharedPosts = null;
  sharedPostsSpace = space.id;
  sharedPostsError = !result?.ok;
  postsLoadedAt = Date.now();
  if (result?.ok) sharedPosts = result.posts;
  const list = k("#shared-posts-list");
  if (list) list.innerHTML = sharedPostsPage();
  updateSharedShelf();
}
function sharedPostsPage() {
  if (coupleState?.space?.people?.length !== 2) return "";
  const posts = sharedPostsSpace === coupleState.space.id ? sharedPosts : null;
  const status = sharedPostsSpace === coupleState.space.id && sharedPostsError
    ? '<p role="status" class="personal-empty">게시물을 다시 불러와 주세요.</p>' +
      u("refreshSharedPosts", "다시 시도", "textlink")
    : "";
  return (
    status +
    (posts?.length
      ? posts
          .map((post) =>
            personalRow(
              "openSharedPost",
              post.places.map((place) => place.name).join(" · ") || instagramLabel(post.url),
              post.places.length ? post.places.length + "곳 연결" : "장소를 나중에 추가할 수 있어요",
              "ig",
              post.url,
            ),
          )
          .join("")
      : '<p class="personal-empty">' +
        (posts ? "함께 담은 게시물이 없어요." : status ? "" :
          navigator.onLine ? "게시물을 불러오는 중이에요…" : "연결되면 함께 담은 게시물을 볼 수 있어요.") +
        "</p>")
  );
}
function instagramLabel(url) {
  return url.includes("/reel/") ? "인스타 릴스" : "인스타 게시물";
}
function instagramUrl(value) {
  const match = Ma(value).match(/^https:\/\/www\.instagram\.com\/(p|reels?)\/([A-Za-z0-9_-]{5,32})\/$/);
  return match ? "https://www.instagram.com/" + (match[1] === "p" ? "p" : "reel") + "/" + match[2] + "/" : "";
}
function openSharedPost(url) {
  if (sharedPostsSpace !== coupleState?.space?.id) return;
  const post = sharedPosts?.find((entry) => entry.url === url);
  if (!post) return;
  const places = post.places
    .map((place) =>
      place.source === "manual"
        ? "<p><strong>" +
          h(place.name) +
          "</strong><br>" +
          h(place.address) +
          " · 직접 확인</p>" +
          T("https://map.naver.com/p/search/" + encodeURIComponent(place.address), "지도에서 보기")
        : personalRow("couplePlace", place.name, place.address, place.group, place.id),
    )
    .join("");
  E(
    instagramLabel(url),
    u("sharedPosts", "게시물 목록으로", "textlink") +
      T(url, "원본 게시물 열기") +
      places +
      u("resumeSharedPost", "장소 추가·다시 분석", "primary wide", "search", url),
    "sharedPost",
  );
}
function resumeSharedPost(url) {
  me("", { url, raw: url, sharedPost: true });
  const evidence = k("#import-evidence");
  if (evidence) evidence.open = true;
}
async function saveSharedPost(entry, { placeIds = [], manual } = {}) {
  const url = instagramUrl(entry.url);
  if (!url) return false;
  if (!coupleState) await refreshCouple();
  if (!coupleState) {
    N("공동 공간에 연결하지 못했어요.");
    return false;
  }
  if (!coupleState.signed) {
    openCoupleLogin();
    return false;
  }
  if (coupleState.space?.people?.length !== 2) {
    openCouplePartner();
    return false;
  }
  const result = await coupleRequest({ action: "saveInstagramPost", url, placeIds, manual });
  if (!result?.ok) {
    N("게시물을 함께 담지 못했어요. 다시 시도해 주세요.");
    return false;
  }
  await refreshSharedPosts(true);
  return true;
}
function openManualPostPlace(hint) {
  const draft = { ...Ye() };
  if (!instagramUrl(draft.url)) return;
  E(
    "지도에서 확인한 장소 추가",
    '<form id="manual-post-place">' +
      '<label class="field">장소 이름<input name="name" required minlength="2" maxlength="100" value="' +
      O(hint.slice(0, 100)) +
      '"></label>' +
      '<label class="field">확인한 주소<input name="address" required minlength="4" maxlength="180"></label>' +
      '<button class="primary wide" type="submit">공동 저장</button></form>' +
      u("manualPostBack", "게시물로 돌아가기", "textlink"),
    "manualPostPlace",
  );
  k('[data-act="manualPostBack"]').onclick = () => me("", draft);
  k("#manual-post-place").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      const manual = { name: form.elements.name.value, address: form.elements.address.value };
      if ((await saveSharedPost(draft, { manual })) && form.isConnected) {
        openSharedPost(instagramUrl(draft.url));
      }
    } finally {
      button.disabled = false;
    }
  };
}
