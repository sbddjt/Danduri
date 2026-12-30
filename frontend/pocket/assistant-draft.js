// Standalone, side-effect-free foundation for contextual date assistant.
// The caller must supply candidates from the independently verified public
// catalog or current server search, never from a model response or private pins.
function createDraftAssistantSession(scope, epoch, draft, verifiedCandidates, canonicalize) {
  if(typeof scope!=="string"||!scope||!Number.isSafeInteger(epoch)||epoch<0||
     !draft||!Array.isArray(draft.body?.stops)||draft.body.stops.length>10||typeof canonicalize!=="function")return null;
  const copy=value=>JSON.parse(JSON.stringify(value));
  let signature,original;
  try {
    signature=JSON.stringify(draft);
    if(!signature||signature.length>32768)return null;
    original=JSON.parse(signature);
  } catch {return null;}
  const stops=original.body.stops;
  if(stops.some(s=>!s||typeof s.id!=="string"||!s.id)||new Set(stops.map(s=>s.id)).size!==stops.length)return null;
  const allowed=new Map(), groups=new Set(["food","cafe","culture","exhibition","experience","walk","shop","popup","other"]);
  const publicId=id=>typeof id==="string"&&(/^(?:osm-[nwr]\d{1,16}|semas-[A-Za-z0-9]{1,30})$/.test(id));
  const safePlace=p=>Boolean(p&&publicId(p.id)&&p.source!=="KAKAO"&&p.source!=="manual"&&!p.custom);
  for(const p of Array.isArray(verifiedCandidates)?verifiedCandidates.slice(0,24):[]){
    if(!safePlace(p))continue;
    // Resolve and compare independently, never trust names/coordinates supplied
    // by an assistant. The resolver returns the canonical date payload.
    let candidate;
    try {candidate=canonicalize(p.id);} catch {continue;}
    if(!safePlace(candidate)||candidate.id!==p.id||
      (candidate.id.startsWith("semas-")?candidate.source!=="SEMAS":candidate.source!=="OSM"&&candidate.sourceLabel!=="OpenStreetMap")||
      p.name!==candidate.name||p.group!==candidate.group||p.lat!==candidate.lat||p.lng!==candidate.lng||
      typeof candidate.name!=="string"||!candidate.name.trim()||candidate.name.length>45||
      !Number.isFinite(candidate.lat)||!Number.isFinite(candidate.lng)||
      candidate.lat<37.4||candidate.lat>37.75||candidate.lng<126.7||candidate.lng>127.25)continue;
    const {id,name,group,lat,lng,area}=candidate;
    if(!groups.has(group)||typeof area!=="string"||!/^[a-z0-9-]{1,32}$/.test(area))continue;
    const row={id,name,group,lat,lng,area};
    if(typeof candidate.address==="string")row.address=candidate.address.slice(0,240);
    allowed.set(id,Object.freeze(row));
  }
  // This is the bounded context for the trusted backend. Backend must resolve
  // public IDs against its catalog; do not send local account, draft ID, notes,
  // title, private names, photos, coordinates, or the signature to the model.
  const context=Object.freeze({
    stops:Object.freeze(stops.map((s,index)=>Object.freeze({
      slot:index+1, category:groups.has(s.group)?s.group:"other",
      ...(allowed.has(s.id)?{publicId:s.id}:{})
    }))),
    publicCandidateIds:Object.freeze([...allowed.keys()])
  });
  let alive=true;
  const proposals=new WeakSet();
  const invalidate=()=>{alive=false;};
  function current(currentScope,currentEpoch,currentDraft){
    if(!alive)return false;
    try {
      if(currentScope===scope&&currentEpoch===epoch&&currentDraft&&JSON.stringify(currentDraft)===signature)return true;
    }catch{}
    // Even if a previous account/draft is restored, this session is expired.
    invalidate();return false;
  }
  function evaluate(action){
    if(!action||typeof action!=="object"||Array.isArray(action))return null;
    const kind=action.type,keys=Object.keys(action).sort().join(",");
    const slot=action.slot,at=slot-1;
    if(!Number.isInteger(slot)||slot<1)return null;
    if(kind==="replace"&&keys!=="candidateId,slot,type"||
       kind==="insert"&&keys!=="candidateId,slot,type"||
       kind==="move"&&keys!=="slot,to,type"||
       !["replace","insert","move"].includes(kind))return null;
    const next=copy(original),rows=next.body.stops;
    let preview;
    if(kind==="move"){
      if(at>=rows.length||!Number.isInteger(action.to)||action.to<1||action.to>rows.length||slot===action.to)return null;
      const [place]=rows.splice(at,1);rows.splice(action.to-1,0,place);
      preview={type:kind,from:slot,to:action.to,name:place.name||"장소"};
    }else{
      const candidate=allowed.get(action.candidateId);
      if(!candidate||rows.some(p=>p.id===candidate.id))return null;
      if(kind==="replace"){
        if(at>=rows.length)return null;
        const old=rows[at];
        // Keep the visit duration, but never transfer the old venue's price,
        // private notes, photos, provider attributes or identity to the new one.
        const minutes=Number.isInteger(old.minutes)&&old.minutes>=1&&old.minutes<=720?old.minutes:45;
        rows[at]={...candidate,minutes,cost:-1};
        preview={type:kind,slot,before:old.name||"장소",after:candidate.name,costReset:true};
      }else{
        if(at>rows.length||rows.length>=10)return null;
        rows.splice(at,0,{...candidate,minutes:45,cost:-1});
        preview={type:kind,slot,after:candidate.name};
      }
    }
    return {next,preview};
  }
  function propose(action,currentScope,currentEpoch,currentDraft){
    if(!current(currentScope,currentEpoch,currentDraft))return null;
    const result=evaluate(action);
    if(!result)return null;
    // Local UI can show only this narrow, factual preview. It has no draft writer.
    const proposal=Object.freeze({action:Object.freeze(copy(action)),preview:Object.freeze(result.preview)});
    proposals.add(proposal);
    return proposal;
  }
  function confirm(proposal,currentScope,currentEpoch,currentDraft){
    if(!current(currentScope,currentEpoch,currentDraft)||!proposal||!proposals.has(proposal))return null;
    const result=evaluate(proposal.action);
    if(!result)return null;
    invalidate(); // Single accepted edit per snapshot, including all sibling proposals.
    return result.next; // Caller applies to local draft only after user presses Apply.
  }
  return Object.freeze({context,propose,confirm,invalidate,isCurrent:current});
}
