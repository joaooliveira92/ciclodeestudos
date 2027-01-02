import type { Database } from '@sqlite.org/sqlite-wasm';
import { COLOR_SLOTS } from '../domain/subjectColor';
import { isActive } from '../domain/calc';
import { isNameTaken, normalize } from '../domain/catalog';
import { mockProblem } from '../domain/mock';
import { defaultPhase, daysToExam } from '../domain/phase';
import { activeCap, isQueued } from '../domain/plan';
import { rampAdvised, rampSchedule, rampStep } from '../domain/onboarding';
import { checkRound, sessionPass } from '../domain/questions';
import { clampHours, HOURS_MAX } from '../domain/parse';
import type {
  Activity,
  ActivityInput,
  AppState,
  Backup,
  Config,
  CursorPatch,
  Day,
  Deleted,
  EmphasisChange,
  MockExam,
  MockExamInput,
  MockResult,
  OnboardingInput,
  ProfilePatch,
  ProgressPatch,
  QuestionTopic,
  QuestionTopicInput,
  Requests,
  Round,
  SchedulingMode,
  StatePatch,
  StudyPhase,
  StudentProfile,
  StudyModule,
  StudyCursor,
  StudyLogEntry,
  Subject,
  SubjectPatch,
  SubjectProgress,
} from './types';
import {
  DEFAULT_ACCURACY_TARGET,
  EXPERIENCE_LEVELS,
  MAX_ACCURACY_TARGET,
  MAX_ACTIVITY_MINUTES,
  MAX_ACTIVITY_PAGES,
  MAX_ACTIVITY_SECONDS,
  MAX_NOTES_LENGTH,
  MAX_REVIEW_GAP,
  MAX_REVIEWS,
  MIN_ACCURACY_TARGET,
  ROUND_COUNT,
  PRIORITIES, QUESTION_TYPES,
  MAX_BLOCK_MINUTES,
  SCHEDULING_MODES,
  STUDY_PHASES,
} from './types';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/db/repository';
import pt from '../locales/pt-BR/db/repository';
import { STORAGE_ID } from '../i18n/storage';
import { curriculum, editCatalog, isLinked, joinCycle, leaveCycle, replaceNoticeAreas, restoreCatalog, writeOrder } from './catalog';
import { insert, rows } from './sql';
import legacy from '../locales/pt-BR/legacy';

const msg = messages(en, pt);

const ROUNDS_TABLE = `
  topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  round INTEGER NOT NULL CHECK (round BETWEEN 0 AND ${MAX_REVIEWS}),
  date TEXT CHECK (date IS NULL OR date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  total INTEGER CHECK (total IS NULL OR total >= 0),
  correct INTEGER CHECK (correct IS NULL OR correct BETWEEN 0 AND total),
  PRIMARY KEY (topic_id, round),
  CHECK ((total IS NULL) = (correct IS NULL))`;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS daily_availability (
  day_index INTEGER PRIMARY KEY CHECK (day_index BETWEEN 0 AND 6),
  day_label TEXT NOT NULL UNIQUE,
  net_hours REAL NOT NULL DEFAULT 0 CHECK (net_hours >= 0)
);

CREATE TABLE IF NOT EXISTS cycle_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  cycle_divisor REAL NOT NULL DEFAULT 3.0 CHECK (cycle_divisor > 0),
  target_subject_count INTEGER CHECK (target_subject_count IS NULL OR target_subject_count > 0),
  ideal_min_minutes INTEGER NOT NULL DEFAULT 50,
  ideal_max_minutes INTEGER NOT NULL DEFAULT 90
);

