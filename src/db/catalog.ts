/** The catalog of areas, subjects and topics, and which of its subjects are in the cycle. */
import type { Database } from '@sqlite.org/sqlite-wasm';
import { normalize } from '../domain/catalog';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/db/repository';
import pt from '../locales/pt-BR/db/repository';
import seed, { fields } from '../locales/pt-BR/seed';
import { insert, lastId, rows, run } from './sql';
import type { CatalogOp, Curriculum, CatalogSubject, CatalogTopic, ExamArea, AreaSubject } from './types';

const msg = messages(en, pt);

const allSubjects = (db: Database) =>
  rows<CatalogSubject>(db, 'SELECT id, name, short_name, is_custom, in_cycle FROM subjects ORDER BY id').sort((a, b) =>
    a.name.localeCompare(b.name),
  );
const areas = (db: Database) =>
  rows<ExamArea>(db, 'SELECT id, name, slug, description, is_custom, sort_order FROM exam_areas ORDER BY sort_order, id');
const links = (db: Database) =>
  rows<AreaSubject>(db, 'SELECT area_id, subject_id, default_weight, sort_order, queued FROM area_subjects ORDER BY area_id, sort_order, subject_id');
/** The topics that have a subject, or only those `where` picks. */
const topics = (db: Database, where = '1', bind?: (string | number | null)[]) =>
  rows<CatalogTopic>(
    db,
    `SELECT id, subject_id, parent_topic_id, title, sort_order, is_custom FROM topics
     WHERE subject_id IS NOT NULL AND ${where} ORDER BY subject_id, sort_order, id`,
    bind,
  );

export const curriculum = (db: Database): Curriculum => ({
  areas: areas(db),
  subjects: allSubjects(db),
  links: links(db),
  topics: topics(db),
});

export const isLinked = (db: Database, subjectId: number) =>
  rows(db, 'SELECT 1 FROM area_subjects WHERE subject_id = ?', [subjectId]).length > 0;

/** The subjects of the cycle, and the ones that left it with history, in order. */
const listedIds = (db: Database) =>
  rows<{ id: number }>(db, 'SELECT id FROM subjects WHERE in_cycle IS NOT NULL ORDER BY sort_order, id').map((s) => s.id);

export function writeOrder(db: Database, ids: number[]) {
  ids.forEach((id, position) => run(db, 'UPDATE subjects SET sort_order = ? WHERE id = ?', position, id));
}

const renumber = (db: Database) => writeOrder(db, listedIds(db));

/** Whether anything was recorded about the subject. */
function hasRecords(db: Database, id: number) {
  const [{ found }] = rows<{ found: number }>(
    db,
    `SELECT EXISTS(SELECT 1 FROM subject_progress WHERE subject_id = ?1)
         OR EXISTS(SELECT 1 FROM study_log WHERE subject_id = ?1)
         OR EXISTS(SELECT 1 FROM activities WHERE subject_id = ?1)
         OR EXISTS(SELECT 1 FROM mock_exam_results WHERE subject_id = ?1)
         OR EXISTS(SELECT 1 FROM question_rounds r JOIN topics t ON t.id = r.topic_id
                   WHERE t.subject_id = ?1 AND (r.date IS NOT NULL OR r.total IS NOT NULL)) AS found`,
    [id],
  );
  return found === 1;
}

/** Puts a subject at the end of the cycle; under a progressive plan it waits in the queue. */
export function joinCycle(db: Database, id: number, moduleId: number | null = null) {
  const ids = listedIds(db).filter((other) => other !== id);
  run(db, 'UPDATE subjects SET in_cycle = 1, module_id = ?, activated_on = NULL WHERE id = ?', moduleId, id);
  writeOrder(db, [...ids, id]);
}

/** Takes a subject out of the cycle, keeping it, its topics and whatever was recorded. */
export function leaveCycle(db: Database, id: number) {
  run(
    db,
    'UPDATE subjects SET in_cycle = ?, module_id = NULL, activated_on = NULL WHERE id = ?',
    hasRecords(db, id) ? 0 : null,
    id,
  );
  run(db, 'UPDATE study_cursor SET stopped_subject_id = NULL WHERE stopped_subject_id = ?', id);
  run(db, 'UPDATE study_cursor SET next_subject_id = NULL WHERE next_subject_id = ?', id);
  renumber(db);
}

