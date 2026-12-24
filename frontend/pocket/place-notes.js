function placeNoteKey() { return 'danduri:place-notes:' + (coupleState?.space ? coupleState.space.id + ':' + coupleState.space.seat : 'device'); }
function placeNote(id) {
  try { return JSON.parse(localStorage.getItem(placeNoteKey()) || '{}')[id] || {}; } catch { return {}; }
}
function openPlaceNote(id) {
  const place = U(id); if (!place) return;
  const note = placeNote(id);
  E('내 장소 기록', '<h3>' + h(he(place)) + '</h3><p class="meta">이 기기에 보관하는 나만의 기록이에요.</p>' +
    '<form id="place-note-form"><label class="field">메모<textarea name="memo" aria-label="장소 메모" maxlength="500">' + h(note.memo || '') + '</textarea></label>' +
    '<label class="field">나만의 분류<input name="collection" maxlength="24" placeholder="예) 기념일, 비 오는 날" value="' + O(note.collection || '') + '"></label>' +
    '<label class="choice"><input type="checkbox" name="visited"' + (note.visited ? ' checked' : '') + '> 다녀온 장소</label>' +
    '<button type="submit" class="primary wide">기록 저장</button><button id="place-note-delete" type="button" class="textlink wide">내 기록 지우기</button><p role="status"></p></form>', 'placeNote');
  const form = k('#place-note-form');
  const write = remove => {
    try {
      const notes = JSON.parse(localStorage.getItem(placeNoteKey()) || '{}');
      if (remove) delete notes[id];
      else notes[id] = {memo:form.elements.memo.value, collection:form.elements.collection.value.trim(), visited:form.elements.visited.checked};
      localStorage.setItem(placeNoteKey(),JSON.stringify(notes)); ze(place); N(remove ? '내 장소 기록을 지웠어요.' : '내 장소 기록을 저장했어요.');
    } catch { form.querySelector('[role=status]').textContent = '저장 공간을 확인해 주세요. 입력한 내용은 그대로 있어요.'; }
  };
  form.onsubmit = event => { event.preventDefault(); write(false); };
  k('#place-note-delete').onclick = () => write(true);
}
