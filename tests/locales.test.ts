/**
 * The two languages stay apart and in step: Portuguese lives in `src/locales/pt-BR`, no screen writes its own
 * text, and no text is looked up once and kept, which would leave it behind when the language changes.
 */
import { parseSync } from 'vite';
import { describe, expect, it, vi } from 'vitest';

const early = vi.hoisted(() => ({ reads: [] as string[] }));

// Every text read while a module is loading is one that a change of language can't reach.
vi.mock('../src/i18n/locale', async (original) => {
  const real = await original<typeof import('../src/i18n/locale')>();
  return {
    ...real,
    messages: <T extends object>(en: T, pt: T): T =>
      new Proxy(real.messages(en, pt), {
        get: (target, key) => {
          early.reads.push(String(key));
          return target[key as keyof T];
        },
      }),
    localized: <T>(build: (locale: 'en-US' | 'pt-BR') => T) =>
      real.localized((locale) => {
        early.reads.push(`localized: ${build.toString().slice(0, 80)}`);
        return build(locale);
      }),
  };
});

/** All but the entry points, which render or start a worker as soon as they load. */
const modules = import.meta.glob(['../src/**/*.{ts,tsx}', '!../src/main.tsx', '!../src/**/*.worker.ts']);

describe('a change of language', () => {
  it('reaches every text, because none is looked up when its module loads', async () => {
    const kept: string[] = [];
    for (const [path, load] of Object.entries(modules)) {
      early.reads.length = 0;
      await load();
      kept.push(...early.reads.map((read) => `${path}: ${read}. Look it up where it is shown.`));
    }
    expect(kept).toEqual([]);
    // Loading and compiling every module takes longer than one test usually may, above all on a CI machine.
  }, 30_000);
});

/** Every text file of the repository that we write, read as it is. */
const written = import.meta.glob<string>(
  [
    '../{src,tests,e2e,docs,verify,public,.github}/**/*.{ts,tsx,css,js,md,html,json,webmanifest,py,yml,yaml,txt}',
    '../*.{md,html,ts}',
    // Where Portuguese belongs: its own texts, and the tests of the change of language and of old data.
    '!../src/locales/pt-BR/**',
    '!../public/locales/pt-BR.webmanifest',
    '!../e2e/language.spec.ts',
  ],
  { query: '?raw', import: 'default', eager: true },
);
/** Letters English doesn't use and Portuguese can hardly do without for long. */
const ACCENTED = /[ãõçáéíóúâêôàÁÉÍÓÚÂÊÔÃÕÇÀ]/;

/** The exam terms the English names of the study phases keep beside them. */
const KEPT_TERMS = /\((?:pré|pós)-edital\)/g;

describe('Portuguese', () => {
  it('is written only in the pt-BR texts', () => {
    const found = Object.entries(written).flatMap(([path, text]) =>
      text.split('\n').flatMap((line, i) => (ACCENTED.test(line.replace(KEPT_TERMS, '')) ? [`${path.slice(3)}:${i + 1}: ${line.trim()}`] : [])),
    );
    expect(found).toEqual([]);
  });
});

/** Attributes whose value is read by someone using the app. */
const SHOWN = new Set(['aria-label', 'aria-description', 'alt', 'label', 'placeholder', 'title', 'description']);
const components = import.meta.glob<string>(
  // The registries' own components are kept close to their origin.
  ['../src/**/*.tsx', '!../src/components/{ui,reui,shadcn-space}/**'],
  { query: '?raw', import: 'default', eager: true },
);

/** A key's name and the brand's initials: the same in both languages. */
const UNTRANSLATED = new Set(['Esc', 'OCE']);

/** The text a component writes itself: between tags, or as the value of an attribute that is shown. */
function literals(path: string, code: string): string[] {
  const found: string[] = [];
  const visit = (node: any): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== 'object') return;
    const text =
      node.type === 'JSXText'
        ? node.value
        : node.type === 'JSXAttribute' && SHOWN.has(node.name.name) && node.value?.type === 'Literal'
          ? node.value.value
          : '';
    // A word: symbols, units of one letter and the like are the same in both languages.
    if (/\p{L}{2}/u.test(text) && !UNTRANSLATED.has(text.trim())) found.push(`${path.slice(3)}: ${text.trim()}`);
    Object.values(node).forEach(visit);
  };
  visit(parseSync(path, code).program);
  return found;
}

describe('components', () => {
  it('write no text of their own', () => {
    expect(Object.entries(components).flatMap(([path, code]) => literals(path, code))).toEqual([]);
  });
});