/** The name to store, refused when blank or when a sibling already goes by it. */
function checkName(name: string, siblings: string[]) {
  const typed = name.trim().replace(/\s+/g, ' ');
  if (!typed) throw new Error(msg.emptyName);
  if (siblings.some((other) => normalize(other) === normalize(typed))) throw new Error(msg.duplicateName(typed));
  return typed;
}

const slugOf = (db: Database, name: string) => {
  const base = normalize(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'area';
  const used = new Set(areas(db).map((a) => a.slug));
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
  return slug;
};

function addArea(db: Database, name: string, description = '', slug?: string, isCustom = 1) {
  const typed = checkName(name, areas(db).map((a) => a.name));
  run(
    db,
    'INSERT INTO exam_areas (name, slug, description, is_custom, sort_order) SELECT ?, ?, ?, ?, COALESCE(MAX(sort_order) + 1, 0) FROM exam_areas',
    typed,
    slug ?? slugOf(db, typed),
    description,
    isCustom,
  );
  return lastId(db);
}

const findArea = (db: Database, id: number) => {
  const area = areas(db).find((a) => a.id === id);
  if (!area) throw new Error(msg.goneArea);
  return area;
};
const findSubject = (db: Database, id: number) => {
  const subject = allSubjects(db).find((s) => s.id === id);
  if (!subject) throw new Error(common.chooseSubjectError);
  return subject;
};
const findTopic = (db: Database, id: number) => {
  const [topic] = topics(db, 'id = ?', [id]);
  if (!topic) throw new Error(msg.goneTopic);
  return topic;
};

/** Links a subject at the end of an area, unless it is already there. */
function link(db: Database, areaId: number, subjectId: number, weight = 1, queued = 0) {
  run(
    db,
    `INSERT OR IGNORE INTO area_subjects (area_id, subject_id, default_weight, queued, sort_order)
     SELECT ?1, ?2, ?3, ?4, COALESCE(MAX(sort_order) + 1, 0) FROM area_subjects WHERE area_id = ?1`,
    areaId,
    subjectId,
    weight,
    queued,
  );
}

/** Puts the item at position `to`, shifting the ones in between. Null when nothing moves. */
function moved<T>(list: T[], from: number, to: number) {
  if (from < 0 || to < 0 || to >= list.length || from === to) return null;
  const next = list.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

function createSubject(db: Database, name: string) {
  const typed = checkName(name, allSubjects(db).map((s) => s.name));
  run(
    db,
    'INSERT INTO subjects (name, is_custom, in_cycle) VALUES (?, 1, NULL)',
    typed,
  );
  return lastId(db);
}

const siblings = (db: Database, subjectId: number, parentId: number | null) =>
  topics(db, 'subject_id = ? AND parent_topic_id IS ?', [subjectId, parentId]);

const topicEnd = (db: Database, subjectId: number, parentId: number | null) =>
  rows<{ end: number }>(
    db,
    'SELECT COALESCE(MAX(sort_order) + 1, 0) AS end FROM topics WHERE subject_id = ? AND parent_topic_id IS ?',
    [subjectId, parentId],
  )[0].end;

function addTopic(db: Database, subjectId: number, title: string, parentId: number | null) {
  findSubject(db, subjectId);
  if (parentId !== null) {
    const parent = findTopic(db, parentId);
    if (parent.subject_id !== subjectId || parent.parent_topic_id !== null) throw new Error(msg.badParent);
  }
  const typed = checkName(title, siblings(db, subjectId, parentId).map((t) => t.title));
  insert(db, 'topics', {
    subject_id: subjectId,
    parent_topic_id: parentId,
    title: typed,
    sort_order: topicEnd(db, subjectId, parentId),
    is_custom: 1,
  });
}

interface Pass {
  round: number;
  date: string | null;
  total: number | null;
  correct: number | null;
}

/** Moves what was recorded on one topic to another of the same subject, and deletes it. Results add up. */
function mergeTopics(db: Database, fromId: number, intoId: number) {
  const into = findTopic(db, intoId);
  const passes = (id: number) => rows<Pass>(db, 'SELECT round, date, total, correct FROM question_rounds WHERE topic_id = ?', [id]);
  const kept = new Map(passes(intoId).map((p) => [p.round, p]));
  for (const pass of passes(fromId)) {
    const other = kept.get(pass.round);
    const sum = (a: number | null, b: number | null) => (a === null && b === null ? null : (a ?? 0) + (b ?? 0));
    run(
      db,
      'INSERT OR REPLACE INTO question_rounds (topic_id, round, date, total, correct) VALUES (?, ?, ?, ?, ?)',
      intoId,
      pass.round,
      other?.date ?? pass.date,
      sum(other?.total ?? null, pass.total),
      sum(other?.correct ?? null, pass.correct),
    );
  }
  // The passes the sessions recorded are no longer theirs alone.
  run(db, 'UPDATE activities SET topic_id = ?, review_round = NULL, review_set_date = NULL WHERE topic_id = ?', intoId, fromId);
  const parent = into.parent_topic_id ?? into.id;
  for (const child of topics(db).filter((t) => t.parent_topic_id === fromId && t.id !== intoId)) {
    const twin = siblings(db, into.subject_id, parent).find((t) => t.id !== child.id && normalize(t.title) === normalize(child.title));
    if (twin) mergeTopics(db, child.id, twin.id);
    else {
      run(
        db,
        'UPDATE topics SET subject_id = ?, parent_topic_id = ?, sort_order = ? WHERE id = ?',
        into.subject_id,
        parent,
        topicEnd(db, into.subject_id, parent),
        child.id,
      );
    }
  }
  run(db, 'DELETE FROM topics WHERE id = ?', fromId);
}

/** Everything recorded about a subject goes to another one, which gets its areas too. */
function mergeSubjects(db: Database, from: CatalogSubject, into: CatalogSubject) {
  for (const topic of topics(db).filter((t) => t.subject_id === from.id && t.parent_topic_id === null)) {
    const twin = siblings(db, into.id, null).find((t) => normalize(t.title) === normalize(topic.title));
    if (twin) {
      mergeTopics(db, topic.id, twin.id);
      continue;
    }
    run(db, 'UPDATE topics SET sort_order = ? WHERE id = ?', topicEnd(db, into.id, null), topic.id);
    run(db, 'UPDATE topics SET subject_id = ? WHERE id = ? OR parent_topic_id = ?', into.id, topic.id, topic.id);
  }
  // Topics nothing above moved: subtopics of a merged topic follow it there.
  run(db, 'UPDATE topics SET subject_id = ? WHERE subject_id = ?', into.id, from.id);
  run(db, 'UPDATE activities SET subject_id = ? WHERE subject_id = ?', into.id, from.id);
  run(
    db,
    `INSERT INTO study_log (date, subject_id, minutes) SELECT date, ?, minutes FROM study_log WHERE subject_id = ?
     ON CONFLICT (date, subject_id) DO UPDATE SET minutes = minutes + excluded.minutes`,
    into.id,
    from.id,
  );
  run(db, 'INSERT OR IGNORE INTO subject_progress (subject_id) SELECT ? FROM subject_progress WHERE subject_id = ?', into.id, from.id);
  run(
    db,
    `UPDATE subject_progress AS p SET
       studied_minutes = p.studied_minutes + f.studied_minutes,
       total_lessons = COALESCE(p.total_lessons, f.total_lessons),
       current_lesson = max(p.current_lesson, f.current_lesson),
       last_studied_on = NULLIF(max(COALESCE(p.last_studied_on, ''), COALESCE(f.last_studied_on, '')), '')
     FROM (SELECT * FROM subject_progress WHERE subject_id = ?2) AS f WHERE p.subject_id = ?1`,
    into.id,
    from.id,
  );
  run(
    db,
    `UPDATE mock_exam_results AS r SET total = r.total + f.total, correct = r.correct + f.correct
     FROM (SELECT * FROM mock_exam_results WHERE subject_id = ?2) AS f WHERE r.subject_id = ?1 AND r.exam_id = f.exam_id`,
    into.id,
    from.id,
  );
  run(
    db,
    'DELETE FROM mock_exam_results WHERE subject_id = ?2 AND exam_id IN (SELECT exam_id FROM mock_exam_results WHERE subject_id = ?1)',
    into.id,
    from.id,
  );
  run(db, 'UPDATE mock_exam_results SET subject_id = ? WHERE subject_id = ?', into.id, from.id);
  run(db, 'UPDATE study_cursor SET stopped_subject_id = ? WHERE stopped_subject_id = ?', into.id, from.id);
  run(db, 'UPDATE study_cursor SET next_subject_id = ? WHERE next_subject_id = ?', into.id, from.id);
  for (const { area_id, default_weight, queued } of links(db).filter((l) => l.subject_id === from.id)) {
    link(db, area_id, into.id, default_weight, queued);
  }
  // It takes the other's place in the cycle, unless it already has one.
  if (from.in_cycle === 1 && into.in_cycle !== 1) joinCycle(db, into.id);
  else if (from.in_cycle === 0 && into.in_cycle === null) run(db, 'UPDATE subjects SET in_cycle = 0 WHERE id = ?', into.id);
}

function deleteSubject(db: Database, id: number, moveTo?: number) {
  const subject = findSubject(db, id);
  if (moveTo !== undefined) {
    if (moveTo === id) throw new Error(common.chooseSubjectError);
    mergeSubjects(db, subject, findSubject(db, moveTo));
  }
  // Named first: deleting the subject would only unassign its topics.
  run(db, 'DELETE FROM topics WHERE subject_id = ?', id);
  run(db, 'DELETE FROM subjects WHERE id = ?', id);
  renumber(db);
}

/**
 * Writes the default catalog. On a fresh database that is all of it; asked for again, it adds what is missing
 * and gives the default areas their names and weights back, leaving everything else as it is.
 * With `keepTopics`, the subjects already there get none of the topics they lack.
 */
export function restoreCatalog(db: Database, list = seed, keepTopics = false) {
  const subjectIds = new Map(allSubjects(db).map((s) => [normalize(s.name), s.id]));
  const filled = new Set<number>(keepTopics ? subjectIds.values() : []);
  for (const area of list) {
    let areaId = areas(db).find((a) => a.slug === area.slug)?.id;
    const taken = areas(db).some((a) => a.id !== areaId && normalize(a.name) === normalize(area.name));
    if (areaId === undefined) {
      // One of the student's own already has the name, and is left as it is.
      if (taken) continue;
      areaId = addArea(db, area.name, area.description, area.slug, 0);
    } else {
      if (!taken) run(db, 'UPDATE exam_areas SET name = ? WHERE id = ?', area.name, areaId);
      run(db, 'UPDATE exam_areas SET description = ? WHERE id = ?', area.description, areaId);
    }
    for (const { subject, weight, queued } of area.subjects) {
      const key = normalize(subject.name);
      let id = subjectIds.get(key);
      if (id === undefined) {
        // The map above already says the name is free; checking each against the rest would be slow.
        insert(db, 'subjects', { name: subject.name, short_name: subject.shortName, is_custom: 0, in_cycle: null });
        id = lastId(db);
        subjectIds.set(key, id);
      }
      link(db, areaId, id, weight, queued ? 1 : 0);
      run(db, 'UPDATE area_subjects SET default_weight = ? WHERE area_id = ? AND subject_id = ?', weight, areaId, id);
      if (filled.has(id)) continue;
      filled.add(id);
      const present = new Set(topics(db, 'subject_id = ?', [id]).map((t) => normalize(t.title)));
      // Written straight in: the titles are the seed's own, and checking each against the rest would be slow.
      let end = topicEnd(db, id, null);
      for (const title of subject.topics) {
        if (!present.has(normalize(title))) insert(db, 'topics', { subject_id: id, title, sort_order: end++, is_custom: 0 });
      }
    }
  }
}

/**
 * Replaces the default areas that stood for one post of one exam notice (CVM, BNDES, Banco Central) with the
 * fields that cover them. A subject of theirs the student took up, added to or linked elsewhere stays.
 */
export function replaceNoticeAreas(db: Database) {
  const notice = "is_custom = 0 AND (slug GLOB 'cvm-*' OR slug GLOB 'bndes-*' OR slug GLOB 'bcb-*')";
  if (rows(db, `SELECT 1 FROM exam_areas WHERE ${notice}`).length === 0) return;
  run(db, `DELETE FROM exam_areas WHERE ${notice}`);
  const unused = `SELECT id FROM subjects WHERE is_custom = 0 AND in_cycle IS NULL
    AND (name GLOB '* (CVM*)' OR name GLOB '* (BNDES*)' OR name GLOB '* (BCB)')
    AND id NOT IN (SELECT subject_id FROM area_subjects)
    AND id NOT IN (SELECT subject_id FROM activities WHERE subject_id IS NOT NULL)
    AND id NOT IN (SELECT subject_id FROM topics WHERE is_custom = 1 AND subject_id IS NOT NULL)`;
  for (const { id } of rows<{ id: number }>(db, unused)) {
    // Topics first: deleting the subject would only unassign them.
    run(db, 'DELETE FROM topics WHERE subject_id = ?', id);
    run(db, 'DELETE FROM subjects WHERE id = ?', id);
  }
  restoreCatalog(db, fields, true);
}

type Ops = { [K in CatalogOp['type']]: (db: Database, op: Extract<CatalogOp, { type: K }>) => void };

const OPS: Ops = {
  addArea: (db, { name }) => {
    addArea(db, name);
  },
  updateArea: (db, { id, name, description }) => {
    findArea(db, id);
    if (name !== undefined) {
      const typed = checkName(name, areas(db).filter((a) => a.id !== id).map((a) => a.name));
      run(db, 'UPDATE exam_areas SET name = ? WHERE id = ?', typed, id);
    }
    if (description !== undefined) run(db, 'UPDATE exam_areas SET description = ? WHERE id = ?', description.trim(), id);
  },
  moveArea: (db, { id, to }) => {
    const ids = areas(db).map((a) => a.id);
    moved(ids, ids.indexOf(id), to)?.forEach((area, position) => run(db, 'UPDATE exam_areas SET sort_order = ? WHERE id = ?', position, area));
  },
  duplicateArea: (db, { id }) => {
    const source = findArea(db, id);
    const used = new Set(areas(db).map((a) => normalize(a.name)));
    let name = msg.copyName(source.name);
    for (let n = 2; used.has(normalize(name)); n++) name = `${msg.copyName(source.name)} ${n}`;
    const copy = addArea(db, name, source.description);
    for (const { subject_id, default_weight, queued } of links(db).filter((l) => l.area_id === id)) {
      link(db, copy, subject_id, default_weight, queued);
    }
  },
  deleteArea: (db, { id, moveTo, cascade }) => {
    findArea(db, id);
    const own = links(db).filter((l) => l.area_id === id);
    if (moveTo !== undefined) {
      if (moveTo === id) throw new Error(msg.goneArea);
      findArea(db, moveTo);
      for (const { subject_id, default_weight, queued } of own) link(db, moveTo, subject_id, default_weight, queued);
    } else if (cascade) {
      for (const { subject_id } of own) {
        if (!links(db).some((l) => l.subject_id === subject_id && l.area_id !== id)) deleteSubject(db, subject_id);
      }
    }
    run(db, 'DELETE FROM exam_areas WHERE id = ?', id);
  },
  createSubject: (db, { name, areaIds }) => {
    const id = createSubject(db, name);
    for (const areaId of areaIds) {
      findArea(db, areaId);
      link(db, areaId, id);
    }
  },
  updateSubject: (db, { id, name, shortName }) => {
    findSubject(db, id);
    if (name !== undefined) {
      const typed = checkName(name, allSubjects(db).filter((s) => s.id !== id).map((s) => s.name));
      run(db, 'UPDATE subjects SET name = ? WHERE id = ?', typed, id);
    }
    if (shortName !== undefined) run(db, 'UPDATE subjects SET short_name = ? WHERE id = ?', shortName.trim(), id);
  },
  link: (db, { areaId, subjectId }) => {
    findArea(db, areaId);
    findSubject(db, subjectId);
    link(db, areaId, subjectId);
  },
  unlink: (db, { areaId, subjectId }) => {
    run(db, 'DELETE FROM area_subjects WHERE area_id = ? AND subject_id = ?', areaId, subjectId);
  },
  setWeight: (db, { areaId, subjectId, weight }) => {
    if (!(Number.isFinite(weight) && weight > 0)) throw new Error(msg.badWeight);
    run(db, 'UPDATE area_subjects SET default_weight = ? WHERE area_id = ? AND subject_id = ?', weight, areaId, subjectId);
  },
  moveLink: (db, { areaId, subjectId, to }) => {
    const ids = links(db).filter((l) => l.area_id === areaId).map((l) => l.subject_id);
    moved(ids, ids.indexOf(subjectId), to)?.forEach((id, position) =>
      run(db, 'UPDATE area_subjects SET sort_order = ? WHERE area_id = ? AND subject_id = ?', position, areaId, id),
    );
  },
  deleteSubject: (db, { id, moveTo }) => deleteSubject(db, id, moveTo),
  addTopic: (db, { subjectId, title, parentId }) => addTopic(db, subjectId, title, parentId),
  renameTopic: (db, { id, title }) => {
    const topic = findTopic(db, id);
    const others = siblings(db, topic.subject_id, topic.parent_topic_id).filter((t) => t.id !== id);
    run(db, 'UPDATE topics SET title = ? WHERE id = ?', checkName(title, others.map((t) => t.title)), id);
  },
  moveTopic: (db, { id, to }) => {
    const topic = findTopic(db, id);
    const ids = siblings(db, topic.subject_id, topic.parent_topic_id).map((t) => t.id);
    moved(ids, ids.indexOf(id), to)?.forEach((sibling, position) => run(db, 'UPDATE topics SET sort_order = ? WHERE id = ?', position, sibling));
  },
  transferTopic: (db, { id, subjectId }) => {
    const topic = findTopic(db, id);
    const subject = findSubject(db, subjectId);
    if (topic.subject_id === subjectId) return;
    checkName(topic.title, siblings(db, subjectId, null).map((t) => t.title));
    const end = topicEnd(db, subjectId, null);
    run(db, 'UPDATE topics SET subject_id = ?, parent_topic_id = NULL, sort_order = ? WHERE id = ?', subjectId, end, id);
    run(db, 'UPDATE topics SET subject_id = ? WHERE parent_topic_id = ?', subjectId, id);
    // Its results must stay in sight, so the subject is listed even if it isn't in the cycle.
    if (subject.in_cycle === null && hasRecords(db, subjectId)) {
      run(db, 'UPDATE subjects SET in_cycle = 0 WHERE id = ?', subjectId);
      renumber(db);
    }
  },
  deleteTopic: (db, { id, moveTo }) => {
    const topic = findTopic(db, id);
    if (moveTo === undefined) {
      run(db, 'DELETE FROM topics WHERE id = ? OR parent_topic_id = ?', id, id);
      return;
    }
    const into = findTopic(db, moveTo);
    if (into.subject_id !== topic.subject_id || into.id === id || into.parent_topic_id === id) throw new Error(msg.goneTopic);
    mergeTopics(db, id, moveTo);
  },
  useInCycle: (db, { subjectIds, areaId }) => {
    for (const id of subjectIds) {
      const subject = findSubject(db, id);
      const joins = subject.in_cycle !== 1;
      if (joins) joinCycle(db, id);
      const weight = links(db).find((l) => l.area_id === areaId && l.subject_id === id)?.default_weight;
      if (weight === undefined) continue;
      run(db, `UPDATE subjects SET weight = ? WHERE id = ?${joins ? '' : ' AND weight IS NULL'}`, weight, id);
    }
  },
  restoreCatalog: (db) => restoreCatalog(db),
};

export function editCatalog(db: Database, op: CatalogOp) {
  db.transaction(() => (OPS[op.type] as (db: Database, op: CatalogOp) => void)(db, op));
}
