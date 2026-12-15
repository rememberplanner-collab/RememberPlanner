ALTER TABLE planner_users
    ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE planner_users
    ADD COLUMN IF NOT EXISTS email_verification_token_hash VARCHAR(64);

ALTER TABLE planner_users
    ADD COLUMN IF NOT EXISTS email_verification_code_hash VARCHAR(64);

ALTER TABLE planner_users
    ADD COLUMN IF NOT EXISTS email_verification_expires_at TIMESTAMP;

ALTER TABLE planner_users
    ADD COLUMN IF NOT EXISTS email_verification_attempts INTEGER NOT NULL DEFAULT 0;

ALTER TABLE planner_users
    ADD COLUMN IF NOT EXISTS email_verification_last_sent_at TIMESTAMP;

ALTER TABLE planner_users
    ADD COLUMN IF NOT EXISTS welcome_email_sent BOOLEAN NOT NULL DEFAULT TRUE;
