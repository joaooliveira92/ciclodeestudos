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
    expect(repo.getState(db).days.map((d) => d.net_hours)).toEqual([8, 2, 2, 2, 2, 2, 2]);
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
    });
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
    expect(state.days[3].net_hours).toBe(2);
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

  it('clears execution data on reset', () => {
    addNamed('A');
    repo.updateProfile(db, { fullName: 'Ana', birthDate: '2000-01-31' });
    repo.updateSubjectProgress(db, repo.getState(db).subjects[0].id, { currentLesson: 2 });
    repo.advanceCursorBlock(db, '2026-03-05');
    repo.resetDefaults(db);
    const state = repo.getState(db);
    expect(state.profile).toEqual({ full_name: '', education: '', birth_date: null, next_exam: '', approvals: '' });
    expect(state.progress).toEqual([]);
    expect(state.cursor).toEqual({ stopped_subject_id: null, next_subject_id: null, elapsed_minutes: 0, updated_on: null });
  });
});