CREATE TABLE IF NOT EXISTS subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  emphasis REAL NOT NULL DEFAULT 1.0 CHECK (emphasis >= 0.5 AND emphasis <= 2.0),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS modules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS student_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  full_name TEXT NOT NULL DEFAULT '',
  education TEXT NOT NULL DEFAULT '',
  birth_date TEXT CHECK (birth_date IS NULL OR birth_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  next_exam TEXT NOT NULL DEFAULT '',
  approvals TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS subject_progress (
  subject_id INTEGER PRIMARY KEY REFERENCES subjects(id) ON DELETE CASCADE,
  total_lessons INTEGER CHECK (total_lessons IS NULL OR total_lessons >= 0),
  current_lesson INTEGER NOT NULL DEFAULT 0 CHECK (current_lesson >= 0),
  page_start INTEGER CHECK (page_start IS NULL OR page_start >= 1),
  page_end INTEGER CHECK (page_end IS NULL OR page_end >= 1),
  studied_minutes INTEGER NOT NULL DEFAULT 0 CHECK (studied_minutes >= 0),
  question_start INTEGER CHECK (question_start IS NULL OR question_start >= 1),
  question_end INTEGER CHECK (question_end IS NULL OR question_end >= 1),
  last_studied_on TEXT CHECK (last_studied_on IS NULL OR last_studied_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);

CREATE TABLE IF NOT EXISTS study_cursor (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  stopped_subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  next_subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  elapsed_minutes INTEGER NOT NULL DEFAULT 0 CHECK (elapsed_minutes >= 0),
  updated_on TEXT CHECK (updated_on IS NULL OR updated_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);

CREATE TABLE IF NOT EXISTS exam_areas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK (trim(name) <> ''),
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  is_custom INTEGER NOT NULL DEFAULT 1 CHECK (is_custom IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS area_subjects (
  area_id INTEGER NOT NULL REFERENCES exam_areas(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  default_weight REAL NOT NULL DEFAULT 1 CHECK (default_weight > 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  queued INTEGER NOT NULL DEFAULT 0 CHECK (queued IN (0, 1)),
  PRIMARY KEY (area_id, subject_id)
);

CREATE TABLE IF NOT EXISTS topics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK (trim(title) <> ''),
  priority TEXT CHECK (priority IS NULL OR priority IN (${PRIORITIES.map((p) => `'${p}'`).join(', ')})),
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS question_rounds (${ROUNDS_TABLE}
);

CREATE TABLE IF NOT EXISTS study_log (
  date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  minutes INTEGER NOT NULL CHECK (minutes > 0),
  PRIMARY KEY (date, subject_id)
);

CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  topic_id INTEGER REFERENCES topics(id) ON DELETE SET NULL,
  minutes INTEGER NOT NULL CHECK (minutes BETWEEN 1 AND ${MAX_ACTIVITY_MINUTES})
);

CREATE TABLE IF NOT EXISTS mock_exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  title TEXT NOT NULL CHECK (trim(title) <> ''),
  total INTEGER NOT NULL CHECK (typeof(total) = 'integer' AND total >= 1),
  correct INTEGER NOT NULL CHECK (typeof(correct) = 'integer' AND correct BETWEEN 0 AND total),
  score REAL,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS mock_exam_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL REFERENCES mock_exams(id) ON DELETE CASCADE,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  total INTEGER NOT NULL CHECK (typeof(total) = 'integer' AND total >= 1),
  correct INTEGER NOT NULL CHECK (typeof(correct) = 'integer' AND correct BETWEEN 0 AND total),
  UNIQUE (exam_id, subject_id)
);
`;

/** A subject's or a topic's own accuracy target; null follows the level above. */
const OWN_TARGET = `INTEGER CHECK (accuracy_target BETWEEN ${MIN_ACCURACY_TARGET} AND ${MAX_ACCURACY_TARGET})`;

/** Columns added after the first release; `subjects` may already exist without them. */
const SUBJECT_COLUMNS: Record<string, string> = {
  module_id: 'INTEGER REFERENCES modules(id) ON DELETE SET NULL',
  points: 'REAL CHECK (points IS NULL OR points >= 0)',
  weight: 'REAL CHECK (weight IS NULL OR weight > 0)',
  accuracy_target: OWN_TARGET,
  color: `INTEGER CHECK (color BETWEEN 1 AND ${COLOR_SLOTS})`,
  activated_on: "TEXT CHECK (activated_on IS NULL OR activated_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')",
  // Days in the cycle before the last time it was sent to the queue.
  active_days: "INTEGER NOT NULL DEFAULT 0 CHECK (active_days >= 0)",
  foundation_emphasis: 'REAL CHECK (foundation_emphasis >= 0.5 AND foundation_emphasis <= 2.0)',
  short_name: "TEXT NOT NULL DEFAULT ''",
  is_custom: 'INTEGER NOT NULL DEFAULT 1 CHECK (is_custom IN (0, 1))',
  // Null for a subject that is only in the catalog.
  in_cycle: 'INTEGER DEFAULT 1 CHECK (in_cycle IN (0, 1))',
};

const MODULE_COLUMNS: Record<string, string> = {
  color: `INTEGER CHECK (color BETWEEN 1 AND ${COLOR_SLOTS})`,
};

const CONFIG_COLUMNS: Record<string, string> = {
  review_gaps: "TEXT NOT NULL DEFAULT '1,7,30,40'",
  accuracy_target: `INTEGER NOT NULL DEFAULT ${DEFAULT_ACCURACY_TARGET} CHECK (accuracy_target BETWEEN ${MIN_ACCURACY_TARGET} AND ${MAX_ACCURACY_TARGET})`,
  base_block_minutes: `INTEGER CHECK (base_block_minutes BETWEEN 1 AND ${MAX_BLOCK_MINUTES})`,
  // Added after `base_block_minutes`, which the check names.
  scheduling_mode: `TEXT NOT NULL DEFAULT 'proportional' CHECK (scheduling_mode IN (${SCHEDULING_MODES.map((m) => `'${m}'`).join(', ')})
    AND (scheduling_mode = 'proportional' OR base_block_minutes IS NOT NULL))`,
};

const PROFILE_ADDED_COLUMNS: Record<string, string> = {
  exam_date: "TEXT CHECK (exam_date IS NULL OR exam_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')",
  target_area: "TEXT NOT NULL DEFAULT ''",
  experience_level: `TEXT CHECK (experience_level IS NULL OR experience_level IN (${EXPERIENCE_LEVELS.map((l) => `'${l}'`).join(', ')}))`,
  target_daily_hours: `REAL CHECK (target_daily_hours > 0 AND target_daily_hours <= ${HOURS_MAX})`,
  ramp_start: "TEXT CHECK (ramp_start IS NULL OR ramp_start GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')",
  ramp_hours: "TEXT NOT NULL DEFAULT ''",
  ramp_applied: `REAL CHECK (ramp_applied >= 0 AND ramp_applied <= ${HOURS_MAX})`,
  onboarded_on: "TEXT CHECK (onboarded_on IS NULL OR onboarded_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')",
  plan_start: "TEXT CHECK (plan_start IS NULL OR plan_start GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')",
  study_phase: `TEXT NOT NULL DEFAULT 'pre' CHECK (study_phase IN (${STUDY_PHASES.map((p) => `'${p}'`).join(', ')}))`,
};

const TOPIC_COLUMNS: Record<string, string> = {
  subject_id: 'INTEGER REFERENCES subjects(id) ON DELETE SET NULL',
  accuracy_target: OWN_TARGET,
  parent_topic_id: 'INTEGER REFERENCES topics(id) ON DELETE SET NULL',
  sort_order: 'INTEGER NOT NULL DEFAULT 0',
  is_custom: 'INTEGER NOT NULL DEFAULT 1 CHECK (is_custom IN (0, 1))',
};

const ACTIVITY_COLUMNS: Record<string, string> = {
  // Null only until `completeActivities` runs: older rows had whole minutes alone.
  duration_seconds: `INTEGER CHECK (duration_seconds BETWEEN 1 AND ${MAX_ACTIVITY_SECONDS})`,
  start_time: "TEXT CHECK (start_time IS NULL OR (start_time GLOB '[0-2][0-9]:[0-5][0-9]' AND start_time < '24'))",
  mode: "TEXT NOT NULL DEFAULT 'manual' CHECK (mode IN ('manual', 'timer'))",
  notes: "TEXT NOT NULL DEFAULT ''",
  pause_seconds: 'INTEGER CHECK (pause_seconds >= 0)',
  // Added after its pair, which the check names.
  pause_count: 'INTEGER CHECK ((pause_count IS NULL) = (pause_seconds IS NULL) AND pause_count >= 0)',
  questions_total: "INTEGER CHECK (questions_total IS NULL OR (typeof(questions_total) = 'integer' AND questions_total >= 0))",
  questions_correct: `INTEGER CHECK ((questions_correct IS NULL) = (questions_total IS NULL) AND
    (questions_correct IS NULL OR (typeof(questions_correct) = 'integer' AND questions_correct BETWEEN 0 AND questions_total)))`,
  // Added after `questions_total`, which the check names.
  question_type: `TEXT CHECK (question_type IS NULL OR (questions_total IS NOT NULL AND question_type IN (${QUESTION_TYPES.map((t) => `'${t}'`).join(', ')})))`,
  pages_read: `INTEGER CHECK (pages_read IS NULL OR (typeof(pages_read) = 'integer' AND pages_read BETWEEN 0 AND ${MAX_ACTIVITY_PAGES}))`,
  // The pass this session recorded (0 is the first study), and the due date set by hand it replaced.
  review_round: `INTEGER CHECK (review_round BETWEEN 0 AND ${MAX_REVIEWS})`,
  review_set_date: "TEXT CHECK (review_set_date IS NULL OR review_set_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')",
};

/** For activities recorded before durations were kept in seconds, in the file or in a backup. */
function completeActivities(db: Database) {
  db.exec('UPDATE activities SET duration_seconds = minutes * 60 WHERE duration_seconds IS NULL');
}

function addMissingColumns(db: Database) {
  for (const [table, columns] of [
    ['subjects', SUBJECT_COLUMNS],
    ['modules', MODULE_COLUMNS],
    ['topics', TOPIC_COLUMNS],
    ['cycle_config', CONFIG_COLUMNS],
    ['student_profile', PROFILE_ADDED_COLUMNS],
    ['activities', ACTIVITY_COLUMNS],
  ] as const) {
    const present = new Set(rows<{ name: string }>(db, `PRAGMA table_info(${table})`).map((c) => c.name));
    for (const [name, definition] of Object.entries(columns)) {
      if (!present.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
    }
  }
}

/** A new week has no hours: the student says which they have. */
const DAY_LABELS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** The first ledger kept one running total per topic; it becomes the first study. */
function moveQuestionTotals(db: Database) {
  const present = new Set(rows<{ name: string }>(db, 'PRAGMA table_info(topics)').map((c) => c.name));
  if (!present.has('questions_total')) return;
  db.exec(`
    INSERT INTO question_rounds (topic_id, round, total, correct)
      SELECT id, 0, questions_total, questions_correct FROM topics WHERE questions_total > 0;
    ALTER TABLE topics DROP COLUMN questions_correct;
    ALTER TABLE topics DROP COLUMN questions_total;
    ALTER TABLE topics DROP COLUMN target;
  `);
}

/** Databases created when there were always four reviews refuse a fifth; SQLite can't alter a CHECK. */
function widenRounds(db: Database) {
  const [{ sql }] = rows<{ sql: string }>(db, "SELECT sql FROM sqlite_master WHERE name = 'question_rounds'");
  if (!sql.includes('BETWEEN 0 AND 4')) return;
  db.exec(`
    CREATE TABLE question_rounds_wide (${ROUNDS_TABLE}
    );
    INSERT INTO question_rounds_wide SELECT topic_id, round, date, total, correct FROM question_rounds;
    DROP TABLE question_rounds;
    ALTER TABLE question_rounds_wide RENAME TO question_rounds;
  `);
}

/** Values that were stored in Portuguese, and what each is called now. */
const RENAMED = [
  { table: 'topics', column: 'priority', names: legacy.priorities, next: PRIORITIES },
  { table: 'student_profile', column: 'experience_level', names: legacy.experienceLevels, next: EXPERIENCE_LEVELS },
] as const;

/** Their CHECK lists the values, so each table has to be built again. */
function renameStoredValues(db: Database) {
  for (const { table, column, names, next } of RENAMED) {
    const [{ sql }] = rows<{ sql: string }>(db, `SELECT sql FROM sqlite_master WHERE name = '${table}'`);
    const old = Object.keys(names);
    if (!sql.includes(`'${old[0]}'`)) continue;
    const columns = rows<{ name: string }>(db, `PRAGMA table_info(${table})`).map((c) => c.name);
    const cases = Object.entries(names).map(([from, to]) => `WHEN '${from}' THEN '${to}'`).join(' ');
    const values = columns.map((name) => (name === column ? `CASE ${column} ${cases} ELSE ${column} END` : name));
    const definition = sql
      .replace(table, `${table}_next`)
      .replace(old.map((v) => `'${v}'`).join(', '), next.map((v) => `'${v}'`).join(', '));
    // With foreign keys on, dropping the old table would delete every row that hangs from its rows.
    db.exec('PRAGMA foreign_keys = OFF');
    try {
      db.transaction(() => {
        db.exec(definition);
        db.exec(`INSERT INTO ${table}_next (${columns.join(', ')}) SELECT ${values.join(', ')} FROM ${table}`);
        db.exec(`DROP TABLE ${table}`);
        db.exec(`ALTER TABLE ${table}_next RENAME TO ${table}`);
      });
    } finally {
      db.exec('PRAGMA foreign_keys = ON');
    }
  }
}

/** The same renaming for the rows of a backup written before it. */
function renamedRow(table: string, row: object) {
  const renamed = RENAMED.find((r) => r.table === table);
  if (!renamed) return row;
  const value = (row as Record<string, unknown>)[renamed.column];
  const names: Record<string, string> = renamed.names;
  return typeof value === 'string' && Object.hasOwn(names, value) ? { ...row, [renamed.column]: names[value] } : row;
}

function seedDefaults(db: Database) {
  DAY_LABELS.forEach((label, index) => {
    db.exec({ sql: 'INSERT OR IGNORE INTO daily_availability (day_index, day_label) VALUES (?, ?)', bind: [index, label] });
  });
  db.exec('INSERT OR IGNORE INTO cycle_config (id) VALUES (1)');
  db.exec('INSERT OR IGNORE INTO student_profile (id) VALUES (1)');
  db.exec('INSERT OR IGNORE INTO study_cursor (id) VALUES (1)');
}

/** Values saved before the fields enforced these limits. */
function limitStoredNumbers(db: Database) {
  db.exec(`
    UPDATE daily_availability SET net_hours = min(${HOURS_MAX}, round(net_hours, 2))
      WHERE net_hours <> min(${HOURS_MAX}, round(net_hours, 2));
    UPDATE subjects SET emphasis = round(emphasis, 2) WHERE emphasis <> round(emphasis, 2);
    UPDATE subjects SET points = round(points, 2) WHERE points <> round(points, 2);
    UPDATE subjects SET weight = round(weight, 2) WHERE weight <> round(weight, 2) AND round(weight, 2) > 0;
  `);
}

const hasTable = (db: Database, name: string) => rows(db, 'SELECT 1 FROM sqlite_master WHERE name = ?', [name]).length > 0;

/** The topics were first only the question ledger, and named after it. References follow the rename. */
function renameTopicsTable(db: Database) {
  if (!hasTable(db, 'question_topics') || hasTable(db, 'topics')) return;
  db.exec(`
    ALTER TABLE question_topics RENAME TO topics;
    ALTER TABLE topics RENAME COLUMN topic TO title;
  `);
}

export function migrate(db: Database) {
  // Per connection, and ignored inside a transaction, so it runs first.
  db.exec('PRAGMA foreign_keys = ON');
  // Overwrites deleted rows, so restoring the defaults leaves no personal data in the file.
  db.exec('PRAGMA secure_delete = ON');
  db.transaction(() => {
    // Only a database that never held anything gets the default catalog: later edits are the student's.
    const fresh = !hasTable(db, 'subjects');
    renameTopicsTable(db);
    db.exec(SCHEMA);
    addMissingColumns(db);
    widenRounds(db);
    moveQuestionTotals(db);
    seedDefaults(db);
    limitStoredNumbers(db);
    completeActivities(db);
    if (fresh) restoreCatalog(db);
    else replaceNoticeAreas(db);
  });
  renameStoredValues(db);
}

/** The subjects of the cycle, and the ones that left it with history. */
const orderedSubjects = (db: Database) =>
  rows<Subject>(
    db,
    `SELECT id, name, emphasis, sort_order, module_id, points, weight, accuracy_target, color, activated_on, active_days,
            foundation_emphasis, short_name, is_custom, in_cycle
     FROM subjects WHERE in_cycle IS NOT NULL ORDER BY sort_order ASC, id ASC`,
  );

const selectActivities = (db: Database, where = '') =>
  rows<Activity>(
    db,
    `SELECT id, date, subject_id, topic_id, minutes, duration_seconds, start_time, mode, notes, pause_seconds, pause_count,
            questions_total, questions_correct, question_type, pages_read, review_round, review_set_date
     FROM activities ${where} ORDER BY date, start_time, id`,
  );

/** Without reading the rest of the history, which grows without bound. */
const activityById = (db: Database, id: number): Activity | undefined => selectActivities(db, `WHERE id = ${Number(id)}`)[0];

/** One reader per slice of the state, so a write can re-read only what it touched. */
const SLICES: { [K in keyof AppState]: (db: Database) => AppState[K] } = {
  days: (db) => rows<Day>(db, 'SELECT day_index, day_label, net_hours FROM daily_availability ORDER BY day_index'),
  config: (db) => {
    const [{ review_gaps, ...config }] = rows<Omit<Config, 'review_gaps'> & { review_gaps: string }>(
      db,
      `SELECT cycle_divisor, target_subject_count, ideal_min_minutes, ideal_max_minutes, review_gaps, accuracy_target,
              scheduling_mode, base_block_minutes
       FROM cycle_config WHERE id = 1`,
    );
    return { ...config, review_gaps: review_gaps.split(',').map(Number) };
  },
  subjects: orderedSubjects,
  modules: (db) => rows<StudyModule>(db, 'SELECT id, name, sort_order, color FROM modules ORDER BY sort_order ASC, id ASC'),
  profile: (db) =>
    rows<StudentProfile>(
      db,
      `SELECT full_name, education, birth_date, next_exam, exam_date, approvals, target_area, experience_level,
              target_daily_hours, ramp_start, ramp_hours, ramp_applied, onboarded_on, plan_start, study_phase
       FROM student_profile WHERE id = 1`,
    )[0],
  progress: (db) => rows<SubjectProgress>(db, 'SELECT * FROM subject_progress'),
  cursor: (db) =>
    rows<StudyCursor>(
      db,
      'SELECT stopped_subject_id, next_subject_id, elapsed_minutes, updated_on FROM study_cursor WHERE id = 1',
    )[0],
  questions: (db) => questionTopics(db),
  studyLog: (db) => rows<StudyLogEntry>(db, 'SELECT date, subject_id, minutes FROM study_log ORDER BY date, subject_id'),
  activities: (db) => selectActivities(db),
  catalog: curriculum,
  mockExams: (db) => {
    const results = rows<MockResult & { exam_id: number }>(db, 'SELECT * FROM mock_exam_results ORDER BY id');
    return rows<Omit<MockExam, 'results'>>(
      db,
      'SELECT id, date, title, total, correct, score, notes FROM mock_exams ORDER BY date, id',
    ).map((exam) => ({
      ...exam,
      results: results.filter((r) => r.exam_id === exam.id).map(({ exam_id: _, ...result }) => result),
    }));
  },
};

const ALL_SLICES = Object.keys(SLICES) as (keyof AppState)[];

function read(db: Database, ...keys: (keyof AppState)[]): Partial<AppState> {
  return Object.fromEntries(keys.map((key) => [key, SLICES[key](db)]));
}

export const getState = (db: Database) => read(db, ...ALL_SLICES) as AppState;

export function updateDay(db: Database, dayIndex: number, netHours: number) {
  db.exec({ sql: 'UPDATE daily_availability SET net_hours = ? WHERE day_index = ?', bind: [netHours, dayIndex] });
}

export function updateConfig(db: Database, patch: Pick<Config, 'target_subject_count'>) {
  db.exec({ sql: 'UPDATE cycle_config SET target_subject_count = ? WHERE id = 1', bind: [patch.target_subject_count] });
}

export function setScheduling(db: Database, mode: SchedulingMode, blockMinutes: number | null) {
  const block = blockMinutes ?? SLICES.config(db).base_block_minutes;
  const fits = block === null ? mode === 'proportional' : Number.isInteger(block) && block >= 1 && block <= MAX_BLOCK_MINUTES;
  if (!SCHEDULING_MODES.includes(mode) || !fits) throw new Error(msg.badScheduling);
  db.exec({ sql: 'UPDATE cycle_config SET scheduling_mode = ?, base_block_minutes = ? WHERE id = 1', bind: [mode, block] });
}

export function setReviewGaps(db: Database, gaps: number[]) {
  const valid = (gap: number) => Number.isInteger(gap) && gap >= 1 && gap <= MAX_REVIEW_GAP;
  if (gaps.length < 1 || gaps.length > MAX_REVIEWS || !gaps.every(valid)) throw new Error(msg.badGaps);
  db.exec({ sql: 'UPDATE cycle_config SET review_gaps = ? WHERE id = 1', bind: [gaps.join(',')] });
}

/** Null and undefined leave the target to the level above. */
function checkTarget(percent: number | null | undefined) {
  if (percent === null || percent === undefined) return;
  if (!Number.isInteger(percent) || percent < MIN_ACCURACY_TARGET || percent > MAX_ACCURACY_TARGET) {
    throw new Error(msg.badTarget);
  }
}

export function setAccuracyTarget(db: Database, percent: number) {
  if (percent === null) throw new Error(msg.badTarget);
  checkTarget(percent);
  db.exec({ sql: 'UPDATE cycle_config SET accuracy_target = ? WHERE id = 1', bind: [percent] });
}

function refuseTakenName(subjects: { id: number; name: string }[], name: string, id?: number) {
  if (isNameTaken(subjects, name, id)) throw new Error(common.nameTaken(name));
}

const namedSubjects = (db: Database) => rows<{ id: number; name: string; in_cycle: number | null }>(db, 'SELECT id, name, in_cycle FROM subjects');

/** A name the catalog already has brings that subject, with its topics, into the cycle. */
export function addSubject(db: Database, name = '', moduleId: number | null = null) {
  // A savepoint, as the set-up adds its subjects inside a transaction of its own.
  db.savepoint(() => {
    const subjects = namedSubjects(db);
    const known = name.trim() && subjects.find((s) => s.in_cycle !== 1 && normalize(s.name) === normalize(name));
    if (known) return joinCycle(db, known.id, moduleId);
    refuseTakenName(subjects, name);
    db.exec({
      sql: `INSERT INTO subjects (name, module_id, sort_order)
            SELECT ?, ?, COALESCE(MAX(sort_order) + 1, 0) FROM subjects WHERE in_cycle IS NOT NULL`,
      bind: [name, moduleId],
    });
  });
}

const activate = (db: Database, id: number, today: string) =>
  db.exec({ sql: 'UPDATE subjects SET activated_on = ? WHERE id = ? AND activated_on IS NULL', bind: [today, id] });

/**
 * Starting keeps in the cycle what the plan holds, in order, and queues the rest. Stopping brings every subject
 * back and dates its return, so that a later start counts the time it was in the cycle and none it waited.
 */
function writePlan(db: Database, start: string | null, today: string) {
  db.exec({ sql: 'UPDATE student_profile SET plan_start = ? WHERE id = 1', bind: [start] });
  // How long each subject has been studied outlives the plan.
  db.exec({
    sql: `UPDATE subjects SET active_days = active_days + max(0, CAST(julianday(?) - julianday(activated_on) AS INTEGER))
          WHERE activated_on IS NOT NULL`,
    bind: [today],
  });
  if (start === null) {
    db.exec({ sql: 'UPDATE subjects SET activated_on = ?', bind: [today] });
    return;
  }
  // Without a date, no plan has counted this subject's days: its first session says when it started.
  db.exec({
    sql: `UPDATE subjects SET active_days = max(active_days, coalesce(
            CAST(julianday(?) - julianday((SELECT min(date) FROM activities WHERE subject_id = subjects.id)) AS INTEGER), 0))
          WHERE activated_on IS NULL`,
    bind: [start],
  });
  db.exec('UPDATE subjects SET activated_on = NULL');
  for (const subject of orderedSubjects(db).filter(isActive).slice(0, activeCap(start, start))) activate(db, subject.id, start);
}

export function setPlan(db: Database, on: boolean, today: string) {
  if (!isDay(today)) throw new Error(msg.badPlanDate);
  db.transaction(() => {
    // Starting again must not move Day 1, nor stopping again the date the subjects came back.
    if (on === (SLICES.profile(db).plan_start !== null)) return;
    writePlan(db, on ? today : null, today);
  });
}

export function activateSubject(db: Database, id: number, today: string, override = false) {
  if (!isDay(today)) throw new Error(msg.badPlanDate);
  db.transaction(() => {
    const { plan_start } = SLICES.profile(db);
    const subjects = orderedSubjects(db);
    const subject = subjects.find((s) => s.id === id);
    if (plan_start === null || !subject || !isActive(subject) || !isQueued(subject, plan_start)) return;
    const cap = activeCap(plan_start, today);
    const active = subjects.filter((s) => isActive(s) && !isQueued(s, plan_start)).length;
    if (active >= cap && !override) throw new Error(msg.overCap(cap));
    activate(db, id, today);
  });
}

/** The days it was in the cycle are kept, so that activating it again resumes its age. */
export function queueSubject(db: Database, id: number, today: string) {
  if (!isDay(today)) throw new Error(msg.badPlanDate);
  db.exec({
    sql: `UPDATE subjects SET active_days = active_days + max(0, CAST(julianday(?) - julianday(activated_on) AS INTEGER)),
            activated_on = NULL WHERE id = ? AND activated_on IS NOT NULL`,
    bind: [today, id],
  });
}

const EDITABLE_SUBJECT_FIELDS: Record<keyof SubjectPatch, string> = {
  name: 'name',
  emphasis: 'emphasis',
  module_id: 'module_id',
  points: 'points',
  weight: 'weight',
  accuracy_target: 'accuracy_target',
  color: 'color',
};

export function updateSubject(db: Database, id: number, patch: SubjectPatch) {
  if (patch.name !== undefined) {
    const subjects = namedSubjects(db);
    const current = subjects.find((s) => s.id === id);
    // A name that was already doubled may still be saved again.
    if (current && normalize(current.name) !== normalize(patch.name)) refuseTakenName(subjects, patch.name, id);
  }
  checkTarget(patch.accuracy_target);
  updateFields(db, 'subjects', 'id', id, EDITABLE_SUBJECT_FIELDS, patch);
}

export function setEmphases(db: Database, changes: EmphasisChange[]) {
  db.transaction(() => {
    changes.forEach(({ id, emphasis }) => updateSubject(db, id, { emphasis }));
  });
}

export function addModule(db: Database, name: string) {
  db.exec({
    sql: 'INSERT INTO modules (name, sort_order) SELECT ?, COALESCE(MAX(sort_order) + 1, 0) FROM modules',
    bind: [name],
  });
}

export function renameModule(db: Database, id: number, name: string) {
  db.exec({ sql: 'UPDATE modules SET name = ? WHERE id = ?', bind: [name, id] });
}

export function setModuleColor(db: Database, id: number, color: number | null) {
  db.exec({ sql: 'UPDATE modules SET color = ? WHERE id = ?', bind: [color, id] });
}

/** Its subjects stay in the cycle, just without a module. */
export function deleteModule(db: Database, id: number): Deleted | undefined {
  return db.transaction(() => {
    const module = SLICES.modules(db).find((m) => m.id === id);
    if (!module) return;
    const subjectIds = orderedSubjects(db).filter((s) => s.module_id === id).map((s) => s.id);
    db.exec({ sql: 'DELETE FROM modules WHERE id = ?', bind: [id] });
    return { kind: 'module' as const, module, subjectIds };
  });
}

/** Puts the subject at position `to` (0-based), shifting the ones in between. */
export function moveSubject(db: Database, id: number, to: number) {
  db.transaction(() => {
    const ids = orderedSubjects(db).map((s) => s.id);
    const from = ids.indexOf(id);
    if (from < 0 || to < 0 || to >= ids.length || from === to) return;
    ids.splice(to, 0, ...ids.splice(from, 1));
    writeOrder(db, ids);
  });
}

export function deleteSubject(db: Database, id: number): Deleted | undefined {
  return db.transaction(() => {
    const subject = orderedSubjects(db).find((s) => s.id === id);
    if (!subject) return;
    const cursor = SLICES.cursor(db);
    // One of the catalog only leaves the cycle: deleting it for good is done in the catalog.
    if (isLinked(db, id)) {
      leaveCycle(db, id);
      return { kind: 'left' as const, subject, stopped: cursor.stopped_subject_id === id, next: cursor.next_subject_id === id };
    }
    const deleted: Deleted = {
      kind: 'subject',
      subject,
      progress: SLICES.progress(db).find((p) => p.subject_id === id) ?? null,
      studyLog: SLICES.studyLog(db).filter((e) => e.subject_id === id),
      stopped: cursor.stopped_subject_id === id,
      next: cursor.next_subject_id === id,
      topicIds: questionTopics(db).filter((t) => t.subject_id === id).map((t) => t.id),
      activities: SLICES.activities(db).filter((a) => a.subject_id === id),
      mockResultIds: SLICES.mockExams(db).flatMap((e) => e.results.filter((r) => r.subject_id === id).map((r) => r.id)),
    };
    db.exec({ sql: 'DELETE FROM subjects WHERE id = ?', bind: [id] });
    writeOrder(db, orderedSubjects(db).map((s) => s.id));
    return deleted;
  });
}

/**
 * Switches the study phase with the emphases the student accepted. Entering the sprint keeps what they were, so
 * that leaving it can propose them back.
 */
export function setStudyPhase(db: Database, phase: StudyPhase, changes: EmphasisChange[], today: string) {
  db.transaction(() => {
    const { study_phase, exam_date } = SLICES.profile(db);
    if (!STUDY_PHASES.includes(phase)) throw new Error(msg.badPhase);
    if (phase === study_phase) return;
    if (phase === 'post') {
      if (!isDay(today) || daysToExam(exam_date, today) === null) throw new Error(msg.phaseNeedsExam);
      for (const { id } of changes) db.exec({ sql: 'UPDATE subjects SET foundation_emphasis = emphasis WHERE id = ?', bind: [id] });
      // The notice is out, so nothing waits in the progressive plan's queue.
      if (SLICES.profile(db).plan_start !== null) for (const subject of orderedSubjects(db).filter(isActive)) activate(db, subject.id, today);
    }
    changes.forEach(({ id, emphasis }) => updateSubject(db, id, { emphasis }));
    if (phase === 'pre') db.exec('UPDATE subjects SET foundation_emphasis = NULL');
    db.exec({ sql: 'UPDATE student_profile SET study_phase = ? WHERE id = 1', bind: [phase] });
  });
}

export function resetDefaults(db: Database) {
  db.transaction(() => {
    db.exec(`
      DELETE FROM subject_progress;
      DELETE FROM study_cursor;
      DELETE FROM student_profile;
      DELETE FROM daily_availability;
      DELETE FROM cycle_config;
      DELETE FROM topics;
      DELETE FROM exam_areas;
      DELETE FROM subjects;
      DELETE FROM modules;
      DELETE FROM study_log;
      DELETE FROM activities;
      DELETE FROM mock_exams;
    `);
    seedDefaults(db);
    restoreCatalog(db);
  });
}

const PROFILE_COLUMNS: Record<keyof ProfilePatch, string> = {
  fullName: 'full_name',
  education: 'education',
  birthDate: 'birth_date',
  nextExam: 'next_exam',
  examDate: 'exam_date',
  approvals: 'approvals',
  targetArea: 'target_area',
};

const PROGRESS_COLUMNS: Record<keyof ProgressPatch, string> = {
  totalLessons: 'total_lessons',
  currentLesson: 'current_lesson',
  pageStart: 'page_start',
  pageEnd: 'page_end',
  studiedMinutes: 'studied_minutes',
  questionStart: 'question_start',
  questionEnd: 'question_end',
  lastStudiedOn: 'last_studied_on',
};

const CURSOR_COLUMNS: Record<keyof CursorPatch, string> = {
  stoppedSubjectId: 'stopped_subject_id',
  nextSubjectId: 'next_subject_id',
  elapsedMinutes: 'elapsed_minutes',
  updatedOn: 'updated_on',
};

/** Writes only the fields present in `patch`. Column names come from the fixed maps above. */
function updateFields<P extends object>(
  db: Database,
  table: string,
  key: string,
  keyValue: number,
  columns: Record<keyof P, string>,
  patch: P,
) {
  const fields = (Object.keys(columns) as (keyof P)[]).filter((field) => patch[field] !== undefined);
  if (fields.length === 0) return;
  db.exec({
    sql: `UPDATE ${table} SET ${fields.map((f) => `${columns[f]} = ?`).join(', ')} WHERE ${key} = ?`,
    bind: [...fields.map((f) => patch[f] as string | number | null), keyValue],
  });
}

export function updateProfile(db: Database, patch: ProfilePatch) {
  updateFields(db, 'student_profile', 'id', 1, PROFILE_COLUMNS, patch);
}

/**
 * The first set-up, stored whole or not at all: who studies, for what, the subjects of the area, and the
 * week's hours, which are the ramp-up's first ones when it was accepted.
 */
export function completeOnboarding(db: Database, input: OnboardingInput, today: string) {
  const { level, examDate } = input;
  const [fullName, targetArea, goal] = [input.fullName, input.targetArea, input.goal].map((text) => text.trim());
  const target = clampHours(input.dailyHours);
  const valid =
    fullName && targetArea && goal && EXPERIENCE_LEVELS.includes(level) && target > 0 &&
    isDay(today) && (examDate === null || (isDay(examDate) && examDate > today));
  if (!valid) throw new Error(msg.badOnboarding);
  const schedule = input.rampUp && rampAdvised(level, target) ? rampSchedule(target, today, examDate) : null;
  const hours = schedule ? schedule[0] : target;
  db.transaction(() => {
    db.exec({
      sql: `UPDATE student_profile SET full_name = ?, target_area = ?, next_exam = ?, experience_level = ?, exam_date = ?,
              target_daily_hours = ?, ramp_start = ?, ramp_hours = ?, ramp_applied = ?, onboarded_on = ?, study_phase = ? WHERE id = 1`,
      bind: [fullName, targetArea, goal, level, examDate, target, schedule && today, schedule?.join(',') ?? '', schedule && hours, today, defaultPhase(examDate, today)],
    });
    db.exec({ sql: 'UPDATE daily_availability SET net_hours = ?', bind: [hours] });
    if (input.scheduling) setScheduling(db, input.scheduling.mode, input.scheduling.blockMinutes);
    const queued = input.queued ?? [];
    for (const name of [...input.subjects, ...queued]) {
      if (!isNameTaken(orderedSubjects(db).filter((s) => s.in_cycle === 1), name)) addSubject(db, name);
    }
    if (input.areaId !== undefined) {
      db.exec({
        sql: `UPDATE subjects SET weight = (SELECT default_weight FROM area_subjects WHERE area_id = ?1 AND subject_id = subjects.id)
              WHERE weight IS NULL AND in_cycle = 1 AND id IN (SELECT subject_id FROM area_subjects WHERE area_id = ?1)`,
        bind: [input.areaId],
      });
    }
    if (queued.length === 0) return;
    writePlan(db, today, today);
    for (const subject of orderedSubjects(db)) {
      if (queued.some((name) => normalize(name) === normalize(subject.name))) queueSubject(db, subject.id, today);
    }
  });
}

/** Raises the availability to the week of the ramp-up that `today` falls in. */
export function advanceRampUp(db: Database, today: string) {
  db.transaction(() => {
    const step = rampStep(SLICES.profile(db), SLICES.days(db), today);
    if (!step) return;
    db.exec({ sql: 'UPDATE daily_availability SET net_hours = ? WHERE net_hours = ?', bind: [step.to, step.from] });
    db.exec({ sql: 'UPDATE student_profile SET ramp_applied = ? WHERE id = 1', bind: [step.to] });
  });
}

/**
 * Dates a change of a subject's total: time added counts for `today`, time taken back comes off the
 * latest days first, so fixing a typo made last week doesn't leave it in the history.
 */
function logStudy(db: Database, subjectId: number, delta: number, today: string) {
  if (delta > 0) {
    db.exec({
      sql: `INSERT INTO study_log (date, subject_id, minutes) VALUES (?, ?, ?)
            ON CONFLICT (date, subject_id) DO UPDATE SET minutes = minutes + excluded.minutes`,
      bind: [today, subjectId, delta],
    });
    return;
  }
  let left = -delta;
  // What was typed by hand, per day: the minutes of activities stay with their activities.
  const entries = rows<{ date: string; typed: number }>(
    db,
    `SELECT date, minutes - COALESCE(
       (SELECT SUM(a.minutes) FROM activities a WHERE a.subject_id = l.subject_id AND a.date = l.date), 0) AS typed
     FROM study_log l WHERE subject_id = ${Number(subjectId)} ORDER BY date DESC`,
  );
  for (const { date, typed } of entries) {
    if (left <= 0) break;
    const taken = Math.min(left, typed);
    if (taken <= 0) continue;
    removeFromLog(db, subjectId, date, taken);
    left -= taken;
  }
}

/** Takes minutes off one day of the log, dropping a day left without any. */
function removeFromLog(db: Database, subjectId: number, date: string, minutes: number) {
  db.exec({ sql: 'DELETE FROM study_log WHERE date = ? AND subject_id = ? AND minutes <= ?', bind: [date, subjectId, minutes] });
  db.exec({ sql: 'UPDATE study_log SET minutes = minutes - ? WHERE date = ? AND subject_id = ? AND minutes > ?', bind: [minutes, date, subjectId, minutes] });
}

export function updateSubjectProgress(db: Database, subjectId: number, patch: ProgressPatch, today?: string) {
  db.transaction(() => {
    db.exec({ sql: 'INSERT OR IGNORE INTO subject_progress (subject_id) VALUES (?)', bind: [subjectId] });
    if (today && patch.studiedMinutes !== undefined) {
      const [{ studied_minutes }] = rows<{ studied_minutes: number }>(
        db,
        `SELECT studied_minutes FROM subject_progress WHERE subject_id = ${Number(subjectId)}`,
      );
      const [{ registered }] = rows<{ registered: number }>(
        db,
        `SELECT COALESCE(SUM(minutes), 0) AS registered FROM activities WHERE subject_id = ${Number(subjectId)}`,
      );
      if (patch.studiedMinutes < registered) {
        throw new Error(msg.studiedBelow(registered));
      }
      logStudy(db, subjectId, patch.studiedMinutes - studied_minutes, today);
    }
    updateFields(db, 'subject_progress', 'subject_id', subjectId, PROGRESS_COLUMNS, patch);
  });
}

export function updateCursor(db: Database, patch: CursorPatch) {
  updateFields(db, 'study_cursor', 'id', 1, CURSOR_COLUMNS, patch);
}

export function advanceCursorBlock(db: Database, todayIso: string) {
  db.transaction(() => {
    const subjects = SLICES.subjects(db);
    const cursor = SLICES.cursor(db);
    const { plan_start } = SLICES.profile(db);
    const ids = subjects.filter((s) => isActive(s) && !isQueued(s, plan_start)).map((s) => s.id);
    if (ids.length === 0) return;
    const after = (id: number | null) => ids[(ids.indexOf(id ?? -1) + 1) % ids.length];
    // With no usable "next" (unset or since renamed to blank), continue from where the student stopped.
    const stopped =
      cursor.next_subject_id !== null && ids.includes(cursor.next_subject_id)
        ? cursor.next_subject_id
        : after(cursor.stopped_subject_id);
    updateCursor(db, {
      stoppedSubjectId: stopped,
      nextSubjectId: after(stopped),
      elapsedMinutes: 0,
      updatedOn: todayIso,
    });
  });
}

/** Makes a move in the cycle, answering with the position it replaced when it changed anything. */
function cursorMove(db: Database, move: () => void): StatePatch {
  const before = SLICES.cursor(db);
  move();
  const after = SLICES.cursor(db);
  const same = JSON.stringify(before) === JSON.stringify(after);
  return { cursor: after, deleted: same ? undefined : { kind: 'cursor', before, after } };
}

const TOPIC_FIELDS = 'id, title AS topic, priority, subject_id, accuracy_target, parent_topic_id, sort_order, is_custom';

/** The whole ledger, or only the topic with `id`. */
function questionTopics(db: Database, id?: number): QuestionTopic[] {
  const where = (column: string) => (id === undefined ? '' : `WHERE ${column} = ${Number(id)}`);
  const stored = rows<Round & { topic_id: number; round: number }>(db, `SELECT * FROM question_rounds ${where('topic_id')}`);
  const byKey = new Map(stored.map(({ topic_id, round, ...rest }) => [`${topic_id}:${round}`, rest]));
  // The ledger holds the topics of the listed subjects, and those of none.
  const listed = '(subject_id IS NULL OR subject_id IN (SELECT id FROM subjects WHERE in_cycle IS NOT NULL))';
  return rows<Omit<QuestionTopic, 'rounds'>>(
    db,
    `SELECT ${TOPIC_FIELDS} FROM topics WHERE ${listed}${id === undefined ? '' : ` AND id = ${Number(id)}`} ORDER BY id`,
  ).map((topic) => ({
    ...topic,
    rounds: Array.from(
      { length: ROUND_COUNT },
      (_, i) => byKey.get(`${topic.id}:${i}`) ?? { date: null, total: null, correct: null },
    ),
  }));
}

/** A topic as stored now, or its removal if there is none. */
function topicPatch(db: Database, id: number): StatePatch {
  const [topic] = questionTopics(db, id);
  return topic ? { topic } : { removedTopicId: id };
}

/** What saving or deleting an activity changes: its time, and the passes of the topic it names. */
const activityPatch = (db: Database, topicId: number | null): StatePatch => ({
  ...read(db, 'progress', 'studyLog', 'activities'),
  ...(topicId === null ? {} : topicPatch(db, topicId)),
});

function writeRound(db: Database, topicId: number, index: number, round: Round) {
  db.exec({
    sql: `INSERT INTO question_rounds (topic_id, round, date, total, correct) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT (topic_id, round) DO UPDATE SET date = excluded.date, total = excluded.total, correct = excluded.correct`,
    bind: [topicId, index, round.date, round.total, round.correct],
  });
}

/** The first study's date lives in its round; its results are left as they are. */
function writeStudyDate(db: Database, topicId: number, date: string | null) {
  db.exec({
    sql: `INSERT INTO question_rounds (topic_id, round, date) VALUES (?, 0, ?)
          ON CONFLICT (topic_id, round) DO UPDATE SET date = excluded.date`,
    bind: [topicId, date],
  });
}

export function addQuestionTopic(db: Database, input: QuestionTopicInput): number {
  checkTarget(input.accuracyTarget);
  return db.transaction(() => {
    db.exec({
      sql: `INSERT INTO topics (title, priority, subject_id, accuracy_target, sort_order)
            SELECT ?1, ?2, ?3, ?4, COALESCE(MAX(sort_order) + 1, 0) FROM topics WHERE subject_id IS ?3`,
      bind: [input.topic, input.priority, input.subjectId, input.accuracyTarget ?? null],
    });
    const { id } = rows<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')[0];
    writeStudyDate(db, id, input.studyDate);
    return id;
  });
}

const QUESTION_COLUMNS = { topic: 'title', priority: 'priority', subjectId: 'subject_id', accuracyTarget: 'accuracy_target' };

export function updateQuestionTopic(db: Database, id: number, patch: Partial<QuestionTopicInput>) {
  const { studyDate, ...fields } = patch;
  checkTarget(fields.accuracyTarget);
  db.transaction(() => {
    // A topic taken to another subject leaves its parent and subtopics behind.
    if (fields.subjectId !== undefined && questionTopics(db, id)[0]?.subject_id !== fields.subjectId) {
      db.exec({ sql: 'UPDATE topics SET parent_topic_id = NULL WHERE id = ?1 OR parent_topic_id = ?1', bind: [id] });
    }
    updateFields(db, 'topics', 'id', id, QUESTION_COLUMNS, fields);
    if (studyDate !== undefined) writeStudyDate(db, id, studyDate);
  });
}

/** The schema holds the range, but an INTEGER column would take 2.5. */
function checkResult({ total, correct }: Pick<Round, 'total' | 'correct'>) {
  if (total === null && correct === null) return;
  if (total === null || correct === null) throw new Error(msg.missingResult);
  if (![total, correct].every((n) => Number.isSafeInteger(n) && n >= 0)) {
    throw new Error(msg.integers);
  }
  if (correct > total) throw new Error(msg.tooManyCorrect);
}

export function setQuestionRound(db: Database, id: number, index: number, round: Round) {
  checkResult(round);
  writeRound(db, id, index, round);
}

export function deleteQuestionTopic(db: Database, id: number): Deleted | undefined {
  return db.transaction(() => {
    const topic = rows<Omit<QuestionTopic, 'rounds'>>(db, `SELECT ${TOPIC_FIELDS} FROM topics WHERE id = ${Number(id)}`)[0];
    if (!topic) return;
    const rounds = rows<Round & { round: number }>(
      db,
      `SELECT round, date, total, correct FROM question_rounds WHERE topic_id = ${Number(id)}`,
    );
    const activityIds = SLICES.activities(db).filter((a) => a.topic_id === id).map((a) => a.id);
    const childIds = rows<{ id: number }>(db, `SELECT id FROM topics WHERE parent_topic_id = ${Number(id)}`).map((t) => t.id);
    db.exec({ sql: 'DELETE FROM topics WHERE id = ?', bind: [id] });
    return { kind: 'topic' as const, topic, rounds, activityIds, childIds };
  });
}

/** What the totals need of an activity. */
type Counted = Pick<Activity, 'subject_id' | 'date' | 'minutes'>;

/** Adds an activity's time to its subject's total and to its day. */
function countActivity(db: Database, { subject_id, date, minutes }: Counted) {
  db.exec({ sql: 'INSERT OR IGNORE INTO subject_progress (subject_id) VALUES (?)', bind: [subject_id] });
  db.exec({ sql: 'UPDATE subject_progress SET studied_minutes = studied_minutes + ? WHERE subject_id = ?', bind: [minutes, subject_id] });
  logStudy(db, subject_id, minutes, date);
}

/** The topic, if it still is a content of that subject. */
const contentOf = (db: Database, topicId: number | null, subjectId: number) =>
  topicId !== null &&
  rows(db, `SELECT 1 FROM topics WHERE id = ${Number(topicId)} AND subject_id = ${Number(subjectId)}`).length > 0
    ? topicId
    : null;

/** Takes an activity's time back off its subject's total and its day. */
function discountActivity(db: Database, { subject_id, date, minutes }: Counted) {
  db.exec({ sql: 'UPDATE subject_progress SET studied_minutes = max(0, studied_minutes - ?) WHERE subject_id = ?', bind: [minutes, subject_id] });
  removeFromLog(db, subject_id, date, minutes);
}

const isStartTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** The stored fields of what a screen sent, or the reason it can't be stored. */
function activityRow(db: Database, { date, startTime, subjectId, topicId, seconds, notes, questions, questionType = null, pages = null }: Omit<ActivityInput, 'mode' | 'pause'>) {
  if (!isDay(date)) throw new Error(msg.activityDate);
  if (startTime !== null && !isStartTime(startTime)) throw new Error(msg.startTime);
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > MAX_ACTIVITY_SECONDS) {
    throw new Error(msg.duration(MAX_ACTIVITY_MINUTES));
  }
  if (notes.length > MAX_NOTES_LENGTH) throw new Error(msg.notesLength(MAX_NOTES_LENGTH));
  if (!orderedSubjects(db).some((s) => s.id === subjectId)) throw new Error(common.chooseSubjectError);
  if (topicId !== null && contentOf(db, topicId, subjectId) === null) {
    throw new Error(msg.foreignTopic);
  }
  if (pages !== null && !(Number.isInteger(pages) && pages >= 0 && pages <= MAX_ACTIVITY_PAGES)) {
    throw new Error(msg.pages(MAX_ACTIVITY_PAGES));
  }
  const results = questions ?? { total: null, correct: null };
  checkResult(results);
  return {
    date,
    subject_id: subjectId,
    topic_id: topicId,
    minutes: Math.max(1, Math.round(seconds / 60)),
    duration_seconds: seconds,
    start_time: startTime,
    notes,
    questions_total: results.total,
    questions_correct: results.correct,
    question_type: questions ? questionType : null,
    pages_read: pages,
  };
}

function pauseColumns({ mode, pause }: ActivityInput) {
  if (mode !== 'timer' || !pause) return { pause_seconds: null, pause_count: null };
  if (![pause.seconds, pause.count].every((n) => Number.isSafeInteger(n) && n >= 0)) throw new Error(msg.badPauses);
  return { pause_seconds: pause.seconds, pause_count: pause.count };
}

/** What a session puts on the pass it does. A review without questions was still done: 0 of 0. */
function sessionRound(activity: Activity, index: number, firstStudy: string | null): Round {
  const none = index === 0 ? null : 0;
  return {
    date: index === 0 ? firstStudy : activity.date,
    total: activity.questions_total ?? none,
    correct: activity.questions_correct ?? none,
  };
}

/** Whether the pass still holds what the session put there, not changed by hand since. */
function holds(round: Round, activity: Activity, index: number) {
  const put = sessionRound(activity, index, round.date);
  return round.date === put.date && round.total === put.total && round.correct === put.correct;
}

/** The pass a session recorded, while it still names the topic. */
function recorded(db: Database, { topic_id, review_round: index }: Activity) {
  if (topic_id === null || index === null) return null;
  const topic = questionTopics(db, topic_id)[0];
  return topic ? { topicId: topic_id, index, rounds: topic.rounds, round: topic.rounds[index] } : null;
}

/** A pass is recorded by one session: the others naming it let it go. */
function releasePass(db: Database, topicId: number, index: number) {
  db.exec({
    sql: 'UPDATE activities SET review_round = NULL, review_set_date = NULL WHERE topic_id = ? AND review_round = ?',
    bind: [topicId, index],
  });
}

/** Records on its topic the first study or the review that a session does, if it does one. */
function recordPass(db: Database, id: number) {
  const activity = activityById(db, id);
  if (!activity || activity.topic_id === null) return;
  const { rounds } = questionTopics(db, activity.topic_id)[0];
  const index = sessionPass(rounds, activity.date, activity.questions_total !== null, SLICES.config(db).review_gaps);
  if (index === null) return;
  releasePass(db, activity.topic_id, index);
  db.exec({
    sql: 'UPDATE activities SET review_round = ?, review_set_date = ? WHERE id = ?',
    bind: [index, rounds[index].date, id],
  });
  writeRound(db, activity.topic_id, index, sessionRound(activity, index, activity.date));
}

/**
 * Takes off the pass what a session put there, unless it was changed by hand since. A review is due
 * again; the first study keeps its date, which later reviews count from.
 */
function takeBackPass(db: Database, activity: Activity) {
  const pass = recorded(db, activity);
  if (!pass || !holds(pass.round, activity, pass.index)) return;
  const date = pass.index === 0 ? pass.round.date : activity.review_set_date;
  writeRound(db, pass.topicId, pass.index, { date, total: null, correct: null });
}

/** After an edit, the pass it recorded follows the session, unless it was changed by hand since. */
function followPass(db: Database, previous: Activity, activity: Activity) {
  const pass = recorded(db, previous);
  if (!pass || !holds(pass.round, previous, pass.index)) return;
  const { topicId, index, rounds, round } = pass;
  const next = sessionRound(activity, index, round.date === previous.date ? activity.date : round.date);
  if ('round' in checkRound(rounds, index, next, activity.date, SLICES.config(db).review_gaps)) writeRound(db, topicId, index, next);
}

export function addActivity(db: Database, input: ActivityInput) {
  db.transaction(() => {
    const row = { ...activityRow(db, input), mode: input.mode, ...pauseColumns(input) };
    insert(db, 'activities', row);
    const [{ id }] = rows<{ id: number }>(db, 'SELECT last_insert_rowid() AS id');
    countActivity(db, row);
    recordPass(db, id);
  });
}

/** The way it was registered and its pauses stay; everything else can be corrected. */
export function updateActivity(db: Database, id: number, input: Omit<ActivityInput, 'mode' | 'pause'>) {
  db.transaction(() => {
    const previous = activityById(db, id);
    if (!previous) throw new Error(msg.goneActivity);
    const row = activityRow(db, input);
    discountActivity(db, previous);
    db.exec({
      sql: `UPDATE activities SET ${Object.keys(row).map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
      bind: [...Object.values(row), id],
    });
    countActivity(db, row);
    if (row.topic_id === previous.topic_id) return followPass(db, previous, activityById(db, id)!);
    // Only a topic newly named records a pass: a first study the student cleared the date of stays cleared.
    takeBackPass(db, previous);
    db.exec({ sql: 'UPDATE activities SET review_round = NULL, review_set_date = NULL WHERE id = ?', bind: [id] });
    recordPass(db, id);
  });
}

