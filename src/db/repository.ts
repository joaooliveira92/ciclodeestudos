import type { Database } from '@sqlite.org/sqlite-wasm';
import { isActive } from '../domain/calc';
import type {
  AppState,
  Config,
  CursorPatch,
  Day,
  EmphasisChange,
  ImportedTopic,
  MoveDirection,
  ProfilePatch,
  ProgressPatch,
  QuestionTopic,
  QuestionTopicInput,
  Round,
  StudentProfile,
  StudyModule,
  StudyCursor,
  Subject,
  SubjectPatch,
  SubjectProgress,
} from './types';
import { ROUND_COUNT } from './types';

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

CREATE TABLE IF NOT EXISTS question_topics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  topic TEXT NOT NULL CHECK (trim(topic) <> ''),
  priority TEXT CHECK (priority IS NULL OR priority IN ('alta', 'media', 'baixa')),
  area TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS question_rounds (
  topic_id INTEGER NOT NULL REFERENCES question_topics(id) ON DELETE CASCADE,
  round INTEGER NOT NULL CHECK (round BETWEEN 0 AND 4),
  date TEXT CHECK (date IS NULL OR date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  total INTEGER CHECK (total IS NULL OR total >= 0),
  correct INTEGER CHECK (correct IS NULL OR correct BETWEEN 0 AND total),
  PRIMARY KEY (topic_id, round),
  CHECK ((total IS NULL) = (correct IS NULL))
);
`;

/** Columns added after the first release; `subjects` may already exist without them. */
const SUBJECT_COLUMNS: Record<string, string> = {
  module_id: 'INTEGER REFERENCES modules(id) ON DELETE SET NULL',
  points: 'REAL CHECK (points IS NULL OR points >= 0)',
  weight: 'REAL CHECK (weight IS NULL OR weight > 0)',
};

function addMissingColumns(db: Database) {
  const present = new Set(rows<{ name: string }>(db, 'PRAGMA table_info(subjects)').map((c) => c.name));
  for (const [name, definition] of Object.entries(SUBJECT_COLUMNS)) {
    if (!present.has(name)) db.exec(`ALTER TABLE subjects ADD COLUMN ${name} ${definition}`);
  }
}

const DEFAULT_DAYS: [label: string, hours: number][] = [
  ['Segunda', 8],
  ['Terça', 2],
  ['Quarta', 2],
  ['Quinta', 2],
  ['Sexta', 2],
  ['Sábado', 2],
  ['Domingo', 2],
];

/** The first ledger kept one running total per topic; it becomes the first study. */
function moveQuestionTotals(db: Database) {
  const present = new Set(rows<{ name: string }>(db, 'PRAGMA table_info(question_topics)').map((c) => c.name));
  if (!present.has('questions_total')) return;
  db.exec(`
    INSERT INTO question_rounds (topic_id, round, total, correct)
      SELECT id, 0, questions_total, questions_correct FROM question_topics WHERE questions_total > 0;
    ALTER TABLE question_topics DROP COLUMN questions_correct;
    ALTER TABLE question_topics DROP COLUMN questions_total;
    ALTER TABLE question_topics DROP COLUMN target;
  `);
}

function seedDefaults(db: Database) {
  DEFAULT_DAYS.forEach(([label, hours], index) => {
    db.exec({
      sql: 'INSERT OR IGNORE INTO daily_availability (day_index, day_label, net_hours) VALUES (?, ?, ?)',
      bind: [index, label, hours],
    });
  });
  db.exec('INSERT OR IGNORE INTO cycle_config (id) VALUES (1)');
  db.exec('INSERT OR IGNORE INTO student_profile (id) VALUES (1)');
  db.exec('INSERT OR IGNORE INTO study_cursor (id) VALUES (1)');
}

export function migrate(db: Database) {
  // Per connection, and ignored inside a transaction, so it runs first.
  db.exec('PRAGMA foreign_keys = ON');
  db.transaction(() => {
    db.exec(SCHEMA);
    addMissingColumns(db);
    moveQuestionTotals(db);
    seedDefaults(db);
  });
}

function rows<T>(db: Database, sql: string): T[] {
  return db.exec({ sql, rowMode: 'object', returnValue: 'resultRows' }) as unknown as T[];
}

const orderedSubjects = (db: Database) =>
  rows<Subject>(
    db,
    `SELECT id, name, emphasis, sort_order, module_id, points, weight
     FROM subjects ORDER BY sort_order ASC, id ASC`,
  );

export function getState(db: Database): AppState {
  return {
    days: rows<Day>(db, 'SELECT day_index, day_label, net_hours FROM daily_availability ORDER BY day_index'),
    config: rows<Config>(
      db,
      `SELECT cycle_divisor, target_subject_count, ideal_min_minutes, ideal_max_minutes
       FROM cycle_config WHERE id = 1`,
    )[0],
    subjects: orderedSubjects(db),
    modules: rows<StudyModule>(db, 'SELECT id, name, sort_order FROM modules ORDER BY sort_order ASC, id ASC'),
    profile: rows<StudentProfile>(
      db,
      'SELECT full_name, education, birth_date, next_exam, approvals FROM student_profile WHERE id = 1',
    )[0],
    progress: rows<SubjectProgress>(db, 'SELECT * FROM subject_progress'),
    cursor: rows<StudyCursor>(
      db,
      'SELECT stopped_subject_id, next_subject_id, elapsed_minutes, updated_on FROM study_cursor WHERE id = 1',
    )[0],
    questions: questionTopics(db),
  };
}

export function updateDay(db: Database, dayIndex: number, netHours: number) {
  db.exec({ sql: 'UPDATE daily_availability SET net_hours = ? WHERE day_index = ?', bind: [netHours, dayIndex] });
}

export function updateConfig(db: Database, patch: Pick<Config, 'target_subject_count'>) {
  db.exec({ sql: 'UPDATE cycle_config SET target_subject_count = ? WHERE id = 1', bind: [patch.target_subject_count] });
}

export function addSubject(db: Database, name = '', moduleId: number | null = null) {
  db.exec({
    sql: `INSERT INTO subjects (name, module_id, sort_order)
          SELECT ?, ?, COALESCE(MAX(sort_order) + 1, 0) FROM subjects`,
    bind: [name, moduleId],
  });
}

const EDITABLE_SUBJECT_FIELDS: Record<keyof SubjectPatch, string> = {
  name: 'name',
  emphasis: 'emphasis',
  module_id: 'module_id',
  points: 'points',
  weight: 'weight',
};

export function updateSubject(db: Database, id: number, patch: SubjectPatch) {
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

/** Its subjects stay in the cycle, just without a module. */
export function deleteModule(db: Database, id: number) {
  db.exec({ sql: 'DELETE FROM modules WHERE id = ?', bind: [id] });
}

function writeOrder(db: Database, ids: number[]) {
  ids.forEach((id, position) => {
    db.exec({ sql: 'UPDATE subjects SET sort_order = ? WHERE id = ?', bind: [position, id] });
  });
}

export function moveSubject(db: Database, id: number, direction: MoveDirection) {
  db.transaction(() => {
    const ids = orderedSubjects(db).map((s) => s.id);
    const from = ids.indexOf(id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    writeOrder(db, ids);
  });
}

export function deleteSubject(db: Database, id: number) {
  db.transaction(() => {
    db.exec({ sql: 'DELETE FROM subjects WHERE id = ?', bind: [id] });
    writeOrder(db, orderedSubjects(db).map((s) => s.id));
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
      DELETE FROM subjects;
      DELETE FROM modules;
      DELETE FROM question_topics;
    `);
    seedDefaults(db);
  });
}

