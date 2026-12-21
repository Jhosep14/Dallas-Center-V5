-- PROPOSAL ONLY. Has not been executed on a live database.
-- Adds V5 tables; does not rename, alter, drop or update original tables.
-- LOCAL V5 baseline. Never apply this fresh-install baseline to an existing production database.

PRAGMA foreign_keys = ON;

CREATE TABLE v5_assignment_group_rules (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('class_code', 'custom_group')),
  target_id TEXT NOT NULL,
  game_code TEXT NOT NULL,
  playable_level TEXT NOT NULL,
  required_sets INTEGER NOT NULL CHECK (required_sets BETWEEN 1 AND 6),
  assigned_by_user_id TEXT REFERENCES v5_users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  assigned_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(target_type, target_id, game_code)
);

CREATE TABLE v5_audit_history (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES v5_users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE v5_browser_image_reviews (
  set_id TEXT PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('A1+','A2','A2+','B1','B1+','B2','B2+')),
  search_query TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'discarded')),
  candidates_json TEXT NOT NULL DEFAULT '[]',
  selected_candidate_json TEXT,
  updated_by_user_id TEXT REFERENCES v5_users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE "v5_game_assignments" (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES v5_users(id) ON DELETE CASCADE,
  game_code TEXT NOT NULL CHECK (game_code IN ('connections','spelling-bee','wordle','strands','deep-vocabulary','hidden-words','the-grammar','browser','processing-information','party-pop','word-association')),
  required_sets INTEGER NOT NULL CHECK (required_sets BETWEEN 1 AND 6),
  baseline_completed INTEGER NOT NULL DEFAULT 0,
  assigned_by_user_id TEXT REFERENCES v5_users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled')),
  assigned_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, playable_level TEXT NOT NULL DEFAULT 'A1',
  UNIQUE(user_id, game_code)
);

CREATE TABLE v5_game_progress (
  id TEXT PRIMARY KEY,
  account_key TEXT NOT NULL REFERENCES v5_users(id) ON DELETE CASCADE,
  game_code TEXT NOT NULL,
  playable_level TEXT NOT NULL,
  current_block INTEGER NOT NULL DEFAULT 1,
  completed_set_ids_json TEXT NOT NULL DEFAULT '{}',
  failed_set_ids_json TEXT NOT NULL DEFAULT '{}',
  review_mode INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE(account_key, game_code, playable_level)
);

CREATE TABLE v5_game_results (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES v5_users(id) ON DELETE CASCADE,
  game_code TEXT NOT NULL,
  playable_level TEXT NOT NULL,
  block INTEGER NOT NULL,
  set_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL,
  passed INTEGER NOT NULL DEFAULT 0 CHECK (passed IN (0, 1)),
  attempted_at TEXT NOT NULL
);

