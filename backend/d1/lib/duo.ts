import {
  handleName,
  validPassword,
  newPassword,
  verifyPassword,
} from "./duo-login";
import { civicById } from "../mobile/catalog";
import { seoulPlace } from "./seoul-search";
import { emptyDraft, inspectInvite, pendingInvite, receivingDraft, sameInviteGroup, validInvite } from "../danduri-invitations";
import districts from "../mobile/seoul-areas.json";
import places from "../mobile/venues.json";
import parkRows from "../mobile/seoul-urban-parks.json";
import { changeProfileSettings, profileSettingsAvailable, readProfileSettings } from "./profile-settings";

type ParkRow = [string, string, string, number, number, string, string, string];
const urbanParks = new Map((parkRows as ParkRow[]).map(([number,name,categoryLabel,lat,lng,address,asOf,area]) => {
  const id = "kr-urban-park-" + number;
  return [id,{id,name,categoryLabel,lat,lng,address,asOf,area,group:"walk"}] as const;
}));

type Member = { space: string; seat: number; closed: number | null };
type Person = { id: string; nickname: string };
type StoredItem = {
  kind: string;
  id: string;
  body: string;
  revision: number;
  updated: number;
};
type Payload = Record<string, unknown>;
const json = (
  value: unknown,
  status = 200,
  headers: Record<string, string> = {},
) =>
  Response.json(value, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
const error = (message: string, status = 400) =>
  json({ error: message }, status);
const str = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const id = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9-]{2,80}$/i.test(value);
const dates = (s: unknown): s is string =>
  typeof s === "string" &&
  /^20\d\d-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s + "T12:00:00Z")) &&
  new Date(s + "T12:00:00Z").toISOString().startsWith(s);
const rank = (n: unknown, max: number) =>
  Number.isInteger(n) && Number(n) >= 0 && Number(n) <= max;
