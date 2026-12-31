import { describe, expect, it } from 'vitest';
import { CATALOG, normalize, searchCatalog } from '../src/domain/catalog';
import { suggestedTopics } from '../src/domain/topics';

const found = (query: string) => searchCatalog(query).flatMap((g) => g.names);

describe('subject catalog', () => {
  it('has no duplicate names', () => {
    const names = CATALOG.flatMap((g) => g.names).map(normalize);
    expect(new Set(names).size).toBe(names.length);
  });

  it('searches without accents or case, word by word', () => {
    expect(found('PORTUGUES')).toEqual(['Língua Portuguesa']);
    expect(found('dir adm')).toEqual(['Direito Administrativo']);
    expect(found('')).toHaveLength(CATALOG.flatMap((g) => g.names).length);
    expect(found('astronomia')).toEqual([]);
  });

  it('suggests distinct topics for every discipline, whatever the spelling of its name', () => {
    for (const name of CATALOG.flatMap((g) => g.names)) {
      const topics = suggestedTopics(name).map(normalize);
      expect(topics.length, name).toBeGreaterThan(0);
      expect(new Set(topics).size, name).toBe(topics.length);
    }
    expect(suggestedTopics('  direito   PENAL ')).toEqual(suggestedTopics('Direito Penal'));
    expect(suggestedTopics('Redes')).toEqual([]);
  });
});
