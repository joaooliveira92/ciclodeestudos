import sqlite3InitModule, { type Database } from '@sqlite.org/sqlite-wasm';
import { beforeEach, describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';
import type { CatalogOp } from '../src/db/types';
import { normalize } from '../src/domain/catalog';
import { areaSubjects, inSyllabusOrder, subjectImpact, topicTree } from '../src/domain/curriculum';
import seed from '../src/locales/pt-BR/seed';
import * as defined from '../src/locales/pt-BR/subjects';

const sqlite3 = await sqlite3InitModule();
let db: Database;

beforeEach(() => {
  db = new sqlite3.oo1.DB();
  repo.migrate(db);
});

const state = () => repo.getState(db);
const edit = (op: CatalogOp) => repo.WRITES.editCatalog(db, op);
const area = (slug: string) => state().catalog.areas.find((a) => a.slug === slug)!;
const examined = (slug: string) => areaSubjects(state().catalog, area(slug).id);
const subjectIn = (slug: string, at = 0) => examined(slug)[at].subject;
const titles = (subjectId: number) => topicTree(state().catalog.topics, subjectId).map((n) => n.topic.title);
const topicsOf = (subjectId: number) => topicTree(state().catalog.topics, subjectId).map((n) => n.topic);
const shared = () => {
  const law = state().catalog.subjects.find((s) => s.short_name === 'Constitucional')!;
  return { law, areas: state().catalog.links.filter((l) => l.subject_id === law.id).map((l) => l.area_id) };
};

/** A subject in the cycle with an activity, a result and reading progress. */
function studied() {
  const subject = subjectIn('tribunais');
  edit({ type: 'useInCycle', subjectIds: [subject.id], areaId: area('tribunais').id });
  const [topic, other] = topicsOf(subject.id);
  repo.addActivity(db, { date: '2026-01-07', subjectId: subject.id, topicId: topic.id, startTime: '09:00', seconds: 1800, mode: 'manual', notes: '', questions: { total: 10, correct: 7 } });
  return { subject, topic, other };
}

describe('default catalog', () => {
  it('seeds the five tracks, with shared subjects held once and four topics or more each', () => {
    const { areas, subjects, links, topics } = state().catalog;
    expect(areas.slice(0, 5).map((a) => a.slug)).toEqual(['area-fiscal', 'tribunais', 'magistratura-e-procuradorias', 'area-legislativa', 'tecnologia-da-informacao']);
    expect(new Set(subjects.map((s) => s.name.toLowerCase())).size).toBe(subjects.length);
    expect(shared().areas.length).toBeGreaterThanOrEqual(5);
    for (const slug of areas.slice(0, 5).map((a) => a.slug)) {
      for (const { subject } of examined(slug)) {
        const count = topics.filter((t) => t.subject_id === subject.id).length;
        expect(count, subject.name).toBeGreaterThanOrEqual(4);
      }
    }
    expect(links.every((l) => l.default_weight > 0)).toBe(true);
    // None of it is in the cycle or the ledger until the student takes it up.
    expect([state().subjects, state().questions]).toEqual([[], []]);
  });

  it('seeds one subject per discipline, and every area it names', () => {
    const subjects = Object.values(defined);
    const names = new Set(seed.flatMap((a) => a.subjects).map((s) => s.subject));
    for (const subject of subjects) {
      expect(names.has(subject), subject.name).toBe(true);
      expect(new Set(subject.topics.map(normalize)).size, subject.name).toBe(subject.topics.length);
      expect(subject.topics.every((t) => t !== ''), subject.name).toBe(true);
    }
    for (const subject of names) expect([...names].filter((s) => s.name === subject.name).every((s) => s.topics.length === subject.topics.length), subject.name).toBe(true);
    expect(new Set(seed.map((a) => a.slug)).size).toBe(seed.length);
    const { catalog } = state();
    expect(catalog.areas).toHaveLength(seed.length);
    for (const { slug, subjects } of seed) {
      const { id } = catalog.areas.find((a) => a.slug === slug)!;
      expect(areaSubjects(catalog, id), slug).toHaveLength(subjects.length);
    }
  });

  it('replaces the areas of single exam notices, keeping what the student took up', () => {
    const old = (name: string, inCycle: number | null) => {
      db.exec({ sql: 'INSERT INTO subjects (name, is_custom, in_cycle) VALUES (?, 0, ?)', bind: [name, inCycle] });
      return Number(db.selectValue('SELECT last_insert_rowid()'));
    };
    db.exec("INSERT INTO exam_areas (name, slug, is_custom) VALUES ('BNDES – Analista: Direito', 'bndes-direito', 0)");
    const areaId = Number(db.selectValue('SELECT last_insert_rowid()'));
    for (const id of [old('Direito Civil (BNDES)', null), old('Direito Penal (BNDES)', 1)]) {
      db.exec({ sql: 'INSERT INTO area_subjects (area_id, subject_id) VALUES (?, ?)', bind: [areaId, id] });
    }
    edit({ type: 'deleteArea', id: area('psicologia').id });
    repo.migrate(db);
    const { catalog } = state();
    expect(area('bndes-direito')).toBeUndefined();
    expect(area('psicologia')).toBeDefined();
    const names = catalog.subjects.map((s) => s.name);
    expect(names).not.toContain('Direito Civil (BNDES)');
    expect(names).toContain('Direito Penal (BNDES)');
  });

  it('is not written again over what the student changed', () => {
    edit({ type: 'deleteArea', id: area('tribunais').id });
    repo.migrate(db);
    expect(area('tribunais')).toBeUndefined();
  });

  it('is restored on request without undoing what is the student’s', () => {
    edit({ type: 'addArea', name: 'Mine' });
    edit({ type: 'updateArea', id: area('area-fiscal').id, name: 'Renamed' });
    edit({ type: 'deleteArea', id: area('tribunais').id });
    const topics = state().catalog.topics.length;
    edit({ type: 'restoreCatalog' });
    expect(state().catalog.areas.map((a) => a.name)).toEqual(expect.arrayContaining(['Mine', expect.stringMatching(/^.rea Fiscal$/), 'Tribunais']));
    expect(state().catalog.topics).toHaveLength(topics);
  });
});

describe('a shared subject', () => {
  it('carries a weight per area, and its topics show in each', () => {
    const { law, areas } = shared();
    edit({ type: 'setWeight', areaId: areas[0], subjectId: law.id, weight: 5 });
    const weights = state().catalog.links.filter((l) => l.subject_id === law.id).map((l) => l.default_weight);
    expect(weights[0]).toBe(5);
    expect(weights[1]).not.toBe(5);
    const [topic] = topicsOf(law.id);
    edit({ type: 'renameTopic', id: topic.id, title: 'Edited' });
    for (const areaId of areas.slice(0, 2)) {
      const linked = areaSubjects(state().catalog, areaId).find((s) => s.subject.id === law.id)!;
      expect(titles(linked.subject.id)).toContain('Edited');
    }
  });

  it('is linked to another area as the same subject', () => {
    const subject = subjectIn('tecnologia-da-informacao');
    const count = state().catalog.subjects.length;
    edit({ type: 'link', areaId: area('tribunais').id, subjectId: subject.id });
    expect(examined('tribunais').at(-1)!.subject.id).toBe(subject.id);
    expect(state().catalog.subjects).toHaveLength(count);
  });
});

describe('names', () => {
  it.each(['  ', 'area FISCAL', '  Area   Fiscal '])('refuses the area "%s"', (name) => {
    expect(() => edit({ type: 'addArea', name })).toThrow();
  });

  it('refuses a sibling topic by the same name, and allows it elsewhere', () => {
    const subject = subjectIn('area-fiscal');
    const [first] = topicsOf(subject.id);
    expect(() => edit({ type: 'addTopic', subjectId: subject.id, title: first.title.toUpperCase(), parentId: null })).toThrow();
    edit({ type: 'addTopic', subjectId: subject.id, title: first.title, parentId: first.id });
    expect(topicTree(state().catalog.topics, subject.id)[0].children).toHaveLength(1);
  });
});

describe('order and moves', () => {
  it('reorders areas, subjects and topics, and moves a topic with its subtopics', () => {
    const fiscal = area('area-fiscal').id;
    const [a, b] = examined('area-fiscal').map((s) => s.subject);
    edit({ type: 'moveArea', id: fiscal, to: 2 });
    edit({ type: 'moveLink', areaId: fiscal, subjectId: b.id, to: 0 });
    const [first, second] = topicsOf(a.id);
    edit({ type: 'addTopic', subjectId: a.id, title: 'Sub', parentId: first.id });
    edit({ type: 'moveTopic', id: second.id, to: 0 });
    edit({ type: 'transferTopic', id: first.id, subjectId: b.id });
    repo.migrate(db);
    expect(state().catalog.areas[2].id).toBe(fiscal);
    expect(examined('area-fiscal')[0].subject.id).toBe(b.id);
    expect(titles(a.id)[0]).toBe(second.title);
    expect(titles(b.id).at(-1)).toBe(first.title);
    expect(topicTree(state().catalog.topics, b.id).at(-1)!.children.map((c) => c.title)).toEqual(['Sub']);
  });

  it('shows the ledger in syllabus order', () => {
    const { subject, topic } = studied();
    edit({ type: 'moveTopic', id: topic.id, to: 2 });
    const shown = inSyllabusOrder(state().questions).map((t) => t.topic);
    expect(shown).toEqual(titles(subject.id));
  });
});

describe('records', () => {
  it('stay when the subject is unlinked or taken out of the cycle', () => {
    const { subject } = studied();
    const before = state();
    edit({ type: 'unlink', areaId: area('tribunais').id, subjectId: subject.id });
    expect([state().activities, state().studyLog, state().questions]).toEqual([before.activities, before.studyLog, before.questions]);
    edit({ type: 'link', areaId: area('tribunais').id, subjectId: subject.id });
    const linked = state();
    const deleted = repo.deleteSubject(db, subject.id)!;
    expect(deleted.kind).toBe('left');
    expect(state().activities).toEqual(before.activities);
    expect(state().subjects.find((s) => s.id === subject.id)!.in_cycle).toBe(0);
    repo.restore(db, deleted);
    expect(state()).toEqual(linked);
  });

  it('are counted before a removal', () => {
    const { subject } = studied();
    expect(subjectImpact(state(), [subject.id])).toMatchObject({ minutes: 30, activities: 1 });
  });

  it('move with a subject that is reassigned', () => {
    const { subject, topic } = studied();
    const target = subjectIn('area-fiscal');
    edit({ type: 'deleteSubject', id: subject.id, moveTo: target.id });
    expect(state().catalog.subjects.some((s) => s.id === subject.id)).toBe(false);
    expect(state().activities[0]).toMatchObject({ subject_id: target.id });
    expect(state().questions.find((t) => t.id === state().activities[0].topic_id)).toMatchObject({ subject_id: target.id, topic: topic.title });
    expect(state().progress).toMatchObject([{ subject_id: target.id, studied_minutes: 30 }]);
    expect(state().studyLog).toEqual([{ date: '2026-01-07', subject_id: target.id, minutes: 30 }]);
  });

  it('are erased, and nothing is left unassigned, when a subject is deleted with them', () => {
    const { subject } = studied();
    edit({ type: 'deleteSubject', id: subject.id });
    expect([state().activities, state().questions, state().progress]).toEqual([[], [], []]);
    expect(db.exec({ sql: 'SELECT 1 FROM topics WHERE subject_id IS NULL', returnValue: 'resultRows' })).toEqual([]);
  });

  it('move to another topic when one is reassigned', () => {
    const { topic, other } = studied();
    edit({ type: 'deleteTopic', id: topic.id, moveTo: other.id });
    expect(state().activities[0].topic_id).toBe(other.id);
  });

  it('keep their time when a topic is deleted', () => {
    const { topic } = studied();
    edit({ type: 'deleteTopic', id: topic.id });
    expect(state().activities[0]).toMatchObject({ topic_id: null, minutes: 30 });
  });
});

describe('upgrading and backups', () => {
  it('renames the ledger of an older database and adds no catalog to it', () => {
    db = new sqlite3.oo1.DB();
    db.exec(`
      CREATE TABLE subjects (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', emphasis REAL NOT NULL DEFAULT 1.0, sort_order INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE question_topics (id INTEGER PRIMARY KEY AUTOINCREMENT, topic TEXT NOT NULL CHECK (trim(topic) <> ''), priority TEXT, subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL);
      CREATE TABLE question_rounds (topic_id INTEGER NOT NULL REFERENCES question_topics(id) ON DELETE CASCADE, round INTEGER NOT NULL, date TEXT, total INTEGER, correct INTEGER, PRIMARY KEY (topic_id, round));
      INSERT INTO subjects (name) VALUES ('Law');
      INSERT INTO question_topics (topic, subject_id) VALUES ('Contracts', 1);
      INSERT INTO question_rounds VALUES (1, 0, '2026-01-01', 10, 8);
    `);
    repo.migrate(db);
    repo.migrate(db);
    expect(state().catalog.areas).toEqual([]);
    expect(state().questions).toMatchObject([{ topic: 'Contracts', subject_id: 1 }]);
    expect(state().questions[0].rounds[0]).toMatchObject({ total: 10, correct: 8 });
    expect(state().subjects[0].in_cycle).toBe(1);
    expect(db.exec({ sql: 'PRAGMA foreign_key_check', returnValue: 'resultRows' })).toEqual([]);
  });

  it('carry the catalog, subtopics under later topics included', () => {
    const subject = subjectIn('tribunais');
    const [first] = topicsOf(subject.id);
    edit({ type: 'addTopic', subjectId: subject.id, title: 'Later parent', parentId: null });
    const parent = topicsOf(subject.id).at(-1)!;
    edit({ type: 'deleteTopic', id: first.id, moveTo: parent.id });
    edit({ type: 'addTopic', subjectId: subject.id, title: 'Sub', parentId: parent.id });
    studied();
    const before = state();
    const backup = repo.exportData(db);
    repo.resetDefaults(db);
    repo.importData(db, backup);
    expect(state()).toEqual(before);
  });
});
