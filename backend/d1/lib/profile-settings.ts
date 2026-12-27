type Account = {id: string; nickname: string};
type Member = {space: string; seat: number; closed: number | null};
type Body = Record<string, unknown>;
const themes = ["rose", "sky", "sage", "sand", "lilac", "gray"];
const counts = ["days", "plus", "duration"];
const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const day = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^(19|20)\d\d-\d\d-\d\d$/.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().startsWith(value);
};
const reply = (body: Body, status = 200) =>
  Response.json(body, { status, headers: {"Cache-Control": "private, no-store"} });
const failure = (error: string, status = 400) => reply({error}, status);
const conflict = () => reply({conflict: true, error: "다른 기기에서 먼저 변경했어요. 다시 열어 주세요."}, 409);
const connected = "(SELECT count(*) FROM duo_members WHERE space=? AND active_person IS NOT NULL)=2";

export async function profileSettingsAvailable(db: D1Database) {
  return await db.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' " +
    "AND name IN ('duo_profile_settings','duo_profile_media')").first<number>("count") === 2;
}

export async function readProfileSettings(db: D1Database, account: Account, member: Member | null) {
  if (!await profileSettingsAvailable(db)) return undefined;
  const [own, media, other] = await Promise.all([
    db.prepare("SELECT body,revision FROM duo_profile_settings WHERE person=?")
      .bind(account.id).first<{body: string; revision: number}>(),
    db.prepare("SELECT kind,revision,length(image)>0 AS present FROM duo_profile_media WHERE " +
      "(kind IN ('avatar','background') AND scope=?) OR (kind='representative' AND scope=? AND " + connected + ")")
      .bind(account.id, member?.space || "", member?.space || "").all<{kind: string; revision: number; present: number}>(),
    member && db.prepare(
      "SELECT t.body,p.revision,length(p.image)>0 AS present FROM duo_members m " +
      "LEFT JOIN duo_profile_settings t ON t.person=m.person " +
      "LEFT JOIN duo_profile_media p ON p.scope=m.person AND p.kind='avatar' " +
      "WHERE m.space=? AND m.active_person IS NOT NULL AND m.person<>? AND " + connected)
      .bind(member.space, account.id, member.space).first<{body: string | null; revision: number | null; present: number}>(),
  ]);
  const partner = other?.body ? JSON.parse(other.body) : {};
  const preferences = own ? JSON.parse(own.body) : {};
  delete preferences.save;
  return {
    own: preferences,
    revision: own?.revision || 0,
    media: Object.fromEntries(media.results.map(({kind, revision, present}) => [kind, {revision, present: Boolean(present)}])),
    partner: { birthday: partner.birthday || "", status: partner.status || "",
      ...(other?.revision ? {avatar: {revision: other.revision, present: Boolean(other.present)}} : {}) },
  };
}

