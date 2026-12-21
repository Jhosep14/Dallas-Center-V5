-- LOCAL V5 baseline. Never apply this fresh-install baseline to an existing production database.

PRAGMA foreign_keys = ON;

CREATE TABLE assignment_group_rules (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('class_code', 'custom_group')),
  target_id TEXT NOT NULL,
  game_code TEXT NOT NULL,
  playable_level TEXT NOT NULL,
  required_sets INTEGER NOT NULL CHECK (required_sets BETWEEN 1 AND 6),
  assigned_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  assigned_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(target_type, target_id, game_code)
);

CREATE TABLE audit_history (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE browser_image_reviews (
  set_id TEXT PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('A1+','A2','A2+','B1','B1+','B2','B2+')),
  search_query TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'discarded')),
  candidates_json TEXT NOT NULL DEFAULT '[]',
  selected_candidate_json TEXT,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE "game_assignments" (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_code TEXT NOT NULL CHECK (game_code IN ('connections','spelling-bee','wordle','strands','deep-vocabulary','hidden-words','the-grammar','browser','processing-information')),
  required_sets INTEGER NOT NULL CHECK (required_sets BETWEEN 1 AND 6),
  baseline_completed INTEGER NOT NULL DEFAULT 0,
  assigned_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled')),
  assigned_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, playable_level TEXT NOT NULL DEFAULT 'A1',
  UNIQUE(user_id, game_code)
);

CREATE TABLE game_progress (
  id TEXT PRIMARY KEY,
  account_key TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_code TEXT NOT NULL,
  playable_level TEXT NOT NULL,
  current_block INTEGER NOT NULL DEFAULT 1,
  completed_set_ids_json TEXT NOT NULL DEFAULT '{}',
  failed_set_ids_json TEXT NOT NULL DEFAULT '{}',
  review_mode INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE(account_key, game_code, playable_level)
);

CREATE TABLE game_results (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_code TEXT NOT NULL,
  playable_level TEXT NOT NULL,
  block INTEGER NOT NULL,
  set_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL,
  passed INTEGER NOT NULL DEFAULT 0 CHECK (passed IN (0, 1)),
  attempted_at TEXT NOT NULL
);