const random = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
const digest = async (s: string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
const catalog = new Map<string, (typeof places)[number]>(
  places.map((p) => [p.id, p]),
);
const TOKEN = /^[a-f\d]{48}$/;
const day = 86400000;
const authCookie = (v: string, seconds: number) =>
  "__Host-danduri-session=" +
  v +
  "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
  seconds;
function cookie(r: Request) {
  return (
    /(?:^|;\s*)__Host-danduri-session=([a-f0-9]{48})(?:;|$)/.exec(
      r.headers.get("cookie") || "",
    )?.[1] || ""
  );
}
async function current(db: D1Database, r: Request): Promise<Person | null> {
  const sess = cookie(r);
  if (sess) {
    const p = await db
      .prepare(
        "SELECT p.id,p.nickname FROM duo_sessions s JOIN duo_people p ON p.id=s.person WHERE s.token=? AND s.expires>?",
      )
      .bind(await digest(sess), Date.now())
      .first<Person>();
    if (p) return p;
  }
  return gatewayPerson(db, r);
}
async function gatewayPerson(db: D1Database, r: Request): Promise<Person | null> {
  const gateway = r.headers.get("oai-authenticated-user-id");
  if (!gateway) return null;
  const key = "g-" + (await digest(gateway));
  await db
    .prepare(
      "INSERT OR IGNORE INTO duo_people(id,nickname,created) VALUES(?,?,?)",
    )
    .bind(key, "나", Date.now())
    .run();
  return db
    .prepare("SELECT id,nickname FROM duo_people WHERE id=?")
    .bind(key)
    .first<Person>();
}
const active = (db: D1Database, person: string) =>
  db
    .prepare(
      "SELECT m.space,m.seat,s.closed FROM duo_members m JOIN duo_spaces s ON s.id=m.space WHERE m.active_person=? AND s.closed IS NULL",
    )
    .bind(person)
    .first<Member>();
async function rate(
  db: D1Database,
  key: string,
  limit: number,
  period: number,
) {
  const bucket = Math.floor(Date.now() / period) * period;
  const hit = await db
    .prepare(
      "INSERT INTO duo_rate(key,window,hits) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET window=excluded.window,hits=CASE WHEN duo_rate.window=excluded.window THEN duo_rate.hits+1 ELSE 1 END WHERE duo_rate.window<>excluded.window OR duo_rate.hits<? RETURNING hits",
    )
    .bind(key, bucket, limit)
    .first();
  return !!hit;
}
async function readState(db: D1Database, u: Person, arch: string | null) {
  const selected = arch
    ? await db
        .prepare(
          "SELECT m.space,m.seat,s.closed FROM duo_members m JOIN duo_spaces s ON s.id=m.space WHERE m.person=? AND m.space=? AND s.closed IS NOT NULL",
        )
        .bind(u.id, arch)
        .first<Member>()
    : await active(db, u.id);
  if (arch && !selected) return error("접근할 수 없는 보관함이에요.", 404);
  const personal = (
    await db
      .prepare(
        "SELECT place,body,updated FROM duo_private WHERE person=? ORDER BY updated DESC LIMIT 240",
      )
      .bind(u.id)
      .all<{ place: string; body: string; updated: number }>()
  ).results.map((r) => ({
    ...JSON.parse(r.body),
    id: r.place,
    updated: r.updated,
  }));
  const archives = (
    await db
      .prepare(
        "SELECT s.id,s.closed FROM duo_spaces s JOIN duo_members m ON m.space=s.id WHERE m.person=? AND s.closed IS NOT NULL ORDER BY s.closed DESC LIMIT 25",
      )
      .bind(u.id)
      .all()
  ).results;
  const profileSettings = await readProfileSettings(db, u, arch ? null : selected);
  if (!selected)
    return json({
      signed: true,
      nickname: u.nickname,
      provider: u.id.startsWith("g-") ? "chatgpt" : "key",
      personal,
      archives,
      space: null,
      profileSettings,
    });
  const [participants, items] = await Promise.all([
    db
      .prepare(
        "SELECT p.nickname,m.seat,COALESCE(profile.avatar,'') AS avatar FROM duo_members m JOIN duo_people p ON p.id=m.person LEFT JOIN duo_social_people profile ON profile.person=p.id WHERE m.space=? ORDER BY seat",
      )
      .bind(selected.space)
      .all(),
    db
      .prepare(
        "SELECT kind,id,body,revision,updated FROM duo_items WHERE space=? AND kind<>'invite-history' AND (? IS NULL OR kind<>'proposal') ORDER BY updated DESC",
      )
      .bind(selected.space, selected.closed)
      .all<StoredItem>(),
  ]);
  return json({
    signed: true,
    nickname: u.nickname,
    provider: u.id.startsWith("g-") ? "chatgpt" : "key",
    personal,
    archives,
    profileSettings,
    space: {
      id: selected.space,
      seat: selected.seat,
      closed: selected.closed,
      people: participants.results,
      planDeletion: true,
      dateExperience: true,
      placeProposals: selected.closed === null && participants.results.length === 2,
      profilePhotos: selected.closed === null && participants.results.length === 2,
      items: items.results.map((o) => ({ ...o, body: JSON.parse(o.body) })),
    },
  });
}
function placeInfo(value: unknown, verified?: Record<string, unknown>) {
  if (!value || typeof value !== "object") return null;
  const p = value as Payload;
  if (!id(p.id)) return null;
  const park = urbanParks.get(p.id);
  if (park) return park;
  if (verified?.id === p.id && verified.source === "SEMAS")
    return { id:p.id, name:str(verified.name,120), group:str(verified.group,24),
      area:str(verified.area,24), lat:Number(verified.lat), lng:Number(verified.lng),
      address:str(verified.address,240), source:"SEMAS" };
  const civic = civicById(p.id);
  if (civic)
    return {
      id: civic.id,
      name: civic.name,
      area: civic.area,
      group: civic.group,
      address: civic.address,
      lat: civic.lat,
      lng: civic.lng,
      sourceLabel: civic.sourceLabel,
      sourceUrl: civic.sourceUrl,
    };
  const mapped = seoulPlace(p.id);
  if (mapped)
    return {
      ...mapped,
      name:
        mapped.branch && !mapped.name.includes(mapped.branch)
          ? mapped.name + " " + mapped.branch
          : mapped.name,
    };
  const known = catalog.get(p.id);
  if (known)
    return {
      id: known.id,
      name: known.name,
      area: known.cluster,
      group: known.group,
      lat: known.lat,
      lng: known.lng,
    };
  if (
    !p.id.startsWith("pin-") ||
    !str(p.name, 45) ||
    !(
      Object.hasOwn(districts, String(p.area)) ||
      ["seongsu", "hongdae", "anguk"].includes(String(p.area))
    ) ||
    ![
      "shop",
      "cafe",
      "popup",
      "culture",
      "experience",
      "walk",
      "food",
      "other",
    ].includes(String(p.group)) ||
    !Number.isFinite(p.lat) ||
    !Number.isFinite(p.lng) ||
    Number(p.lat) < 37.413 ||
    Number(p.lat) > 37.715 ||
    Number(p.lng) < 126.764 ||
    Number(p.lng) > 127.184
  )
    return null;
  return {
    id: p.id,
    name: str(p.name, 45),
    area: String(p.area),
    group: String(p.group),
    lat: Number(p.lat),
    lng: Number(p.lng),
  };
}
const sourceUrl = (raw: unknown) => {
  if (!raw) return "";
  try {
    const u = new URL(String(raw));
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      /^(?:(?:www\.|m\.)?instagram\.com|map\.naver\.com|naver\.me|place\.map\.kakao\.com|map\.kakao\.com|kko\.to)$/.test(
        u.hostname,
      )
    )
      return u.origin + u.pathname.slice(0, 230);
  } catch {}
  return "";
};
const privateMapHosts = new Set([
  "map.naver.com", "m.map.naver.com", "m.place.naver.com", "pcmap.place.naver.com", "place.naver.com", "naver.me",
  "map.kakao.com", "m.map.kakao.com", "place.map.kakao.com", "kko.to", "kko.kakao.com",
]);
function privateSourceUrl(raw: unknown) {
  if (typeof raw !== "string" || raw.length > 4200) return "";
  try {
    const url = new URL(raw);
    if (!privateMapHosts.has(url.hostname)) return sourceUrl(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.pathname.length > 1500) return "";
    const query = new URLSearchParams();
    if (!["naver.me", "kko.to", "kko.kakao.com"].includes(url.hostname)) {
      for (const key of ["itemId", "q", "map_type"]) {
        const value = url.searchParams.get(key);
        if (value && value.length <= 130) query.set(key, value);
      }
      const id = url.searchParams.get("id");
      if (url.pathname === "/scheme/place" && /^\d{1,20}$/.test(id || "")) query.set("id", id!);
    } else if (url.pathname === "/") return "";
    const tail = query.toString();
    return url.origin + url.pathname + (tail ? "?" + tail : "");
  } catch {
    return "";
  }
}
function steps(raw: unknown, verifiedStops?: Map<string, Record<string, unknown>>) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 10) return null;
  const out = [];
  const seen = new Set();
  for (const row of raw) {
    const p = placeInfo(row, verifiedStops?.get(row?.id));
    if (
      !p ||
      seen.has(p.id) ||
      !rank(row.minutes, 720) ||
      !Number.isInteger(row.cost) ||
      row.cost < -1 ||
      row.cost > 1000000
    )
      return null;
    seen.add(p.id);
    out.push({ ...p, minutes: row.minutes, cost: row.cost });
  }
  return out;
}
const stillMember =
  "EXISTS(SELECT 1 FROM duo_members WHERE space=? AND active_person=?)";
function saveSql(
  db: D1Database,
  m: Member,
  u: Person,
  kind: string,
  key: string,
  body: unknown,
  revision: number,
) {
  if (!revision)
    return db
      .prepare(
        "INSERT OR IGNORE INTO duo_items(space,kind,id,body,revision,updated) SELECT ?,?,?,?,1,? WHERE " +
          stillMember +
          " AND (SELECT count(*) FROM duo_items WHERE space=?)<1000",
      )
      .bind(
        m.space,
        kind,
        key,
        JSON.stringify(body),
        Date.now(),
        m.space,
        u.id,
        m.space,
      );
  return db
    .prepare(
      "UPDATE duo_items SET body=?,revision=revision+1,updated=? WHERE space=? AND kind=? AND id=? AND revision=? AND " +
        stillMember,
    )
    .bind(
      JSON.stringify(body),
      Date.now(),
      m.space,
      kind,
      key,
      revision,
      m.space,
      u.id,
    );
}
const conflict = () =>
  json(
    { error: "다른 기기에서 먼저 변경했어요. 입력한 내용은 그대로예요. 최신 내용을 확인해 주세요.", conflict: true },
    409,
  );
