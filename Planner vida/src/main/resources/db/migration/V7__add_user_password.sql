ALTER TABLE planner_users
    ADD COLUMN IF NOT EXISTS password_hash VARCHAR(500);

-- Senha inicial da conta existente: 123456.
-- O hash usa PBKDF2-HMAC-SHA256 com 120000 iterações.
UPDATE planner_users
SET password_hash = '120000$BX7mQ+Kf+hVhdqFOvJp9YQ==$wDxcEWE9VA6bdsitHX/hHYETtH4hwqW4t26V22hHMxU='
WHERE password_hash IS NULL;
