export const INVITE_HISTORY = "invite-history";

// Keep the currently issued token in duo_spaces for compatibility. Older unexpired
// tokens are kept as hashes. The recipient never sees hashes or expiry records.
const previous = `SELECT 1 FROM duo_items i WHERE i.space=s.id AND i.kind='${INVITE_HISTORY}' AND i.id=?1`;
export const validInvite = `((s.invite=?1 AND s.deadline>?2) OR EXISTS(${previous} AND i.updated>?2))`;
export const pendingInvite = `s.closed IS NULL AND (SELECT count(*) FROM duo_members WHERE space=s.id)=1`;
export const sameInviteGroup = `((EXISTS(SELECT 1 FROM duo_social_people WHERE person=?3)) =
  (EXISTS(SELECT 1 FROM duo_members m JOIN duo_social_people p ON p.person=m.person WHERE m.space=s.id AND m.seat=1)))`;
export const emptyDraft = `s.closed IS NULL AND s.invite IS NOT NULL
  AND (SELECT count(*) FROM duo_members WHERE space=s.id)=1
  AND NOT EXISTS(SELECT 1 FROM duo_items WHERE space=s.id AND kind<>'${INVITE_HISTORY}')`;

export async function inspectInvite(db:D1Database, codeHash:string, now:number, person:string) {
  const row = await db.prepare(`SELECT s.id AS space, p.nickname, COALESCE(profile.avatar,'') AS avatar,
    m.person AS inviter, ${validInvite} AS valid, (${pendingInvite}) AS pending,
    ${sameInviteGroup} AS compatible
    FROM duo_spaces s JOIN duo_members m ON m.space=s.id AND m.seat=1
    JOIN duo_people p ON p.id=m.person LEFT JOIN duo_social_people profile ON profile.person=p.id
    WHERE s.invite=?1 OR EXISTS(${previous})`).bind(codeHash,now,person)
      .first<{space:string;nickname:string;avatar:string;inviter:string;valid:number;pending:number;compatible:number}>();
  if(!row || !row.pending)return {reason:"unavailable"} as const;
  if(row.inviter===person)return {reason:"own_invite"} as const;
  if(!row.valid)return {reason:"expired"} as const;
  if(!row.compatible)return {reason:"wrong_account"} as const;
  return {row};
}

export async function receivingDraft(db:D1Database, person:string) {
  return db.prepare(`SELECT m.space, (m.seat=1 AND ${emptyDraft}) AS empty
    FROM duo_members m JOIN duo_spaces s ON s.id=m.space WHERE m.active_person=?`)
    .bind(person).first<{space:string;empty:number}>();
}
