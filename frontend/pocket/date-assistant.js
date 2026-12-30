// Offline grammar only. No model, network, catalog lookup or account permission fallback.
function localDateOrder({message,context:{stops}}) {
  const text = dateIntentText(message);
  const move = /^(10|[1-9])번(?:째)?[을를]?(10|[1-9])번(?:째)?(?:으로|로)(?:(?:옮겨|이동해)(?:줘요?|주세요|줄래요?)?)?$/.exec(text);
  const first = /^(카페|식당|맛집|밥집|음식점|산책|산책로)(?:을|를)?(?:먼저|부터|앞으로)(?:가고싶어|가고싶어요|가자|가요|가볼까|가면좋겠어|옮겨줘|해줘)?$/.exec(text);
  let slot, to, reason;
  if (move) {
    slot = Number(move[1]);
    to = Number(move[2]);
    reason = "말씀하신 순서로 옮기고 나머지 장소끼리의 순서는 유지해요.";
  } else if (first) {
    const category = dateCategory[first[1]];
    const matches = stops.filter(s => s.category === category);
    if (matches.length !== 1) return {reply:matches.length ?
      "해당 장소가 여러 곳이에요. 몇 번을 1번으로 옮길까요?" : "이 일정에는 해당 분류가 없어요. 장소 번호로 알려 주세요."};
    slot = matches[0].slot;
    to = 1;
    reason = first[1]+"부터 시작할 수 있게 이 장소를 맨 앞으로 옮겨요.";
  } else return {reply:"어느 장소를 어디로 옮길까요? ‘2번을 1번으로’처럼 알려 주세요."};
  if (Math.max(slot,to)>stops.length) return {reply:"1번부터 "+stops.length+"번 사이에서 골라 주세요."};
  if (slot===to) return {reply:"이미 그 순서예요. 다른 장소를 옮겨 볼까요?"};
  return {reply:reason,action:{type:"move",slot,to}};
}

function mountDateAssistant(form, scope, read, editable, write) {
  if (!window.HTMLDialogElement?.prototype.showModal || !coupleState?.signed) return;
  const account = venueSearchContext();
  const button = document.createElement("button");
  button.type = "button";
  button.className = "date-order-help";
  button.setAttribute("aria-label","장소 순서 도우미 열기");
  button.setAttribute("aria-haspopup","dialog");
  button.innerHTML = S("danduriAI",30);
  k("#couple-stops").after(button);
  const available = () => editable() && account===venueSearchContext() &&
    read().body.stops.length>=2 && !read().body.stops.some(transientDatePlace);
  button.onclick = () => {
    if (n.closeDateAssistant || dateReturn) return;
    if (!available()) {
      button.hidden = true;
      return N("일정이 달라졌어요. 다시 열어 주세요.");
    }
    const choices = publicDateChoices(read().body.stops);
    const session = createDraftAssistantSession(scope,account,read(),choices?.rows || [],id=>ga(id));
    if (!session) return N("이 일정에서는 순서 도우미를 사용할 수 없어요.");
    const dialog = document.createElement("dialog");
    dialog.className = "date-order-dialog";
    dialog.setAttribute("aria-label","장소 순서 도우미");
    document.body.append(dialog);
    const lifetime = new AbortController();
    const options = {signal:lifetime.signal};
    const current = () => dialog.open && available() ? {scope,epoch:account,draft:read()} : null;
    const transport = dateConversation(choices,session);
    const chat = createAssistantChatController({
      session,getCurrent:current,ask:transport.ask,
      applyDraft(next) {
        if (!current()) return false;
        write(next);
        return true;
      },
      onChange:render
    });
    const close = () => chat.close();
    const observer = new MutationObserver(()=>{if (!form.isConnected || !F.open) close();});
    observer.observe(F,{childList:true,subtree:true,attributes:true,attributeFilter:["open"]});
    n.closeDateAssistant = close;
    for (const event of ["input","change","submit"]) form.addEventListener(event,close,options);
    for (const event of ["pagehide","hashchange","storage"]) window.addEventListener(event,close,options);
    dialog.oncancel = event => {event.preventDefault();close();};
    dialog.onclose = close;
    dialog.onclick = event => {
      const action = event.target.closest("[data-assistant]")?.dataset.assistant;
      if (action==="close") close();
      if (action==="cancel") chat.cancelPreview();
      if (action==="apply") chat.confirm();
    };
    dialog.onsubmit = event => {
      event.preventDefault();
      const input = dialog.querySelector("textarea");
      if (!input.value.trim() || chat.snapshot().pending) return;
      const message = input.value;
      input.value = "";
      chat.send(message);
    };
    function render(state) {
      if (state.closed) {
        lifetime.abort();
        observer.disconnect();
        delete n.closeDateAssistant;
        dialog.close();
        dialog.remove();
        finishDateHistory();
        return;
      }
      const typed = dialog.querySelector("textarea")?.value || "";
      dialog.innerHTML = renderAssistantChat(state,transport.enabled()?"순서 변경은 기기에서 · 장소 추천은 AI로":"기기에서 순서만 바꿔요 · AI 연결 꺼짐",S("danduriAI",24));
      const log = dialog.querySelector(".assistant-log");
      const hint = document.createElement("p");
      hint.textContent = "‘카페 먼저’ 또는 ‘2번을 1번으로’처럼 말씀해 주세요. 개인정보는 적지 마세요.";
      if (transport.enabled()) hint.textContent = "‘카페 추가해 줘’, ‘2번을 식당으로 바꿔 줘’, ‘다른 곳’도 가능해요. 보내면 첫 공개 장소와 후보 ID, 순서·개수, 최근 요청 분류를 서버에 보내요. AI에는 첫 장소 ID와 원문을 보내지 않아요. 개인정보는 적지 마세요.";
      log.prepend(hint);
      const input = dialog.querySelector("textarea");
      input.value = typed;
      if (!state.pending) (dialog.querySelector("[data-assistant=apply]") || input).focus({preventScroll:true});
      log.scrollTop = log.scrollHeight;
    }
    render(chat.snapshot());
    dialog.showModal();
    const viewport = window.visualViewport;
    if (viewport) {
      const fit = () => {
        dialog.style.bottom = Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)+"px";
        dialog.style.setProperty("--order-height",Math.floor(viewport.height*0.94)+"px");
      };
      viewport.addEventListener("resize",fit,options);
      viewport.addEventListener("scroll",fit,options);
      fit();
    }
    beginDateHistory();
    transport.check(lifetime.signal,()=>current() && !chat.snapshot().messages.length && !dialog.querySelector("textarea").value).then(()=>{
      if (transport.enabled() && current() && !chat.snapshot().messages.length) render(chat.snapshot());
    });
  };
  return () => {button.hidden = !available();};
}
