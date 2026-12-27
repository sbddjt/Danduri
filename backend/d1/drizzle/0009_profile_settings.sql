CREATE TABLE IF NOT EXISTS duo_profile_settings (
  person TEXT PRIMARY KEY REFERENCES duo_people(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  revision INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS duo_profile_media (
  kind TEXT NOT NULL CHECK(kind IN ('avatar','background','representative')),
  scope TEXT NOT NULL,
  image TEXT NOT NULL,
  revision INTEGER NOT NULL,
  PRIMARY KEY(kind,scope)
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS duo_profile_person_media_delete AFTER DELETE ON duo_people
BEGIN
  DELETE FROM duo_profile_media WHERE kind IN ('avatar','background') AND scope=OLD.id;
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS duo_profile_space_media_delete AFTER DELETE ON duo_spaces
BEGIN
  DELETE FROM duo_profile_media WHERE kind='representative' AND scope=OLD.id;
END;
