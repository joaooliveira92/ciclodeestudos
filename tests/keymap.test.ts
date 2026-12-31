import { describe, expect, it } from 'vitest';
import { labels } from '../src/keys/hints';
import { COMMANDS, match, matchMenu, PAGE_ORDER } from '../src/keys/keymap';

describe('keymap', () => {
  it('never has two commands on the same keys, or one hiding another, on any page', () => {
    for (const view of PAGE_ORDER) {
      const here = COMMANDS.filter((c) => c.group !== 'Dentro de um menu' && (!c.views || c.views.includes(view)));
      for (const a of here) {
        for (const b of here) {
          if (a !== b) expect(a.keys.every((key, i) => b.keys[i] === key), `${view}: ${a.id} hides ${b.id}`).toBe(false);
        }
      }
    }
  });

  it('waits for the rest of a sequence', () => {
    expect(match(['g'], 'ciclo').command).toBeUndefined();
    expect(match(['g'], 'ciclo').next.length).toBeGreaterThan(5);
    expect(match(['g', 'q'], 'ciclo').command?.id).toBe('go-questoes');
  });

  it('gives a key the meaning of the page', () => {
    expect(match(['o'], 'questoes').command?.id).toBe('new-topic');
    expect(match(['o'], 'historico').command?.id).toBe('new-activity');
    expect(match(['o'], 'estatisticas').command).toBeUndefined();
  });

  it('keeps the keys of menu entries to their menu', () => {
    expect(match(['q'], 'ciclo').command).toBeUndefined();
    expect(matchMenu(['q'], ['menu-timer', 'menu-questions']).id).toBe('menu-questions');
    expect(matchMenu(['d'], ['row-delete'])).toEqual({ id: undefined, more: true });
    expect(matchMenu(['d', 'd'], ['row-delete']).id).toBe('row-delete');
  });

  it('makes hint labels that never start one another', () => {
    for (const count of [1, 9, 10, 81, 82]) {
      const made = labels(count);
      expect(new Set(made).size).toBe(count);
      expect(new Set(made.map((label) => label.length)).size).toBe(1);
    }
  });
});
