import { describe, expect, it } from 'vitest';
import { blockMinutes, cursorAfterSession } from '../src/domain/progress';

const cursor = { stopped_subject_id: 2, next_subject_id: 1, elapsed_minutes: 20, updated_on: null };

describe('where to resume after a session', () => {
  it('adds to the block the student stopped in, keeping the next subject', () => {
    expect(cursorAfterSession(cursor, [1, 2, 3], 2, 15, '2026-03-10')).toEqual({ stoppedSubjectId: 2, nextSubjectId: 1, elapsedMinutes: 35, updatedOn: '2026-03-10' });
  });

  it('starts over in another subject, followed by the next of the cycle', () => {
    expect(cursorAfterSession(cursor, [1, 2, 3], 3, 15, '2026-03-10')).toMatchObject({ stoppedSubjectId: 3, nextSubjectId: 1, elapsedMinutes: 15 });
  });

  it('offers what is left of a block, or the whole of a finished one', () => {
    expect([blockMinutes(45, cursor, 2), blockMinutes(45, cursor, 3), blockMinutes(20, cursor, 2), blockMinutes(null, cursor, 2)]).toEqual([25, 45, 20, null]);
  });
});
