PRAGMA foreign_keys = ON;
CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE words (id TEXT PRIMARY KEY, word TEXT NOT NULL, normalized_word TEXT NOT NULL UNIQUE,
  lexical_type TEXT NOT NULL, display_forms_json TEXT NOT NULL, parts_of_speech_json TEXT NOT NULL);
CREATE TABLE topics (id TEXT PRIMARY KEY, name TEXT NOT NULL, normalized_name TEXT NOT NULL UNIQUE);
CREATE TABLE sources (id TEXT PRIMARY KEY, kind TEXT NOT NULL, provenance_json TEXT NOT NULL);
CREATE TABLE teaching_groups (id TEXT PRIMARY KEY, level TEXT NOT NULL, name TEXT NOT NULL, family TEXT NOT NULL,
  unit INTEGER NOT NULL CHECK(unit BETWEEN 1 AND 12), rank INTEGER NOT NULL CHECK(rank>0),
  mean_complexity REAL NOT NULL, word_order TEXT NOT NULL, source_topic_ids_json TEXT NOT NULL,
  UNIQUE(level,rank), UNIQUE(id,level,unit));
CREATE TABLE word_levels (word_id TEXT NOT NULL REFERENCES words(id), level TEXT NOT NULL
  CHECK (level IN ('A1','A1+','A2','A2+','B1','B1+','B2','B2+')), rank INTEGER NOT NULL CHECK(rank>0),
  unit INTEGER NOT NULL CHECK(unit BETWEEN 1 AND 12), block INTEGER NOT NULL CHECK(block BETWEEN 1 AND 4),
  complexity_score REAL NOT NULL CHECK(complexity_score BETWEEN 0 AND 100), complexity_json TEXT NOT NULL,
  review_status TEXT NOT NULL, review_flags_json TEXT NOT NULL,
  complexity_rank INTEGER NOT NULL CHECK(complexity_rank>0), teaching_group_id TEXT NOT NULL,
  rank_within_topic INTEGER NOT NULL CHECK(rank_within_topic>0),
  PRIMARY KEY(word_id,level), UNIQUE(level,rank), UNIQUE(level,complexity_rank), UNIQUE(teaching_group_id,rank_within_topic),
  FOREIGN KEY(teaching_group_id,level,unit) REFERENCES teaching_groups(id,level,unit), CHECK(block=(unit-1)/3+1));
CREATE TABLE word_level_topics (word_id TEXT NOT NULL, level TEXT NOT NULL, topic_id TEXT NOT NULL REFERENCES topics(id),
  PRIMARY KEY(word_id,level,topic_id), FOREIGN KEY(word_id,level) REFERENCES word_levels(word_id,level));
CREATE TABLE evidence (id TEXT PRIMARY KEY, word_id TEXT NOT NULL, level TEXT NOT NULL,
  topic_id TEXT NOT NULL REFERENCES topics(id), source_id TEXT NOT NULL REFERENCES sources(id),
  original_form TEXT NOT NULL, source_unit_id TEXT, source_progression_unit INTEGER, source_unit_title TEXT,
  source_cefr TEXT, cefr_assertion TEXT, source_review_status TEXT, details_json TEXT NOT NULL,
  FOREIGN KEY(word_id,level) REFERENCES word_levels(word_id,level));
CREATE TABLE adjective_proposals (id TEXT PRIMARY KEY, word TEXT NOT NULL, normalized_word TEXT NOT NULL UNIQUE, details_json TEXT NOT NULL);
CREATE TABLE adjective_pairs (id TEXT PRIMARY KEY, group_name TEXT NOT NULL CHECK(group_name IN ('opposites','related')),
  relation_type TEXT NOT NULL CHECK(relation_type IN ('opposite','near_synonym','stronger_degree')),
  left_word_id TEXT REFERENCES words(id), left_proposal_id TEXT REFERENCES adjective_proposals(id),
  right_word_id TEXT REFERENCES words(id), right_proposal_id TEXT REFERENCES adjective_proposals(id), details_json TEXT NOT NULL,
  CHECK((left_word_id IS NOT NULL)+(left_proposal_id IS NOT NULL)=1),
  CHECK((right_word_id IS NOT NULL)+(right_proposal_id IS NOT NULL)=1));
CREATE TABLE adjective_coverage (word_id TEXT PRIMARY KEY REFERENCES words(id), initial_evidence TEXT NOT NULL,
  opposite_pair_count INTEGER NOT NULL, related_pair_count INTEGER NOT NULL, details_json TEXT NOT NULL);
CREATE INDEX word_levels_level_unit_rank ON word_levels(level,unit,rank);
CREATE INDEX word_level_topics_lookup ON word_level_topics(level,topic_id,word_id);
CREATE INDEX evidence_word_level ON evidence(word_id,level);
CREATE INDEX evidence_source_unit ON evidence(source_unit_id,level);
CREATE VIEW vocabulary_by_level_topic_unit AS
  SELECT wl.level, wl.unit, wl.block, wl.rank, wl.complexity_score, w.id AS word_id, w.word,
    g.name AS teaching_topic, wl.rank_within_topic, wl.complexity_rank,
    t.name AS source_topic, e.source_unit_id, e.source_progression_unit, e.source_cefr,
    e.cefr_assertion, e.source_id, e.id AS evidence_id, wl.review_status
  FROM word_levels wl JOIN words w ON w.id=wl.word_id
    JOIN teaching_groups g ON g.id=wl.teaching_group_id
    JOIN evidence e ON e.word_id=wl.word_id AND e.level=wl.level JOIN topics t ON t.id=e.topic_id;
