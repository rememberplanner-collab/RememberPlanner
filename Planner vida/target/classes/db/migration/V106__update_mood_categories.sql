ALTER TABLE mood_entries
    DROP CONSTRAINT mood_entries_mood_check;

UPDATE mood_entries
SET mood = CASE mood
    WHEN 'good' THEN 'happy'
    WHEN 'neutral' THEN 'apathetic'
    WHEN 'heavy' THEN 'sad'
    WHEN 'tired' THEN 'fatigued'
END;

ALTER TABLE mood_entries
    ADD CONSTRAINT chk_mood_entries_mood
    CHECK (mood IN ('happy', 'sad', 'apathetic', 'anxious', 'angry', 'fatigued'));
