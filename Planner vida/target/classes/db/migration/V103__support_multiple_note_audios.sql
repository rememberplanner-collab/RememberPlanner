ALTER TABLE note_audio DROP CONSTRAINT note_audio_pkey;

ALTER TABLE note_audio
    ADD COLUMN id BIGSERIAL;

ALTER TABLE note_audio
    ADD CONSTRAINT note_audio_pkey PRIMARY KEY (id);

CREATE INDEX idx_note_audio_note_id_id ON note_audio (note_id, id);
