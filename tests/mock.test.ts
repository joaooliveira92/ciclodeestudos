import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';
import type { MockExamInput } from '../src/db/types';
import { evolution, mockProblem, mockResults } from '../src/domain/mock';
import { bySubject } from '../src/domain/stats';

const sqlite3 = await sqlite3InitModule();
const exam: MockExamInput = { date: '2026-03-01', title: 'Simulado 1', total: 50, correct: 30, score: null, notes: '', results: [] };
const share = (subjectId: number | null, total: number, correct: number) => ({ subjectId, total, correct });

function withSubject() {
  const db = new sqlite3.oo1.DB();
  repo.migrate(db);
  repo.addSubject(db, 'Networks');
  return { db, id: repo.getState(db).subjects[0].id };
}

describe('mockProblem', () => {
  it('takes breakdowns that fit inside the exam', () => {
    expect(mockProblem(exam)).toBe('');
    expect(mockProblem({ ...exam, results: [share(1, 30, 20), share(2, 20, 10)] })).toBe('');
  });

  it.each([
    [{ title: ' ' }, 'title'],
    [{ total: 0, correct: 0 }, 'at least 1'],
    [{ correct: 51 }, 'can’t exceed'],
    [{ correct: 2.5 }, 'whole numbers'],
    [{ score: NaN }, 'score'],
    [{ results: [share(1, 10, 11)] }, 'can’t exceed'],
    [{ results: [share(1, 1, 1), share(1, 1, 1)] }, 'only once'],
    [{ results: [share(1, 51, 1)] }, 'more questions'],
    [{ results: [share(1, 40, 31)] }, 'more correct answers'],
    [{ results: [share(1, 21, 0)] }, 'more wrong answers'],
  ])('refuses %j', (patch, why) => {
    expect(mockProblem({ ...exam, ...patch })).toContain(why);
  });
});

describe('mock exams', () => {
  it('are stored in date order, edited, and counted by subject', () => {
    const { db, id } = withSubject();
    repo.addMockExam(db, { ...exam, date: '2026-03-08', title: 'B', correct: 40 });
    repo.addMockExam(db, { ...exam, title: 'A', results: [share(id, 10, 7)] });
    let { mockExams, subjects } = repo.getState(db);
    expect(evolution(mockExams).map((e) => [e.exam.title, e.ratio, e.change && Math.round(e.change)])).toEqual([['A', 0.6, null], ['B', 0.8, 20]]);
    expect(bySubject(subjects, [], '2026-03-10', [1], mockResults(mockExams))[0]).toMatchObject({ total: 10, correct: 7 });

    repo.updateMockExam(db, mockExams[0].id, { ...exam, title: 'A', results: [share(id, 20, 9)] });
    ({ mockExams } = repo.getState(db));
    expect(mockExams[0].results).toMatchObject([{ subject_id: id, total: 20, correct: 9 }]);
  });

  it('keep their figures when a subject is deleted', () => {
    const { db, id } = withSubject();
    repo.addMockExam(db, { ...exam, results: [share(id, 10, 7)] });
    repo.deleteSubject(db, id);
    expect(repo.getState(db).mockExams[0].results).toMatchObject([{ subject_id: null, total: 10, correct: 7 }]);
  });

  it('go to a backup and back, and an older backup has none', () => {
    const { db, id } = withSubject();
    repo.addMockExam(db, { ...exam, score: 61.5, results: [share(id, 10, 7)] });
    const before = repo.getState(db);
    const backup = JSON.parse(JSON.stringify(repo.exportData(db)));
    repo.importData(db, backup);
    expect(repo.getState(db)).toEqual(before);
    delete backup.tables.mock_exams;
    delete backup.tables.mock_exam_results;
    repo.importData(db, backup);
    expect(repo.getState(db).mockExams).toEqual([]);
  });

  it('are refused without a real date or a known subject', () => {
    const { db } = withSubject();
    expect(() => repo.addMockExam(db, { ...exam, date: '2026-02-30' })).toThrow('date');
    expect(() => repo.addMockExam(db, { ...exam, results: [share(999, 1, 1)] })).toThrow('subject');
    expect(repo.getState(db).mockExams).toEqual([]);
  });
});
