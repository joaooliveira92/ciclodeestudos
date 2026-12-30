import { Table2 } from 'lucide-preact';
import { EmptyState } from './EmptyState';
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type Row,
} from '@tanstack/react-table';
import { useTone } from '../state/target';
import { ArrowDown, ArrowUp, ArrowUpDown, ChartColumn, ChevronLeft, ChevronRight, Plus } from 'lucide-preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { PRIORITIES, type Priority, type QuestionTopic, type Subject } from '../db/types';
import { isActive } from '../domain/calc';
import { normalize } from '../domain/catalog';
import { formatDate, todayInSaoPaulo } from '../domain/date';
import { formatDecimal } from '../domain/format';
import {
  daysBetween,
  dueDates,
  formatAccuracy,
  passCount,
  PRIORITY_LABELS,
  PRIORITY_RANK,
  ROUND_LABELS,
  roundStatus,
  summarize,
  targetFor,
  topicStatus,
  topicTotals,
  accuracy,
} from '../domain/questions';
import { bySubject } from '../domain/stats';
import { useMediaQuery } from '../state/useMediaQuery';
import { PanelHeader } from './PanelHeader';
import { confirm } from '../state/confirm';
import { QuestionDialogs, type QuestionActions, type QuestionDialog } from './QuestionDialogs';
import { RowActionsButton, RowContextMenu, type RowMenuActions } from './QuestionRowMenu';

const features = tableFeatures({
  columnFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
});

type TopicRow = Row<typeof features, QuestionTopic>;

const column = createColumnHelper<typeof features, QuestionTopic>();

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
const byText = (a: TopicRow, b: TopicRow, id: string) => collator.compare(a.getValue(id), b.getValue(id));
const byNumber = (a: TopicRow, b: TopicRow, id: string) => a.getValue<number>(id) - b.getValue<number>(id);

const numeric = { sortFn: byNumber, sortUndefined: 'last', sortDescFirst: true } as const;

/** 1 for R1 and so on, for a table of `passes` passes. */
const reviewIndexes = (passes: number) => Array.from({ length: passes - 1 }, (_, i) => i + 1);

/** Topics point at subjects by id, so the columns need their names. */
const buildColumns = (nameOf: (subjectId: number | null) => string | undefined, gaps: number[], passes: number) => column.columns([
  // The position in the ledger, which stays put when the table is sorted or filtered.
  // It also carries the status filter, which has no column of its own; the day rides in the value.
  column.accessor((_, index) => index + 1, {
    id: 'index',
    header: '#',
    ...numeric,
    sortDescFirst: false,
    filterFn: (row, _, filter) => {
      const [status, today] = String(filter).split('@');
      return topicStatus(row.original, today, gaps) === status;
    },
  }),
  column.accessor('topic', {
    header: 'Assunto',
    sortFn: byText,
    filterFn: (row, id, filter) => normalize(row.getValue<string>(id)).includes(normalize(String(filter))),
  }),
  column.accessor((t) => (t.priority ? PRIORITY_RANK[t.priority] : undefined), {
    id: 'priority',
    header: 'Prioridade',
    ...numeric,
    filterFn: (row, _, filter) => row.original.priority === filter,
  }),
  column.accessor((t) => targetFor(t.priority), { id: 'target', header: 'Meta', ...numeric }),
  column.accessor((t) => nameOf(t.subject_id), {
    id: 'subject',
    header: 'Disciplina',
    sortFn: byText,
    sortUndefined: 'last',
    filterFn: (row, _, filter) => row.original.subject_id === Number(filter),
  }),
  column.accessor((t) => dueDates(t.rounds, gaps)[0] ?? undefined, { id: 'round0', header: 'Estudo', sortFn: byText, sortUndefined: 'last' }),
  column.accessor((t) => topicTotals(t).total, { id: 'total', header: 'Questões', ...numeric }),
  column.accessor((t) => topicTotals(t).correct, { id: 'correct', header: 'Acertos', ...numeric }),
  column.accessor((t) => topicTotals(t).accuracy ?? undefined, { id: 'accuracy', header: '% acerto', ...numeric }),
  // Reviews sort by due date, the oldest first.
  ...reviewIndexes(passes).map((i) =>
    column.accessor((t) => dueDates(t.rounds, gaps)[i] ?? undefined, {
      id: `round${i}`,
      header: ROUND_LABELS[i],
      sortFn: byText,
      sortUndefined: 'last',
    }),
  ),
]);

