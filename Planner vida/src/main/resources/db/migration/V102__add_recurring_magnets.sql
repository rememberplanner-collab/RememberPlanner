CREATE TABLE recurring_magnets (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(120) NOT NULL,
    description VARCHAR(1000),
    icon VARCHAR(80) NOT NULL DEFAULT '📌',
    urgency VARCHAR(20) NOT NULL DEFAULT 'good',
    start_time TIME,
    end_time TIME,
    user_id BIGINT NOT NULL REFERENCES planner_users(id) ON DELETE CASCADE
);

CREATE INDEX idx_recurring_magnets_user_id
    ON recurring_magnets(user_id);
