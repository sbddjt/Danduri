import { profileSettingsAvailable } from "./lib/profile-settings";

const identifier = /^[a-f0-9-]{36}$/;
const leaseId = /^[a-f0-9-]{36}$/;
const base64url = /^[A-Za-z0-9_-]+$/;
type Input = Record<string, string>;
type Job = {device:string;event:string;platform:string;address:string;data:string;kind:string;subject:string;
  space:string;attempts:number;expires:number};
const reply = (body: unknown, status = 200) =>
  Response.json(body, {status, headers:{"Cache-Control":"private, no-store"}});

function webAddress(address: string) {
  try {
    const url = new URL(address);
    return url.protocol === "https:" && !url.port && !url.username && !url.password && !url.hash &&
      (url.hostname === "web.push.apple.com" || url.hostname.endsWith(".push.apple.com") ||
       url.hostname === "fcm.googleapis.com" || url.hostname === "updates.push.services.mozilla.com");
  } catch { return false; }
}

export async function pushSettings(db:D1Database, input:Input, person:string, session:string) {
  const now = Date.now();
  if (input.action === "pushDisable") {
    await db.batch([
      db.prepare("INSERT INTO duo_push_preferences VALUES(?,0) ON CONFLICT(person) DO UPDATE SET enabled=0").bind(person),
      db.prepare("DELETE FROM duo_push_devices WHERE person=?").bind(person),
    ]);
    return reply({ok:true});
  }
  if (!identifier.test(input.device || "")) return reply({error:"invalid_device"},422);
  if (input.action === "pushRemoveDevice") {
    await db.prepare("DELETE FROM duo_push_devices WHERE id=? AND person=? AND session=?")
      .bind(input.device,person,session).run();
    return reply({ok:true});
  }
  if (input.action === "pushStatus") {
    const row = await db.prepare("SELECT p.enabled, EXISTS(SELECT 1 FROM duo_push_devices d WHERE "+
      "d.id=? AND d.person=? AND d.session=?) AS registered FROM (SELECT 1) n "+
      "LEFT JOIN duo_push_preferences p ON p.person=?")
      .bind(input.device,person,session,person).first<{enabled:number;registered:number}>();
    return reply({ok:true,enabled:row?.enabled === 1,registered:row?.registered === 1});
  }
  const address = input.address || "";
  const platform = input.platform;
  if (platform === "android" ? !/^[A-Za-z0-9_:-]{40,512}$/.test(address)
      : platform !== "web" || address.length > 1024 || !webAddress(address) ||
        input.p256dh?.length !== 87 || input.auth?.length !== 22 ||
        !base64url.test(input.p256dh) || !base64url.test(input.auth))
    return reply({error:"invalid_subscription"},422);
  const data = platform === "web" ? JSON.stringify({p256dh:input.p256dh,auth:input.auth}) : "{}";
  const space = await db.prepare("SELECT own.space FROM duo_members own JOIN duo_spaces s ON s.id=own.space "+
    "WHERE own.active_person=? AND s.closed IS NULL AND (SELECT count(*) FROM duo_members "+
    "WHERE space=s.id AND active_person IS NOT NULL)=2").bind(person).first<string>("space");
  if (!space) return reply({error:"pair_required"},403);
  const active = "EXISTS(SELECT 1 FROM duo_sessions WHERE token=? AND person=? AND expires>?) AND "+
    "EXISTS(SELECT 1 FROM duo_spaces s JOIN duo_members m ON m.space=s.id WHERE s.id=? AND s.closed IS NULL AND m.active_person=?)";
  const guard = [session,person,now,space,person];
  const enable = input.mode === "enable";
  const allowed = enable ? "" : " AND EXISTS(SELECT 1 FROM duo_push_preferences WHERE person=? AND enabled=1)";
  const params = enable ? guard : [...guard,person];
  const [,,saved] = await db.batch([
    db.prepare("DELETE FROM duo_push_devices WHERE ((id=? AND person=?) OR (platform=? AND address=?)) AND "+
      "(person<>? OR session<>? OR id<>? OR address<>?) AND "+active+allowed)
      .bind(input.device,person,platform,address,person,session,input.device,address,...params),
    enable ? db.prepare("INSERT INTO duo_push_preferences SELECT ?,1 WHERE "+active+
      " ON CONFLICT(person) DO UPDATE SET enabled=1").bind(person,...guard)
      : db.prepare("SELECT 1"),
    db.prepare("INSERT INTO duo_push_devices(id,person,session,space,platform,address,data,updated) "+
      "SELECT ?,?,?,?,?,?,?,? WHERE "+active+" AND EXISTS(SELECT 1 FROM duo_push_preferences WHERE person=? AND enabled=1) "+
      "AND ((SELECT count(*) FROM duo_push_devices WHERE person=?)<8 OR EXISTS(SELECT 1 FROM duo_push_devices WHERE id=? AND person=?)) "+
      "ON CONFLICT(id) DO UPDATE SET updated=excluded.updated,data=excluded.data WHERE "+
      "duo_push_devices.person=excluded.person AND duo_push_devices.session=excluded.session "+
      "AND duo_push_devices.address=excluded.address AND duo_push_devices.platform=excluded.platform")
      .bind(input.device,person,session,space,platform,address,data,now,...guard,person,person,input.device,person),
  ]);
  return saved.meta.changes ? reply({ok:true}) : reply({error:"subscription_unavailable"},409);
}