const RIGHT = new Set(['target', 'total', 'correct', 'accuracy']);
const align = (id: string) => (RIGHT.has(id) ? 'text-right' : 'text-left');
const PAGE_SIZES = [10, 25, 50, 100];

const STATUS_STYLE = {
  late: 'border-danger text-danger',
  today: 'border-warn text-warn',
  upcoming: 'border-line-strong text-fg-2',
};

/** One pass over a topic: its results once done, otherwise where it stands against its date. */
function RoundCell({ topic, index, today, gaps, onClick }: {
  topic: QuestionTopic;
  index: number;
  today: string;
  gaps: number[];
  onClick: () => void;
}) {
  const tone = useTone();
  const round = topic.rounds[index];
  // A column another topic needs for results from a longer schedule: nothing to do here.
  if (index >= passCount([topic], gaps)) return <span class="text-fg-3">—</span>;
  const due = dueDates(topic.rounds, gaps)[index];
  // The first study isn't a review: it is never late.
  const status = index === 0 && round.total === null ? 'unscheduled' : roundStatus(round, due, today);
  const label =
    status === 'late' ? 'Atrasado' : status === 'today' ? 'Hoje' : status === 'upcoming' ? `${daysBetween(today, due!)} D` : '';
  const ratio = status === 'done' ? accuracy(round.correct!, round.total!) : null;

  return (
    <button
      type="button"
      class="-mx-1 flex flex-col items-start justify-center rounded-md px-1 py-0.5 whitespace-nowrap hover:bg-panel pointer-coarse:min-h-11 pointer-coarse:min-w-11"
      aria-label={`${ROUND_LABELS[index]} de ${topic.topic}: registrar`}
      onClick={onClick}
    >
      {status === 'done' ? (
        <span class="num">
          {round.correct}/{round.total} <span class={tone(ratio)}>{ratio === null ? '' : formatAccuracy(ratio)}</span>
        </span>
      ) : label ? (
        <span class={`rounded-full border px-2 text-[11px] ${STATUS_STYLE[status as keyof typeof STATUS_STYLE]}`}>{label}</span>
      ) : (
        <span class="text-fg-3">—</span>
      )}
      {due && <span class="num text-[11px] text-fg-3">{formatDate(due)}</span>}
    </button>
  );
}

/** A row of the table, stacked for screens too narrow to hold its columns. */
function TopicCard({ topic, subject, position, today, gaps, menu, onRound }: {
  topic: QuestionTopic;
  subject?: string;
  position: number;
  today: string;
  gaps: number[];
  menu: RowMenuActions;
  onRound: (index: number) => void;
}) {
  const tone = useTone();
  const totals = topicTotals(topic);
  return (
    <RowContextMenu topic={topic} {...menu} row={<li class="space-y-3 px-4 py-4 data-[popup-open]:bg-surface" />}>
      <div class="flex items-start gap-3">
        <div class="min-w-0 flex-1">
          <button type="button" class="text-left font-medium break-words hover:underline" onClick={menu.onEdit}>
            {topic.topic}
          </button>
          <p class="mt-0.5 text-xs break-words text-fg-2">
            <span class="num text-fg-3">#{position}</span> · {subject ?? 'Sem disciplina'}
          </p>
        </div>
        <RowActionsButton topic={topic} {...menu} />
      </div>
      <p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-2">
        {topic.priority && <PriorityBadge priority={topic.priority} />}
        <span class="num">
          {formatDecimal(totals.correct)}/{formatDecimal(totals.total)} acertos
        </span>
        <span class={`num ${tone(totals.accuracy)}`}>{formatAccuracy(totals.accuracy)}</span>
        <span class="num">Meta {targetFor(topic.priority)}</span>
      </p>
      <ul class="grid grid-cols-3 gap-2">
        {ROUND_LABELS.slice(0, passCount([topic], gaps)).map((label, i) => (
          <li key={label} class="min-w-0 rounded-md border border-line px-2 py-1.5 [&_button]:text-left [&_button]:whitespace-normal">
            <span class="block text-[11px] text-fg-3" aria-hidden="true">
              {label}
            </span>
            <RoundCell topic={topic} index={i} today={today} gaps={gaps} onClick={() => onRound(i)} />
          </li>
        ))}
      </ul>
    </RowContextMenu>
  );
}