export function deleteActivity(db: Database, id: number): Deleted | undefined {
  return db.transaction(() => {
    const activity = activityById(db, id);
    if (!activity) return;
    db.exec({ sql: 'DELETE FROM activities WHERE id = ?', bind: [id] });
    discountActivity(db, activity);
    takeBackPass(db, activity);
    return { kind: 'activity' as const, activity };
  });
}

/** The stored columns of an exam, or the reason it can't be stored. */
function mockRow(db: Database, input: MockExamInput) {
  if (!isDay(input.date)) throw new Error(msg.mockDate);
  const why = mockProblem(input);
  if (why) throw new Error(why);
  const known = new Set(orderedSubjects(db).map((s) => s.id));
  if (input.results.some((r) => r.subjectId !== null && !known.has(r.subjectId))) throw new Error(common.chooseSubjectError);
  const { date, title, total, correct, score, notes } = input;
  return { date, title: title.trim(), total, correct, score, notes };
}

function writeMockResults(db: Database, examId: number, results: MockExamInput['results']) {
  db.exec({ sql: 'DELETE FROM mock_exam_results WHERE exam_id = ?', bind: [examId] });
  for (const { subjectId, total, correct } of results) {
    insert(db, 'mock_exam_results', { exam_id: examId, subject_id: subjectId, total, correct });
  }
}

