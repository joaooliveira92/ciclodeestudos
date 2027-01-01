import { describe, expect, it, vi } from 'vitest';
import { discardSession, keepDraft, keepSessionAcross, sessionDraft, startSession, type Session } from '../src/state/timer';

const data = (subject: string, topic: string) => ({ subjects: [{ id: 1, name: subject }], topics: [{ id: 5, topic }] });
const before = data('Networks', 'TCP/IP');

describe('a running session when the stored data is replaced', () => {
  const across = (after: ReturnType<typeof data>) => {
    discardSession();
    startSession(1, 5);
    return keepSessionAcross(before, after);
  };

  it('is left alone while its subject and content are the same', () => {
    expect(across(data('networks', 'tcp/ip'))).toBeNull();
  });

  it('is changed, and can be brought back, when either id now names something else', () => {
    for (const after of [data('Libras', 'TCP/IP'), data('Networks', 'DNS'), { subjects: [], topics: [] }]) {
      expect(across(after)).toBeTypeOf('function');
    }
  });

  it('drops the subject picked in the form, not the text, when its id now names something else', () => {
    const two = (second: string) => ({ subjects: [{ id: 1, name: 'Networks' }, { id: 2, name: second }], topics: [] });
    vi.useFakeTimers({ now: 1000 });
    discardSession();
    startSession(1, null);
    // A draft is tied to its session by when that began.
    const session = { startedAt: 1000 } as Session;
    keepDraft(session, { ...sessionDraft(session), choice: [2, null], notes: 'Review' });
    const undo = keepSessionAcross(two('Banks'), two('Libras'));
    expect(sessionDraft(session)).toMatchObject({ choice: null, notes: 'Review' });
    keepDraft(session, { ...sessionDraft(session), notes: 'Review NAT' });
    undo!();
    expect(sessionDraft(session)).toMatchObject({ choice: [2, null], notes: 'Review NAT' });
    vi.useRealTimers();
  });

  it('has nothing to do without one', () => {
    discardSession();
    expect(keepSessionAcross(before, data('Libras', 'DNS'))).toBeNull();
  });
});
