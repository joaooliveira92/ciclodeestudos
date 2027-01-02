/**
 * Invariants the code relies on without stating them; see docs/INVARIANTS.md.
 *
 * `it` holds: checked over every input of a finite domain, or over seeded random ones.
 * `it.fails` does not hold: the body states the invariant and the input breaks it. Once the code is
 * fixed the test starts failing here, so turn it into a plain `it`.
 */
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { describe, expect, it } from 'vitest';
import * as repo from '../src/db/repository';
import { DEFAULT_REVIEW_GAPS as GAPS, type Config, Day, QuestionTopic, Round, Subject } from '../src/db/types';
import { buildCycle, isTooShort } from '../src/domain/calc';
import { addMonths, inSameMonth, monthGrid, weekdayIndex } from '../src/domain/calendar';
import { catalog, normalize, searchCatalog } from '../src/domain/catalog';
import { dateOf, isoOf } from '../src/domain/date';
import { formatForInput } from '../src/domain/format';
import { clampHours, commitCounter, commitEmphasis, commitHours, commitPoints, commitWeight, parseDecimal } from '../src/domain/parse';
import { isSegmentFilled, progressRatio, SEGMENTS } from '../src/domain/progress';
import { addDays, checkRound, dueDates } from '../src/domain/questions';
import { suggestEmphases } from '../src/domain/relevance';
import { bySubject, datedPasses, mondayOf, periodSummary, series, type Bucket } from '../src/domain/stats';
import { random } from './random';

const sqlite3 = await sqlite3InitModule();
const fresh = () => {
  const db = new sqlite3.oo1.DB();
  repo.migrate(db);
  return db;
};

const empty: Round = { date: null, total: null, correct: null };
const subject = (id: number, name: string, patch: Partial<Subject> = {}): Subject => ({
  id, name, emphasis: 1, sort_order: id, module_id: null, points: null, weight: null, accuracy_target: null, color: null, activated_on: null, active_days: 0, foundation_emphasis: null, short_name: '', is_custom: 1, in_cycle: 1, ...patch,
});
const topic = (rounds: Round[], subject_id: number | null = null, id = 1): QuestionTopic => ({
  id, topic: `T${id}`, priority: null, subject_id, accuracy_target: null, parent_topic_id: null, sort_order: 0, is_custom: 1, rounds: Array.from({ length: 11 }, (_, i) => i).map((i) => rounds[i] ?? empty),
});

/** Every date from 1900-01-01, the oldest a field accepts, to the end of 2999. */
function* everyDate() {
  for (let time = Date.UTC(1900, 0, 1); time < Date.UTC(3000, 0, 1); time += 86_400_000) {
    yield new Date(time).toISOString().slice(0, 10);
  }
}

