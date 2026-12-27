CREATE TABLE IF NOT EXISTS duo_push_preferences (
  person TEXT PRIMARY KEY REFERENCES duo_people(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL CHECK(enabled IN (0,1))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS duo_push_devices (
  id TEXT PRIMARY KEY,
  person TEXT NOT NULL REFERENCES duo_people(id) ON DELETE CASCADE,
  session TEXT NOT NULL REFERENCES duo_sessions(token) ON DELETE CASCADE,
  space TEXT NOT NULL REFERENCES duo_spaces(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK(platform IN ('web','android')),
  address TEXT NOT NULL,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL,
  UNIQUE(platform,address)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS duo_push_devices_person ON duo_push_devices(person,space);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS duo_push_devices_session ON duo_push_devices(session);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS duo_push_outbox (
  device TEXT NOT NULL REFERENCES duo_push_devices(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  space TEXT NOT NULL,
  kind TEXT NOT NULL,
  subject TEXT NOT NULL,
  revision INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  next INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  lease TEXT,
  PRIMARY KEY(device,event)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS duo_push_outbox_due ON duo_push_outbox(next,expires);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS duo_push_proposal_new AFTER INSERT ON duo_items
WHEN NEW.kind='proposal' AND json_extract(NEW.body,'$.status')='pending'
BEGIN
  INSERT OR IGNORE INTO duo_push_outbox(device,event,space,kind,subject,revision,expires,next)
  SELECT d.id,NEW.space||':proposal.new:'||NEW.id||':'||NEW.revision,NEW.space,'proposal.new',NEW.id,
    NEW.revision,NEW.updated+900000,NEW.updated
  FROM duo_members m JOIN duo_push_devices d ON d.person=m.active_person AND d.space=m.space
  JOIN duo_push_preferences p ON p.person=d.person AND p.enabled=1
  JOIN duo_sessions s ON s.token=d.session AND s.expires>NEW.updated
  WHERE m.space=NEW.space AND m.seat=json_extract(NEW.body,'$.to');
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS duo_push_proposal_accepted AFTER UPDATE OF body ON duo_items
WHEN NEW.kind='proposal' AND json_extract(NEW.body,'$.status')='accepted'
  AND json_extract(OLD.body,'$.status')<>'accepted'
BEGIN
  INSERT OR IGNORE INTO duo_push_outbox(device,event,space,kind,subject,revision,expires,next)
  SELECT d.id,NEW.space||':proposal.accepted:'||NEW.id||':'||NEW.revision,NEW.space,'proposal.accepted',NEW.id,
    NEW.revision,NEW.updated+900000,NEW.updated
  FROM duo_members m JOIN duo_push_devices d ON d.person=m.active_person AND d.space=m.space
  JOIN duo_push_preferences p ON p.person=d.person AND p.enabled=1
  JOIN duo_sessions s ON s.token=d.session AND s.expires>NEW.updated
  WHERE m.space=NEW.space AND m.seat=json_extract(NEW.body,'$.from');
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS duo_push_space_closed AFTER UPDATE OF closed ON duo_spaces
WHEN NEW.closed IS NOT NULL AND OLD.closed IS NULL
BEGIN
  DELETE FROM duo_push_devices WHERE space=NEW.id;
END;
