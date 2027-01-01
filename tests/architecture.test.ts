/**
 * Rules about the shape of the code, read from its syntax tree. Each failure says how to fix the cause.
 *
 * The lists of exceptions are what the code held when the rule was written. They are compared exactly, so a
 * new case fails, and so does a removed one until its number is lowered here. Lower them; do not raise them.
 */
import { parseSync } from 'vite';
import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>('../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });

interface Source {
  path: string; // from src/, such as `domain/calc.ts`
  imports: string[]; // a file of ours from src/ without extension, or the package as written
  effects: number;
  anys: number;
  directives: number;
}

/** `../db/types` seen from `domain/calc.ts` is `db/types`. Packages stay as written. */
function resolve(from: string, specifier: string): string {
  if (specifier.startsWith('@/')) specifier = specifier.slice(2);
  else if (specifier.startsWith('.')) specifier = new URL(specifier, `file:///${from}`).pathname.slice(1);
  else return specifier;
  return specifier.replace(/\.tsx?$/, '');
}

function walk(node: unknown, visit: (node: any) => void): void {
  if (Array.isArray(node)) node.forEach((child) => walk(child, visit));
  else if (node && typeof node === 'object') {
    if ('type' in node) visit(node);
    Object.values(node).forEach((child) => walk(child, visit));
  }
}

const EFFECTS = /^use(Layout|Insertion)?Effect$/;

function read(path: string, code: string): Source {
  const { program, comments, errors } = parseSync(path, code);
  if (errors.length) throw new Error(`${path}: ${errors[0].message}`);

  const source: Source = { path, imports: [], effects: 0, anys: 0, directives: 0 };
  const effectNames = new Set<string>();
  const callees: any[] = [];
  walk(program, (node) => {
    // Static and dynamic imports, re-exports and `import('…')` types all name their file in `source`.
    const from = node.source?.value;
    if (typeof from === 'string') source.imports.push(resolve(path, from));
    if (node.type === 'ImportSpecifier' && EFFECTS.test(node.imported.name)) effectNames.add(node.local.name);
    if (node.type === 'CallExpression') callees.push(node.callee);
    if (node.type === 'TSAnyKeyword') source.anys += 1;
  });
  // By the imported name, so that a renamed or a `React.useEffect` call counts too.
  source.effects = callees.filter(
    (callee) => effectNames.has(callee.name) || EFFECTS.test(callee.property?.name ?? ''),
  ).length;
  source.directives = comments.filter((comment) => /^[\s*]*@ts-(ignore|expect-error|nocheck)/.test(comment.value)).length;
  return source;
}

const files = Object.entries(sources).map(([file, code]) => read(file.replace('../src/', ''), code));

/** Code copied from a component registry, kept close to its origin. */
const vendored = (path: string) => /^components\/(ui|reui|shadcn-space)\//.test(path);

/** How many of something each file holds, leaving out the files with none. */
const tally = (count: (file: Source) => number, among = files) =>
  Object.fromEntries(among.flatMap((file) => (count(file) ? [[file.path, count(file)]] : [])));

describe('layers', () => {
  // What each folder may import of our own code. Anything else in src/ is the UI.
  const layers: Record<string, { may: string[]; fix: string }> = {
    i18n: { may: ['i18n/', 'locales/'], fix: 'i18n/ depends on nothing: pass the value in as an argument.' },
    locales: { may: ['locales/', 'db/types'], fix: 'locales/ holds texts only.' },
    domain: {
      may: ['domain/', 'i18n/', 'locales/', 'db/types'],
      fix: 'domain/ is pure rules: take the data as an argument, and leave state, storage and rendering to the caller.',
    },
    db: { may: ['db/', 'domain/', 'i18n/', 'locales/'], fix: 'db/ runs in a worker: move what both sides need into domain/.' },
    state: {
      may: ['state/', 'domain/', 'i18n/', 'locales/', 'db/types', 'db/client', 'db/patch'],
      fix: 'state/ talks to the database through db/client and knows no components: let the component pass it in.',
    },
    keys: { may: ['keys/', 'state/', 'i18n/', 'locales/'], fix: 'keys/ is below the components: have the component pass it in.' },
  };
  const ui = { may: null, fix: 'The UI takes only types and limits from db/: read and write through state/.' };

  const ours = (target: string) => /^(app|backup|chunkReload|components|db|domain|i18n|keys|lazy|locales|main|offline|page|state|views)(\/|$)/.test(target);
  const allowed = (may: string[] | null, target: string) =>
    may === null
      ? !target.startsWith('db/') || target === 'db/types'
      : may.some((entry) => (entry.endsWith('/') ? target.startsWith(entry) : target === entry));

  it('imports only from the layers below', () => {
    const broken = files.flatMap(({ path, imports }) => {
      const { may, fix } = layers[path.split('/')[0]] ?? ui;
      return imports
        .filter((target) => ours(target) && !allowed(may, target))
        .map((target) => `${path} imports ${target}. ${fix}`);
    });
    expect(broken).toEqual([]);
  });

  it('keeps UI libraries out of domain/, db/ and i18n/', () => {
    const broken = files
      .filter(({ path }) => /^(domain|db|i18n|locales)\//.test(path))
      .flatMap(({ path, imports }) =>
        imports
          .filter((target) => /^(preact|react|motion|recharts|lucide|@base-ui)/.test(target))
          .map((target) => `${path} imports ${target}. Return data, and let components/ or state/ render or subscribe.`),
      );
    expect(broken).toEqual([]);
  });

  it('opens SQLite only in db/', () => {
    const outside = files.filter(
      ({ path, imports }) => !path.startsWith('db/') && imports.includes('@sqlite.org/sqlite-wasm'),
    );
    expect(outside.map(({ path }) => `${path}: add the query to db/repository and ask for it through db/client.`)).toEqual([]);
  });
});

describe('effects', () => {
  // Calls to useEffect, useLayoutEffect or useInsertionEffect outside state/ and keys/.
  const existing = {
    'app.tsx': 4,
    'components/AnnualOverview.tsx': 1,
    'components/ConfirmDialog.tsx': 2,
    'components/CycleTree.tsx': 1,
    'components/ExpandingDialog.tsx': 2,
    'components/Keyboard.tsx': 4,
    'components/QuestionControl.tsx': 2,
    'components/ShortcutsHelp.tsx': 1,
    'components/SlidingNumber.tsx': 3,
    'components/SubjectManager.tsx': 1,
    'components/SubjectSearch.tsx': 2,
    'components/SubjectSettings.tsx': 2,
    'components/TimerBar.tsx': 5,
    'components/Toaster.tsx': 2,
    'components/TopBar.tsx': 1,
    'components/settings/DataSection.tsx': 1,
    'lazy.tsx': 1,
  };

  it('stay in the hooks of state/ and keys/', () => {
    const among = files.filter(({ path }) => !/^(state|keys)\//.test(path) && !vendored(path));
    expect(
      tally((file) => file.effects, among),
      'Too many: derive the value during render, or do the work in the event that causes it. ' +
        'To follow something outside the app, write a hook in state/. Too few: lower the number here.',
    ).toEqual(existing);
  });
});

describe('type checking', () => {
  it('is not switched off for a file or a line', () => {
    const among = files.filter(({ path }) => !vendored(path));
    expect(
      tally((file) => file.directives, among),
      'Fix the type, or declare what the library is missing, in place of @ts-ignore, @ts-expect-error or @ts-nocheck.',
    ).toEqual({});
  });

  it('gains no `any`', () => {
    const among = files.filter(({ path }) => !vendored(path));
    expect(
      tally((file) => file.anys, among),
      'Too many: name the type, or use `unknown` and narrow it. Too few: lower the number here.',
    ).toEqual({
      'components/CycleTree.tsx': 1,
      'components/MockExams.tsx': 1,
      'components/QuestionRowMenu.tsx': 1,
      'components/Tip.tsx': 1,
      'components/TopicPreview.tsx': 1,
      'components/stats/Diagnosis.tsx': 3,
      'components/stats/Verdict.tsx': 1,
      'db/client.ts': 1,
    });
  });
});
