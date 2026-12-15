ALTER TABLE planner_users
    ADD COLUMN IF NOT EXISTS password_hash VARCHAR(500);

ALTER TABLE planner_users
    ADD COLUMN IF NOT EXISTS google_subject VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS uq_planner_users_google_subject
    ON planner_users (google_subject)
    WHERE google_subject IS NOT NULL;
