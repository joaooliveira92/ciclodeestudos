/**
 * Every keyboard command, once. The key handler, the tooltips and the shortcuts panel all read this list,
 * so none of them can promise a key the others don't know.
 */
import type { View } from '../state/useView';

export const GROUPS = ['Geral', 'Movimento', 'Ir para', 'Linha selecionada', 'Ciclo Pré', 'Controle de Questões', 'Atividades', 'Cronômetro', 'Configurações', 'Dentro de um menu'] as const;

export interface Command {
  id: string;
  /** Keys typed one after another, each as `KeyboardEvent.key`, with `Ctrl+` in front when held. */
  keys: string[];
  label: string;
  group: (typeof GROUPS)[number];
  /** The pages it works on; all of them when absent. */
  views?: readonly View[];
}

/** `gt` and `gT` walk the pages in this order. */
export const PAGE_ORDER: View[] = ['ciclo', 'questoes', 'atividades', 'historico', 'execucao', 'acompanhamento', 'registro', 'estatisticas', 'simulados'];

const command = (id: string, keys: string, label: string, group: Command['group'], views?: readonly View[]): Command => ({
  id,
  keys: keys.split(' '),
  label,
  group,
  views,
});

const CICLO = ['ciclo'] as const;
const QUESTOES = ['questoes'] as const;
const ACTIVITIES = ['atividades', 'historico'] as const;