const PriorityBadge = ({ priority }: { priority: Priority }) => (
  <span class={`rounded-full border px-2 py-0.5 text-[11px] ${priority === 'alta' ? 'border-warn text-warn' : 'border-line-strong text-fg-2'}`}>
    {PRIORITY_LABELS[priority]}
  </span>
);

/** Stands in for the column headings, which the cards don't have. */
const SORTS = [
  ['index', 'Ordem de cadastro'],
  ['topic', 'Assunto'],
  ['priority', 'Prioridade'],
  ['subject', 'Disciplina'],
  ['total', 'Questões'],
  ['accuracy', '% acerto'],
];

function RoundTotal({ total, correct, accuracy: ratio }: { total: number; correct: number; accuracy: number | null }) {
  const tone = useTone();
  return (
    <td class="num px-2 py-2 text-[11px] whitespace-nowrap">
      {total > 0 ? (
        <>
          {formatDecimal(correct)}/{formatDecimal(total)}
          <span class={`block ${tone(ratio)}`}>{formatAccuracy(ratio)}</span>
        </>
      ) : (
        <span class="text-fg-3">—</span>
      )}
    </td>
  );
}

type Props = QuestionActions & {
  questions: QuestionTopic[];
  subjects: Subject[];
  /** From the address: the subject being looked at, or null for all. */
  subjectId: number | null;
  /** Days before each review. */
  gaps: number[];
};

const showSubject = (id: number | null) => {
  location.hash = id === null ? 'questoes' : `questoes/${id}`;
};