const PROFILE_COLUMNS: Record<keyof ProfilePatch, string> = {
  fullName: 'full_name',
  education: 'education',
  birthDate: 'birth_date',
  nextExam: 'next_exam',
  approvals: 'approvals',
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

export function updateSubjectProgress(db: Database, subjectId: number, patch: ProgressPatch) {
  db.transaction(() => {
    db.exec({ sql: 'INSERT OR IGNORE INTO subject_progress (subject_id) VALUES (?)', bind: [subjectId] });
    updateFields(db, 'subject_progress', 'subject_id', subjectId, PROGRESS_COLUMNS, patch);
  });
}

export function updateCursor(db: Database, patch: CursorPatch) {
  updateFields(db, 'study_cursor', 'id', 1, CURSOR_COLUMNS, patch);
}

export function advanceCursorBlock(db: Database, todayIso: string) {
  db.transaction(() => {
    const { subjects, cursor } = getState(db);
    const ids = subjects.filter(isActive).map((s) => s.id);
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

function questionTopics(db: Database): QuestionTopic[] {
  const stored = rows<Round & { topic_id: number; round: number }>(db, 'SELECT * FROM question_rounds');
  const byKey = new Map(stored.map(({ topic_id, round, ...rest }) => [`${topic_id}:${round}`, rest]));
  return rows<Omit<QuestionTopic, 'rounds'>>(db, 'SELECT id, topic, priority, area FROM question_topics ORDER BY id').map(
    (topic) => ({
      ...topic,
      rounds: Array.from(
        { length: ROUND_COUNT },
        (_, i) => byKey.get(`${topic.id}:${i}`) ?? { date: null, total: null, correct: null },
      ),
    }),
  );
}

function writeRound(db: Database, topicId: number, index: number, round: Round) {
  db.exec({
    sql: `INSERT INTO question_rounds (topic_id, round, date, total, correct) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT (topic_id, round) DO UPDATE SET date = excluded.date, total = excluded.total, correct = excluded.correct`,
    bind: [topicId, index, round.date, round.total, round.correct],
  });
}

function insertTopic(db: Database, { topic, priority, area }: Omit<QuestionTopicInput, 'studyDate'>) {
  db.exec({
    sql: 'INSERT INTO question_topics (topic, priority, area) VALUES (?, ?, ?)',
    bind: [topic, priority, area],
  });
  return rows<{ id: number }>(db, 'SELECT last_insert_rowid() AS id')[0].id;
}

/** The first study's date lives in its round; its results are left as they are. */
function writeStudyDate(db: Database, topicId: number, date: string | null) {
  db.exec({
    sql: `INSERT INTO question_rounds (topic_id, round, date) VALUES (?, 0, ?)
          ON CONFLICT (topic_id, round) DO UPDATE SET date = excluded.date`,
    bind: [topicId, date],
  });
}

export function addQuestionTopic(db: Database, input: QuestionTopicInput) {
  db.transaction(() => {
    writeStudyDate(db, insertTopic(db, input), input.studyDate);
  });
}

const QUESTION_COLUMNS = { topic: 'topic', priority: 'priority', area: 'area' };

export function updateQuestionTopic(db: Database, id: number, patch: Partial<QuestionTopicInput>) {
  const { studyDate, ...fields } = patch;
  db.transaction(() => {
    updateFields(db, 'question_topics', 'id', id, QUESTION_COLUMNS, fields);
    if (studyDate !== undefined) writeStudyDate(db, id, studyDate);
  });
}

export function setQuestionRound(db: Database, id: number, index: number, round: Round) {
  writeRound(db, id, index, round);
}

/** Replaces the whole ledger, all or nothing. */
export function importQuestionTopics(db: Database, topics: ImportedTopic[]) {
  db.transaction(() => {
    db.exec('DELETE FROM question_topics');
    topics.forEach((topic) => {
      const id = insertTopic(db, topic);
      topic.rounds.forEach((round, i) => writeRound(db, id, i, round));
    });
  });
}

export function deleteQuestionTopic(db: Database, id: number) {
  db.exec({ sql: 'DELETE FROM question_topics WHERE id = ?', bind: [id] });
}