CREATE TABLE v5_guest_devices (
  token_hash TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE v5_hidden_word_image_reviews (
  word_key TEXT PRIMARY KEY,
  word TEXT NOT NULL,
  search_query TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'discarded')) DEFAULT 'pending',
  candidates_json TEXT NOT NULL DEFAULT '[]',
  selected_candidate_json TEXT,
  updated_by_user_id TEXT REFERENCES v5_users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE v5_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES v5_users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE v5_student_group_members (
  group_id TEXT NOT NULL REFERENCES v5_student_groups(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES v5_users(id) ON DELETE CASCADE,
  added_at TEXT NOT NULL,
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE v5_student_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_by_user_id TEXT REFERENCES v5_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE v5_test_attempts (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  user_id TEXT REFERENCES v5_users(id) ON DELETE SET NULL,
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

CREATE TABLE v5_test_browser_activity (
  attempt_id TEXT NOT NULL REFERENCES v5_test_attempts(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  state TEXT NOT NULL,
  occurred_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL,
  PRIMARY KEY (attempt_id, event_id)
);

CREATE TABLE v5_test_exam_edits (
  exam_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  content_json TEXT NOT NULL
);

CREATE TABLE v5_test_extension_links (
  token_hash TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES v5_test_attempts(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);

CREATE TABLE v5_test_sessions (
  id TEXT PRIMARY KEY,
  student_name TEXT NOT NULL,
  access_code TEXT NOT NULL,
  user_id TEXT REFERENCES v5_users(id) ON DELETE SET NULL,
  csrf_token TEXT NOT NULL,
  ua_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE v5_test_speaking_assignments (
  exam_id TEXT NOT NULL,
  student_key TEXT NOT NULL,
  pair_id TEXT NOT NULL,
  cycle INTEGER NOT NULL CHECK (cycle >= 0),
  assigned_at BIGINT NOT NULL,
  PRIMARY KEY (exam_id, student_key),
  UNIQUE (exam_id, cycle, pair_id)
);

CREATE TABLE v5_test_tab_activity (
  attempt_id TEXT NOT NULL REFERENCES v5_test_attempts(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  tab_title TEXT NOT NULL,
  website TEXT NOT NULL,
  occurred_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL,
  PRIMARY KEY (attempt_id, event_id)
);

CREATE TABLE v5_usage_events (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  subject_type TEXT NOT NULL CHECK (subject_type IN ('guest', 'user')),
  subject_id TEXT NOT NULL,
  game_code TEXT NOT NULL,
  lima_day TEXT NOT NULL,
  started_at TEXT NOT NULL, legacy_history INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE v5_users (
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

CREATE TABLE v5_word_association_rounds (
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

CREATE TABLE v5_word_association_travel_budget (
  month TEXT PRIMARY KEY,
  batches INTEGER NOT NULL
);

CREATE TABLE v5_word_association_travel_cache (
  version TEXT NOT NULL,
  term TEXT NOT NULL,
  canonical TEXT,
  milli_points INTEGER,
  PRIMARY KEY (version, term)
);

CREATE TABLE v5_word_association_travel_scores (
  round_id TEXT PRIMARY KEY,
  subject_type TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  result_hash TEXT NOT NULL,
  score_json TEXT NOT NULL
);

CREATE INDEX v5_assignment_group_rules_target_idx ON v5_assignment_group_rules(target_type, target_id, status);

CREATE INDEX v5_audit_actor_idx ON v5_audit_history(actor_user_id, created_at DESC);

CREATE INDEX v5_audit_created_idx ON v5_audit_history(created_at DESC);

CREATE INDEX v5_browser_image_reviews_level_status_idx ON v5_browser_image_reviews(level, status);

CREATE INDEX v5_game_assignments_assigned_by_idx ON v5_game_assignments(assigned_by_user_id, updated_at DESC);

CREATE INDEX v5_game_assignments_user_game_level_idx
ON v5_game_assignments(user_id, game_code, playable_level);

CREATE INDEX v5_game_assignments_user_status_idx ON v5_game_assignments(user_id, status);

CREATE INDEX v5_game_progress_account_idx ON v5_game_progress(account_key, updated_at);

CREATE INDEX v5_game_results_user_game_level_idx ON v5_game_results(user_id, game_code, playable_level, block);

CREATE INDEX v5_game_results_user_time_idx ON v5_game_results(user_id, attempted_at DESC);

CREATE INDEX v5_hidden_word_image_reviews_status_idx
ON v5_hidden_word_image_reviews(status);

CREATE INDEX v5_sessions_expiry_idx ON v5_sessions(expires_at);

CREATE INDEX v5_sessions_user_idx ON v5_sessions(user_id);

CREATE INDEX v5_student_group_members_user_idx ON v5_student_group_members(user_id, group_id);

CREATE UNIQUE INDEX v5_test_attempts_session_exam_idx
  ON v5_test_attempts(session_id, exam_id)
  WHERE is_preview = 0;

CREATE INDEX v5_test_attempts_started_idx
  ON v5_test_attempts(started_at DESC);

CREATE INDEX v5_test_browser_activity_time_idx
  ON v5_test_browser_activity(attempt_id, occurred_at DESC);

CREATE INDEX v5_test_extension_links_attempt_idx ON v5_test_extension_links(attempt_id);

CREATE INDEX v5_test_tab_activity_time_idx ON v5_test_tab_activity(attempt_id, occurred_at DESC);

CREATE INDEX v5_usage_daily_subject_idx ON v5_usage_events(subject_type, subject_id, lima_day);

CREATE INDEX v5_users_level_idx ON v5_users(english_level);

CREATE INDEX v5_users_role_status_idx ON v5_users(role, account_status);

CREATE TABLE IF NOT EXISTS v5_books (id TEXT PRIMARY KEY,title TEXT NOT NULL,series TEXT NOT NULL,type TEXT NOT NULL,level TEXT NOT NULL,cover_key TEXT NOT NULL,pdf_key TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v5_class_periods (id TEXT PRIMARY KEY,label TEXT NOT NULL,start_date TEXT NOT NULL,end_date TEXT NOT NULL,CHECK(end_date>=start_date));
CREATE TABLE IF NOT EXISTS v5_classes (id TEXT PRIMARY KEY,name TEXT NOT NULL,code TEXT NOT NULL UNIQUE,level TEXT NOT NULL,group_letter TEXT NOT NULL DEFAULT 'A',teacher_id TEXT NOT NULL REFERENCES v5_users(id),book_id TEXT NOT NULL REFERENCES v5_books(id),period_id TEXT NOT NULL REFERENCES v5_class_periods(id),monthly_price REAL NOT NULL DEFAULT 0 CHECK(monthly_price>=0),UNIQUE(period_id,level,group_letter));
CREATE TABLE IF NOT EXISTS v5_enrollments (user_id TEXT PRIMARY KEY REFERENCES v5_users(id) ON DELETE CASCADE,class_id TEXT NOT NULL REFERENCES v5_classes(id),enrolled_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v5_class_schedule (id TEXT PRIMARY KEY,class_id TEXT NOT NULL REFERENCES v5_classes(id) ON DELETE CASCADE,weekday INTEGER NOT NULL CHECK(weekday BETWEEN 1 AND 7),start_time TEXT NOT NULL,end_time TEXT NOT NULL,CHECK(end_time>start_time),UNIQUE(class_id,weekday,start_time));
CREATE TABLE IF NOT EXISTS v5_class_units (id TEXT PRIMARY KEY,class_id TEXT NOT NULL REFERENCES v5_classes(id) ON DELETE CASCADE,title TEXT NOT NULL,created_by TEXT NOT NULL REFERENCES v5_users(id),created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v5_class_items (id TEXT PRIMARY KEY,unit_id TEXT NOT NULL REFERENCES v5_class_units(id) ON DELETE CASCADE,kind TEXT NOT NULL CHECK(kind IN ('post','material','link','video')),title TEXT NOT NULL,message TEXT NOT NULL DEFAULT '',url TEXT,file_key TEXT,file_name TEXT,file_type TEXT,created_by TEXT NOT NULL REFERENCES v5_users(id),created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v5_class_replies (id TEXT PRIMARY KEY,item_id TEXT NOT NULL REFERENCES v5_class_items(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES v5_users(id),message TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v5_class_submissions (id TEXT PRIMARY KEY,item_id TEXT NOT NULL REFERENCES v5_class_items(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES v5_users(id),url TEXT,file_key TEXT,file_name TEXT,file_type TEXT,submitted_at TEXT NOT NULL,UNIQUE(item_id,user_id));
CREATE TABLE IF NOT EXISTS v5_game_rounds (id TEXT PRIMARY KEY,usage_id TEXT NOT NULL UNIQUE REFERENCES v5_usage_events(id),subject_id TEXT NOT NULL,game_code TEXT NOT NULL,level TEXT NOT NULL,set_id TEXT,content_json TEXT,actions_json TEXT NOT NULL DEFAULT '[]',result_json TEXT,created_at TEXT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS v5_usage_one_game_per_day ON v5_usage_events(subject_type,subject_id,lima_day,game_code) WHERE legacy_history=0;
CREATE TABLE IF NOT EXISTS v5_contact_messages (id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL,topic TEXT NOT NULL,message TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'local_saved',created_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS v5_file_uploads(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES v5_users(id),class_id TEXT NOT NULL REFERENCES v5_classes(id),file_key TEXT NOT NULL UNIQUE,file_name TEXT NOT NULL,file_type TEXT NOT NULL,created_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS v5_schema_migrations(name TEXT PRIMARY KEY,applied_at TEXT NOT NULL);