describe('dates', () => {
  it('a date survives the trip through the calendar', () => {
    for (const iso of everyDate()) if (isoOf(dateOf(iso)) !== iso) expect.fail(iso);
  }, 120_000);

  it('a month grid is whole Monday-to-Sunday weeks holding each day of the month once', () => {
    for (let month = '1900-01-01'; month < '3000-01-01'; month = addMonths(month, 1)) {
      const grid = monthGrid(month);
      expect(grid.length % 7).toBe(0);
      expect(weekdayIndex(grid[0])).toBe(0);
      grid.forEach((d, i) => i && expect(d).toBe(addDays(grid[i - 1], 1)));
      const days = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
      expect(grid.filter((d) => inSameMonth(d, month))).toHaveLength(days);
    }
  }, 120_000);

  it('mondayOf gives a Monday at most six days back', () => {
    for (const iso of everyDate()) {
      const monday = mondayOf(iso);
      if (weekdayIndex(monday) !== 0 || monday > iso || addDays(monday, 6) < iso) expect.fail(iso);
    }
  }, 120_000);

  it.fails('every accepted date can be moved forward and stay a YYYY-MM-DD date', () => {
    expect(addDays('9999-12-31', 1)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('statistics', () => {
  it('period totals equal the sum of the daily columns (the arithmetic matches the calendar walk)', () => {
    const next = random(7);
    for (let run = 0; run < 2000; run++) {
      const day = () => addDays('2026-01-01', next(400));
      const passes: Bucket[] = Array.from({ length: next(12) }, () => ({ date: day(), total: next(3) * next(50), correct: next(5) }));
      const [from, to] = [day(), day()];
      const daily = series(passes, from, to, 'day');
      const summary = periodSummary(passes, from, to);
      expect(summary).toMatchObject({
        days: daily.length,
        daysStudied: daily.filter((b) => b.total > 0).length,
        total: daily.reduce((s, b) => s + b.total, 0),
        correct: daily.reduce((s, b) => s + b.correct, 0),
      });
      const weekly = series(passes, from, to, 'week');
      expect(weekly.reduce((s, b) => s + b.total, 0)).toBe(summary.total);
    }
  });

  it('every topic lands in exactly one subject row', () => {
    const next = random(11);
    for (let run = 0; run < 500; run++) {
      const subjects = [1, 2, 3].map((id) => subject(id, next(3) ? `S${id}` : ' '));
      const topics = Array.from({ length: next(20) }, (_, i) => topic([], next(5) || null, i + 1));
      const rows = bySubject(subjects, topics, '2026-01-01', GAPS);
      expect(rows.reduce((s, r) => s + r.topics, 0)).toBe(topics.length);
    }
  });

  /** Records random passes through `checkRound`, as the dialogs do. */
  function* acceptedHistories() {
    const next = random(13);
    const today = '2026-06-15';
    const day = () => addDays(today, next(120) - 90);
    for (let run = 0; run < 3000; run++) {
      let { rounds } = topic([]);
      for (let step = 0; step < 8; step++) {
        const index = next(5);
        const total = next(3) ? 10 : null;
        const round = { date: next(2) ? day() : null, total, correct: total && 7 };
        const checked = checkRound(rounds, index, round, today, GAPS);
        if ('round' in checked) rounds = rounds.map((r, i) => (i === index ? checked.round : r));
        yield { rounds, today };
      }
    }
  }

  it('a finished pass is never counted on a future date', () => {
    for (const { rounds, today } of acceptedHistories()) {
      for (const pass of datedPasses([topic(rounds)], GAPS).dated) if (pass.date > today) expect.fail(JSON.stringify(rounds));
    }
  });

  it('each review falls due on or after the pass before it', () => {
    for (const { rounds } of acceptedHistories()) {
      const due = dueDates(rounds, GAPS).filter((d) => d !== null);
      if (due.join() !== [...due].sort().join()) expect.fail(JSON.stringify(rounds));
    }
  });

  it('a review saved without a date keeps its schedule, or takes today if that is still ahead', () => {
    const studied = topic([{ date: '2026-03-10', total: 10, correct: 8 }]).rounds;
    const result = { date: null, total: 10, correct: 9 };
    expect(checkRound(studied, 1, result, '2026-03-20', GAPS)).toEqual({ round: { ...result, date: '2026-03-11' } });
    expect(checkRound(studied, 1, result, '2026-03-10', GAPS)).toEqual({ round: { ...result, date: '2026-03-10' } });
  });

  it('a topic already out of order can still be corrected', () => {
    const wrong = topic([{ ...empty, date: '2026-03-10' }, { ...empty, date: '2026-01-01' }]).rounds;
    expect(checkRound(wrong, 2, { ...empty, date: '2026-05-01' }, '2026-06-01', GAPS)).toHaveProperty('round');
    expect(checkRound(wrong, 1, { ...empty, date: '2026-03-12' }, '2026-06-01', GAPS)).toHaveProperty('round');
  });
});

describe('progress', () => {
  it('a segment fills exactly when that share of the lessons is done (totals up to 3000)', () => {
    for (let total = 1; total <= 3000; total++) {
      for (let current = 0; current <= total + 1; current++) {
        const ratio = progressRatio({ total_lessons: total, current_lesson: current } as never);
        for (const k of SEGMENTS) {
          if (isSegmentFilled(ratio, k) !== 100 * current >= k * total) expect.fail(`${current}/${total} at ${k}`);
        }
      }
    }
  }, 120_000);

  it.fails('a segment fills exactly when that share is done, for any accepted total', () => {
    const total = commitCounter('1000000000000')!;
    expect(isSegmentFilled(progressRatio({ total_lessons: total, current_lesson: total / 2 - 1 } as never), 50)).toBe(false);
  });
});

describe('input', () => {
  it('the largest accepted counter is stored and read back exactly', () => {
    const db = fresh();
    repo.addSubject(db, 'A');
    const max = commitCounter(String(Number.MAX_SAFE_INTEGER))!;
    repo.updateSubjectProgress(db, repo.getState(db).subjects[0].id, { currentLesson: max });
    expect(repo.getState(db).progress[0].current_lesson).toBe(max);
  });

  it('what a field accepts, the database accepts', () => {
    const next = random(3);
    const alphabet = '0123456789,.- eE/';
    const db = fresh();
    repo.addSubject(db, 'A');
    const { id } = repo.getState(db).subjects[0];
    for (let run = 0; run < 20_000; run++) {
      const raw = Array.from({ length: next(9) }, () => alphabet[next(alphabet.length)]).join('');
      const hours = commitHours(raw);
      if (hours !== undefined) repo.updateDay(db, 0, hours);
      const points = commitPoints(raw);
      if (points !== undefined) repo.updateSubject(db, id, { points });
      const weight = commitWeight(raw);
      if (weight !== undefined) repo.updateSubject(db, id, { weight });
      const count = commitCounter(raw);
      if (count !== undefined) repo.updateSubjectProgress(db, id, { studiedMinutes: count });
    }
  }, 120_000);

  it('a day holds at most 24 hours', () => {
    expect(commitHours('100')).toBe(24);
    expect(clampHours(23.75 + 0.5)).toBe(24);
  });

  it('the text shown in a field parses back to the stored value', () => {
    const next = random(17);
    for (let run = 0; run < 20_000; run++) {
      const raw = `${next(30)},${next(100_000)}`;
      for (const value of [commitHours(raw), commitPoints(raw), commitWeight(raw), commitEmphasis(raw)]) {
        if (value != null && parseDecimal(formatForInput(value)) !== value) expect.fail(`${raw} → ${value}`);
      }
    }
  });

  it('numbers saved before the limits are brought within them on open', () => {
    const db = fresh();
    repo.addSubject(db, 'A');
    const { id } = repo.getState(db).subjects[0];
    repo.updateDay(db, 0, 100);
    repo.updateDay(db, 1, 1.234);
    repo.updateSubject(db, id, { emphasis: 1.234, points: 2.345678, weight: 0.001 });
    repo.migrate(db);
    const state = repo.getState(db);
    expect(state.days.slice(0, 2).map((d) => d.net_hours)).toEqual([24, 1.23]);
    // A weight that would round to nothing is left alone: the column refuses zero.
    expect(state.subjects[0]).toMatchObject({ emphasis: 1.23, points: 2.35, weight: 0.001 });
  });
});

describe('cycle', () => {
  const week = (hours: number[]): Day[] => hours.map((net_hours, i) => ({ day_index: i, day_label: `d${i}`, net_hours }));
  const config: Config = { cycle_divisor: 3, target_subject_count: 7, ideal_min_minutes: 50, ideal_max_minutes: 90, review_gaps: GAPS, accuracy_target: 85, scheduling_mode: 'proportional', base_block_minutes: null };

  it('suggested emphases are in range for ordinary points and weights', () => {
    const next = random(5);
    for (let run = 0; run < 2000; run++) {
      const subjects = Array.from({ length: 1 + next(10) }, (_, i) =>
        subject(i + 1, 'S', { points: next(3) ? next(1000) : null, weight: next(3) ? 1 + next(20) : null }),
      );
      for (const { emphasis } of suggestEmphases(subjects)) {
        expect(emphasis >= 0.5 && emphasis <= 2 && Number.isInteger(Math.round(emphasis * 1e9) / 1e8)).toBe(true);
      }
    }
  });

  it.fails('suggested emphases are numbers for any accepted points and weight', () => {
    const points = commitPoints('1' + '0'.repeat(308))!;
    const [change] = suggestEmphases([subject(1, 'A', { points, weight: commitWeight('2')! })]);
    expect(change.emphasis).not.toBeNaN();
  });

  it('the warning agrees with the minutes on screen', () => {
    // 12 h 40 a week over 3, split between 3: 84.44 minutes, times 1,07 is 90.36, shown as "90 min".
    const [item] = buildCycle(week([12.66666667, 0, 0, 0, 0, 0, 0]), { ...config, target_subject_count: 3 }, [
      subject(1, 'A', { emphasis: 1.07 }),
    ]).items;
    expect(isTooShort(item.allocated!, config)).toBe(isTooShort(Math.round(item.allocated!), config));
  });

  it('the footer adds up: total allocated minus cycle length is the difference shown', () => {
    for (let quarters = 1; quarters < 400; quarters++) {
      for (let target = 1; target <= 12; target++) {
        const subjects = Array.from({ length: 3 }, (_, i) => subject(i + 1, 'S', { emphasis: [1.1, 1.3, 0.7][i] }));
        const { totals, minutes } = buildCycle(week([quarters / 4, 0, 0, 0, 0, 0, 0]), { ...config, target_subject_count: target }, subjects);
        expect(totals!.total - Math.round(minutes), `${quarters / 4} h, ${target}`).toBe(totals!.delta);
      }
    }
  });
});

describe('subjects', () => {
  it('advancing visits every named subject in order and comes back (1 to 8 subjects)', () => {
    for (let n = 1; n <= 8; n++) {
      const db = fresh();
      for (let i = 0; i < n; i++) repo.addSubject(db, `S${i}`);
      const ids = repo.getState(db).subjects.map((s) => s.id);
      const seen: number[] = [];
      for (let i = 0; i < 2 * n; i++) {
        repo.advanceCursorBlock(db, '2026-01-01');
        const { stopped_subject_id, next_subject_id } = repo.getState(db).cursor;
        seen.push(stopped_subject_id!);
        expect(next_subject_id).toBe(ids[(ids.indexOf(stopped_subject_id!) + 1) % n]);
      }
      expect(seen).toEqual([...ids, ...ids]);
    }
    // Eight databases, each seeded with the whole default catalog.
  }, 30_000);

  it('two subjects never share a name', () => {
    const db = fresh();
    repo.addSubject(db, 'Networks');
    repo.addSubject(db, 'Banks');
    expect(() => repo.updateSubject(db, repo.getState(db).subjects[1].id, { name: ' networks ' })).toThrow();
    expect(() => repo.addSubject(db, 'NETWORKS')).toThrow();
    repo.updateSubject(db, repo.getState(db).subjects[0].id, { name: 'NETWORKS' });
    const names = repo.getState(db).subjects.map((s) => normalize(s.name));
    expect(new Set(names).size).toBe(names.length);
  });

  // The same expression `SubjectSearch` builds its option ids with.
  const optionId = (name: string) => normalize(name).replace(/\W+/g, '-');

  it('catalog suggestions have distinct option ids', () => {
    const ids = catalog().flatMap((g) => g.names).map(optionId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('suggestions on screen have distinct option ids, the typed name included', () => {
    const names = catalog().flatMap((g) => g.names);
    // Every catalog name, retyped with other spacing, punctuation, case and word order.
    for (const name of names) {
      const words = name.split(' ');
      for (const typed of [...['  ', ' - ', '-', ', ', '\u00a0'].map((gap) => words.join(gap)), name.toUpperCase(), words.reverse().join(' ')]) {
        const known = names.some((n) => normalize(n) === normalize(typed));
        const listed = searchCatalog(typed).flatMap((g) => g.names);
        const ids = [...listed, ...(known ? [] : [typed])].map(optionId);
        expect(new Set(ids).size, typed).toBe(ids.length);
      }
    }
  });
});

describe('database', () => {
  it.fails('a stored date is a real date', () => {
    const db = fresh();
    repo.addQuestionTopic(db, { topic: 't', priority: null, subjectId: null, studyDate: '2026-99-99' });
    expect(() => dueDates(repo.getState(db).questions[0].rounds, GAPS)).not.toThrow();
  });
});
