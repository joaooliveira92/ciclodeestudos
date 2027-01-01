import sqlite3InitModule, { type Database } from '@sqlite.org/sqlite-wasm';
import { beforeEach, describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';

const sqlite3 = await sqlite3InitModule();
let db: Database;

const addNamed = (name: string) => {
  repo.addSubject(db);
  repo.updateSubject(db, repo.getState(db).subjects.at(-1)!.id, { name });
};
const order = () => repo.getState(db).subjects.map((s) => [s.name, s.sort_order]);

beforeEach(() => {
  db = new sqlite3.oo1.DB();
  repo.migrate(db);
});

describe('repository', () => {
  it('seeds once and keeps edits across repeated migrations', () => {
    expect(repo.getState(db).days.map((d) => d.net_hours)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    repo.updateDay(db, 0, 4.5);
    repo.updateConfig(db, { target_subject_count: 8 });
    repo.migrate(db);
    const state = repo.getState(db);
    expect(state.days[0].net_hours).toBe(4.5);
    expect(state.config).toEqual({
      cycle_divisor: 3,
      target_subject_count: 8,
      ideal_min_minutes: 50,
      ideal_max_minutes: 90,
      review_gaps: [1, 7, 30, 40],
      accuracy_target: 85,
      scheduling_mode: 'proportional',
      base_block_minutes: null,
    });
  });

  it('keeps the base block while the scheduling style changes, and requires one to leave proportional', () => {
    expect(() => repo.setScheduling(db, 'fixed', null)).toThrow();
    expect(() => repo.setScheduling(db, 'fixed', 0)).toThrow();
    repo.setScheduling(db, 'anchored', 30);
    repo.setScheduling(db, 'proportional', null);
    expect(repo.getState(db).config).toMatchObject({ scheduling_mode: 'proportional', base_block_minutes: 30 });
    repo.setScheduling(db, 'fixed', null);
    expect(repo.getState(db).config).toMatchObject({ scheduling_mode: 'fixed', base_block_minutes: 30 });
  });

  it('keeps sort_order contiguous through moves and deletes', () => {
    ['A', 'B', 'C'].forEach(addNamed);
    const [a, b] = repo.getState(db).subjects;
    repo.moveSubject(db, b.id, 0);
    expect(order()).toEqual([['B', 0], ['A', 1], ['C', 2]]);
    repo.moveSubject(db, b.id, 2);
    expect(order()).toEqual([['A', 0], ['C', 1], ['B', 2]]);
    repo.moveSubject(db, b.id, 3); // past the end
    repo.moveSubject(db, b.id, 0);
    repo.deleteSubject(db, a.id);
    expect(order()).toEqual([['B', 0], ['C', 1]]);
  });

  it('restores the defaults', () => {
    addNamed('A');
    repo.updateDay(db, 3, 9);
    repo.updateConfig(db, { target_subject_count: 3 });
    repo.resetDefaults(db);
    const state = repo.getState(db);
    expect(state.subjects).toEqual([]);
    expect(state.days[3].net_hours).toBe(0);
    expect(state.config.target_subject_count).toBeNull();
  });
});

describe('execution data', () => {
  it('cascades a deleted subject out of progress and cursor', () => {
    ['A', 'B'].forEach(addNamed);
    const [a, b] = repo.getState(db).subjects;
    repo.updateSubjectProgress(db, a.id, { totalLessons: 13, currentLesson: 7 });
    repo.updateCursor(db, { stoppedSubjectId: a.id, nextSubjectId: a.id });
    repo.deleteSubject(db, a.id);
    const state = repo.getState(db);
    expect(state.progress).toEqual([]);
    expect(state.cursor.stopped_subject_id).toBeNull();
    expect(state.cursor.next_subject_id).toBeNull();
    expect(state.subjects.map((s) => s.id)).toEqual([b.id]);
  });

  it('patches only the given fields', () => {
    addNamed('A');
    const { id } = repo.getState(db).subjects[0];
    repo.updateSubjectProgress(db, id, { totalLessons: 13 });
    repo.updateSubjectProgress(db, id, { pageStart: 4 });
    repo.updateSubjectProgress(db, id, { totalLessons: null });
    expect(repo.getState(db).progress[0]).toMatchObject({
      total_lessons: null,
      page_start: 4,
      current_lesson: 0,
      last_studied_on: null,
    });
  });

  it('advances through the named subjects and wraps', () => {
    ['A', ' ', 'B', 'C'].forEach(addNamed);
    const [a, , b, c] = repo.getState(db).subjects;
    const step = () => {
      repo.advanceCursorBlock(db, '2026-03-05');
      const { stopped_subject_id, next_subject_id } = repo.getState(db).cursor;
      return [stopped_subject_id, next_subject_id];
    };
    expect(step()).toEqual([a.id, b.id]);
    repo.updateCursor(db, { elapsedMinutes: 40 });
    expect(step()).toEqual([b.id, c.id]);
    expect(step()).toEqual([c.id, a.id]);
    expect(repo.getState(db).cursor).toMatchObject({ elapsed_minutes: 0, updated_on: '2026-03-05' });
  });

  it('undoes a move in the cycle, and only the latest one', () => {
    ['A', 'B', 'C'].forEach(addNamed);
    const [a, b] = repo.getState(db).subjects;
    const cursor = () => repo.getState(db).cursor;
    repo.updateCursor(db, { stoppedSubjectId: a.id, nextSubjectId: b.id, elapsedMinutes: 20, updatedOn: '2026-03-01' });
    const start = cursor();
    const first = repo.WRITES.advanceCursorBlock(db, '2026-03-05').deleted!;
    const between = cursor();
    const second = repo.WRITES.updateCursor(db, { elapsedMinutes: 15 }).deleted!;

    expect(() => repo.restore(db, first)).toThrow('can no longer be undone');
    repo.restore(db, second);
    expect(cursor()).toEqual(between);
    repo.restore(db, first);
    expect(cursor()).toEqual(start);
  });

  it('offers no undo for a move that changes nothing, and drops a subject deleted since from one', () => {
    expect(repo.WRITES.advanceCursorBlock(db, '2026-03-05').deleted).toBeUndefined();
    ['A', 'B', 'C'].forEach(addNamed);
    const [a, b, c] = repo.getState(db).subjects;
    repo.updateCursor(db, { stoppedSubjectId: a.id });
    const { deleted } = repo.WRITES.updateCursor(db, { stoppedSubjectId: b.id, nextSubjectId: c.id });
    repo.deleteSubject(db, a.id);
    repo.restore(db, deleted!);
    expect(repo.getState(db).cursor).toMatchObject({ stopped_subject_id: null, next_subject_id: null });
  });

  it('clears execution data on reset', () => {
    addNamed('A');
    repo.updateProfile(db, { fullName: 'Ana', birthDate: '2000-01-31' });
    repo.updateSubjectProgress(db, repo.getState(db).subjects[0].id, { currentLesson: 2 });
    repo.advanceCursorBlock(db, '2026-03-05');
    repo.resetDefaults(db);
    const state = repo.getState(db);
    expect(state.profile).toEqual({
      full_name: '', education: '', birth_date: null, next_exam: '', exam_date: null, approvals: '', target_area: '',
      experience_level: null, target_daily_hours: null, ramp_start: null, ramp_hours: '', ramp_applied: null, onboarded_on: null, plan_start: null, study_phase: 'pre',
    });
    expect(state.progress).toEqual([]);
    expect(state.cursor).toEqual({ stopped_subject_id: null, next_subject_id: null, elapsed_minutes: 0, updated_on: null });
  });
});

describe('study log', () => {
  const minutes = () => repo.getState(db).studyLog.map((e) => [e.date, e.minutes]);
  const study = (total: number, date: string) =>
    repo.updateSubjectProgress(db, repo.getState(db).subjects[0].id, { studiedMinutes: total }, date);

  beforeEach(() => addNamed('A'));

  it('dates the time added to a total', () => {
    study(60, '2026-03-01');
    study(90, '2026-03-01');
    study(120, '2026-03-02');
    expect(minutes()).toEqual([['2026-03-01', 90], ['2026-03-02', 30]]);
  });

  it('takes time back from the latest days first', () => {
    study(60, '2026-03-01');
    study(100, '2026-03-02');
    study(50, '2026-03-03');
    expect(minutes()).toEqual([['2026-03-01', 50]]);
    study(0, '2026-03-04');
    expect(minutes()).toEqual([]);
  });

  it('goes with its subject and with a reset', () => {
    study(60, '2026-03-01');
    repo.deleteSubject(db, repo.getState(db).subjects[0].id);
    expect(minutes()).toEqual([]);
    addNamed('B');
    study(10, '2026-03-01');
    repo.resetDefaults(db);
    expect(minutes()).toEqual([]);
  });
});

describe('accuracy target', () => {
  it('is kept within its limits', () => {
    repo.setAccuracyTarget(db, 70);
    for (const wrong of [49, 101, 80.5]) expect(() => repo.setAccuracyTarget(db, wrong)).toThrow();
    repo.migrate(db);
    expect(repo.getState(db).config.accuracy_target).toBe(70);
  });

  it('and the exam date are added to a database that predates them', () => {
    db.exec('ALTER TABLE cycle_config DROP COLUMN accuracy_target; ALTER TABLE student_profile DROP COLUMN exam_date; DROP TABLE study_log');
    repo.migrate(db);
    const state = repo.getState(db);
    expect([state.config.accuracy_target, state.profile.exam_date, state.studyLog]).toEqual([85, null, []]);
  });
});

describe('activities', () => {
  const state = () => repo.getState(db);
  const totals = () => [state().progress[0]?.studied_minutes, state().studyLog.map((e) => [e.date, e.minutes])];
  const add = (minutes: number, date = '2026-03-01', topicId: number | null = null) =>
    repo.addActivity(db, { date, subjectId: state().subjects[0].id, topicId, ...rest, seconds: minutes * 60 });

  const rest = { startTime: '08:00', mode: 'manual' as const, notes: '' };

  beforeEach(() => addNamed('A'));

  it('count towards the total and the day, until deleted', () => {
    add(30);
    add(45);
    expect(totals()).toEqual([75, [['2026-03-01', 75]]]);
    repo.deleteActivity(db, state().activities[0].id);
    expect(totals()).toEqual([45, [['2026-03-01', 45]]]);
  });

  it('are kept when the total is lowered by hand', () => {
    const { id } = state().subjects[0];
    add(30);
    repo.updateSubjectProgress(db, id, { studiedMinutes: 100 }, '2026-03-02');
    expect(() => repo.updateSubjectProgress(db, id, { studiedMinutes: 29 }, '2026-03-02')).toThrow('add up to 30 min');
    repo.updateSubjectProgress(db, id, { studiedMinutes: 30 }, '2026-03-02');
    expect(totals()).toEqual([30, [['2026-03-01', 30]]]);
  });

  it('refuse wrong times, dates and contents of another subject', () => {
    addNamed('B');
    const topic = repo.addQuestionTopic(db, { topic: 'T', priority: null, subjectId: state().subjects[1].id, studyDate: null });
    for (const minutes of [0, 1 / 120, 1441]) expect(() => add(minutes)).toThrow();
    expect(() => add(10, '2026-02-30')).toThrow();
    expect(() => add(10, '2026-03-01', topic)).toThrow('doesn’t belong to this subject');
    expect(state().activities).toEqual([]);
  });

  it('move their time with every edit', () => {
    addNamed('B');
    add(30);
    const [{ id }] = state().activities;
    const b = state().subjects[1].id;
    repo.updateActivity(db, id, { ...rest, date: '2026-03-05', subjectId: b, topicId: null, seconds: 45 * 60 + 29, notes: 'revisto' });
    expect(state().activities[0]).toMatchObject({ subject_id: b, minutes: 45, duration_seconds: 2729, notes: 'revisto', mode: 'manual' });
    expect(state().progress.map((p) => p.studied_minutes)).toEqual([0, 45]);
    expect(state().studyLog).toEqual([{ date: '2026-03-05', subject_id: b, minutes: 45 }]);
    expect(() => repo.updateActivity(db, id, { ...rest, date: '2026-03-05', subjectId: b, topicId: null, seconds: 0 })).toThrow();
    expect(state().studyLog).toEqual([{ date: '2026-03-05', subject_id: b, minutes: 45 }]);
  });

  it('recorded before durations existed are completed on upgrade', () => {
    db.exec(`INSERT INTO activities (date, subject_id, minutes) VALUES ('2026-03-01', ${state().subjects[0].id}, 20)`);
    repo.migrate(db);
    expect(state().activities[0]).toMatchObject({ duration_seconds: 1200, start_time: null, mode: 'manual', notes: '' });
  });
});

describe('own accuracy targets', () => {
  const state = () => repo.getState(db);
  const added = () => {
    addNamed('Networks');
    const subjectId = state().subjects[0].id;
    repo.addQuestionTopic(db, { topic: 'T', priority: null, subjectId, studyDate: null });
    return { subjectId, topicId: state().questions[0].id };
  };

  it('are kept for a subject and a topic, and cleared again', () => {
    const { subjectId, topicId } = added();
    repo.updateSubject(db, subjectId, { accuracy_target: 70 });
    repo.updateQuestionTopic(db, topicId, { accuracyTarget: 95 });
    expect([state().subjects[0].accuracy_target, state().questions[0].accuracy_target]).toEqual([70, 95]);
    repo.updateSubject(db, subjectId, { accuracy_target: null });
    repo.updateQuestionTopic(db, topicId, { accuracyTarget: null });
    expect([state().subjects[0].accuracy_target, state().questions[0].accuracy_target]).toEqual([null, null]);
  });

  it('refuse what the general target refuses', () => {
    const { subjectId, topicId } = added();
    for (const bad of [49, 101, 70.5]) {
      expect(() => repo.updateSubject(db, subjectId, { accuracy_target: bad })).toThrow('accuracy target');
      expect(() => repo.updateQuestionTopic(db, topicId, { accuracyTarget: bad })).toThrow('accuracy target');
    }
  });

  it('come back with an undone delete', () => {
    const { subjectId, topicId } = added();
    repo.updateSubject(db, subjectId, { accuracy_target: 70 });
    repo.updateQuestionTopic(db, topicId, { accuracyTarget: 95 });
    repo.restore(db, repo.deleteQuestionTopic(db, topicId)!);
    repo.restore(db, repo.deleteSubject(db, subjectId)!);
    expect([state().subjects[0].accuracy_target, state().questions[0].accuracy_target]).toEqual([70, 95]);
  });

  it('are added to a database made before them', () => {
    added();
    db.exec('ALTER TABLE subjects DROP COLUMN accuracy_target; ALTER TABLE question_topics DROP COLUMN accuracy_target');
    repo.migrate(db);
    expect([state().subjects[0].accuracy_target, state().questions[0].accuracy_target]).toEqual([null, null]);
  });
});

describe('pauses of an activity', () => {
  const timed = () => {
    repo.addSubject(db, 'Networks');
    const subjectId = repo.getState(db).subjects[0].id;
    const input = { date: '2026-03-01', startTime: '09:00', subjectId, topicId: null, seconds: 720, notes: '' };
    repo.addActivity(db, { ...input, mode: 'timer', pause: { seconds: 300, count: 1 } });
    return input;
  };
  const pauses = () => repo.getState(db).activities.map((a) => [a.pause_seconds, a.pause_count]);

  it('are stored for the timer alone, and survive an edit, an undo and a backup', () => {
    const input = timed();
    repo.addActivity(db, { ...input, mode: 'manual', pause: { seconds: 300, count: 1 } });
    expect(pauses()).toEqual([[300, 1], [null, null]]);

    const [{ id }] = repo.getState(db).activities;
    repo.updateActivity(db, id, { ...input, seconds: 600 });
    expect(pauses()[0]).toEqual([300, 1]);
    repo.restore(db, repo.deleteActivity(db, id)!);
    expect(pauses()[0]).toEqual([300, 1]);
    repo.importData(db, JSON.parse(JSON.stringify(repo.exportData(db))));
    expect(pauses()[0]).toEqual([300, 1]);
  });

  it('are refused as halves, negatives or fractions', () => {
    const input = timed();
    for (const pause of [{ seconds: -1, count: 1 }, { seconds: 1.5, count: 1 }]) {
      expect(() => repo.addActivity(db, { ...input, mode: 'timer', pause })).toThrow('Invalid pauses.');
    }
    expect(() => db.exec('UPDATE activities SET pause_count = NULL')).toThrow();
  });
});

describe('questions of an activity', () => {
  const input = () => {
    repo.addSubject(db, 'Networks');
    const subjectId = repo.getState(db).subjects[0].id;
    return { date: '2026-03-01', startTime: '09:00', subjectId, topicId: null, seconds: 600, notes: '', mode: 'manual' as const };
  };
  const stored = () => repo.getState(db).activities.map((a) => [a.questions_total, a.questions_correct]);

  it('are stored, corrected, erased and brought back', () => {
    const base = input();
    repo.addActivity(db, { ...base, questions: { total: 10, correct: 7 } });
    const [{ id }] = repo.getState(db).activities;
    repo.updateActivity(db, id, { ...base, questions: { total: 12, correct: 8 } });
    repo.restore(db, repo.deleteActivity(db, id)!);
    repo.importData(db, JSON.parse(JSON.stringify(repo.exportData(db))));
    expect(stored()).toEqual([[12, 8]]);
    repo.updateActivity(db, id, { ...base, questions: null });
    expect(stored()).toEqual([[null, null]]);
  });

  it('keep their type only along with the counts', () => {
    const base = input();
    const types = () => repo.getState(db).activities.map((a) => a.question_type);
    repo.addActivity(db, { ...base, questions: { total: 10, correct: 7 }, questionType: 'right_wrong' });
    const [{ id }] = repo.getState(db).activities;
    repo.restore(db, repo.deleteActivity(db, id)!);
    repo.importData(db, JSON.parse(JSON.stringify(repo.exportData(db))));
    expect(types()).toEqual(['right_wrong']);
    repo.updateActivity(db, id, { ...base, questions: null, questionType: 'multiple_choice' });
    expect(types()).toEqual([null]);
    expect(() => db.exec("UPDATE activities SET question_type = 'multiple_choice'")).toThrow();
    repo.updateActivity(db, id, { ...base, questions: { total: 1, correct: 1 } });
    expect(() => db.exec("UPDATE activities SET question_type = 'other'")).toThrow();
    db.exec('ALTER TABLE activities DROP COLUMN question_type');
    repo.migrate(db);
    expect(types()).toEqual([null]);
  });

  it('are refused out of range or in halves, by the write and by the schema', () => {
    const base = input();
    for (const [total, correct] of [[10, 11], [10, 2.5], [-1, 0]]) {
      expect(() => repo.addActivity(db, { ...base, questions: { total, correct } })).toThrow();
    }
    repo.addActivity(db, base);
    for (const set of ['questions_total = 10', 'questions_total = 10, questions_correct = 11', 'questions_total = 10, questions_correct = 2.5']) {
      expect(() => db.exec(`UPDATE activities SET ${set}`)).toThrow();
    }
  });
});

describe('pages of an activity', () => {
  const input = () => {
    repo.addSubject(db, 'Networks');
    const subjectId = repo.getState(db).subjects[0].id;
    return { date: '2026-03-01', startTime: '09:00', subjectId, topicId: null, seconds: 600, notes: '', mode: 'manual' as const };
  };
  const stored = () => repo.getState(db).activities.map((a) => a.pages_read);

  it('are stored, corrected, erased and brought back', () => {
    const base = input();
    repo.addActivity(db, { ...base, pages: 10 });
    const [{ id }] = repo.getState(db).activities;
    repo.updateActivity(db, id, { ...base, pages: 12 });
    repo.restore(db, repo.deleteActivity(db, id)!);
    repo.importData(db, JSON.parse(JSON.stringify(repo.exportData(db))));
    expect(stored()).toEqual([12]);
    repo.updateActivity(db, id, base);
    expect(stored()).toEqual([null]);
  });

  it('are added to a database, and a backup, made before them', () => {
    repo.addActivity(db, { ...input(), pages: 10 });
    const old = JSON.parse(JSON.stringify(repo.exportData(db)));
    delete old.tables.activities[0].pages_read;
    repo.importData(db, old);
    expect(stored()).toEqual([null]);
    db.exec('ALTER TABLE activities DROP COLUMN pages_read');
    repo.migrate(db);
    expect(stored()).toEqual([null]);
  });

  it('are refused negative, in halves or past the limit', () => {
    const base = input();
    for (const pages of [-1, 1.5, 10001]) expect(() => repo.addActivity(db, { ...base, pages })).toThrow('Pages read');
    repo.addActivity(db, base);
    expect(() => db.exec('UPDATE activities SET pages_read = -1')).toThrow();
  });
});

describe('the first study of a topic', () => {
  const state = () => repo.getState(db);
  const firstStudy = () => state().questions[0].rounds[0];

  beforeEach(() => {
    addNamed('A');
    repo.addQuestionTopic(db, { topic: 'T', priority: null, subjectId: state().subjects[0].id, studyDate: null });
  });

  const session = (date: string, topicId: number | null = state().questions[0].id) => ({
    date,
    subjectId: state().subjects[0].id,
    topicId,
    seconds: 600,
    startTime: '08:00',
    notes: '',
  });

  it('is its first session, and later ones leave it', () => {
    repo.addActivity(db, { ...session('2026-03-01'), mode: 'timer' });
    repo.addActivity(db, { ...session('2026-03-05'), mode: 'manual' });
    expect(firstStudy()).toEqual({ date: '2026-03-01', total: null, correct: null });
  });

  it('is noted when an edit names the topic, and not brought back by one that keeps it', () => {
    repo.addActivity(db, { ...session('2026-03-01', null), mode: 'manual' });
    const [{ id }] = state().activities;
    repo.updateActivity(db, id, session('2026-03-02'));
    expect(firstStudy().date).toBe('2026-03-02');
    repo.updateQuestionTopic(db, state().questions[0].id, { studyDate: null });
    repo.updateActivity(db, id, session('2026-03-02'));
    expect(firstStudy().date).toBeNull();
  });

  it('is left alone on a topic with results', () => {
    repo.setQuestionRound(db, state().questions[0].id, 0, { date: null, total: 10, correct: 8 });
    repo.addActivity(db, { ...session('2026-03-01'), mode: 'timer' });
    expect(firstStudy()).toEqual({ date: null, total: 10, correct: 8 });
  });
});

describe('the reviews a session records', () => {
  const state = () => repo.getState(db);
  const topicId = () => state().questions[0].id;
  const pass = (i: number) => state().questions[0].rounds[i];
  const empty = { date: null, total: null, correct: null };
  const last = () => state().activities.at(-1)!;

  beforeEach(() => {
    addNamed('A');
    repo.addQuestionTopic(db, { topic: 'T', priority: null, subjectId: state().subjects[0].id, studyDate: '2026-03-01' });
  });

  const session = (date: string, questions: { total: number; correct: number } | null = { total: 10, correct: 8 }) => ({
    date,
    subjectId: state().subjects[0].id,
    topicId: topicId() as number | null,
    seconds: 600,
    startTime: '08:00',
    notes: '',
    questions,
  });
  const add = (...args: Parameters<typeof session>) => repo.addActivity(db, { ...session(...args), mode: 'timer' });

  it('records the review due, with its questions, once', () => {
    add('2026-03-05');
    expect(pass(1)).toEqual({ date: '2026-03-05', total: 10, correct: 8 });
    expect(last().review_round).toBe(1);
    add('2026-03-05');
    expect(pass(2)).toEqual(empty);
    expect(last().review_round).toBeNull();
  });

  it('records a review without questions as done', () => {
    add('2026-03-02', null);
    expect(pass(1)).toEqual({ date: '2026-03-02', total: 0, correct: 0 });
  });

  it('records nothing before a review is due', () => {
    add('2026-03-01', null);
    expect(pass(1)).toEqual(empty);
    expect(last().review_round).toBeNull();
  });

  it('puts the questions of a first study on its pass', () => {
    add('2026-03-01');
    expect(pass(0)).toEqual({ date: '2026-03-01', total: 10, correct: 8 });
  });

  it('records nothing that would leave the passes out of order', () => {
    repo.setQuestionRound(db, topicId(), 2, { date: '2026-03-03', total: 5, correct: 5 });
    add('2026-03-05');
    expect(pass(1)).toEqual(empty);
  });

  it('takes the review back with the session, its date set by hand included, until undone', () => {
    repo.setQuestionRound(db, topicId(), 1, { date: '2026-03-04', total: null, correct: null });
    add('2026-03-05');
    const deleted = repo.deleteActivity(db, last().id)!;
    expect(pass(1)).toEqual({ date: '2026-03-04', total: null, correct: null });
    repo.restore(db, deleted);
    expect(pass(1)).toEqual({ date: '2026-03-05', total: 10, correct: 8 });
    expect(last().review_round).toBe(1);
  });

  it('leaves the first-study date when its session is deleted, and takes the questions', () => {
    repo.updateQuestionTopic(db, topicId(), { studyDate: null });
    add('2026-03-01');
    const deleted = repo.deleteActivity(db, last().id)!;
    expect(pass(0)).toEqual({ date: '2026-03-01', total: null, correct: null });
    repo.restore(db, deleted);
    expect(pass(0)).toEqual({ date: '2026-03-01', total: 10, correct: 8 });
  });

  it('keeps a result changed by hand', () => {
    add('2026-03-05');
    repo.setQuestionRound(db, topicId(), 1, { date: '2026-03-05', total: 12, correct: 9 });
    repo.updateActivity(db, last().id, session('2026-03-05', { total: 20, correct: 20 }));
    repo.deleteActivity(db, last().id);
    expect(pass(1)).toEqual({ date: '2026-03-05', total: 12, correct: 9 });
  });

  it('does not give a review back to a deleted session once another recorded it', () => {
    add('2026-03-05');
    const deleted = repo.deleteActivity(db, last().id)!;
    add('2026-03-06', { total: 4, correct: 4 });
    repo.restore(db, deleted);
    expect(pass(1)).toEqual({ date: '2026-03-06', total: 4, correct: 4 });
    expect(state().activities.map((a) => a.review_round)).toEqual([null, 1]);
  });

  it('follows an edit of the session, and moves with its topic', () => {
    add('2026-03-05');
    repo.updateActivity(db, last().id, session('2026-03-04', { total: 20, correct: 15 }));
    expect(pass(1)).toEqual({ date: '2026-03-04', total: 20, correct: 15 });
    repo.updateActivity(db, last().id, { ...session('2026-03-04'), topicId: null });
    expect(pass(1)).toEqual(empty);
    expect(last().review_round).toBeNull();
  });

  it('survives its topic being deleted and restored', () => {
    add('2026-03-05');
    const deleted = repo.deleteQuestionTopic(db, topicId())!;
    repo.restore(db, deleted);
    expect(pass(1)).toEqual({ date: '2026-03-05', total: 10, correct: 8 });
    expect(last()).toMatchObject({ topic_id: topicId(), review_round: 1 });
  });

  it('leaves sessions saved before this as they were, from an older backup too', () => {
    add('2026-03-05');
    const old = JSON.parse(JSON.stringify(repo.exportData(db)));
    delete old.tables.activities[0].review_round;
    delete old.tables.activities[0].review_set_date;
    old.tables.question_rounds = old.tables.question_rounds.filter((r: { round: number }) => r.round === 0);
    repo.importData(db, old);
    expect(pass(1)).toEqual(empty);
    expect(last().review_round).toBeNull();
  });
});
