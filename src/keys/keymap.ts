/**
 * Every keyboard command, once. The key handler, the tooltips and the shortcuts panel all read this list,
 * so none of them can promise a key the others don't know.
 */
import { messages } from '../i18n/locale';
import type { View } from '../state/useView';
import en from '../locales/en-US/keys/keymap';
import pt from '../locales/pt-BR/keys/keymap';

export const GROUPS = ['general', 'movement', 'goTo', 'row', 'cycle', 'questions', 'activities', 'timer', 'settings', 'menu'] as const;
type Group = (typeof GROUPS)[number];

const msg = messages(en, pt);

type CommandId = keyof typeof msg.commands;

export const groupTitles = (): Record<Group, string> => msg.groups;

export interface Command {
  id: string;
  /** Keys typed one after another, each as `KeyboardEvent.key`, with `Ctrl+` in front when held. */
  keys: string[];
  label: string;
  group: Group;
  /** The pages it works on; all of them when absent. */
  views?: readonly View[];
}

/** `gt` and `gT` walk the pages in this order. */
export const PAGE_ORDER: View[] = ['today', 'cycle', 'length', 'catalog', 'questions', 'activities', 'history', 'progress', 'timeline', 'annual', 'statistics', 'mocks'];

const command = (id: CommandId, keys: string, group: Group, views?: readonly View[]): Command => ({
  id,
  keys: keys.split(' '),
  get label() {
    return msg.commands[id];
  },
  group,
  views,
});

const CYCLE = ['cycle', 'length'] as const;
const QUESTIONS = ['questions'] as const;
const ACTIVITIES = ['activities', 'history'] as const;

export const COMMANDS: Command[] = [
  command('help', '?', 'general'),
  command('hints', 'f', 'general'),
  command('escape', 'Escape', 'general'),
  command('insert', 'i', 'general'),

  command('down', 'j', 'movement'),
  command('up', 'k', 'movement'),
  command('left', 'h', 'movement'),
  command('right', 'l', 'movement'),
  command('open', 'Enter', 'movement'),
  command('top', 'g g', 'movement'),
  command('bottom', 'G', 'movement'),
  command('half-down', 'Ctrl+d', 'movement'),
  command('half-up', 'Ctrl+u', 'movement'),
  command('back', 'H', 'movement'),
  command('forward', 'L', 'movement'),

  command('go-today', 'g d', 'goTo'),
  command('go-cycle', 'g c', 'goTo'),
  command('go-length', 'g y', 'goTo'),
  command('go-questions', 'g q', 'goTo'),
  command('go-activities', 'g a', 'goTo'),
  command('go-history', 'g h', 'goTo'),
  command('go-new-activity', 'g n', 'goTo'),
  command('go-progress', 'g e', 'goTo'),
  command('go-timeline', 'g l', 'goTo'),
  command('go-annual', 'g v', 'goTo'),
  command('go-statistics', 'g s', 'goTo'),
  command('go-mocks', 'g m', 'goTo'),
  command('go-catalog', 'g k', 'goTo'),
  command('profile', 'g p', 'goTo'),
  command('next-page', 'g t', 'goTo'),
  command('prev-page', 'g T', 'goTo'),

  command('row-edit', 'e', 'row', QUESTIONS),
  command('row-delete', 'd d', 'row', QUESTIONS),
  command('row-priority', 'p', 'row', QUESTIONS),
  command('row-history', 'v', 'row', QUESTIONS),
  command('row-record', 'r', 'row', QUESTIONS),
  command('row-menu', 'm', 'row', QUESTIONS),
  command('row-move-down', 'J', 'row', CYCLE),
  command('row-move-up', 'K', 'row', CYCLE),
  command('row-more', '+', 'row', CYCLE),
  command('row-less', '-', 'row', CYCLE),

  command('subjects', 'a', 'cycle', CYCLE),
  command('availability', 'c', 'cycle', CYCLE),
  command('week-clear', 'z s', 'cycle', CYCLE),

  command('filter', '/', 'questions', QUESTIONS),
  command('new-topic', 'o', 'questions', QUESTIONS),
  command('prev-subject', '{', 'questions', QUESTIONS),
  command('next-subject', '}', 'questions', QUESTIONS),
  command('prev-table', '[', 'questions', QUESTIONS),
  command('next-table', ']', 'questions', QUESTIONS),
  command('filter-late', 'z l', 'questions', QUESTIONS),
  command('filter-today', 'z t', 'questions', QUESTIONS),
  command('filter-clear', 'z a', 'questions', QUESTIONS),

  command('new-activity', 'o', 'activities', ACTIVITIES),
  command('prev-month', '[', 'activities', ['activities']),
  command('next-month', ']', 'activities', ['activities']),

  command('timer', 's', 'timer'),
  command('timer-save', 'S', 'timer'),
  command('timer-discard', 'x', 'timer'),

  command('theme', ', t', 'settings'),
  command('settings-subjects', ', s', 'settings'),
  command('settings-gaps', ', r', 'settings'),
  command('settings-target', ', m', 'settings'),
  command('settings-export', ', e', 'settings'),
  command('settings-import', ', i', 'settings'),
  command('settings-reset', ', X', 'settings'),

  command('menu-weekdays', 'u', 'menu'),
  command('menu-all-days', 't', 'menu'),
  command('menu-rest', '0', 'menu'),
  ...([0, 1, 2, 3, 4, 5, 6] as const).map((i) => command(`menu-day-${i}`, `${i + 1}`, 'menu')),
  command('menu-timer', 's', 'menu'),
  command('menu-questions', 'q', 'menu'),
  command('menu-stats', 'v', 'menu'),
  command('menu-emphasis', 'e', 'menu'),
  ...([1, 2, 3, 4, 5, 6] as const).map((n) => command(`menu-emphasis-${n}`, `${n}`, 'menu')),
  ...([0, 1, 2, 3] as const).map((i) => command(`menu-priority-${i}`, `${i}`, 'menu')),
];

const BY_ID = new Map(COMMANDS.map((c) => [c.id, c]));
export const commandById = (id: string) => BY_ID.get(id);

const NAMES: Record<string, string> = { Escape: 'Esc', Enter: '↵' };
export const keyName = (key: string) => NAMES[key] ?? key.replace('Ctrl+', 'Ctrl ');

/** The command a menu entry's keys complete, among the entries given, and whether they could still. */
export function matchMenu(typed: readonly string[], ids: readonly string[]) {
  const starts = ids.filter((id) => typed.every((key, i) => BY_ID.get(id)?.keys[i] === key));
  return { id: starts.find((id) => BY_ID.get(id)!.keys.length === typed.length), more: starts.length > 0 };
}

/** Commands handled by the browser or a component, listed only so that people know them. */
const NATIVE = new Set(['escape']);

/**
 * What the keys typed so far mean on a page: the command they complete, and the commands they could
 * still become.
 */
export function match(typed: readonly string[], view: View) {
  const starts = COMMANDS.filter(
    (c) => !NATIVE.has(c.id) && c.group !== 'menu' && (!c.views || c.views.includes(view)) && typed.every((key, i) => c.keys[i] === key),
  );
  return {
    command: starts.find((c) => c.keys.length === typed.length),
    next: starts.filter((c) => c.keys.length > typed.length),
  };
}
