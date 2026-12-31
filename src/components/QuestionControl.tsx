import { SubjectMark } from './SubjectMark';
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
import { useKeyCommands } from '../keys/row';
import { AccuracyTarget, useTone } from '../state/target';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Flag, Plus } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useContext, useEffect, useMemo, useState } from 'preact/hooks';
import { PRIORITIES, type Priority, type QuestionTopic, type Subject } from '../db/types';
import { isActive } from '../domain/calc';
import { normalize } from '../domain/catalog';
import { formatDecimal } from '../domain/format';
import {
  dueDates,
  formatAccuracy,
  passCount,
  PRIORITY_LABELS,
  PRIORITY_RANK,
  ROUND_LABELS,
  summarize,
  targetFor,
  topicStatus,
  topicTotals,
} from '../domain/questions';
import { bySubject } from '../domain/stats';
import { useMediaQuery } from '../state/useMediaQuery';
import { useToday } from '../state/useToday';
import { PanelHeader } from './PanelHeader';
import { confirm } from '../state/confirm';
import { RoundCell } from './RoundCell';
import { QuestionDialogs, type QuestionActions, type QuestionDialog } from './QuestionDialogs';
import { RowActionsButton, RowContextMenu, type RowMenuActions } from './QuestionRowMenu';
import { SlidingNumber } from './SlidingNumber';
import { SelectMenu } from './SelectMenu';
import { Tip } from './Tip';
import { TopicPreview } from './TopicPreview';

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
const buildColumns = (nameOf: (subjectId: number | null) => string | undefined, gaps: number[], passes: number, today: string) => column.columns([
  // The position in the ledger, which stays put when the table is sorted or filtered.
  // It also carries the status filter, which has no column of its own.
  column.accessor((_, index) => index + 1, {
    id: 'index',
    header: '#',
    ...numeric,
    sortDescFirst: false,
    filterFn: (row, _, status) => topicStatus(row.original, today, gaps) === status,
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
  column.accessor((t) => nameOf(t.subject_id), {
    id: 'subject',
    header: 'Disciplina',
    sortFn: byText,
    sortUndefined: 'last',
    filterFn: (row, _, filter) => row.original.subject_id === Number(filter),
  }),
  column.accessor((t) => dueDates(t.rounds, gaps)[0] ?? undefined, { id: 'round0', header: 'Estudo', sortFn: byText, sortUndefined: 'last' }),
  column.accessor((t) => topicTotals(t).total, { id: 'total', header: 'Questões', ...numeric }),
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

const PAGE_SIZES = [10, 25, 50, 100];
/** Keeps the topic in sight while its reviews are scrolled sideways. */
const PINNED = 'sticky left-0 z-10 bg-inherit';

/** How the topic is doing: accuracy, and questions done towards its target. */
function Performance({ topic }: { topic: QuestionTopic }) {
  const tone = useTone();
  const totals = topicTotals(topic);
  const target = targetFor(topic.priority);
  return (
    <div class="space-y-1">
      <p class="flex items-baseline justify-between gap-2">
        <span class={`num text-[15px] font-semibold ${totals.accuracy === null ? 'text-fg-3' : tone(totals.accuracy)}`}>
          {totals.accuracy === null ? 'Sem questões' : <SlidingNumber value={formatAccuracy(totals.accuracy)} />}
        </span>
        <span class="num text-right text-[11px] text-fg-3">
          {totals.total > 0 && (
            <>
              <SlidingNumber value={formatDecimal(totals.correct)} /> {totals.correct === 1 ? 'acerto' : 'acertos'} em{' '}
              <SlidingNumber value={formatDecimal(totals.total)} /> ·{' '}
            </>
          )}
          meta {target}
        </span>
      </p>
      <div class="h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div class={`h-full rounded-full ${totals.total >= target ? 'bg-ok' : 'bg-fg-3'}`} style={{ width: `${Math.min(100, (totals.total / target) * 100)}%` }} />
      </div>
    </div>
  );
}

/** The table's cut of `Performance`: the accuracy and the bar; the counts are in the tooltip. */
function CompactPerformance({ topic }: { topic: QuestionTopic }) {
  const tone = useTone();
  const totals = topicTotals(topic);
  const target = targetFor(topic.priority);
  const counts = `${formatDecimal(totals.correct)} acertos em ${formatDecimal(totals.total)} questões · meta ${target}`;
  return (
    <Tip text={counts}>
      <button type="button" class="block w-full cursor-default space-y-1 text-left" aria-label={`Desempenho: ${formatAccuracy(totals.accuracy)}, ${counts}`}>
        <span class={`num block font-semibold ${totals.accuracy === null ? 'text-fg-3' : tone(totals.accuracy)}`}>
          <SlidingNumber value={formatAccuracy(totals.accuracy)} />
        </span>
        <span class="block h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
          <span class={`block h-full rounded-full ${totals.total >= target ? 'bg-ok' : 'bg-fg-3'}`} style={{ width: `${Math.min(100, (totals.total / target) * 100)}%` }} />
        </span>
      </button>
    </Tip>
  );
}

/** Subject and priority, under the topic's name. */
const TopicMeta = ({ topic, subject }: { topic: QuestionTopic; subject?: string }) => (
  <p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-2">
    <span class="break-words">{subject ?? 'Sem disciplina'}</span>
    {topic.priority && <PriorityBadge priority={topic.priority} />}
  </p>
);

function Stat({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <div class="bg-panel px-5 py-3">
      <dt class="text-xs text-fg-2">{label}</dt>
      <dd class="num mt-1 flex flex-wrap items-baseline gap-x-3 text-xl font-semibold">{children}</dd>
    </div>
  );
}

/** A row of the table, stacked for screens too narrow to hold its columns. */
function TopicCard({ topic, subject, today, gaps, menu, onSetRound }: {
  topic: QuestionTopic;
  subject?: string;
  today: string;
  gaps: number[];
  menu: RowMenuActions;
  onSetRound: QuestionActions['onSetRound'];
}) {
  return (
    <RowContextMenu topic={topic} {...menu} row={<li data-row="topic" data-id={topic.id} tabIndex={-1} class="space-y-3 px-4 py-4 data-[popup-open]:bg-surface" />}>
      <div class="flex items-start gap-3">
        <div class="min-w-0 flex-1">
          <button type="button" class="text-left font-medium break-words hover:underline" data-primary onClick={menu.onEdit}>
            {topic.topic}
          </button>
          <TopicMeta topic={topic} subject={subject} />
        </div>
        <RowActionsButton topic={topic} {...menu} />
      </div>
      <Performance topic={topic} />
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
        {ROUND_LABELS.slice(0, passCount([topic], gaps)).map((label, i) => (
          <li key={label} class="min-w-0 rounded-md border border-line px-2 py-2">
            <span class="mb-1 block text-[11px] font-medium text-fg-2" aria-hidden="true">
              {label}
            </span>
            <RoundCell topic={topic} index={i} today={today} gaps={gaps} onSave={(round) => onSetRound(topic.id, i, round)} />
          </li>
        ))}
      </ul>
    </RowContextMenu>
  );
}

const PriorityBadge = ({ priority }: { priority: Priority }) => (
  <span class={`rounded-full border px-1.5 text-[11px] ${priority === 'alta' ? 'border-warn text-warn' : 'border-line-strong text-fg-3'}`}>
    {PRIORITY_LABELS[priority]}
  </span>
);

/** The orders that have no column heading of their own. */
const SORTS = [
  ['index', 'Ordem de cadastro'],
  ['topic', 'Assunto'],
  ['priority', 'Prioridade'],
  ['subject', 'Disciplina'],
  ['total', 'Questões'],
  ['accuracy', '% acerto'],
];

/** A pass's tooltip: what the listed topics scored on it. */
const roundTotal = ({ total, correct, accuracy: ratio }: { total: number; correct: number; accuracy: number | null }) =>
  total > 0 ? `${formatDecimal(correct)} acertos em ${formatDecimal(total)} questões · ${formatAccuracy(ratio)}` : 'Nenhuma questão lançada';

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
  const general = useContext(AccuracyTarget);
  const [dialog, setDialog] = useState<QuestionDialog | null>(null);
  const today = useToday();
  // Tailwind's `md`: the table from there up, stacked cards below.
  const wide = useMediaQuery('(min-width: 48rem)');
  const named = useMemo(() => subjects.filter(isActive), [subjects]);
  const passes = useMemo(() => passCount(questions, gaps), [questions, gaps]);
  const columns = useMemo(() => {
    const names = new Map(named.map((s) => [s.id, s.name]));
    return buildColumns((id) => (id === null ? undefined : names.get(id)), gaps, passes, today);
  }, [named, gaps, passes, today]);
  // Rows remember their cell values; a new schedule or a new day has to start them over.
  const data = useMemo(() => questions.slice(), [questions, gaps, today]);
  const selected = named.some((s) => s.id === subjectId) ? subjectId : null;
  const targets = useMemo(() => new Map(named.map((s) => [s.id, s.accuracy_target])), [named]);
  const subjectTarget = (id: number | null) => targets.get(id!) ?? general;
  const topicTarget = (topic: QuestionTopic) => topic.accuracy_target ?? subjectTarget(topic.subject_id);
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

  const status = filterOf('index');
  const setStatus = (value: string) => setFilter('index', value);
  const heading = (id: string, label: string, tip?: string) => {
    const col = table.getColumn(id)!;
    const sorted = col.getIsSorted();
    const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown;
    const sortButton = (
      <button type="button" class="inline-flex items-center gap-1 whitespace-nowrap hover:text-fg" onClick={col.getToggleSortingHandler()}>
        {label}
        <Icon size={11} class={sorted ? 'text-fg' : 'opacity-0 group-hover:opacity-60'} aria-hidden="true" />
      </button>
    );
    return (
      <th
        key={id}
        scope="col"
        aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
        class={`group py-2 text-left text-xs font-medium text-fg-2 px-3 ${id === 'topic' ? PINNED : ''}`}
      >
        {tip ? <Tip text={tip}>{sortButton}</Tip> : sortButton}
      </th>
    );
  };
  const reviewCount = (value: 'late' | 'today', count: number, label: string, color: string) => (
    <button
      type="button"
      class={`-mx-1.5 rounded-md px-1.5 whitespace-nowrap hover:bg-surface ${status === value ? 'bg-surface ring-1 ring-line-strong' : ''} ${count ? color : 'text-fg-3'}`}
      aria-pressed={status === value}
      data-cmd={`filter-${value}`}
      onClick={() => setStatus(status === value ? '' : value)}
    >
      <SlidingNumber value={count} /> <span class="font-sans text-xs font-normal">{label}</span>
    </button>
  );

  const menuFor = (topic: QuestionTopic): RowMenuActions => ({
    onEdit: () => setDialog({ kind: 'edit', topic }),
    onDelete: () =>
      void confirm({
        title: 'Excluir assunto?',
        description: `“${topic.topic}” e todo o seu histórico serão apagados.`,
        confirmLabel: 'Excluir',
      }).then((yes) => yes && actions.onDelete(topic.id)),
    onPriority: (priority) => actions.onUpdate(topic.id, { priority }),
  });

  useKeyCommands((command, id) => {
    if (command === 'filter-clear') {
      for (const filter of ['topic', 'priority', 'index']) setFilter(filter, '');
      return;
    }
    const topic = questions.find((t) => t.id === id);
    if (!topic) return;
    if (command === 'row-edit') menuFor(topic).onEdit();
    if (command === 'row-delete') menuFor(topic).onDelete();
    // None, then each priority in turn, then none again.
    if (command === 'row-priority') menuFor(topic).onPriority(PRIORITIES[topic.priority ? PRIORITIES.indexOf(topic.priority) + 1 : 0] ?? null);
  });

  return (
    <section class="panel" aria-labelledby="questions-title">
      <PanelHeader id="questions-title" eyebrow="Prática" title="Controle de Questões">
        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn-primary gap-1.5" disabled={named.length === 0} data-cmd="new-topic" onClick={() => setDialog({ kind: 'add' })}>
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
        <nav class="flex gap-2 overflow-x-auto border-b border-line px-5 py-3 sm:flex-wrap" aria-label="Disciplinas do ciclo" data-subjects data-tip="prev-subject next-subject">
          {[{ id: null, name: 'Todas', topics: questions.length, late: 0 }, ...areas.filter((r) => r.id !== null)].map(
            (row) => (
              <button
                key={row.id ?? 'all'}
                type="button"
                class={`btn shrink-0 ${selected === row.id ? 'border-line-strong! bg-surface text-fg!' : ''}`}
                aria-pressed={selected === row.id}
                onClick={() => showSubject(row.id)}
              >
                {row.id !== null && <SubjectMark id={row.id} />}
                {row.name}
                <span class="num text-[11px] text-fg-3"><SlidingNumber value={row.topics} /></span>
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
          {/* Like the spreadsheet's subtotal row: it follows the filters, across all pages. */}
          <dl class="grid grid-cols-2 gap-px border-b border-line bg-line lg:grid-cols-4" data-summary>
            <Stat label="Assuntos estudados">
              <SlidingNumber value={totals.studied} />
              <span class="text-xs font-normal text-fg-3">de <SlidingNumber value={totals.topics} /></span>
            </Stat>
            <Stat label="Questões">
              <SlidingNumber value={formatDecimal(totals.total)} />
              <span class="text-xs font-normal text-fg-3"><SlidingNumber value={formatDecimal(totals.correct)} /> acertos</span>
            </Stat>
            <Stat label="% de acerto">
              <span class={tone(totals.accuracy, subjectTarget(selected))}><SlidingNumber value={formatAccuracy(totals.accuracy, 2)} /></span>
            </Stat>
            <Stat label="Revisões">
              {reviewCount('late', totals.late, totals.late === 1 ? 'atrasada' : 'atrasadas', 'text-danger')}
              {reviewCount('today', totals.today, 'para hoje', 'text-warn')}
            </Stat>
          </dl>

          <div class="flex flex-wrap gap-2 border-b border-line px-5 py-3">
            <input
              type="search"
              data-cmd="filter"
              class="field min-w-48 flex-1 max-sm:w-full"
              placeholder="Filtrar por assunto"
              aria-label="Filtrar por assunto"
              value={filterOf('topic')}
              onInput={(e) => setFilter('topic', e.currentTarget.value)}
            />
            <SelectMenu
              class="field max-sm:w-full"
              aria-label="Filtrar por prioridade"
              value={filterOf('priority')}
              options={[{ value: '', label: 'Todas as prioridades' }, ...PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))]}
              onChange={(value) => setFilter('priority', value)}
            />
            <SelectMenu
              class="field max-sm:w-full"
              aria-label="Filtrar por situação"
              value={status}
              options={[
                { value: '', label: 'Todas as situações' },
                { value: 'late', label: 'Atrasado' },
                { value: 'today', label: 'Revisar hoje' },
                { value: 'ok', label: 'Em dia' },
              ]}
              onChange={setStatus}
            />
            <div class="flex gap-2 max-sm:w-full">
              <SelectMenu
                class="field min-w-0 flex-1"
                aria-label="Ordenar por"
                value={sort?.id ?? 'index'}
                options={sorts.map(([id, label]) => ({ value: id, label }))}
                onChange={(id) => table.setSorting([{ id, desc: sort?.desc ?? false }])}
              />
              <button
                type="button"
                class="btn h-9! w-9 px-0!"
                aria-label={sort?.desc ? 'Ordem decrescente. Mudar para crescente' : 'Ordem crescente. Mudar para decrescente'}
                onClick={() => table.setSorting([{ id: sort?.id ?? 'index', desc: !sort?.desc }])}
              >
                {sort?.desc ? <ArrowDown size={14} aria-hidden="true" /> : <ArrowUp size={14} aria-hidden="true" />}
              </button>
            </div>
          </div>

          {!wide ? (
            <div>
              <ul class="divide-y divide-line">
                {table.getRowModel().rows.map((row) => (
                  <AccuracyTarget.Provider key={row.id} value={topicTarget(row.original)}>
                    <TopicCard
                      topic={row.original}
                      subject={row.getValue<string>('subject')}
                      today={today}
                      gaps={gaps}
                      menu={menuFor(row.original)}
                      onSetRound={actions.onSetRound}
                    />
                  </AccuracyTarget.Provider>
                ))}
              </ul>
              {filtered.length === 0 && <p class="px-5 py-10 text-center text-fg-3">Nenhum assunto aqui. Ajuste os filtros ou adicione um.</p>}
            </div>
          ) : (
            <div class="relative scroll-pr-14 scroll-pl-60 overflow-x-auto">
              <table class="w-full table-fixed border-collapse text-[13px]" style={{ minWidth: `${26 + 6.5 * passes}rem` }}>
                <colgroup>
                  <col />
                  <col style={{ width: '8rem' }} />
                  {ROUND_LABELS.slice(0, passes).map((label) => (
                    <col key={label} style={{ width: '6.5rem' }} />
                  ))}
                  <col style={{ width: '3.5rem' }} />
                </colgroup>
                <thead>
                  <tr class="border-b border-line-strong bg-panel">
                    {heading('topic', 'Assunto')}
                    {heading('accuracy', 'Desempenho')}
                    {ROUND_LABELS.slice(0, passes).map((label, i) => heading(`round${i}`, label, roundTotal(totals.byRound[i])))}
                    <th class="sticky right-0 bg-panel px-3">
                      <span class="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {table.getRowModel().rows.map((row) => {
                    const t = row.original;
                    const menu = menuFor(t);
                    return (
                      <AccuracyTarget.Provider key={row.id} value={topicTarget(t)}>
                        <RowContextMenu
                          topic={t}
                          {...menu}
                          row={<tr data-row="topic" data-id={t.id} tabIndex={-1} class="border-b border-line bg-panel align-middle last:border-b-0 hover:bg-surface data-[popup-open]:bg-surface" />}
                        >
                          <td class={`px-3 py-2.5 ${PINNED}`}>
                            <div class="flex items-center gap-1.5">
                              <TopicPreview topic={t} subject={row.getValue<string>('subject')} gaps={gaps}>
                                <button type="button" class="min-w-0 text-left font-medium break-words hover:underline" data-primary onClick={menu.onEdit}>
                                  {t.topic}
                                </button>
                              </TopicPreview>
                              {t.priority && (
                                <Tip text={`Prioridade ${PRIORITY_LABELS[t.priority].toLowerCase()}`}>
                                  <button type="button" class="shrink-0 cursor-default" aria-label={`Prioridade ${PRIORITY_LABELS[t.priority].toLowerCase()}`}>
                                    <Flag size={12} class={t.priority === 'alta' ? 'text-warn' : 'text-fg-3'} aria-hidden="true" />
                                  </button>
                                </Tip>
                              )}
                            </div>
                            {/* Said once by the filter above when a single subject is listed. */}
                            {selected === null && <p class="mt-0.5 truncate text-xs text-fg-3">{row.getValue<string>('subject') ?? 'Sem disciplina'}</p>}
                          </td>
                          <td class="px-3 py-2.5">
                            <CompactPerformance topic={t} />
                          </td>
                          {ROUND_LABELS.slice(0, passes).map((label, i) => (
                            <td key={label} class="px-1 py-2.5">
                              <RoundCell topic={t} index={i} today={today} gaps={gaps} onSave={(round) => actions.onSetRound(t.id, i, round)} />
                            </td>
                          ))}
                          <td class="sticky right-0 bg-inherit px-2 py-2.5 text-right">
                            <RowActionsButton quiet topic={t} {...menu} />
                          </td>
                        </RowContextMenu>
                      </AccuracyTarget.Provider>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={passes + 3} class="px-5 py-10 text-center text-fg-3">
                        Nenhum assunto aqui. Ajuste os filtros ou adicione um.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {filtered.length > PAGE_SIZES[0] && (
            <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-xs text-fg-2">
              <label class="flex items-center gap-2">
                Linhas por página
                <SelectMenu
                  class="field h-8!"
                  value={String(pageSize)}
                  options={PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }))}
                  onChange={(value) => table.setPageSize(Number(value))}
                />
              </label>
              <div class="flex items-center gap-2">
                <span class="num">
                  Página {Math.min(pageIndex + 1, pages)} de {pages}
                </span>
                <button type="button" class="btn w-8 px-0!" aria-label="Página anterior" data-cmd="prev-table" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
                  <ChevronLeft size={14} aria-hidden="true" />
                </button>
                <button type="button" class="btn w-8 px-0!" aria-label="Próxima página" data-cmd="next-table" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </div>
            </footer>
          )}
        </>
      )}

      <QuestionDialogs dialog={dialog} gaps={gaps} subjects={named} subjectId={selected} onClose={() => setDialog(null)} {...actions} />
    </section>
  );
}