export function addMockExam(db: Database, input: MockExamInput) {
  db.transaction(() => {
    insert(db, 'mock_exams', mockRow(db, input));
    const { id } = rows<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')[0];
    writeMockResults(db, id, input.results);
  });
}

export function updateMockExam(db: Database, id: number, input: MockExamInput) {
  db.transaction(() => {
    if (!SLICES.mockExams(db).some((e) => e.id === id)) throw new Error(msg.goneMock);
    const row = mockRow(db, input);
    db.exec({
      sql: `UPDATE mock_exams SET ${Object.keys(row).map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
      bind: [...Object.values(row), id],
    });
    writeMockResults(db, id, input.results);
  });
}

export function deleteMockExam(db: Database, id: number): Deleted | undefined {
  return db.transaction(() => {
    const exam = SLICES.mockExams(db).find((e) => e.id === id);
    if (!exam) return;
    db.exec({ sql: 'DELETE FROM mock_exams WHERE id = ?', bind: [id] });
    return { kind: 'mock' as const, exam };
  });
}

/** Points the cursor back at a subject, where nothing was chosen since. */
function restoreCursor(db: Database, subjectId: number, stopped: boolean, next: boolean) {
  for (const [column, pointed] of [
    ['stopped_subject_id', stopped],
    ['next_subject_id', next],
  ] as const) {
    if (pointed) db.exec({ sql: `UPDATE study_cursor SET ${column} = ? WHERE ${column} IS NULL`, bind: [subjectId] });
  }
}

/**
 * Puts back what a delete removed, under its old id. Links are only restored where nothing was
 * chosen since, and a link to something deleted in the meantime is left empty.
 */
export function restore(db: Database, deleted: Deleted) {
  db.transaction(() => {
    if (deleted.kind === 'cursor') {
      const { before, after } = deleted;
      // Only the latest move: undoing an earlier one would also drop what came after it.
      if (JSON.stringify(SLICES.cursor(db)) !== JSON.stringify(after)) throw new Error(msg.cursorMoved);
      const known = new Set(orderedSubjects(db).map((s) => s.id));
      const kept = (id: number | null) => (id !== null && known.has(id) ? id : null);
      updateCursor(db, {
        stoppedSubjectId: kept(before.stopped_subject_id),
        nextSubjectId: kept(before.next_subject_id),
        elapsedMinutes: before.elapsed_minutes,
        updatedOn: before.updated_on,
      });
    } else if (deleted.kind === 'module') {
      insert(db, 'modules', deleted.module);
      for (const id of deleted.subjectIds) {
        db.exec({ sql: 'UPDATE subjects SET module_id = ? WHERE id = ? AND module_id IS NULL', bind: [deleted.module.id, id] });
      }
    } else if (deleted.kind === 'left') {
      const { subject } = deleted;
      const others = orderedSubjects(db).map((s) => s.id).filter((id) => id !== subject.id);
      const module = SLICES.modules(db).some((m) => m.id === subject.module_id);
      db.exec({
        sql: 'UPDATE subjects SET in_cycle = ?, module_id = ?, activated_on = ? WHERE id = ?',
        bind: [subject.in_cycle, module ? subject.module_id : null, subject.activated_on, subject.id],
      });
      others.splice(subject.sort_order, 0, subject.id);
      writeOrder(db, others);
      restoreCursor(db, subject.id, deleted.stopped, deleted.next);
    } else if (deleted.kind === 'mock') {
      const { results, ...exam } = deleted.exam;
      insert(db, 'mock_exams', exam);
      const known = new Set(orderedSubjects(db).map((s) => s.id));
      for (const result of results) {
        const subject_id = known.has(result.subject_id!) ? result.subject_id : null;
        insert(db, 'mock_exam_results', { ...result, subject_id, exam_id: exam.id });
      }
    } else if (deleted.kind === 'activity') {
      const { activity } = deleted;
      if (!orderedSubjects(db).some((s) => s.id === activity.subject_id)) {
        throw new Error(msg.goneSubject);
      }
      const topic_id = contentOf(db, activity.topic_id, activity.subject_id);
      // Not the pass another session recorded in the meantime, nor one of a topic no longer there.
      const taken =
        topic_id === null ||
        rows(db, `SELECT 1 FROM activities WHERE topic_id = ${Number(topic_id)} AND review_round = ${Number(activity.review_round)}`).length > 0;
      const restored = { ...activity, topic_id, ...(taken && { review_round: null, review_set_date: null }) };
      insert(db, 'activities', restored);
      countActivity(db, restored);
      const pass = recorded(db, restored);
      if (pass && pass.round.total === null) {
        const put = sessionRound(restored, pass.index, pass.round.date ?? restored.date);
        if (put.total !== null) writeRound(db, pass.topicId, pass.index, put);
      }
    } else if (deleted.kind === 'topic') {
      const { topic, subject_id, parent_topic_id, ...rest } = deleted.topic;
      const kept = orderedSubjects(db).some((s) => s.id === subject_id);
      const parent = parent_topic_id !== null && contentOf(db, parent_topic_id, subject_id!) !== null;
      insert(db, 'topics', { ...rest, title: topic, subject_id: kept ? subject_id : null, parent_topic_id: parent ? parent_topic_id : null });
      for (const id of deleted.childIds) {
        db.exec({
          sql: 'UPDATE topics SET parent_topic_id = ? WHERE id = ? AND parent_topic_id IS NULL AND subject_id IS ?',
          bind: [deleted.topic.id, id, kept ? subject_id : null],
        });
      }
      for (const round of deleted.rounds) insert(db, 'question_rounds', { topic_id: deleted.topic.id, ...round });
      for (const id of deleted.activityIds) {
        db.exec({ sql: 'UPDATE activities SET topic_id = ? WHERE id = ? AND topic_id IS NULL', bind: [deleted.topic.id, id] });
      }
    } else {
      const { subject, progress, studyLog, topicIds } = deleted;
      const others = orderedSubjects(db);
      refuseTakenName(others, subject.name);
      const module = SLICES.modules(db).some((m) => m.id === subject.module_id);
      insert(db, 'subjects', { ...subject, module_id: module ? subject.module_id : null });
      const ids = others.map((s) => s.id);
      ids.splice(subject.sort_order, 0, subject.id);
      writeOrder(db, ids);
      if (progress) insert(db, 'subject_progress', progress);
      for (const entry of studyLog) insert(db, 'study_log', entry);
      const topics = new Set(questionTopics(db).map((t) => t.id));
      for (const activity of deleted.activities) {
        insert(db, 'activities', { ...activity, topic_id: topics.has(activity.topic_id!) ? activity.topic_id : null });
      }
      restoreCursor(db, subject.id, deleted.stopped, deleted.next);
      for (const id of deleted.mockResultIds) {
        db.exec({ sql: 'UPDATE mock_exam_results SET subject_id = ? WHERE id = ? AND subject_id IS NULL', bind: [subject.id, id] });
      }
      for (const id of topicIds) {
        db.exec({ sql: 'UPDATE topics SET subject_id = ? WHERE id = ? AND subject_id IS NULL', bind: [subject.id, id] });
      }
    }
  });
}

/** Parents before the rows that refer to them. */
const TABLES = [
  'modules',
  'subjects',
  'exam_areas',
  'area_subjects',
  'daily_availability',
  'cycle_config',
  'student_profile',
  'subject_progress',
  'study_cursor',
  'topics',
  'question_rounds',
  'study_log',
  'activities',
  'mock_exams',
  'mock_exam_results',
];

/** Tables a backup made before they existed doesn't have. */
const ADDED_TABLES = new Set(['exam_areas', 'area_subjects', 'activities', 'mock_exams', 'mock_exam_results']);

/** The topics' table and its name column, as backups made before the catalog had them. */
function renamedTables(tables: Record<string, unknown>) {
  const { question_topics: old, ...rest } = tables;
  if (old === undefined || 'topics' in rest) return tables;
  if (!Array.isArray(old)) return { ...rest, topics: old };
  const topics = old.map((row) => {
    if (!isObject(row)) return row;
    const { topic, ...other } = row;
    return { ...other, title: topic };
  });
  return { ...rest, topics };
}

export function exportData(db: Database): Backup {
  const tables = Object.fromEntries(TABLES.map((t) => [t, rows<Backup['tables'][string][number]>(db, `SELECT * FROM ${t}`)]));
  return { app: STORAGE_ID, version: 1, exportedAt: new Date().toISOString(), tables };
}

const DATE_COLUMNS = new Set(['date', 'birth_date', 'exam_date', 'last_studied_on', 'updated_on', 'ramp_start', 'onboarded_on', 'review_set_date', 'plan_start', 'activated_on']);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isDay = (value: string) => {
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
};

/** SQLite would keep text in a number column, so types are checked here; the schema checks the rest. */
function fits(value: unknown, column: string, type: string) {
  if (value === null) return true;
  if (type === 'TEXT') return typeof value === 'string' && (!DATE_COLUMNS.has(column) || isDay(value));
  return type === 'INTEGER' ? Number.isSafeInteger(value) : Number.isFinite(value);
}

/** Replaces everything with the content of a backup, or changes nothing. */
export function importData(db: Database, data: unknown) {
  if (!isObject(data) || data.app !== STORAGE_ID || !isObject(data.tables)) throw new Error(msg.notABackup);
  const tables = renamedTables(data.tables);
  if (data.version !== 1 || Object.keys(tables).some((t) => !TABLES.includes(t))) throw new Error(msg.newerBackup);
  const checked = TABLES.map((table) => {
    const list = tables[table] ?? (ADDED_TABLES.has(table) ? [] : undefined);
    if (!Array.isArray(list)) throw new Error(msg.badBackup);
    const types = new Map(
      rows<{ name: string; type: string }>(db, `PRAGMA table_info(${table})`).map((c) => [c.name, c.type]),
    );
    for (const row of list) {
      if (!isObject(row)) throw new Error(msg.badBackup);
      // Column names go into the SQL, so only the known ones may pass.
      for (const [column, value] of Object.entries(row)) {
        const type = types.get(column);
        if (type === undefined) throw new Error(msg.newerBackup);
        if (!fits(value, column, type)) throw new Error(msg.badBackup);
      }
    }
    return [table, list as object[]] as const;
  });
  try {
    db.transaction(() => {
      // A topic may come before the one it is under.
      db.exec('PRAGMA defer_foreign_keys = ON');
      for (const table of [...TABLES].reverse()) db.exec(`DELETE FROM ${table}`);
      for (const [table, list] of checked) for (const row of list) insert(db, table, renamedRow(table, row));
      seedDefaults(db);
      limitStoredNumbers(db);
      completeActivities(db);
      const { review_gaps } = SLICES.config(db);
      setReviewGaps(db, review_gaps);
    });
  } catch (error) {
    console.warn('The backup was refused.', error);
    throw new Error(msg.badBackup);
  }
}

type Writes = Exclude<keyof Requests, 'init' | 'setLocale' | 'getState' | 'exportData'>;

/**
 * Every write with what it has to send back. A slice belongs in the list if the write, or a foreign
 * key action it sets off, can change it: `tests/patch.test.ts` checks this against `getState`.
 */
export const WRITES: { [M in Writes]: (db: Database, ...args: Requests[M]['args']) => StatePatch } = {
  updateDay: (db, ...args) => (updateDay(db, ...args), read(db, 'days')),
  updateConfig: (db, patch) => (updateConfig(db, patch), read(db, 'config')),
  setReviewGaps: (db, gaps) => (setReviewGaps(db, gaps), read(db, 'config')),
  setScheduling: (db, ...args) => (setScheduling(db, ...args), read(db, 'config')),
  setAccuracyTarget: (db, percent) => (setAccuracyTarget(db, percent), read(db, 'config')),
  addSubject: (db, ...args) => (addSubject(db, ...args), read(db, 'subjects', 'questions', 'catalog')),
  updateSubject: (db, ...args) => (updateSubject(db, ...args), read(db, 'subjects', 'catalog')),
  setEmphases: (db, changes) => (setEmphases(db, changes), read(db, 'subjects')),
  moveSubject: (db, ...args) => (moveSubject(db, ...args), read(db, 'subjects')),
  deleteSubject: (db, id) => {
    const deleted = deleteSubject(db, id);
    return { ...read(db, 'subjects', 'progress', 'cursor', 'questions', 'studyLog', 'activities', 'mockExams', 'catalog'), deleted };
  },
  addModule: (db, name) => (addModule(db, name), read(db, 'modules')),
  renameModule: (db, ...args) => (renameModule(db, ...args), read(db, 'modules')),
  setModuleColor: (db, ...args) => (setModuleColor(db, ...args), read(db, 'modules')),
  deleteModule: (db, id) => {
    const deleted = deleteModule(db, id);
    return { ...read(db, 'modules', 'subjects'), deleted };
  },
  setPlan: (db, ...args) => (setPlan(db, ...args), read(db, 'subjects', 'profile')),
  activateSubject: (db, ...args) => (activateSubject(db, ...args), read(db, 'subjects')),
  queueSubject: (db, ...args) => (queueSubject(db, ...args), read(db, 'subjects')),
  setStudyPhase: (db, ...args) => (setStudyPhase(db, ...args), read(db, 'profile', 'subjects')),
  resetDefaults: (db) => (resetDefaults(db), getState(db)),
  updateProfile: (db, patch) => (updateProfile(db, patch), read(db, 'profile')),
  completeOnboarding: (db, input, today) => (completeOnboarding(db, input, today), read(db, 'profile', 'days', 'subjects', 'config', 'questions', 'catalog')),
  advanceRampUp: (db, today) => (advanceRampUp(db, today), read(db, 'profile', 'days')),
  updateSubjectProgress: (db, ...args) => (updateSubjectProgress(db, ...args), read(db, 'progress', 'studyLog')),
  updateCursor: (db, patch) => cursorMove(db, () => updateCursor(db, patch)),
  advanceCursorBlock: (db, today) => cursorMove(db, () => advanceCursorBlock(db, today)),
  addQuestionTopic: (db, input) => ({ ...topicPatch(db, addQuestionTopic(db, input)), ...read(db, 'catalog') }),
  // A change of subject also unties subtopics, which a single topic's patch would leave behind.
  updateQuestionTopic: (db, id, patch) => (
    updateQuestionTopic(db, id, patch),
    patch.subjectId !== undefined ? read(db, 'questions', 'catalog') : { ...topicPatch(db, id), ...read(db, 'catalog') }
  ),
  setQuestionRound: (db, id, index, round) => (setQuestionRound(db, id, index, round), topicPatch(db, id)),
  deleteQuestionTopic: (db, id) => {
    const deleted = deleteQuestionTopic(db, id);
    // Its subtopics become topics.
    return { ...read(db, 'questions', 'activities', 'catalog'), deleted };
  },
  addActivity: (db, input) => (addActivity(db, input), activityPatch(db, input.topicId)),
  // The edit may move a pass from one topic to another, so the whole ledger goes back.
  updateActivity: (db, id, input) => (updateActivity(db, id, input), read(db, 'progress', 'studyLog', 'activities', 'questions')),
  deleteActivity: (db, id) => {
    const deleted = deleteActivity(db, id);
    return { ...activityPatch(db, deleted?.kind === 'activity' ? deleted.activity.topic_id : null), deleted };
  },
  addMockExam: (db, input) => (addMockExam(db, input), read(db, 'mockExams')),
  updateMockExam: (db, id, input) => (updateMockExam(db, id, input), read(db, 'mockExams')),
  deleteMockExam: (db, id) => {
    const deleted = deleteMockExam(db, id);
    return { ...read(db, 'mockExams'), deleted };
  },
  importData: (db, data) => (importData(db, data), getState(db)),
  restore: (db, deleted) => {
    restore(db, deleted);
    if (deleted.kind === 'topic') return read(db, 'questions', 'activities', 'catalog');
    if (deleted.kind === 'activity') return activityPatch(db, deleted.activity.topic_id);
    if (deleted.kind === 'mock') return read(db, 'mockExams');
    if (deleted.kind === 'cursor') return read(db, 'cursor');
    return read(db, 'subjects', 'modules', 'progress', 'cursor', 'questions', 'studyLog', 'activities', 'mockExams', 'catalog');
  },
  editCatalog: (db, op) => (
    editCatalog(db, op),
    read(db, 'subjects', 'progress', 'cursor', 'questions', 'studyLog', 'activities', 'mockExams', 'catalog')
  ),
};
