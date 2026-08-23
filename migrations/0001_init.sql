-- Timestamps are BIGINT ms-epoch to round-trip JS Date.now() losslessly.

CREATE TABLE workout_days (
  phase TINYINT NOT NULL,
  week  TINYINT NOT NULL,
  day   TINYINT NOT NULL,
  done_at BIGINT NULL,
  cardio_done TINYINT(1) NOT NULL DEFAULT 0,
  cardio_min SMALLINT NULL,
  PRIMARY KEY (phase, week, day)
);

CREATE TABLE exercise_logs (
  phase TINYINT NOT NULL,
  week  TINYINT NOT NULL,
  day   TINYINT NOT NULL,
  exercise_id VARCHAR(32) NOT NULL,
  swap TINYINT NOT NULL DEFAULT 0,
  ts BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (phase, week, day, exercise_id),
  FOREIGN KEY (phase, week, day) REFERENCES workout_days (phase, week, day) ON DELETE CASCADE
);

CREATE TABLE sets (
  phase TINYINT NOT NULL,
  week  TINYINT NOT NULL,
  day   TINYINT NOT NULL,
  exercise_id VARCHAR(32) NOT NULL,
  set_index TINYINT NOT NULL,
  weight DECIMAL(6,2) NOT NULL,  -- lb / added-lb / assist-lb / seconds, per track type in PHASES
  reps SMALLINT NOT NULL,
  PRIMARY KEY (phase, week, day, exercise_id, set_index),
  FOREIGN KEY (phase, week, day, exercise_id)
    REFERENCES exercise_logs (phase, week, day, exercise_id) ON DELETE CASCADE
);

CREATE TABLE exercise_notes (
  exercise_id VARCHAR(32) PRIMARY KEY,
  note TEXT NOT NULL
);

CREATE TABLE bodyweight (
  ts BIGINT PRIMARY KEY,
  lb DECIMAL(5,1) NOT NULL
);

CREATE TABLE app_state (
  k VARCHAR(32) PRIMARY KEY,
  v JSON NOT NULL
);
