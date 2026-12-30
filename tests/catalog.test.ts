import { describe, expect, it } from 'vitest';
import { CATALOG, normalize, searchCatalog } from '../src/domain/catalog';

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
});
