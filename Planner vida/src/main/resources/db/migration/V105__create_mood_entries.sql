CREATE TABLE mood_entries (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES planner_users(id) ON DELETE CASCADE,
    mood VARCHAR(16) NOT NULL CHECK (mood IN ('good', 'neutral', 'heavy', 'tired')),
    recorded_at TIMESTAMPTZ NOT NULL,
    client_id VARCHAR(100) NOT NULL,
    CONSTRAINT uq_mood_entries_user_client UNIQUE (user_id, client_id)
);

CREATE INDEX idx_mood_entries_user_recorded_at
    ON mood_entries (user_id, recorded_at DESC);