function jpeg(s: unknown, maxBytes = 330000, maxSide = 2000): Uint8Array | null {
  if (
    typeof s !== "string" ||
    s.length > 4 * Math.ceil(maxBytes / 3) + 23 ||
    !s.startsWith("data:image/jpeg;base64,")
  )
    return null;
  try {
    const x = Uint8Array.from(atob(s.slice(23)), (c) => c.charCodeAt(0));
    if (
      x.length < 40 || x.length > maxBytes ||
      x[0] !== 255 ||
      x[1] !== 216 ||
      x.at(-2) !== 255 ||
      x.at(-1) !== 217
    )
      return null;
    for (let i = 2; i + 9 < x.length && x[i] === 255; ) {
      const code = x[i + 1],
        len = x[i + 2] * 256 + x[i + 3];
      if (len < 2 || i + 2 + len > x.length) return null;
      if ([192, 193, 194].includes(code)) {
        const h = x[i + 5] * 256 + x[i + 6],
          w = x[i + 7] * 256 + x[i + 8];
        return w > 0 && h > 0 && w <= maxSide && h <= maxSide ? x : null;
      }
      i += 2 + len;
    }
  } catch {}
  return null;
}
async function coupleProfilePhoto(db: D1Database, member: Member, user: Person, v: Payload) {
  const seat = v.seat;
  if (seat !== 1 && seat !== 2) return error("사진의 프로필을 확인해 주세요.");
  const people = await db.prepare("SELECT count(*) AS count FROM duo_members WHERE space=? AND active_person IS NOT NULL")
    .bind(member.space).first<number>("count");
  if (people !== 2) return error("커플 연결을 확인해 주세요.", 403);
  const part = "@profile:" + seat;
  const key = String(seat);
  if (v.action === "readProfilePhoto") {
    if (!rank(v.revision, 1e8) || !v.revision) return error("사진 버전을 확인해 주세요.");
    const raw = await db.prepare("SELECT p.payload FROM duo_photos p JOIN duo_items i ON i.space=p.space AND i.kind='profile-photo' " +
      "WHERE p.space=? AND p.part=? AND i.id=? AND i.revision=? AND " + stillMember)
      .bind(member.space, part, key, v.revision, member.space, user.id).first<ArrayBuffer | number[]>("payload");
    if (!raw) return error("사진을 찾을 수 없어요.", 404);
    const bytes = Array.isArray(raw) ? Uint8Array.from(raw) : new Uint8Array(raw);
    return json({ ok: true, image: "data:image/jpeg;base64," + btoa(String.fromCharCode(...bytes)) });
  }
  const revision = v.revision;
  if (typeof revision !== "number" || !rank(revision, 1e8)) return error("사진 버전을 확인해 주세요.");
  const reset = v.action === "resetProfilePhoto";
  if (reset && seat !== member.seat) return error("내 프로필 사진만 기본값으로 되돌릴 수 있어요.", 403);
  if (reset && !revision) return error("변경한 사진이 없어요.", 404);
  const photo = reset ? null : jpeg(v.photo, 49152, 384);
  if (!reset && !photo) return error("다른 사진을 골라 주세요.", 422);
  const editToken = crypto.randomUUID();
  const item = saveSql(db, member, user, "profile-photo", key,
    { seat, by: member.seat, hasPhoto: !reset, editToken }, revision);
  const applied = "EXISTS(SELECT 1 FROM duo_items WHERE space=? AND kind='profile-photo' AND id=? AND revision=? " +
    "AND json_extract(body,'$.editToken')=?)";
  const proof = [member.space, key, revision + 1, editToken];
  const blob = photo ? db.prepare("INSERT INTO duo_photos(space,part,payload) SELECT ?,?,? WHERE " + applied +
    " ON CONFLICT(space,part) DO UPDATE SET payload=excluded.payload")
    .bind(member.space, part, photo.buffer, ...proof)
    : db.prepare("DELETE FROM duo_photos WHERE space=? AND part=? AND " + applied).bind(member.space, part, ...proof);
  const result = await db.batch([item, blob]);
  return result[0].meta.changes ? json({ ok: true, revision: revision + 1 }) : conflict();
}
export async function serveDuo(r: Request, db: D1Database, verifiedPlace?: Record<string, unknown>,
  verifiedStops?: Map<string, Record<string, unknown>>) {
  try {
    const url = new URL(r.url);
    if (r.method === "GET") {
      if (url.searchParams.get("social") === "1")
        return json({ signed: !!r.headers.get("oai-authenticated-user-id") });
      const u = await current(db, r);
      if (url.searchParams.get("session") === "1") {
        if (!u) return json({signed:false});
        const member = await active(db, u.id);
        if (!member) return json({signed:true, connected:false, mutual:0, next:null});
        const summary = await db.prepare(`SELECT
          (SELECT count(*) FROM duo_members WHERE space=?1) AS people,
          (SELECT count(*) FROM (SELECT json_extract(body,'$.place.id') FROM duo_items
            WHERE space=?1 AND kind='heart' GROUP BY json_extract(body,'$.place.id')
            HAVING count(DISTINCT json_extract(body,'$.seat'))=2)) AS mutual,
          (SELECT min(json_extract(body,'$.date')) FROM duo_items WHERE space=?1 AND kind='plan'
            AND json_extract(body,'$.date')>=date('now','+9 hours')) AS next`)
          .bind(member.space).first<{people:number;mutual:number;next:string|null}>();
        return json({signed:true,connected:summary?.people === 2,mutual:summary?.mutual || 0,next:summary?.next || null});
      }
      if (!u)
        return url.searchParams.has("photo")
          ? error("로그인이 필요해요.", 401)
          : json({ signed: false });
      if (url.searchParams.has("photo")) {
        const s = url.searchParams.get("space") || "",
          requested = url.searchParams.get("photo") || "";
        let part = requested;
        if (requested.startsWith("@profile:")) return error("사진을 찾을 수 없어요.", 404);
        if (
          !url.searchParams.has("slot") &&
          /^[a-z0-9-]+~[12]$/i.test(requested)
        ) {
          const row = await db
            .prepare(
              "SELECT i.body FROM duo_items i JOIN duo_members m ON i.space=m.space WHERE m.person=? AND i.space=? AND i.kind='part' AND i.id=?",
            )
            .bind(u.id, s, requested)
            .first<string>("body");
          if (row) {
            const first = JSON.parse(row).album?.[0];
            if (typeof first === "string") part = first;
          }
        }
        const file = await db
          .prepare(
            "SELECT p.payload FROM duo_photos p JOIN duo_members m ON p.space=m.space WHERE m.person=? AND p.space=? AND p.part=?",
          )
          .bind(u.id, s, part)
          .first<ArrayBuffer | number[]>("payload");
        return file
          ? new Response(Array.isArray(file) ? Uint8Array.from(file) : file, {
              headers: {
                "Content-Type": "image/jpeg",
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
              },
            })
          : error("사진을 찾을 수 없어요.", 404);
      }
      return readState(db, u, url.searchParams.get("archive"));
    }
    if (r.method !== "POST") return error("사용할 수 없는 요청이에요.", 405);
    const o = r.headers.get("origin");
    if (
      (o && new URL(r.url).origin !== o) ||
      r.headers.get("sec-fetch-site") === "cross-site"
    )
      return error("단둘이에서 다시 열어 주세요.", 403);
    if (!r.headers.get("content-type")?.includes("application/json"))
      return error("JSON 요청이 필요해요.", 415);
    if (Number(r.headers.get("content-length") || 0) > 1320000)
      return error("첨부 용량이 커요.", 413);
    const raw = await r.text();
    if (raw.length > 1320000) return error("첨부 용량이 커요.", 413);
    let v: Payload;
    try {
      v = JSON.parse(raw);
    } catch {
      return error("요청을 읽을 수 없어요.");
    }
    if (!v || typeof v !== "object" || Array.isArray(v))
      return error("입력을 확인해 주세요.");
    const act = v.action;
    // Device-only, one-use browser grants use a disjoint key domain in the session table.
    // A grant key cannot authenticate as a session cookie.
    if (act === "socialIssue" || act === "socialExchange") {
      if (o !== url.origin) return error("단둘이에서 다시 시도해 주세요.", 403);
      const issue = act === "socialIssue";
      if (issue && (typeof v.challenge !== "string" || !/^[a-f0-9]{64}$/.test(v.challenge)))
        return error("앱에서 로그인을 다시 시작해 주세요.");
      if (!issue && (typeof v.code !== "string" || !TOKEN.test(v.code) ||
                     typeof v.verifier !== "string" || !TOKEN.test(v.verifier)))
        return error("앱에서 로그인을 다시 시작해 주세요.");
      const bucket = await digest(r.headers.get("cf-connecting-ip") || "shared");
      if (!(await rate(db, "handoff-" + bucket, 50, 600000)))
        return error("잠시 뒤 다시 시도해 주세요.", 429);
      const now = Date.now();
      if (issue) {
        const person = await gatewayPerson(db, r);
        if (!person) return error("ChatGPT 로그인이 필요해요.", 401);
        const code = random();
        const grant = await digest("device-grant:" + v.challenge + ":" + code);
        await db.batch([
          db.prepare("DELETE FROM duo_sessions WHERE expires<?").bind(now),
          db.prepare("INSERT INTO duo_sessions(token,person,expires) VALUES(?,?,?)")
            .bind(grant, person.id, now + 120000),
        ]);
        return json({ code });
      }
      const challenge = await digest(v.verifier as string);
      const grant = await digest("device-grant:" + challenge + ":" + v.code);
      const token = random();
      const [created] = await db.batch([
        db.prepare("INSERT INTO duo_sessions(token,person,expires) SELECT ?,person,? FROM duo_sessions WHERE token=? AND expires>?")
          .bind(await digest(token), now + 30 * day, grant, now),
        db.prepare("DELETE FROM duo_sessions WHERE token=?").bind(grant),
      ]);
      if (created.meta.changes !== 1) return error("로그인 시간이 지났어요. 앱에서 다시 시도해 주세요.", 401);
      return json({ ok: true }, 200, { "Set-Cookie": authCookie(token, 30 * 86400) });
    }
    if (act === "signup" || act === "login" || act === "passwordLogin") {
      const ip = r.headers.get("cf-connecting-ip") || "shared";
      if (!(await rate(db, "entry-" + (await digest(ip)), 40, 3600000)))
        return error("잠시 뒤 다시 시도해 주세요.", 429);
      const create = act === "signup",
        nick = str(v.nickname, 20),
        secret = create
          ? random()
          : str(v.key, 64).toLowerCase().replace(/[ -]/g, "");
      const withPassword =
        create && (v.username !== undefined || v.password !== undefined);
      const username = handleName(v.username);
      if (
        (withPassword || act === "passwordLogin") &&
        (!username || !validPassword(v.password))
      )
        return error(
          "아이디는 영문·숫자 4~32자, 비밀번호는 15~128자로 입력해 주세요.",
        );
      if (act !== "passwordLogin" && (!TOKEN.test(secret) || (create && !nick)))
        return error(
          create ? "닉네임을 입력해 주세요." : "복구 키를 확인해 주세요.",
        );
      const hashed = await digest(secret);
      let person: string | null;
      if (act === "passwordLogin") {
        if (
          !(await rate(
            db,
            "login-" + (await digest(username + "|" + ip)),
            12,
            900000,
          ))
        )
          return error("잠시 뒤 다시 시도해 주세요.", 429);
        const row = await db
          .prepare(
            "SELECT person,salt,verifier FROM duo_logins WHERE username=?",
          )
          .bind(username)
          .first<{ person: string; salt: string; verifier: string }>();
        if (!(await verifyPassword(v.password as string, row)))
          return error("아이디와 비밀번호를 확인해 주세요.", 401);
        person = row!.person;
      } else {
        person = create
          ? "d-" + crypto.randomUUID()
          : await db
              .prepare("SELECT id FROM duo_people WHERE recovery=?")
              .bind(hashed)
              .first<string>("id");
      }
      if (!person) return error("로그인 정보를 확인해 주세요.", 401);
      const token = random(),
        now = Date.now();
      const batch = [
        db.prepare("DELETE FROM duo_sessions WHERE expires<?").bind(now),
      ];
      if (create)
        batch.push(
          db
            .prepare(
              "INSERT INTO duo_people(id,nickname,recovery,created) VALUES(?,?,?,?)",
            )
            .bind(person, nick, hashed, now),
        );
      if (withPassword) {
        const pw = await newPassword(v.password as string);
        batch.push(
          db
            .prepare(
              "INSERT INTO duo_logins(person,username,salt,verifier) VALUES(?,?,?,?)",
            )
            .bind(person, username, pw.salt, pw.verifier),
        );
      }
      batch.push(
        db
          .prepare(
            "INSERT INTO duo_sessions(token,person,expires) VALUES(?,?,?)",
          )
          .bind(await digest(token), person, now + 30 * day),
      );
      await db.batch(batch);
      return json(create ? { ok: true, key: secret } : { ok: true }, 200, {
        "Set-Cookie": authCookie(token, 30 * 86400),
      });
    }
    if (act === "logout") {
      const c = cookie(r);
      if (c)
        await db
          .prepare("DELETE FROM duo_sessions WHERE token=?")
          .bind(await digest(c))
          .run();
      return json({ ok: true }, 200, { "Set-Cookie": authCookie("", 0) });
    }
    const u = await current(db, r);
    if (!u) return error("둘만의 공간에는 로그인이 필요해요.", 401);
    if (!(await rate(db, "write-" + u.id, 150, 60000)))
      return error("잠시 뒤 다시 시도해 주세요.", 429);
    if (act === "setLogin") {
      const username = handleName(v.username);
      if (!username || !validPassword(v.password))
        return error("아이디 4~32자, 비밀번호 15~128자를 확인해 주세요.");
      const recovery = str(v.key, 64).toLowerCase().replace(/[ -]/g, "");
      if (
        !TOKEN.test(recovery) ||
        !(await db
          .prepare("SELECT 1 FROM duo_people WHERE id=? AND recovery=?")
          .bind(u.id, await digest(recovery))
          .first())
      )
        return error("이 계정의 복구 키를 확인해 주세요.", 403);
      const pw = await newPassword(v.password);
      await db.batch([
        db
          .prepare(
            "INSERT INTO duo_logins(person,username,salt,verifier) VALUES(?,?,?,?) ON CONFLICT(person) DO UPDATE SET username=excluded.username,salt=excluded.salt,verifier=excluded.verifier",
          )
          .bind(u.id, username, pw.salt, pw.verifier),
        db
          .prepare("DELETE FROM duo_sessions WHERE person=? AND token<>?")
          .bind(u.id, await digest(cookie(r))),
      ]);
      return json({ ok: true });
    }
    if (act === "nickname") {
      const nick = str(v.nickname, 20);
      if (!nick) return error("닉네임을 입력해 주세요.");
      await db
        .prepare("UPDATE duo_people SET nickname=? WHERE id=?")
        .bind(nick, u.id)
        .run();
      return json({ ok: true });
    }
    const member = await active(db, u.id);
    if (act === "profileSettings" || act === "readProfileMedia" || act === "setProfileMedia")
      return changeProfileSettings(db, u, member, v, (photo) => Boolean(jpeg(photo, 48_000, 768)));
    if (act === "deleteAccount") {
      if (v.confirm !== "계정 삭제" || member)
        return error("먼저 커플 연결을 해제하고 ‘계정 삭제’를 입력해 주세요.");
      const st = db
        .prepare(
          "DELETE FROM duo_people WHERE id=? AND NOT EXISTS(SELECT 1 FROM duo_members WHERE active_person=?)",
        )
        .bind(u.id, u.id);
      const result = await db.batch([
        st,
        db.prepare(
          "DELETE FROM duo_spaces WHERE NOT EXISTS(SELECT 1 FROM duo_members WHERE space=duo_spaces.id)",
        ),
      ]);
      return result[0].meta.changes
        ? json({ ok: true }, 200, { "Set-Cookie": authCookie("", 0) })
        : conflict();
    }
    if (act === "forgetArchive") {
      if (!id(v.space) || v.confirm !== "보관함 삭제")
        return error("삭제할 보관함을 확인해 주세요.");
      const result = await db.batch([
        db
          .prepare(
            "DELETE FROM duo_members WHERE space=? AND person=? AND active_person IS NULL AND EXISTS(SELECT 1 FROM duo_spaces WHERE id=? AND closed IS NOT NULL)",
          )
          .bind(v.space, u.id, v.space),
        db
          .prepare(
            "DELETE FROM duo_spaces WHERE id=? AND NOT EXISTS(SELECT 1 FROM duo_members WHERE space=?)",
          )
          .bind(v.space, v.space),
      ]);
      return result[0].meta.changes
        ? json({ ok: true })
        : error("보관함을 찾을 수 없어요.", 404);
    }
    if (act === "personal") {
      const p = placeInfo(v.place,verifiedPlace);
      if (!p) return error("저장할 장소를 확인해 주세요.");
      if (v.remove === true)
        await db
          .prepare("DELETE FROM duo_private WHERE person=? AND place=?")
          .bind(u.id, p.id)
          .run();
      else
        await db
          .prepare(
            "INSERT INTO duo_private(person,place,body,updated) VALUES(?,?,?,?) ON CONFLICT(person,place) DO UPDATE SET " +
            "body=json_set(excluded.body,'$.url',COALESCE(NULLIF(json_extract(excluded.body,'$.url'),''),json_extract(duo_private.body,'$.url'),'')," +
            "'$.note',COALESCE(json_extract(excluded.body,'$.note'),json_extract(duo_private.body,'$.note'),'')), " +
            "updated=excluded.updated",
          )
          .bind(
            u.id,
            p.id,
            JSON.stringify({
              place: p,
              note: typeof v.note === "string" ? str(v.note, 180) : undefined,
              url: privateSourceUrl(v.url),
            }),
            Date.now(),
          )
          .run();
      return json({ ok: true });
    }
    if (act === "invite") {
      const token = random(),
        hash = await digest(token),
        deadline = Date.now() + 2 * day;
      if (!member) {
        const key = crypto.randomUUID();
        await db.batch([
          db
            .prepare("INSERT INTO duo_spaces(id,invite,deadline) VALUES(?,?,?)")
            .bind(key, hash, deadline),
          db
            .prepare(
              "INSERT INTO duo_members(space,person,seat,active_person) VALUES(?,?,1,?)",
            )
            .bind(key, u.id, u.id),
        ]);
      } else {
        const now=Date.now();
        const [,,res] = await db.batch([
          db.prepare("DELETE FROM duo_items WHERE space=? AND kind='invite-history' AND updated<=?")
            .bind(member.space,now),
          db.prepare("INSERT OR IGNORE INTO duo_items(space,kind,id,body,revision,updated) " +
            "SELECT id,'invite-history',invite,'{}',1,deadline FROM duo_spaces s WHERE id=? AND invite IS NOT NULL AND deadline>? AND "+
            pendingInvite+" AND "+stillMember+" AND (SELECT count(*) FROM duo_items WHERE space=s.id AND kind='invite-history')<32")
            .bind(member.space,now,member.space,u.id),
          db.prepare("UPDATE duo_spaces AS s SET invite=?,deadline=? WHERE id=? AND "+pendingInvite+" AND "+
            stillMember+" AND (invite IS NULL OR deadline<=? OR EXISTS(SELECT 1 FROM duo_items i "+
            "WHERE i.space=s.id AND i.kind='invite-history' AND i.id=s.invite))")
            .bind(hash,deadline,member.space,member.space,u.id,now),
        ]);
        if (!res.meta.changes)
          return error("이미 연결됐거나 최근에 초대를 여러 번 만들었어요. 받은 링크를 사용해 주세요.", 409);
      }
      return json({ ok: true, token, deadline });
    }
    if (act === "join") {
      if (!TOKEN.test(String(v.token)))
        return error("초대 링크를 확인해 주세요.", 404);
      const hash = await digest(String(v.token)),
        now = Date.now();
      const target=await inspectInvite(db,hash,now,u.id);
      if(!target.row)return error(target.reason==="expired"?"초대가 만료됐어요. 새 링크를 받아 주세요.":
        target.reason==="own_invite"?"내가 만든 초대는 상대방에게 보내 주세요.":
        target.reason==="wrong_account"?"이 초대를 수락할 수 있는 로그인 계정을 확인해 주세요.":
        "이미 사용했거나 더 이상 사용할 수 없는 초대예요.",409);
      const draft=member?await receivingDraft(db,u.id):null;
      if(draft && !draft.empty)return error("이미 연결된 공간이나 기록이 있는 공간이 있어요.",409);
      if(draft && v.replaceDraft!==true)return error("내가 만든 빈 초대를 닫고 받은 초대를 수락할지 확인해 주세요.",409);
      const targetCheck="s.id=?4 AND "+validInvite+" AND "+pendingInvite+" AND "+sameInviteGroup;
      const statements=[];
      if(draft) statements.push(db.prepare("UPDATE duo_members SET active_person=NULL WHERE active_person=?3 AND space=?5 AND seat=1 "+
        "AND EXISTS(SELECT 1 FROM duo_spaces s WHERE s.id=?5 AND "+emptyDraft+") "+
        "AND EXISTS(SELECT 1 FROM duo_spaces s WHERE "+targetCheck+")")
        .bind(hash,now,u.id,target.row.space,draft.space));
      statements.push(
        db.prepare("INSERT OR IGNORE INTO duo_members(space,person,seat,active_person) "+
          "SELECT s.id,?3,2,?3 FROM duo_spaces s WHERE "+targetCheck+" AND NOT EXISTS(SELECT 1 FROM duo_members WHERE active_person=?3)")
          .bind(hash,now,u.id,target.row.space),
        db.prepare("INSERT OR IGNORE INTO duo_items(space,kind,id,body,revision,updated) "+
          "SELECT space,'connection','accepted',?,1,? FROM duo_members WHERE space=? AND active_person=? AND seat=2")
          .bind(JSON.stringify({seat:2}),now,target.row.space,u.id),
        db.prepare("UPDATE duo_spaces SET invite=NULL,deadline=0 WHERE id=? AND "+
          "EXISTS(SELECT 1 FROM duo_members WHERE space=duo_spaces.id AND active_person=? AND seat=2)")
          .bind(target.row.space,u.id),
        db.prepare("DELETE FROM duo_items WHERE space=? AND kind='invite-history' AND "+
          "EXISTS(SELECT 1 FROM duo_members WHERE space=? AND active_person=? AND seat=2)")
          .bind(target.row.space,target.row.space,u.id),
      );
      if(draft) statements.push(db.prepare("UPDATE duo_spaces SET closed=?,invite=NULL,deadline=0 WHERE id=? AND closed IS NULL "+
        "AND EXISTS(SELECT 1 FROM duo_members WHERE space=? AND active_person=? AND seat=2)")
        .bind(now,draft.space,target.row.space,u.id));
      const results=await db.batch(statements);
      return results[draft?1:0].meta.changes?json({ok:true}):error("초대 상태가 달라졌어요. 초대를 다시 확인해 주세요.",409);
    }
    if (!member || v.space !== member.space)
      return error("이 공간을 편집할 권한이 없어요.", 403);
    const m = member;
    if (act === "setProfilePhoto" || act === "resetProfilePhoto" || act === "readProfilePhoto")
      return await coupleProfilePhoto(db, m, u, v);
    if (act === "leave") {
      if (v.confirm !== "연결 해제")
        return error("‘연결 해제’를 입력해 주세요.");
      const res = await db.batch([
        db
          .prepare(
            "UPDATE duo_spaces SET closed=?,invite=NULL,deadline=0 WHERE id=? AND closed IS NULL AND " +
              stillMember,
          )
          .bind(Date.now(), m.space, m.space, u.id),
        db
          .prepare(
            "UPDATE duo_members SET active_person=NULL WHERE space=? AND EXISTS(SELECT 1 FROM duo_spaces WHERE id=? AND closed IS NOT NULL)",
          )
          .bind(m.space, m.space),
      ]);
      return res[0].meta.changes ? json({ ok: true }) : conflict();
    }
    const rev = Number(v.revision ?? 0);
    if (!rank(rev, 1e8)) return error("편집 버전을 확인해 주세요.");
    if (act === "sendProposal" || act === "respondProposal") {
      const paired = "EXISTS(SELECT 1 FROM duo_spaces s WHERE s.id=? AND s.closed IS NULL " +
        "AND (SELECT count(*) FROM duo_members WHERE space=s.id AND active_person IS NOT NULL)=2)";
      if (m.closed !== null || !(await db.prepare("SELECT 1 WHERE "+paired).bind(m.space).first()))
        return error("파트너와 연결해 주세요.",403);
      const now = Date.now();
      if (act === "sendProposal") {
        const sourceEvent = verifiedPlace?.source === "EVENT" ? verifiedPlace : null;
        const event = sourceEvent && dates(sourceEvent.start) && dates(sourceEvent.end) &&
          sourceEvent.end >= new Date(now+9*3600_000).toISOString().slice(0,10)
          ? {id:str(sourceEvent.id,20),title:str(sourceEvent.title,120),start:sourceEvent.start,end:sourceEvent.end,
            kind:str(sourceEvent.kind,24),image:str(sourceEvent.image,500)} : null;
        const area = sourceEvent && Object.entries(districts).find(([, entry]) => entry.name === sourceEvent.district)?.[0];
        const place = event && area ? placeInfo({
          id:"pin-event-"+event.id,name:str(sourceEvent?.venue,45),area,group:"culture",
          lat:sourceEvent?.lat,lng:sourceEvent?.lng,
        }) : placeInfo(v.place, verifiedPlace);
        if (!place) return error("장소를 확인해 주세요.");
        const key = await digest(place.id);
        const body = {place, from:m.seat, to:m.seat === 1 ? 2 : 1,
          message:str(v.message,180), status:"pending", created:now, ...(event ? {event} : {})};
        const inserted = await db.prepare("INSERT OR IGNORE INTO duo_items(space,kind,id,body,revision,updated) "+
          "SELECT ?,'proposal',?,?,1,? WHERE "+stillMember+" AND "+paired+
          " AND (SELECT count(*) FROM duo_items WHERE space=?)<1000")
          .bind(m.space,key,JSON.stringify(body),now,m.space,u.id,m.space,m.space).run();
        if (inserted.meta.changes) return json({ok:true,id:key});
        const existing = await db.prepare("SELECT 1 FROM duo_items WHERE space=? AND kind='proposal' AND id=? AND "+
          stillMember+" AND "+paired).bind(m.space,key,m.space,u.id,m.space).first();
        return existing ? json({ok:true,id:key,duplicate:true}) : conflict();
      }
      if (!id(v.id) || !["accepted","later","cancelled"].includes(v.status))
        return error("제안과 응답을 확인해 주세요.");
      const row = await db.prepare("SELECT body,revision FROM duo_items WHERE space=? AND kind='proposal' AND id=?")
        .bind(m.space,v.id).first<{body:string;revision:number}>();
      if (!row) return error("제안을 찾을 수 없어요.",404);
      const body = JSON.parse(row.body);
      if (m.seat !== (v.status === "cancelled" ? body.from : body.to))
        return error("이 제안에 응답할 수 없어요.",403);
      if (body.status === v.status) return json({ok:true,duplicate:true});
      if (row.revision !== rev || !(body.status === "pending" || (body.status === "later" && v.status === "accepted")))
        return conflict();
      const change = crypto.randomUUID();
      const accepted = v.status === "accepted";
      const update = db.prepare("UPDATE duo_items SET body=?,revision=revision+1,updated=? WHERE "+
        "space=? AND kind='proposal' AND id=? AND revision=? AND "+stillMember+" AND "+paired+
        (accepted ? " AND (SELECT count(*) FROM duo_items WHERE space=?) <= 998" : ""))
        .bind(JSON.stringify({...body,status:v.status,responded:now,change}),now,m.space,v.id,rev,
          m.space,u.id,m.space,...(accepted ? [m.space] : []));
      const writes = [update];
      if (accepted) for (const seat of [body.from,body.to]) {
        writes.push(db.prepare("INSERT OR IGNORE INTO duo_items(space,kind,id,body,revision,updated) "+
          "SELECT ?,'heart',?,?,1,? WHERE EXISTS(SELECT 1 FROM duo_items WHERE space=? AND kind='proposal' "+
          "AND id=? AND json_extract(body,'$.change')=?)")
          .bind(m.space,body.place.id+"~"+seat,JSON.stringify({place:body.place,seat,savedAt:now,proposal:v.id}),
            now,m.space,v.id,change));
      }
      const [updated] = await db.batch(writes);
      return updated.meta.changes ? json({ok:true}) : conflict();
    }
    if (act === "completePlan" || act === "planMemory") {
      if (!id(v.id) || !rev) return error("일정을 다시 확인해 주세요.");
      const plan = await db.prepare("SELECT body,revision FROM duo_items WHERE space=? AND kind='plan' AND id=?")
        .bind(m.space, v.id).first<{body:string;revision:number}>();
      if (!plan || plan.revision !== rev) return conflict();
      const value = JSON.parse(plan.body);
      if (act === "planMemory") {
        if (!value.completed) return error("방문 완료한 일정에서 추억을 남길 수 있어요.");
        const key = "trip-" + (await digest(v.id)).slice(0,40);
        await db.prepare("INSERT OR IGNORE INTO duo_items(space,kind,id,body,revision,updated) " +
          "SELECT ?,'diary',?,?,1,? WHERE EXISTS(SELECT 1 FROM duo_items WHERE space=? AND kind='plan' AND id=? AND revision=?) AND "+stillMember+
          " AND (SELECT count(*) FROM duo_items WHERE space=?)<1000")
          .bind(m.space,key,JSON.stringify({title:value.title,date:value.date,stops:value.stops,from:v.id}),Date.now(),
                m.space,v.id,rev,m.space,u.id,m.space).run();
        const written = await db.prepare("SELECT 1 FROM duo_items WHERE space=? AND kind='diary' AND id=? AND "+stillMember)
          .bind(m.space,key,m.space,u.id).first();
        return written ? json({ok:true,diary:key}) : conflict();
      }
      if (v.completed === true && value.date > new Date(Date.now()+9*3600_000).toISOString().slice(0,10))
        return error("데이트 날짜가 되면 방문 완료할 수 있어요.");
      value.completed = v.completed === true;
      value.editedBy=m.seat;
      const change = await saveSql(db,m,u,"plan",v.id,value,rev).run();
      return change.meta.changes ? json({ok:true}) : conflict();
    }
    if (act === "deletePlan") {
      if (!id(v.id) || !rev) return error("삭제할 일정을 다시 확인해 주세요.");
      const result = await db
        .prepare(
          "DELETE FROM duo_items WHERE space=? AND kind='plan' AND id=? AND revision=? AND " +
            stillMember,
        )
        .bind(m.space, v.id, rev, m.space, u.id)
        .run();
      return result.meta.changes ? json({ ok: true }) : conflict();
    }
    let kind = "",
      key = "",
      body: Payload = {};
    const addPhotos = new Map<string, Uint8Array>();
    let dropPhotos: string[] = [];
    if (act === "anniversaries") {
      if (!await profileSettingsAvailable(db)) return error("기념일 관리를 사용할 수 없어요.", 404);
      const people = await db.prepare("SELECT count(*) AS count FROM duo_members WHERE space=? AND active_person IS NOT NULL")
        .bind(m.space).first<number>("count");
      if (people !== 2) return error("파트너와 연결해 주세요.", 403);
      if (!Array.isArray(v.entries) || v.entries.length > 30) return error("기념일은 최대 30개까지 저장할 수 있어요.");
      const entries = [];
      const keys = new Set();
      for (const entry of v.entries) {
        const title = str(entry?.title, 40);
        if (!id(entry?.id) || !title || !dates(entry.date) || keys.has(entry.id))
          return error("기념일 이름과 날짜를 확인해 주세요.");
        keys.add(entry.id);
        entries.push({id: entry.id, title, date: entry.date, annual: entry.annual === true});
      }
      kind = "anniversaries";
      key = "custom";
      body = {entries};
    } else if (act === "relationship") {
      const since = v.since;
      if (since !== "" && (!dates(since) || since > new Date(Date.now()+9*3600_000).toISOString().slice(0,10)))
        return error("연애 시작일을 확인해 주세요.");
      if ((await db.prepare("SELECT count(*) AS count FROM duo_members WHERE space=? AND active_person IS NOT NULL")
        .bind(m.space).first<number>("count")) !== 2) return error("파트너와 연결해 주세요.",403);
      kind="relationship";
      key="settings";
      body={since};
    } else if (act === "heart") {
      const p = placeInfo(v.place,verifiedPlace);
      if (!p) return error("장소를 확인해 주세요.");
      key = p.id + "~" + m.seat;
      kind = "heart";
      if (v.remove === true) {
        const d = await db
          .prepare(
            "DELETE FROM duo_items WHERE space=? AND kind='heart' AND id=? AND revision=? AND " +
              stillMember,
          )
          .bind(m.space, key, rev, m.space, u.id)
          .run();
        return d.meta.changes ? json({ ok: true }) : conflict();
      }
      body = {
        place: p,
        seat: m.seat,
        note: str(v.note, 180),
        url: sourceUrl(v.url),
        visited: v.visited === true,
      };
      if (!rev) body.savedAt = Date.now();
      else {
        const original = await db.prepare("SELECT json_extract(body,'$.savedAt') AS saved FROM duo_items WHERE space=? AND kind='heart' AND id=?")
          .bind(m.space,key).first<number>("saved");
        if (original) body.savedAt=original;
      }
    } else if (act === "plan" || act === "diary") {
      const trustedStops = new Map(verifiedStops);
      let previousPlan: Payload | undefined;
      if (act === "plan" && rev && id(v.id)) {
        const previous = await db.prepare("SELECT body FROM duo_items WHERE space=? AND kind='plan' AND id=?")
          .bind(m.space, v.id).first<string>("body");
        if (previous) previousPlan = JSON.parse(previous);
        if (Array.isArray(previousPlan?.stops)) for (const stop of previousPlan.stops)
          if (stop?.source === "SEMAS" && !trustedStops.has(stop.id)) trustedStops.set(stop.id, stop);
      }
      const stops = steps(v.stops, trustedStops),
        title = str(v.title, 72);
      if (!stops || !title || !dates(v.date) || !id(v.id))
        return error("제목, 날짜와 장소를 확인해 주세요.");
      kind = act;
      key = v.id;
      body = { title, date: v.date, stops, from: id(v.from) ? v.from : "" };
      if (act === "plan") {
        const start = v.start === undefined ? previousPlan?.start : v.start;
        if (start !== undefined && (typeof start !== "string" ||
            (start !== "" && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(start))))
          return error("출발 시간을 확인해 주세요.");
        if (start) body.start = start;
        body.note = v.note === undefined ? str(previousPlan?.note, 500) : str(v.note, 500);
        body.completed = previousPlan?.completed === true;
        body.editedBy = m.seat;
      }
    } else if (act === "contribute") {
      if (
        !id(v.diary) ||
        !(await db
          .prepare(
            "SELECT 1 FROM duo_items WHERE space=? AND kind='diary' AND id=?",
          )
          .bind(m.space, v.diary)
          .first())
      )
        return error("공유 일기를 찾을 수 없어요.", 404);
      key = v.diary + "~" + m.seat;
      kind = "part";
      const old = await db
        .prepare(
          "SELECT body FROM duo_items WHERE space=? AND kind='part' AND id=?",
        )
        .bind(m.space, key)
        .first<string>("body");
      const saved = old ? JSON.parse(old) : {};
      const prior: string[] = Array.isArray(saved.album)
        ? saved.album
        : saved.photo
          ? [key]
          : [];
      let album = [...prior];
      if (v.album !== undefined) {
        if (!Array.isArray(v.album) || v.album.length > 3)
          return error("한 사람당 사진은 3장까지예요.", 400);
        album = [];
        for (const entry of v.album) {
          if (typeof entry !== "string") return error("사진을 확인해 주세요.");
          if (prior.includes(entry) && !album.includes(entry)) {
            album.push(entry);
            continue;
          }
          const pic = jpeg(entry);
          if (!pic)
            return error(
              "사진을 읽지 못했어요. JPEG 사진을 다시 골라 주세요.",
              413,
            );
          const photoKey = key + "~" + crypto.randomUUID();
          album.push(photoKey);
          addPhotos.set(photoKey, pic);
        }
      } else if (v.photo) {
        const pic = jpeg(v.photo);
        if (!pic)
          return error("사진은 변환한 JPEG 320KB 이하로 올려 주세요.", 413);
        const cover = prior[0] || key;
        if (!album.length) album = [cover];
        addPhotos.set(cover, pic);
      } else if (v.removePhoto === true) album = album.slice(1);
      dropPhotos = prior.filter((x) => !album.includes(x));
      body = {
        diary: v.diary,
        seat: m.seat,
        note: str(v.note, 1500),
        next: str(v.next, 120),
        mood: str(v.mood, 25),
        photo: album.length > 0,
        album,
        editToken: crypto.randomUUID(),
      };
      if (!body.note && !body.photo && !body.next && !body.mood)
        return error("한 줄이나 사진을 남겨 주세요.");
    } else if (act === "poll") {
      if (
        !id(v.id) ||
        !str(v.title, 70) ||
        !str(v.a, 35) ||
        !str(v.b, 35) ||
        v.a === v.b ||
        rev !== 0
      )
        return error("서로 다른 두 선택지를 입력해 주세요.");
      kind = "poll";
      key = v.id;
      body = { title: str(v.title, 70), a: str(v.a, 35), b: str(v.b, 35) };
    } else if (act === "vote") {
      if (
        !id(v.poll) ||
        !["a", "b"].includes(String(v.choice)) ||
        !(await db
          .prepare(
            "SELECT 1 FROM duo_items WHERE space=? AND kind='poll' AND id=?",
          )
          .bind(m.space, v.poll)
          .first())
      )
        return error("투표를 확인해 주세요.");
      kind = "vote";
      key = v.poll + "~" + m.seat;
      body = { poll: v.poll, seat: m.seat, choice: v.choice };
    } else return error("요청한 작업을 찾지 못했어요.");
    const write = saveSql(db, m, u, kind, key, body, rev);
    if (addPhotos.size || dropPhotos.length) {
      // A fresh edit token ties every blob to this successful compare-and-swap, even on concurrent retries.
      const applied =
        "EXISTS(SELECT 1 FROM duo_items WHERE space=? AND kind='part' AND id=? AND revision=? AND json_extract(body,'$.editToken')=?)";
      const proof = [m.space, key, rev + 1, body.editToken as string];
      const jobs = [write];
      for (const [photoId, bytes] of addPhotos) {
        jobs.push(
          db
            .prepare(
              "INSERT INTO duo_photos(space,part,payload) SELECT ?,?,? WHERE " +
                applied +
                " ON CONFLICT(space,part) DO UPDATE SET payload=excluded.payload",
            )
            .bind(m.space, photoId, bytes.buffer, ...proof),
        );
      }
      for (const photoId of dropPhotos)
        jobs.push(
          db
            .prepare(
              "DELETE FROM duo_photos WHERE space=? AND part=? AND " + applied,
            )
            .bind(m.space, photoId, ...proof),
        );
      const result = await db.batch(jobs);
      if (!result[0].meta.changes) return conflict();
    } else if (!(await write.run()).meta.changes) return conflict();
    return json({ ok: true, revision: rev + 1 });
  } catch (e) {
    if (String(e).includes("duo_logins.username"))
      return error("이미 사용 중인 아이디예요.", 409);
    if (String(e).includes("UNIQUE constraint")) return conflict();
    return error(
      "저장소에 연결하지 못했어요. 입력을 유지한 채 다시 시도해 주세요.",
      503,
    );
  }
}