export function QuestionControl({ questions, subjects, subjectId, gaps, ...actions }: Props) {
  const tone = useTone();
  const [dialog, setDialog] = useState<QuestionDialog | null>(null);
  const today = todayInSaoPaulo();
  // Tailwind's `md`: the table from there up, stacked cards below.
  const wide = useMediaQuery('(min-width: 48rem)');
  const named = useMemo(() => subjects.filter(isActive), [subjects]);
  const passes = useMemo(() => passCount(questions, gaps), [questions, gaps]);
  const columns = useMemo(() => {
    const names = new Map(named.map((s) => [s.id, s.name]));
    return buildColumns((id) => (id === null ? undefined : names.get(id)), gaps, passes);
  }, [named, gaps, passes]);
  // Rows remember their cell values; a new schedule has to start them over.
  const data = useMemo(() => questions.slice(), [questions, gaps]);
  const selected = named.some((s) => s.id === subjectId) ? subjectId : null;
  const table = useTable({
    features,
    data,
    columns,
    getRowId: (t) => String(t.id),
    // Every save brings a new array; editing a row must not jump back to page 1.
    autoResetPageIndex: false,
    initialState: { pagination: { pageIndex: 0, pageSize: 25 } },
  });

  const filtered = table.getFilteredRowModel().rows;
  const totals = useMemo(() => summarize(filtered.map((r) => r.original), today, gaps), [filtered, today, gaps]);
  const areas = useMemo(() => bySubject(named, questions, today, gaps), [named, questions, today, gaps]);
  const { pageIndex, pageSize } = table.state.pagination;
  const pages = Math.max(1, table.getPageCount());
  const sort = table.state.sorting[0];
  const sorts = [...SORTS, ...ROUND_LABELS.slice(0, passes).map((label, i) => [`round${i}`, `Data: ${label}`])];

  // A shorter schedule can take away the column the table is sorted by.
  useEffect(() => {
    if (sort && !columns.some((c) => (c.id ?? ('accessorKey' in c ? c.accessorKey : '')) === sort.id)) table.setSorting([]);
  }, [columns, sort?.id]);

  // Deleting or filtering can leave the current page past the end.
  useEffect(() => {
    if (pageIndex >= pages) table.setPageIndex(pages - 1);
  }, [pageIndex, pages]);

  const filterOf = (id: string) => (table.getColumn(id)!.getFilterValue() as string | undefined) ?? '';
  const setFilter = (id: string, value: string) => {
    table.getColumn(id)!.setFilterValue(value || undefined);
    table.setPageIndex(0);
  };

  useEffect(() => setFilter('subject', selected === null ? '' : String(selected)), [selected]);

  const menuFor = (topic: QuestionTopic): RowMenuActions => ({
    onResults: () => setDialog({ kind: 'results', topic }),
    onEdit: () => setDialog({ kind: 'edit', topic }),
    onDelete: () =>
      void confirm({
        title: 'Excluir assunto?',
        description: `“${topic.topic}” e todo o seu histórico serão apagados.`,
        confirmLabel: 'Excluir',
      }).then((yes) => yes && actions.onDelete(topic.id)),
    onPriority: (priority) => actions.onUpdate(topic.id, { priority }),
  });

  return (
    <section class="panel" aria-labelledby="questions-title">
      <PanelHeader id="questions-title" eyebrow="Prática" title="Controle de Questões">
        <div class="flex flex-wrap gap-2">
          <a class="btn hover:border-line-strong hover:bg-surface hover:text-fg" href="#estatisticas">
            <ChartColumn size={14} aria-hidden="true" />
            Estatísticas
          </a>
          <button type="button" class="btn-primary gap-1.5" disabled={named.length === 0} onClick={() => setDialog({ kind: 'add' })}>
            <Plus size={14} aria-hidden="true" />
            Novo assunto
          </button>
        </div>
      </PanelHeader>

      {named.length === 0 && questions.length > 0 && (
        <p class="border-b border-line px-5 py-4 text-center text-fg-2">
          As disciplinas vêm do Ciclo Pré.{' '}
          <a class="text-fg underline" href="#ciclo">
            Cadastre a primeira
          </a>{' '}
          para registrar assuntos.
        </p>
      )}
      {named.length > 0 && (
        <nav class="flex gap-2 overflow-x-auto border-b border-line px-5 py-3 sm:flex-wrap" aria-label="Disciplinas do ciclo">
          {[{ id: null, name: 'Todas', topics: questions.length, late: 0 }, ...areas.filter((r) => r.id !== null)].map(
            (row) => (
              <button
                key={row.id ?? 'all'}
                type="button"
                class={`btn shrink-0 ${selected === row.id ? 'border-line-strong! bg-surface text-fg!' : ''}`}
                aria-pressed={selected === row.id}
                onClick={() => showSubject(row.id)}
              >
                {row.name}
                <span class="num text-[11px] text-fg-3">{row.topics}</span>
                {row.late > 0 && <span class="size-1.5 rounded-full bg-danger" title={`${row.late} com revisão atrasada`} />}
              </button>
            ),
          )}
        </nav>
      )}

      {questions.length === 0 ? (
        named.length === 0 ? (
          <EmptyState
            icon={Table2}
            title="Nenhuma disciplina ainda"
            action={
              <a class="btn-primary" href="#ciclo">
                Ir para o Ciclo Pré
              </a>
            }
          >
            As disciplinas vêm do Ciclo Pré. Cadastre a primeira para registrar assuntos.
          </EmptyState>
        ) : (
          <EmptyState icon={Table2} title="Nenhum assunto ainda">
            Use “Novo assunto” para adicionar o primeiro e acompanhar as revisões.
          </EmptyState>
        )
      ) : (
        <>
          <div class="flex flex-wrap gap-2 border-b border-line px-5 py-3">
            <input
              type="search"
              class="field min-w-48 flex-1 max-sm:w-full"
              placeholder="Filtrar por assunto"
              aria-label="Filtrar por assunto"
              value={filterOf('topic')}
              onInput={(e) => setFilter('topic', e.currentTarget.value)}
            />
            <select class="field max-sm:w-full" aria-label="Filtrar por prioridade" value={filterOf('priority')} onChange={(e) => setFilter('priority', e.currentTarget.value)}>
              <option value="">Todas as prioridades</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
            <select
              class="field max-sm:w-full"
              aria-label="Filtrar por situação"
              value={filterOf('index').split('@')[0]}
              onChange={(e) => setFilter('index', e.currentTarget.value && `${e.currentTarget.value}@${today}`)}
            >
              <option value="">Todas as situações</option>
              <option value="late">Atrasado</option>
              <option value="today">Revisar hoje</option>
              <option value="ok">Em dia</option>
            </select>
          </div>

          {!wide ? (
            <div>
              <div class="flex gap-2 border-b border-line px-4 py-3">
                <select
                  class="field min-w-0 flex-1"
                  aria-label="Ordenar por"
                  value={sort?.id ?? 'index'}
                  onChange={(e) => table.setSorting([{ id: e.currentTarget.value, desc: sort?.desc ?? false }])}
                >
                  {sorts.map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  class="btn h-9! w-9 px-0!"
                  aria-label={sort?.desc ? 'Ordem decrescente. Mudar para crescente' : 'Ordem crescente. Mudar para decrescente'}
                  onClick={() => table.setSorting([{ id: sort?.id ?? 'index', desc: !sort?.desc }])}
                >
                  {sort?.desc ? <ArrowDown size={14} aria-hidden="true" /> : <ArrowUp size={14} aria-hidden="true" />}
                </button>
              </div>
              <div class="border-b border-line-strong bg-surface px-4 py-3 text-xs">
                <p class="font-medium">
                  Assuntos: <span class="num">{totals.topics}</span> · Estudados: <span class="num">{totals.studied}</span>
                </p>
                <p class="num mt-1">
                  {formatDecimal(totals.correct)}/{formatDecimal(totals.total)} acertos{' '}
                  <span class={tone(totals.accuracy)}>{formatAccuracy(totals.accuracy, 2)}</span>
                </p>
                <p class="mt-1">
                  <span class={totals.late ? 'text-danger' : 'text-fg-2'}>Revisões atrasadas: {totals.late}</span>
                  <span class={totals.today ? 'text-warn' : 'text-fg-2'}> · Para hoje: {totals.today}</span>
                </p>
              </div>
              <ul class="divide-y divide-line">
                {table.getRowModel().rows.map((row) => (
                  <TopicCard
                    key={row.id}
                    topic={row.original}
                    subject={row.getValue<string>('subject')}
                    position={row.getValue<number>('index')}
                    today={today}
                    gaps={gaps}
                    menu={menuFor(row.original)}
                    onRound={(round) => setDialog({ kind: 'results', topic: row.original, round })}
                  />
                ))}
              </ul>
              {filtered.length === 0 && <p class="px-5 py-10 text-center text-fg-3">Nenhum assunto aqui. Ajuste os filtros ou adicione um.</p>}
            </div>
          ) : (
            <div class="relative overflow-x-auto">
              <table class="w-full border-collapse text-[13px]" style={{ minWidth: `${52 + 6 * (passes - 1)}rem` }}>
                <thead>
                  {table.getHeaderGroups().map((group) => (
                    <tr key={group.id} class="border-b border-line">
                      {group.headers.map((header) => {
                        const sorted = header.column.getIsSorted();
                        const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown;
                        return (
                          <th
                            key={header.id}
                            scope="col"
                            aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                            class={`px-2 py-2 text-[11px] font-medium text-fg-3 ${align(header.column.id)}`}
                          >
                            <button type="button" class="inline-flex items-center gap-1 whitespace-nowrap hover:text-fg" onClick={header.column.getToggleSortingHandler()}>
                              <table.FlexRender header={header} />
                              <Icon size={11} class={sorted ? 'text-fg' : ''} aria-hidden="true" />
                            </button>
                          </th>
                        );
                      })}
                      <th class="sticky right-0 w-14 bg-panel px-3">
                        <span class="sr-only">Ações</span>
                      </th>
                    </tr>
                  ))}
                  {/* Like the spreadsheet's subtotal row: it follows the filters, across all pages. */}
                  <tr class="border-b border-line-strong bg-surface align-top font-medium" data-summary>
                    <td />
                    <td class="px-2 py-2" colSpan={4}>
                      Assuntos: <span class="num">{totals.topics}</span> · Estudados: <span class="num">{totals.studied}</span>
                      <span class="block text-[11px] font-normal">
                        <span class={totals.late ? 'text-danger' : 'text-fg-2'}>Revisões atrasadas: {totals.late}</span>
                        <span class={totals.today ? 'text-warn' : 'text-fg-2'}> · Para hoje: {totals.today}</span>
                      </span>
                    </td>
                    <RoundTotal {...totals.byRound[0]} />
                    <td class="num px-2 py-2 text-right">{formatDecimal(totals.total)}</td>
                    <td class="num px-2 py-2 text-right">{formatDecimal(totals.correct)}</td>
                    <td class={`num px-2 py-2 text-right ${tone(totals.accuracy)}`}>{formatAccuracy(totals.accuracy, 2)}</td>
                    {totals.byRound.slice(1, passes).map((round, i) => (
                      <RoundTotal key={i} {...round} />
                    ))}
                    <td class="sticky right-0 bg-surface" />
                  </tr>
                </thead>
                <tbody>
                  {table.getRowModel().rows.map((row) => {
                    const t = row.original;
                    const menu = menuFor(t);
                    const cell = (id: string) => `px-2 py-2 ${align(id)}`;
                    const totalsOfRow = topicTotals(t);
                    const roundCell = (i: number) => (
                      <td key={i} class="px-2 py-1">
                        <RoundCell topic={t} index={i} today={today} gaps={gaps} onClick={() => setDialog({ kind: 'results', topic: t, round: i })} />
                      </td>
                    );
                    return (
                      <RowContextMenu
                        key={row.id}
                        topic={t}
                        {...menu}
                        row={<tr class="border-b border-line bg-panel last:border-b-0 hover:bg-surface data-[popup-open]:bg-surface" />}
                      >
                        <td class={`num text-fg-3 ${cell('index')}`}>{row.getValue<number>('index')}</td>
                        <td class={`min-w-48 ${cell('topic')}`}>
                          <button type="button" class="text-left font-medium break-words hover:underline" onClick={menu.onEdit}>
                            {t.topic}
                          </button>
                        </td>
                        <td class={cell('priority')}>
                          {t.priority ? <PriorityBadge priority={t.priority} /> : '—'}
                        </td>
                        <td class={`num ${cell('target')}`}>{targetFor(t.priority)}</td>
                        <td class={cell('subject')}>{row.getValue<string>('subject') ?? <span class="text-fg-3">Sem disciplina</span>}</td>
                        {roundCell(0)}
                        <td class={`num ${cell('total')}`}>{formatDecimal(totalsOfRow.total)}</td>
                        <td class={`num ${cell('correct')}`}>{formatDecimal(totalsOfRow.correct)}</td>
                        <td class={`num ${cell('accuracy')} ${tone(totalsOfRow.accuracy)}`}>{formatAccuracy(totalsOfRow.accuracy)}</td>
                        {reviewIndexes(passes).map(roundCell)}
                        <td class="sticky right-0 bg-inherit px-2 py-1 text-right">
                          <RowActionsButton topic={t} {...menu} />
                        </td>
                      </RowContextMenu>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={columns.length + 1} class="px-5 py-10 text-center text-fg-3">
                        Nenhum assunto aqui. Ajuste os filtros ou adicione um.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-xs text-fg-2">
            <label class="flex items-center gap-2">
              Linhas por página
              <select class="field h-8!" value={pageSize} onChange={(e) => table.setPageSize(Number(e.currentTarget.value))}>
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <div class="flex items-center gap-2">
              <span class="num">
                Página {Math.min(pageIndex + 1, pages)} de {pages}
              </span>
              <button type="button" class="btn w-8 px-0!" aria-label="Página anterior" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
                <ChevronLeft size={14} aria-hidden="true" />
              </button>
              <button type="button" class="btn w-8 px-0!" aria-label="Próxima página" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </footer>
        </>
      )}

      <QuestionDialogs dialog={dialog} gaps={gaps} subjects={named} subjectId={selected} onClose={() => setDialog(null)} {...actions} />
    </section>
  );
}
