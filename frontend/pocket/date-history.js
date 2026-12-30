// Only the matching same-document return belongs to this modal. Keep ownership
// until the asynchronous back completes, even after the dialog is removed.
let dateReturn = null;
function beginDateHistory(kind = "assistant") {
  if (dateReturn) return false;
  const original = history.state;
  const key = crypto.randomUUID();
  try {
    history.replaceState({...original,dateOrderBase:key},"");
    history.pushState({...original,dateOrderHelp:key},"");
    dateReturn = {key,kind,original,url:location.href,waiting:false};
    return true;
  } catch {
    if (history.state?.dateOrderBase===key) history.replaceState(original,"");
    return false;
  }
}
function finishDateHistory(kind = "assistant") {
  const entry = dateReturn;
  if (!entry || entry.kind!==kind || entry.waiting) return;
  if (history.state?.dateOrderHelp!==entry.key || location.href!==entry.url) {
    dateReturn=null;
    return;
  }
  entry.waiting=true;
  // Keep the marker until popstate so a second click cannot race the traversal.
  history.back();
}
function consumeDateReturn(event) {
  const entry=dateReturn;
  dateReturn=null;
  const owned=Boolean(entry && location.href===entry.url &&
    event.state?.dateOrderBase===entry.key && history.state?.dateOrderBase===entry.key);
  if (owned) history.replaceState(entry.original,"");
  else if (history.state?.dateOrderHelp || history.state?.dateOrderBase) {
    // Forward into an expired marker cannot reopen a private conversation.
    const {dateOrderHelp,dateOrderBase,...rest}=history.state;
    history.replaceState(rest,"");
  }
  if (entry?.kind==="details") returnFromDateDetails();
  else if(entry?.kind==="discoverMap") n.closeDiscoverCourseMap?.();
  else n.closeDateAssistant?.();
  return owned;
}
