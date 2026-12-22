CREATE TABLE IF NOT EXISTS path_progress(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,activity_id TEXT NOT NULL,completed_at TEXT NOT NULL,PRIMARY KEY(user_id,activity_id));
