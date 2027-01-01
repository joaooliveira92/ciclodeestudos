/**
 * Every keyboard command, once. The key handler, the tooltips and the shortcuts panel all read this list,
 * so none of them can promise a key the others don't know.
 */
import { messages } from '../i18n/locale';
import type { View } from '../state/useView';

export const GROUPS = ['general', 'movement', 'goTo', 'row', 'cycle', 'questions', 'activities', 'timer', 'settings', 'menu'] as const;
type Group = (typeof GROUPS)[number];

const msg = messages(
  {
    groups: { general: 'Geral', movement: 'Movimento', goTo: 'Ir para', row: 'Linha selecionada', cycle: 'Ciclo Pré', questions: 'Controle de Questões', activities: 'Atividades', timer: 'Cronômetro', settings: 'Configurações', menu: 'Dentro de um menu' },
    commands: {
      help: 'Mostrar ou esconder os atalhos',
      hints: 'Rótulos para clicar em qualquer controle',
      escape: 'Sair do campo, fechar ou cancelar',
      insert: 'Editar o primeiro campo da linha',
      down: 'Próxima linha, ou rolar para baixo (aceita contagem: 5j)',
      up: 'Linha anterior, ou rolar para cima',
      left: 'Controle anterior na linha',
      right: 'Próximo controle na linha',
      open: 'Abrir a linha selecionada',
      top: 'Início da página',
      bottom: 'Fim da página',
      'half-down': 'Meia tela para baixo',
      'half-up': 'Meia tela para cima',
      back: 'Voltar no histórico',
      forward: 'Avançar no histórico',
      'go-hoje': 'Hoje',
      'go-ciclo': 'Ciclo Pré',
      'go-questoes': 'Controle de Questões',
      'go-atividades': 'Calendário de atividades',
      'go-historico': 'Histórico',
      'go-nova-atividade': 'Registrar atividade',
      'go-execucao': 'Retomada e avanço',
      'go-acompanhamento': 'Acompanhamento (linha do tempo)',
      'go-anual': 'Visão anual',
      'go-registro': 'Controle de onde parei',
      'go-estatisticas': 'Estatísticas',
      'go-simulados': 'Simulados',
      profile: 'Perfil do aluno',
      'next-page': 'Próxima página',
      'prev-page': 'Página anterior',
      'row-edit': 'Editar o assunto',
      'row-delete': 'Excluir o assunto',
      'row-priority': 'Trocar a prioridade',
      'row-record': 'Lançar o próximo resultado',
      'row-menu': 'Abrir o menu de ações',
      'row-move-down': 'Mover a disciplina para baixo',
      'row-move-up': 'Mover a disciplina para cima',
      'row-more': 'Aumentar a ênfase em 0,1',
      'row-less': 'Diminuir a ênfase em 0,1',
      subjects: 'Gerenciar disciplinas',
      availability: 'Calendário de disponibilidade',
      filter: 'Filtrar por assunto',
      'new-topic': 'Novo assunto',
      'prev-subject': 'Disciplina anterior',
      'next-subject': 'Próxima disciplina',
      'prev-table': 'Página anterior da tabela',
      'next-table': 'Próxima página da tabela',
      'filter-late': 'Só revisões atrasadas (de novo desfaz)',
      'filter-today': 'Só revisões para hoje (de novo desfaz)',
      'filter-clear': 'Limpar os filtros',
      'new-activity': 'Registrar atividade',
      'prev-month': 'Mês anterior',
      'next-month': 'Próximo mês',
      timer: 'Iniciar, pausar ou retomar',
      'timer-save': 'Salvar a sessão pausada',
      'timer-discard': 'Descartar a sessão pausada',
      theme: 'Alternar tema claro e escuro',
      'settings-subjects': 'Disciplinas e assuntos',
      'settings-gaps': 'Intervalos de revisão',
      'settings-target': 'Meta de acerto',
      'settings-export': 'Exportar backup',
      'settings-import': 'Restaurar backup',
      'settings-reset': 'Restaurar padrões (pede confirmação)',
      'week-clear': 'Zerar a semana',
      'menu-weekdays': 'Copiar o dia para os dias úteis',
      'menu-all-days': 'Copiar o dia para todos os dias',
      'menu-rest': 'Dia de descanso',
      'menu-day-0': 'Ações de Segunda',
      'menu-day-1': 'Ações de Terça',
      'menu-day-2': 'Ações de Quarta',
      'menu-day-3': 'Ações de Quinta',
      'menu-day-4': 'Ações de Sexta',
      'menu-day-5': 'Ações de Sábado',
      'menu-day-6': 'Ações de Domingo',
      'menu-timer': 'Iniciar o cronômetro da disciplina',
      'menu-questions': 'Ver as questões da disciplina',
      'menu-stats': 'Ver as estatísticas da disciplina',
      'menu-emphasis': 'Ajustar a ênfase',
      'menu-first': 'Estudar primeiro',
      'menu-normal': 'Ênfase normal',
      'menu-remove': 'Remover a disciplina',
      'menu-emphasis-1': '1ª ênfase da lista',
      'menu-emphasis-2': '2ª ênfase da lista',
      'menu-emphasis-3': '3ª ênfase da lista',
      'menu-emphasis-4': '4ª ênfase da lista',
      'menu-emphasis-5': '5ª ênfase da lista',
      'menu-emphasis-6': '6ª ênfase da lista',
      'menu-priority-0': 'Prioridade: nenhuma',
      'menu-priority-1': 'Prioridade: alta',
      'menu-priority-2': 'Prioridade: média',
      'menu-priority-3': 'Prioridade: baixa',
    },
  },
  {
    groups: { general: 'General', movement: 'Movement', goTo: 'Go to', row: 'Selected row', cycle: 'Study Cycle', questions: 'Question Tracker', activities: 'Activities', timer: 'Timer', settings: 'Settings', menu: 'Inside a menu' },
    commands: {
      help: 'Show or hide the shortcuts',
      hints: 'Labels to click any control',
      escape: 'Leave the field, close or cancel',
      insert: 'Edit the first field of the row',
      down: 'Next row, or scroll down (takes a count: 5j)',
      up: 'Previous row, or scroll up',
      left: 'Previous control in the row',
      right: 'Next control in the row',
      open: 'Open the selected row',
      top: 'Top of the page',
      bottom: 'End of the page',
      'half-down': 'Half a screen down',
      'half-up': 'Half a screen up',
      back: 'Back in history',
      forward: 'Forward in history',
      'go-hoje': 'Today',
      'go-ciclo': 'Study Cycle',
      'go-questoes': 'Question Tracker',
      'go-atividades': 'Activity calendar',
      'go-historico': 'History',
      'go-nova-atividade': 'Log activity',
      'go-execucao': 'Resume and progress',
      'go-acompanhamento': 'Tracking (timeline)',
      'go-anual': 'Year view',
      'go-registro': 'Where I stopped',
      'go-estatisticas': 'Statistics',
      'go-simulados': 'Mock exams',
      profile: 'Student profile',
      'next-page': 'Next page',
      'prev-page': 'Previous page',
      'row-edit': 'Edit the topic',
      'row-delete': 'Delete the topic',
      'row-priority': 'Change the priority',
      'row-record': 'Record the next result',
      'row-menu': 'Open the actions menu',
      'row-move-down': 'Move the subject down',
      'row-move-up': 'Move the subject up',
      'row-more': 'Raise the emphasis by 0.1',
      'row-less': 'Lower the emphasis by 0.1',
      subjects: 'Manage subjects',
      availability: 'Availability calendar',
      filter: 'Filter by topic',
      'new-topic': 'New topic',
      'prev-subject': 'Previous subject',
      'next-subject': 'Next subject',
      'prev-table': 'Previous table page',
      'next-table': 'Next table page',
      'filter-late': 'Only late reviews (again to undo)',
      'filter-today': 'Only reviews for today (again to undo)',
      'filter-clear': 'Clear the filters',
      'new-activity': 'Log activity',
      'prev-month': 'Previous month',
      'next-month': 'Next month',
      timer: 'Start, pause or resume',
      'timer-save': 'Save the paused session',
      'timer-discard': 'Discard the paused session',
      theme: 'Switch light and dark theme',
      'settings-subjects': 'Subjects and topics',
      'settings-gaps': 'Review intervals',
      'settings-target': 'Accuracy target',
      'settings-export': 'Export backup',
      'settings-import': 'Restore backup',
      'settings-reset': 'Restore defaults (asks to confirm)',
      'week-clear': 'Clear the week',
      'menu-weekdays': 'Copy the day to the weekdays',
      'menu-all-days': 'Copy the day to every day',
      'menu-rest': 'Rest day',
      'menu-day-0': 'Actions for Monday',
      'menu-day-1': 'Actions for Tuesday',
      'menu-day-2': 'Actions for Wednesday',
      'menu-day-3': 'Actions for Thursday',
      'menu-day-4': 'Actions for Friday',
      'menu-day-5': 'Actions for Saturday',
      'menu-day-6': 'Actions for Sunday',
      'menu-timer': 'Start the subject’s timer',
      'menu-questions': 'See the subject’s questions',
      'menu-stats': 'See the subject’s statistics',
      'menu-emphasis': 'Adjust the emphasis',
      'menu-first': 'Study first',
      'menu-normal': 'Normal emphasis',
      'menu-remove': 'Remove the subject',
      'menu-emphasis-1': 'Emphasis number 1 in the list',
      'menu-emphasis-2': 'Emphasis number 2 in the list',
      'menu-emphasis-3': 'Emphasis number 3 in the list',
      'menu-emphasis-4': 'Emphasis number 4 in the list',
      'menu-emphasis-5': 'Emphasis number 5 in the list',
      'menu-emphasis-6': 'Emphasis number 6 in the list',
      'menu-priority-0': 'Priority: none',
      'menu-priority-1': 'Priority: high',
      'menu-priority-2': 'Priority: medium',
      'menu-priority-3': 'Priority: low',
    },
  },
);

