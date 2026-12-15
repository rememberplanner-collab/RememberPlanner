CREATE TABLE emergency_contact_settings (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES planner_users(id) ON DELETE CASCADE,
    contact_name VARCHAR(120) NOT NULL DEFAULT '',
    phone_e164 VARCHAR(16) NOT NULL DEFAULT '',
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    consent BOOLEAN NOT NULL DEFAULT FALSE,
    medication_late_minutes INTEGER NOT NULL DEFAULT 30 CHECK (medication_late_minutes BETWEEN 5 AND 240),
    urgent_reminder_minutes INTEGER NOT NULL DEFAULT 60 CHECK (urgent_reminder_minutes BETWEEN 5 AND 1440),
    time_zone VARCHAR(60) NOT NULL DEFAULT 'America/Sao_Paulo'
);

CREATE TABLE emergency_alert_log (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES planner_users(id) ON DELETE CASCADE,
    alert_key VARCHAR(160) NOT NULL,
    sent_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_emergency_alert_log_user_key UNIQUE (user_id, alert_key)
);