export const COMMANDS: Command[] = [
  command('help', '?', 'Mostrar ou esconder os atalhos', 'Geral'),
  command('hints', 'f', 'Rótulos para clicar em qualquer controle', 'Geral'),
  command('escape', 'Escape', 'Sair do campo, fechar ou cancelar', 'Geral'),
  command('insert', 'i', 'Editar o primeiro campo da linha', 'Geral'),

  command('down', 'j', 'Próxima linha, ou rolar para baixo (aceita contagem: 5j)', 'Movimento'),
  command('up', 'k', 'Linha anterior, ou rolar para cima', 'Movimento'),
  command('left', 'h', 'Controle anterior na linha', 'Movimento'),
  command('right', 'l', 'Próximo controle na linha', 'Movimento'),
  command('open', 'Enter', 'Abrir a linha selecionada', 'Movimento'),
  command('top', 'g g', 'Início da página', 'Movimento'),
  command('bottom', 'G', 'Fim da página', 'Movimento'),
  command('half-down', 'Ctrl+d', 'Meia tela para baixo', 'Movimento'),
  command('half-up', 'Ctrl+u', 'Meia tela para cima', 'Movimento'),
  command('back', 'H', 'Voltar no histórico', 'Movimento'),
  command('forward', 'L', 'Avançar no histórico', 'Movimento'),

  command('go-ciclo', 'g c', 'Ciclo Pré', 'Ir para'),
  command('go-questoes', 'g q', 'Controle de Questões', 'Ir para'),
  command('go-atividades', 'g a', 'Calendário de atividades', 'Ir para'),
  command('go-historico', 'g h', 'Histórico', 'Ir para'),
  command('go-nova-atividade', 'g n', 'Registrar atividade', 'Ir para'),
  command('go-execucao', 'g e', 'Retomada e avanço', 'Ir para'),
  command('go-acompanhamento', 'g l', 'Acompanhamento (linha do tempo)', 'Ir para'),
  command('go-registro', 'g o', 'Controle de onde parei', 'Ir para'),
  command('go-estatisticas', 'g s', 'Estatísticas', 'Ir para'),
  command('go-simulados', 'g m', 'Simulados', 'Ir para'),
  command('profile', 'g p', 'Perfil do aluno', 'Ir para'),
  command('next-page', 'g t', 'Próxima página', 'Ir para'),
  command('prev-page', 'g T', 'Página anterior', 'Ir para'),

  command('row-edit', 'e', 'Editar o assunto', 'Linha selecionada', QUESTOES),
  command('row-delete', 'd d', 'Excluir o assunto', 'Linha selecionada', QUESTOES),
  command('row-priority', 'p', 'Trocar a prioridade', 'Linha selecionada', QUESTOES),
  command('row-record', 'r', 'Lançar o próximo resultado', 'Linha selecionada', QUESTOES),
  command('row-menu', 'm', 'Abrir o menu de ações', 'Linha selecionada', QUESTOES),
  command('row-move-down', 'J', 'Mover a disciplina para baixo', 'Linha selecionada', CICLO),
  command('row-move-up', 'K', 'Mover a disciplina para cima', 'Linha selecionada', CICLO),
  command('row-more', '+', 'Aumentar a ênfase em 0,1', 'Linha selecionada', CICLO),
  command('row-less', '-', 'Diminuir a ênfase em 0,1', 'Linha selecionada', CICLO),

  command('subjects', 'a', 'Gerenciar disciplinas', 'Ciclo Pré', CICLO),
  command('availability', 'c', 'Calendário de disponibilidade', 'Ciclo Pré', CICLO),
  command('week-clear', 'z s', 'Zerar a semana', 'Ciclo Pré', CICLO),

  command('filter', '/', 'Filtrar por assunto', 'Controle de Questões', QUESTOES),
  command('new-topic', 'o', 'Novo assunto', 'Controle de Questões', QUESTOES),
  command('prev-subject', '{', 'Disciplina anterior', 'Controle de Questões', QUESTOES),
  command('next-subject', '}', 'Próxima disciplina', 'Controle de Questões', QUESTOES),
  command('prev-table', '[', 'Página anterior da tabela', 'Controle de Questões', QUESTOES),
  command('next-table', ']', 'Próxima página da tabela', 'Controle de Questões', QUESTOES),
  command('filter-late', 'z l', 'Só revisões atrasadas (de novo desfaz)', 'Controle de Questões', QUESTOES),
  command('filter-today', 'z t', 'Só revisões para hoje (de novo desfaz)', 'Controle de Questões', QUESTOES),
  command('filter-clear', 'z a', 'Limpar os filtros', 'Controle de Questões', QUESTOES),

  command('new-activity', 'o', 'Registrar atividade', 'Atividades', ACTIVITIES),
  command('prev-month', '[', 'Mês anterior', 'Atividades', ['atividades']),
  command('next-month', ']', 'Próximo mês', 'Atividades', ['atividades']),

  command('timer', 's', 'Iniciar, pausar ou retomar', 'Cronômetro'),
  command('timer-save', 'S', 'Salvar a sessão pausada', 'Cronômetro'),
  command('timer-discard', 'x', 'Descartar a sessão pausada', 'Cronômetro'),

  command('theme', ', t', 'Alternar tema claro e escuro', 'Configurações'),
  command('settings-subjects', ', s', 'Disciplinas e assuntos', 'Configurações'),
  command('settings-gaps', ', r', 'Intervalos de revisão', 'Configurações'),
  command('settings-target', ', m', 'Meta de acerto', 'Configurações'),
  command('settings-export', ', e', 'Exportar backup', 'Configurações'),
  command('settings-import', ', i', 'Restaurar backup', 'Configurações'),
  command('settings-reset', ', X', 'Restaurar padrões (pede confirmação)', 'Configurações'),

  command('menu-weekdays', 'u', 'Copiar o dia para os dias úteis', 'Dentro de um menu'),
  command('menu-all-days', 't', 'Copiar o dia para todos os dias', 'Dentro de um menu'),
  command('menu-rest', '0', 'Dia de descanso', 'Dentro de um menu'),
  ...['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'].map((day, i) =>
    command(`menu-day-${i}`, `${i + 1}`, `Ações de ${day}`, 'Dentro de um menu'),
  ),
  command('menu-timer', 's', 'Iniciar o cronômetro da disciplina', 'Dentro de um menu'),
  command('menu-questions', 'q', 'Ver as questões da disciplina', 'Dentro de um menu'),
  command('menu-stats', 'v', 'Ver as estatísticas da disciplina', 'Dentro de um menu'),
  command('menu-emphasis', 'e', 'Escolher a ênfase', 'Dentro de um menu'),
  ...[1, 2, 3, 4, 5, 6].map((n) => command(`menu-emphasis-${n}`, `${n}`, `${n}ª ênfase da lista`, 'Dentro de um menu')),
  ...['Nenhuma', 'Alta', 'Média', 'Baixa'].map((name, i) => command(`menu-priority-${i}`, `${i}`, `Prioridade: ${name.toLowerCase()}`, 'Dentro de um menu')),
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
    (c) => !NATIVE.has(c.id) && c.group !== 'Dentro de um menu' && (!c.views || c.views.includes(view)) && typed.every((key, i) => c.keys[i] === key),
  );
  return {
    command: starts.find((c) => c.keys.length === typed.length),
    next: starts.filter((c) => c.keys.length > typed.length),
  };
}
