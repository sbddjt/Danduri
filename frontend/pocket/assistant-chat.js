// Provider text is always untrusted plain text, never passed to a DOM as HTML.
function createAssistantChatController({session,getCurrent,ask,applyDraft,onChange=()=>{}}) {
  let messages=[],pending=false,error="",offer=null,closed=false,expired=false,sequence=0,abort=null;
  const snapshot=()=>({messages:messages.map(m=>({...m})),pending,error,
    preview:offer?{...offer.preview}:null,closed,expired});
  const notify=()=>onChange(snapshot());
  const state=()=>getCurrent();
  function current(){
    const s=state();
    return Boolean(s&&session.isCurrent(s.scope,s.epoch,s.draft));
  }
  function close(){
    if(closed)return;
    closed=true;sequence++;abort?.abort();pending=false;offer=null;
    session.invalidate();notify();
  }
  function cancelPreview(){
    if(closed)return;
    offer=null;notify();
  }
  async function send(raw) {
    if(closed||pending||expired)return false;
    const message=typeof raw==="string"?raw.trim():"";
    if(!message||message.length>200)return false;
    if(!current()){expired=true;error="일정이 바뀌었어요. 도우미를 다시 열어 주세요.";notify();return false;}
    offer=null;error="";pending=true;
    const id=++sequence,history=messages.slice(-4).map(m=>({role:m.role,text:m.text.slice(0,240)}));
    messages=[...messages,{role:"user",text:message}].slice(-8);
    abort=new AbortController();notify();
    try {
      // Only these bounded, explicit user-submitted fields reach the trusted
      // transport. Never include local preview, private names, draft or DOM.
      const reply=await ask({message,history,context:session.context},abort.signal);
      if(closed||sequence!==id)return false;
      if(!current()){expired=true;error="일정이 바뀌었어요. 방금 답변은 적용하지 않았어요.";return false;}
      if(!reply||typeof reply.reply!=="string"||!reply.reply.trim()||reply.reply.length>400){
        error="지금은 답변을 받지 못했어요. 다시 시도해 주세요.";return false;
      }
      messages=[...messages,{role:"assistant",text:reply.reply.trim()}].slice(-8);
      if(reply.action!=null){
        const s=state();
        offer=session.propose(reply.action,s.scope,s.epoch,s.draft);
        if(!offer)error="안전하게 적용할 수 있는 변경이 아니에요. 조건을 다시 말해 주세요.";
      }
      return true;
    }catch{
      if(!closed&&sequence===id)error="지금은 답변을 받지 못했어요. 다시 시도해 주세요.";
      return false;
    }finally{
      if(!closed&&sequence===id){pending=false;abort=null;notify();}
    }
  }
  function confirm(){
    if(closed||pending||!offer)return false;
    const s=state(),next=s&&session.confirm(offer,s.scope,s.epoch,s.draft);
    offer=null;
    if(!next){expired=true;error="일정이 달라져서 적용하지 않았어요. 다시 확인해 주세요.";notify();return false;}
    try {
      // Contract: callback writes only the local draft synchronously, returns
      // true on success. It must not publish or save the shared plan.
      if(applyDraft(next)!==true)throw Error("write_failed");
      close();return true;
    }catch{
      expired=true;error="일정에 적용하지 못했어요. 기존 일정을 확인해 주세요.";notify();return false;
    }
  }
  return Object.freeze({snapshot,send,confirm,cancelPreview,close});
}
function renderAssistantChat(state,contextLabel="지금 보고 있는 일정",icon="") {
  const escape=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const preview=state.preview;
  let proposal="";
  if(preview){
    const description=preview.type==="replace"?escape(preview.before)+" → "+escape(preview.after):
      preview.type==="insert"?escape(preview.slot)+"번째에 "+escape(preview.after)+" 추가":
      escape(preview.name)+" · "+escape(preview.from)+"번째 → "+escape(preview.to)+"번째";
    proposal='<section class="assistant-offer"><strong>변경할 내용</strong><p>'+description+'</p>'+
      (preview.costReset?'<small>장소의 비용은 다시 확인해야 해요.</small>':"")+
      '<p class="meta">다른 일정은 그대로예요. 적용 후 직접 저장해 주세요.</p>'+
      '<div class="assistant-offer-actions"><button type="button" class="secondary" data-assistant="cancel">취소</button>'+
      '<button type="button" class="primary" data-assistant="apply">적용하기</button></div></section>';
  }
  return '<section class="assistant-sheet" aria-label="단둘이 순서 도우미">'+
    '<header class="assistant-heading"><div>'+icon+'<strong>단둘이 순서 도우미</strong></div>'+
    '<button type="button" data-assistant="close" class="secondary" aria-label="닫기">×</button></header>'+
    '<p class="assistant-context">'+escape(contextLabel)+'</p>'+
    '<div class="assistant-log" role="log" aria-live="polite" aria-busy="'+Boolean(state.pending)+'">'+
    state.messages.map(m=>'<p class="assistant-message '+(m.role==="user"?"user":"reply")+'">'+escape(m.text)+'</p>').join("")+
    (state.pending?'<p role="status" class="assistant-message reply">순서를 확인하고 있어요…</p>':"")+
    (state.error?'<p class="assistant-error" role="status">'+escape(state.error)+'</p>':"")+proposal+'</div>'+
    '<form class="assistant-composer"><label class="visually-hidden" for="assistant-input">순서 변경 요청</label>'+
    '<textarea id="assistant-input" name="message" rows="1" maxlength="200" placeholder="1번을 2번으로"'+((state.pending||state.expired)?" disabled":"")+'></textarea>'+
    '<button type="submit" class="primary" aria-label="보내기"'+((state.pending||state.expired)?" disabled":"")+'>↑</button></form></section>';
}