type CommandId = keyof typeof msg.commands;

export const GROUP_TITLES: Record<Group, string> = msg.groups;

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
export const PAGE_ORDER: View[] = ['hoje', 'ciclo', 'questoes', 'atividades', 'historico', 'execucao', 'acompanhamento', 'anual', 'registro', 'estatisticas', 'simulados'];

const command = (id: CommandId, keys: string, group: Group, views?: readonly View[]): Command => ({
  id,
  keys: keys.split(' '),
  label: msg.commands[id],
  group,
  views,
});

const CICLO = ['ciclo'] as const;
const QUESTOES = ['questoes'] as const;
const ACTIVITIES = ['atividades', 'historico'] as const;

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

  command('go-hoje', 'g d', 'goTo'),
  command('go-ciclo', 'g c', 'goTo'),
  command('go-questoes', 'g q', 'goTo'),
  command('go-atividades', 'g a', 'goTo'),
  command('go-historico', 'g h', 'goTo'),
  command('go-nova-atividade', 'g n', 'goTo'),
  command('go-execucao', 'g e', 'goTo'),
  command('go-acompanhamento', 'g l', 'goTo'),
  command('go-anual', 'g v', 'goTo'),
  command('go-registro', 'g o', 'goTo'),
  command('go-estatisticas', 'g s', 'goTo'),
  command('go-simulados', 'g m', 'goTo'),
  command('profile', 'g p', 'goTo'),
  command('next-page', 'g t', 'goTo'),
  command('prev-page', 'g T', 'goTo'),

  command('row-edit', 'e', 'row', QUESTOES),
  command('row-delete', 'd d', 'row', QUESTOES),
  command('row-priority', 'p', 'row', QUESTOES),
  command('row-record', 'r', 'row', QUESTOES),
  command('row-menu', 'm', 'row', QUESTOES),
  command('row-move-down', 'J', 'row', CICLO),
  command('row-move-up', 'K', 'row', CICLO),
  command('row-more', '+', 'row', CICLO),
  command('row-less', '-', 'row', CICLO),

  command('subjects', 'a', 'cycle', CICLO),
  command('availability', 'c', 'cycle', CICLO),
  command('week-clear', 'z s', 'cycle', CICLO),

  command('filter', '/', 'questions', QUESTOES),
  command('new-topic', 'o', 'questions', QUESTOES),
  command('prev-subject', '{', 'questions', QUESTOES),
  command('next-subject', '}', 'questions', QUESTOES),
  command('prev-table', '[', 'questions', QUESTOES),
  command('next-table', ']', 'questions', QUESTOES),
  command('filter-late', 'z l', 'questions', QUESTOES),
  command('filter-today', 'z t', 'questions', QUESTOES),
  command('filter-clear', 'z a', 'questions', QUESTOES),

  command('new-activity', 'o', 'activities', ACTIVITIES),
  command('prev-month', '[', 'activities', ['atividades']),
  command('next-month', ']', 'activities', ['atividades']),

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
  command('menu-first', 'i', 'menu'),
  command('menu-normal', 'n', 'menu'),
  command('menu-remove', 'd d', 'menu'),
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