CREATE TABLE guest_devices (
  token_hash TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE hidden_word_image_reviews (
  word_key TEXT PRIMARY KEY,
  word TEXT NOT NULL,
  search_query TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'discarded')) DEFAULT 'pending',
  candidates_json TEXT NOT NULL DEFAULT '[]',
  selected_candidate_json TEXT,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE student_group_members (
  group_id TEXT NOT NULL REFERENCES student_groups(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  added_at TEXT NOT NULL,
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE student_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE test_attempts (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  exam_id TEXT NOT NULL,
  is_preview INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  deadline_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  submitted_at INTEGER,
  answers_json TEXT NOT NULL DEFAULT '{}',
  flagged_json TEXT NOT NULL DEFAULT '[]',
  result_json TEXT
, exam_snapshot_json TEXT, speaking_started_at BIGINT);

CREATE TABLE test_browser_activity (
  attempt_id TEXT NOT NULL REFERENCES test_attempts(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  state TEXT NOT NULL,
  occurred_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL,
  PRIMARY KEY (attempt_id, event_id)
);

CREATE TABLE test_exam_edits (
  exam_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  content_json TEXT NOT NULL
);

CREATE TABLE test_extension_links (
  token_hash TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES test_attempts(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);

CREATE TABLE test_sessions (
  id TEXT PRIMARY KEY,
  student_name TEXT NOT NULL,
  access_code TEXT NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  csrf_token TEXT NOT NULL,
  ua_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE test_speaking_assignments (
  exam_id TEXT NOT NULL,
  student_key TEXT NOT NULL,
  pair_id TEXT NOT NULL,
  cycle INTEGER NOT NULL CHECK (cycle >= 0),
  assigned_at BIGINT NOT NULL,
  PRIMARY KEY (exam_id, student_key),
  UNIQUE (exam_id, cycle, pair_id)
);

CREATE TABLE test_tab_activity (
  attempt_id TEXT NOT NULL REFERENCES test_attempts(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  tab_title TEXT NOT NULL,
  website TEXT NOT NULL,
  occurred_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL,
  PRIMARY KEY (attempt_id, event_id)
);

CREATE TABLE usage_events (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  subject_type TEXT NOT NULL CHECK (subject_type IN ('guest', 'user')),
  subject_id TEXT NOT NULL,
  game_code TEXT NOT NULL,
  lima_day TEXT NOT NULL,
  started_at TEXT NOT NULL
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  google_subject TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('visitor', 'student', 'teacher', 'admin')),
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended')),
  profile_complete INTEGER NOT NULL DEFAULT 0 CHECK (profile_complete IN (0, 1)),
  first_name TEXT,
  last_name TEXT,
  username TEXT COLLATE NOCASE UNIQUE,
  username_normalized TEXT UNIQUE,
  date_of_birth TEXT,
  is_minor INTEGER NOT NULL DEFAULT 0 CHECK (is_minor IN (0, 1)),
  study_duration TEXT,
  learned_where TEXT,
  english_level TEXT NOT NULL DEFAULT 'A1' CHECK (english_level IN ('A1','A1+','A2','A2+','B1','B1+','B2','B2+')),
  skills_json TEXT NOT NULL DEFAULT '[]',
  promotional_emails INTEGER NOT NULL DEFAULT 0 CHECK (promotional_emails IN (0, 1)),
  terms_accepted_at TEXT,
  avatar_url TEXT,
  password_hash TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL
);

CREATE TABLE word_association_rounds (
  id TEXT PRIMARY KEY,
  subject_type TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  elapsed_ms INTEGER NOT NULL,
  end_reason TEXT NOT NULL,
  normalization_version TEXT NOT NULL,
  segments_json TEXT NOT NULL,
  words_json TEXT NOT NULL,
  word_count INTEGER NOT NULL,
  result_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE word_association_travel_budget (
  month TEXT PRIMARY KEY,
  batches INTEGER NOT NULL
);

CREATE TABLE word_association_travel_cache (
  version TEXT NOT NULL,
  term TEXT NOT NULL,
  canonical TEXT,
  milli_points INTEGER,
  PRIMARY KEY (version, term)
);

CREATE TABLE word_association_travel_scores (
  round_id TEXT PRIMARY KEY,
  subject_type TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  result_hash TEXT NOT NULL,
  score_json TEXT NOT NULL
);

CREATE INDEX assignment_group_rules_target_idx ON assignment_group_rules(target_type, target_id, status);

CREATE INDEX audit_actor_idx ON audit_history(actor_user_id, created_at DESC);

CREATE INDEX audit_created_idx ON audit_history(created_at DESC);

CREATE INDEX browser_image_reviews_level_status_idx ON browser_image_reviews(level, status);

CREATE INDEX game_assignments_assigned_by_idx ON game_assignments(assigned_by_user_id, updated_at DESC);

CREATE INDEX game_assignments_user_game_level_idx
ON game_assignments(user_id, game_code, playable_level);

CREATE INDEX game_assignments_user_status_idx ON game_assignments(user_id, status);

CREATE INDEX game_progress_account_idx ON game_progress(account_key, updated_at);

CREATE INDEX game_results_user_game_level_idx ON game_results(user_id, game_code, playable_level, block);

CREATE INDEX game_results_user_time_idx ON game_results(user_id, attempted_at DESC);

CREATE INDEX hidden_word_image_reviews_status_idx
ON hidden_word_image_reviews(status);

CREATE INDEX sessions_expiry_idx ON sessions(expires_at);

CREATE INDEX sessions_user_idx ON sessions(user_id);

CREATE INDEX student_group_members_user_idx ON student_group_members(user_id, group_id);

CREATE UNIQUE INDEX test_attempts_session_exam_idx
  ON test_attempts(session_id, exam_id)
  WHERE is_preview = 0;

CREATE INDEX test_attempts_started_idx
  ON test_attempts(started_at DESC);

CREATE INDEX test_browser_activity_time_idx
  ON test_browser_activity(attempt_id, occurred_at DESC);

CREATE INDEX test_extension_links_attempt_idx ON test_extension_links(attempt_id);

CREATE INDEX test_tab_activity_time_idx ON test_tab_activity(attempt_id, occurred_at DESC);

CREATE INDEX usage_daily_subject_idx ON usage_events(subject_type, subject_id, lima_day);

CREATE INDEX users_level_idx ON users(english_level);

CREATE INDEX users_role_status_idx ON users(role, account_status);
