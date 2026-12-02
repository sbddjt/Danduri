CREATE TABLE IF NOT EXISTS duo_social_enrollment (
  code TEXT PRIMARY KEY,
  used INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS duo_social_people (
  person TEXT PRIMARY KEY REFERENCES duo_people(id) ON DELETE CASCADE,
  avatar TEXT NOT NULL,
  consent TEXT NOT NULL,
  created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS duo_social_identities (
  provider TEXT NOT NULL,
  identity TEXT NOT NULL,
  person TEXT NOT NULL REFERENCES duo_people(id) ON DELETE CASCADE,
  consent TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(provider, identity),
  UNIQUE(person, provider)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS duo_social_flows (
  ticket TEXT PRIMARY KEY,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS duo_social_private_limit
BEFORE INSERT ON duo_social_people
WHEN (SELECT count(*) FROM duo_social_people) >= 2
BEGIN
  SELECT RAISE(ABORT, 'private enrollment full');
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS duo_social_isolate_invites
BEFORE INSERT ON duo_members
WHEN NEW.seat = 2 AND (EXISTS(SELECT 1 FROM duo_social_people WHERE person=NEW.person)) <>
  (EXISTS(SELECT 1 FROM duo_members m JOIN duo_social_people p ON p.person=m.person
          WHERE m.space=NEW.space AND m.seat=1))
BEGIN
  SELECT RAISE(IGNORE);
END;