export async function pushDelivery(db:D1Database, input:Input) {
  const now = Date.now();
  if (input.action === "pushFeedback") {
    if (!/^[a-zA-Z0-9-]{2,80}$/.test(input.space || "") || !/^[12]$/.test(input.seat || "") ||
        !/^[a-f0-9]{64}$/.test(input.subject || ""))
      return reply({error:"invalid_feedback_notice"},422);
    await db.prepare("INSERT OR IGNORE INTO duo_push_outbox(device,event,space,kind,subject,revision,expires,next) "+
      "SELECT d.id,?,m.space,'feedback.new',?,1,?,? FROM duo_members m "+
      "JOIN duo_spaces sp ON sp.id=m.space AND sp.closed IS NULL "+
      "JOIN duo_push_devices d ON d.person=m.active_person AND d.space=m.space "+
      "JOIN duo_push_preferences p ON p.person=d.person AND p.enabled=1 "+
      "JOIN duo_sessions s ON s.token=d.session AND s.expires>? WHERE m.space=? AND m.seat=?")
      .bind(input.space+":feedback.new:"+input.subject,input.subject,now+900000,now,now,input.space,Number(input.seat)).run();
    return reply({ok:true});
  }
  if (input.action === "pushClaim") {
    const lease = crypto.randomUUID();
    const filter = await profileSettingsAvailable(db)
      ? " AND NOT EXISTS(SELECT 1 FROM duo_profile_settings f WHERE f.person=d.person AND CASE o.kind "+
        "WHEN 'proposal.new' THEN json_extract(f.body,'$.pushNew') WHEN 'proposal.accepted' THEN json_extract(f.body,'$.pushAccepted') END=0)"
      : "";
    const fresh = "EXISTS(SELECT 1 FROM duo_push_devices d JOIN duo_sessions s ON s.token=d.session "+
      "JOIN duo_push_preferences p ON p.person=d.person AND p.enabled=1 JOIN duo_members m ON m.active_person=d.person AND m.space=d.space "+
      "JOIN duo_spaces sp ON sp.id=d.space AND sp.closed IS NULL LEFT JOIN duo_items i ON i.space=o.space AND i.id=o.subject "+
      "AND i.kind='proposal' AND i.revision=o.revision WHERE d.id=o.device AND s.expires>? "+
      "AND o.space=d.space AND (o.kind='feedback.new' OR (o.kind='proposal.new' AND json_extract(i.body,'$.status')='pending') OR "+
      "(o.kind='proposal.accepted' AND json_extract(i.body,'$.status')='accepted'))" + filter + ")";
    await db.batch([
      db.prepare("DELETE FROM duo_push_outbox WHERE expires<=? OR attempts>=5").bind(now),
      db.prepare("DELETE FROM duo_push_outbox WHERE rowid IN "+
        "(SELECT rowid FROM duo_push_outbox o WHERE next<=? AND NOT "+fresh+" LIMIT 100)").bind(now,now),
      db.prepare("UPDATE duo_push_outbox SET lease=?, next=?,attempts=attempts+1 WHERE rowid IN "+
        "(SELECT rowid FROM duo_push_outbox o WHERE next<=? AND expires>? AND "+fresh+" ORDER BY next LIMIT 12)")
        .bind(lease,now+120_000,now,now,now),
    ]);
    const jobs = await db.prepare("SELECT o.device,o.event,o.kind,o.subject,o.space,o.attempts,o.expires,d.platform,d.address,d.data "+
      "FROM duo_push_outbox o JOIN duo_push_devices d ON d.id=o.device WHERE o.lease=? AND "+fresh)
      .bind(lease,now).all<Job>();
    return reply({ok:true,lease,jobs:jobs.results});
  }
  if (!leaseId.test(input.lease || "") || !identifier.test(input.device || "") ||
      typeof input.event !== "string" || input.event.length > 240 ||
      !["sent","retry","gone","drop"].includes(input.result))
    return reply({error:"invalid_receipt"},422);
  const args = [input.device,input.event,input.lease];
  if (input.result === "retry") {
    await db.prepare("UPDATE duo_push_outbox SET lease=NULL,next=?+MIN(300000,3000*(1<<attempts)) "+
      "WHERE device=? AND event=? AND lease=?").bind(now,...args).run();
  } else if (input.result === "gone") {
    await db.prepare("DELETE FROM duo_push_devices WHERE id=? AND EXISTS(SELECT 1 FROM duo_push_outbox "+
      "WHERE device=? AND event=? AND lease=?)").bind(input.device,...args).run();
  } else {
    await db.prepare("DELETE FROM duo_push_outbox WHERE device=? AND event=? AND lease=?").bind(...args).run();
  }
  return reply({ok:true});
}

