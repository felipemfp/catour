CREATE TABLE scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  level_id TEXT NOT NULL,
  run_id TEXT NOT NULL UNIQUE,
  initials TEXT NOT NULL,
  score INTEGER NOT NULL,
  time_ms INTEGER NOT NULL,
  catches INTEGER NOT NULL
);
CREATE INDEX scores_rank ON scores (level_id, score DESC, id ASC);