export async function changeProfileSettings(
  db: D1Database, account: Account, member: Member | null, value: Body, validImage: (value: unknown) => boolean,
) {
  if (!await profileSettingsAvailable(db)) return failure("프로필 설정을 사용할 수 없어요.", 404);
  if (value.action === "profileSettings") {
    const current = await db.prepare("SELECT body,revision FROM duo_profile_settings WHERE person=?")
      .bind(account.id).first<{body: string; revision: number}>();
    const revision = current?.revision || 0;
    if (revision !== value.revision) return conflict();
    const body = current ? JSON.parse(current.body) : {};
    const updates: D1PreparedStatement[] = [];
    if (value.section === "identity") {
      const nickname = clean(value.nickname, 20);
      const birthday = value.birthday;
      if (!nickname || (birthday !== "" && (!day(birthday) || birthday > new Date(Date.now() + 32400000).toISOString().slice(0, 10))))
        return failure("이름과 생일을 확인해 주세요.");
      Object.assign(body, {birthday, status: clean(value.status, 80)});
      updates.push(db.prepare("UPDATE duo_people SET nickname=? WHERE id=? AND EXISTS " +
        "(SELECT 1 FROM duo_profile_settings WHERE person=? AND revision=? AND json_extract(body,'$.save')=?)")
        .bind(nickname, account.id, account.id, revision + 1, body.save = crypto.randomUUID()));
    } else if (value.section === "appearance") {
      Object.assign(body, {
        theme: themes.includes(String(value.theme)) ? value.theme : "rose",
        count: counts.includes(String(value.count)) ? value.count : "days",
        anniversary: value.anniversary !== false,
        today: value.today !== false,
        next: value.next !== false,
      });
    } else if (value.section === "push") {
      body.pushNew = value.pushNew !== false;
      body.pushAccepted = value.pushAccepted !== false;
    } else if (value.section === "couple" || value.section === "featured") {
      if (!member || value.space !== member.space) return failure("커플 연결을 확인해 주세요.", 403);
      if (body.preferenceSpace !== member.space) {
        delete body.partnerNickname;
        delete body.featured;
      }
      if (value.section === "couple") body.partnerNickname = clean(value.partnerNickname, 20);
      else body.featured = clean(value.featured, 80);
      body.preferenceSpace = member.space;
    } else return failure("설정 항목을 확인해 주세요.");
    const serialized = JSON.stringify(body);
    const written = revision
      ? db.prepare("UPDATE duo_profile_settings SET body=?,revision=revision+1 WHERE person=? AND revision=?")
          .bind(serialized, account.id, revision)
      : db.prepare("INSERT OR IGNORE INTO duo_profile_settings(person,body,revision) VALUES(?,?,1)")
          .bind(account.id, serialized);
    const [result] = await db.batch([written, ...updates]);
    return result.meta.changes ? reply({ok: true}) : conflict();
  }
  const kind = value.kind;
  if (kind !== "avatar" && kind !== "background" && kind !== "representative") return failure("사진 종류를 확인해 주세요.");
  const shared = kind === "representative";
  if (shared && (!member || value.space !== member.space)) return failure("커플 연결을 확인해 주세요.", 403);
  const scope = shared ? member!.space : account.id;
  const allowed = shared ? connected + " AND EXISTS(SELECT 1 FROM duo_members WHERE space=? AND active_person=?)" : "1=1";
  const parameters = shared ? [scope, scope, account.id] : [];
  if (value.action === "readProfileMedia") {
    if (kind === "avatar" && value.partner === true) {
      if (!member || value.space !== member.space) return failure("커플 연결을 확인해 주세요.", 403);
      const partner = await db.prepare("SELECT p.image FROM duo_profile_media p JOIN duo_members m ON m.active_person=p.scope " +
        "WHERE p.kind='avatar' AND p.revision=? AND m.space=? AND m.active_person<>? AND " + connected +
        " AND EXISTS(SELECT 1 FROM duo_members WHERE space=? AND active_person=?)")
        .bind(value.revision, member.space, account.id, member.space, member.space, account.id).first<{image: string}>();
      return partner?.image ? reply(partner) : failure("사진을 찾을 수 없어요.", 404);
    }
    const row = await db.prepare("SELECT image FROM duo_profile_media WHERE kind=? AND scope=? AND revision=? AND " + allowed)
      .bind(kind, scope, value.revision, ...parameters).first<{image: string}>();
    return row?.image ? reply(row) : failure("사진을 찾을 수 없어요.", 404);
  }
  if (value.partner === true) return failure("내 프로필 사진만 바꿀 수 있어요.", 403);
  const image = value.photo;
  if (image !== "" && !validImage(image)) return failure("사진을 다시 선택해 주세요.");
  const revision = value.revision;
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0) return conflict();
  // Keep the revision after resetting so an older upload cannot restore the deleted image.
  const query = revision
    ? db.prepare("UPDATE duo_profile_media SET image=?,revision=revision+1 WHERE kind=? AND scope=? AND revision=? AND " + allowed)
        .bind(image, kind, scope, revision, ...parameters)
    : db.prepare("INSERT OR IGNORE INTO duo_profile_media(kind,scope,image,revision) SELECT ?,?,?,1 WHERE " + allowed)
        .bind(kind, scope, image, ...parameters);
  const result = await query.run();
  return result.meta.changes ? reply({ok: true}) : conflict();
}
