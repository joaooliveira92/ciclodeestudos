import { describe, expect, it } from 'vitest';
import { catalog, normalize, searchCatalog } from '../src/domain/catalog';
import { suggestedTopics } from '../src/domain/topics';

const found = (query: string) => searchCatalog(query).flatMap((g) => g.names);

describe('subject catalog', () => {
  it('has no duplicate names', () => {
    const names = catalog().flatMap((g) => g.names).map(normalize);
    expect(new Set(names).size).toBe(names.length);
  });

  it('searches without accents or case, word by word', () => {
    expect(found('PORTUGUES')).toEqual(['Portuguese Language']);
    expect(found('adm law')).toEqual(['Administrative Law']);
    expect(found('')).toHaveLength(catalog().flatMap((g) => g.names).length);
    expect(found('astronomy')).toEqual([]);
  });

  it('suggests distinct topics for every discipline, whatever the spelling of its name', () => {
    for (const name of catalog().flatMap((g) => g.names)) {
      const topics = suggestedTopics(name).map(normalize);
      expect(topics.length, name).toBeGreaterThan(0);
      expect(new Set(topics).size, name).toBe(topics.length);
    }
    expect(suggestedTopics('  direito   PENAL ')).toEqual(suggestedTopics('Criminal Law'));
    expect(suggestedTopics('Networks')).toEqual([]);
  });
});
