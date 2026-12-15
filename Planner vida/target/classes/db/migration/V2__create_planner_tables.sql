CREATE TABLE IF NOT EXISTS planner_users (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS goals (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description VARCHAR(1000),
    due_date DATE,
    progress INTEGER NOT NULL DEFAULT 0,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    user_id BIGINT NOT NULL REFERENCES planner_users(id)
);

CREATE TABLE IF NOT EXISTS habits (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description VARCHAR(255),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    user_id BIGINT NOT NULL REFERENCES planner_users(id)
);

CREATE TABLE IF NOT EXISTS habit_completions (
    id BIGSERIAL PRIMARY KEY,
    habit_id BIGINT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
    completion_date DATE NOT NULL,
    CONSTRAINT uq_habit_completion UNIQUE (habit_id, completion_date)
);

CREATE TABLE IF NOT EXISTS notes (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    content TEXT,
    created_at TIMESTAMP,
    updated_at TIMESTAMP,
    user_id BIGINT NOT NULL REFERENCES planner_users(id)
);

CREATE TABLE IF NOT EXISTS planner_events (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description VARCHAR(1000),
    event_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME,
    icon VARCHAR(80),
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    user_id BIGINT NOT NULL REFERENCES planner_users(id)
);

CREATE TABLE IF NOT EXISTS medications (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    time TIME NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    user_id BIGINT NOT NULL REFERENCES planner_users(id)
);

CREATE TABLE IF NOT EXISTS medication_taken (
    id BIGSERIAL PRIMARY KEY,
    medication_id BIGINT NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
    taken_date DATE NOT NULL,
    CONSTRAINT uq_medication_taken UNIQUE (medication_id, taken_date)
);

CREATE TABLE IF NOT EXISTS metric_entries (
    id BIGSERIAL PRIMARY KEY,
    type VARCHAR(120) NOT NULL,
    minutes INTEGER NOT NULL DEFAULT 0,
    entry_date DATE NOT NULL,
    user_id BIGINT NOT NULL REFERENCES planner_users(id)
);

CREATE TABLE IF NOT EXISTS life_wheel_scores (
    id BIGSERIAL PRIMARY KEY,
    area VARCHAR(80) NOT NULL,
    score INTEGER NOT NULL,
    user_id BIGINT NOT NULL REFERENCES planner_users(id),
    CONSTRAINT uq_life_wheel_area UNIQUE (user_id, area)
);

CREATE TABLE IF NOT EXISTS reminders (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    reminder_date DATE,
    reminder_time TIME,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    user_id BIGINT NOT NULL REFERENCES planner_users(id)
);

CREATE TABLE IF NOT EXISTS priorities (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    priority_date DATE NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    user_id BIGINT NOT NULL REFERENCES planner_users(id)
);

CREATE TABLE IF NOT EXISTS daily_goals (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    goal_date DATE NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    user_id BIGINT NOT NULL REFERENCES planner_users(id)
);

INSERT INTO planner_users (name, email)
SELECT 'Ana', 'ana@planner.local'
WHERE NOT EXISTS (SELECT 1 FROM planner_users WHERE email='ana@planner.local');

INSERT INTO goals (title, description, due_date, progress, completed, user_id)
SELECT 'Ler 20 livros', 'Meta de leitura anual', CURRENT_DATE + 90, 35, FALSE, u.id
FROM planner_users u WHERE u.email='ana@planner.local'
AND NOT EXISTS (SELECT 1 FROM goals WHERE title='Ler 20 livros' AND user_id=u.id);

INSERT INTO habits (name, description, active, user_id)
SELECT x.name, x.description, TRUE, u.id
FROM planner_users u
CROSS JOIN (VALUES
 ('Água (2L)','Beber pelo menos 2 litros de água'),
 ('Leitura','Ler todos os dias'),
 ('Exercício físico','Movimentar o corpo'),
 ('Meditação','Praticar alguns minutos de atenção plena')
) AS x(name,description)
WHERE u.email='ana@planner.local'
AND NOT EXISTS (SELECT 1 FROM habits h WHERE h.name=x.name AND h.user_id=u.id);

INSERT INTO life_wheel_scores (area, score, user_id)
SELECT x.area, x.score, u.id
FROM planner_users u
CROSS JOIN (VALUES
 ('Saúde',8),('Família',7),('Relacionamento',6),('Carreira',8),
 ('Finanças',5),('Estudos',7),('Desenvolvimento',8),('Lazer',7)
) AS x(area,score)
WHERE u.email='ana@planner.local'
AND NOT EXISTS (SELECT 1 FROM life_wheel_scores l WHERE l.area=x.area AND l.user_id=u.id);
