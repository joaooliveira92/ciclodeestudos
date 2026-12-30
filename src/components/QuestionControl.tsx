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
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Plus } from 'lucide-preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { PRIORITIES, type QuestionTopic } from '../db/types';
import { normalize } from '../domain/catalog';
import { formatDecimal } from '../domain/format';
import { accuracy, formatAccuracy, PRIORITY_LABELS, PRIORITY_RANK, summarize } from '../domain/questions';
import { PanelHeader } from './PanelHeader';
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
const isExactly = (row: TopicRow, id: string, filter: unknown) => String(row.getValue(id)) === filter;

const numeric = { sortFn: byNumber, sortUndefined: 'last', sortDescFirst: true } as const;

const columns = column.columns([
  // The position in the ledger, which stays put when the table is sorted or filtered.
  column.accessor((_, index) => index + 1, { id: 'index', header: '#', ...numeric, sortDescFirst: false }),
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
  column.accessor('target', { header: 'Meta', ...numeric, sortFn: byNumber }),
  column.accessor('area', { header: 'Área', sortFn: byText, filterFn: isExactly }),
  column.accessor('questions_total', { header: 'Questões', ...numeric }),
  column.accessor('questions_correct', { header: 'Acertos', ...numeric }),
  column.accessor((t) => accuracy(t.questions_correct, t.questions_total) ?? undefined, {
    id: 'accuracy',
    header: '% acerto',
    ...numeric,
  }),
]);

const RIGHT = new Set(['target', 'questions_total', 'questions_correct', 'accuracy']);
const align = (id: string) => (RIGHT.has(id) ? 'text-right' : 'text-left');
const PAGE_SIZES = [10, 25, 50, 100];

export function QuestionControl({ questions, ...actions }: QuestionActions & { questions: QuestionTopic[] }) {
  const [dialog, setDialog] = useState<QuestionDialog | null>(null);
  const table = useTable({
    features,
    data: questions,
    columns,
    getRowId: (t) => String(t.id),
    // Every save brings a new array; editing a row must not jump back to page 1.
    autoResetPageIndex: false,
    initialState: { pagination: { pageIndex: 0, pageSize: 25 } },
  });

  const areas = useMemo(
    () => [...new Set(questions.map((q) => q.area).filter(Boolean))].sort(collator.compare),
    [questions],
  );

  const filtered = table.getFilteredRowModel().rows;
  const totals = summarize(filtered.map((r) => r.original));
  const { pageIndex, pageSize } = table.state.pagination;
  const pages = Math.max(1, table.getPageCount());

  // Deleting or filtering can leave the current page past the end.
  useEffect(() => {
    if (pageIndex >= pages) table.setPageIndex(pages - 1);
  }, [pageIndex, pages]);

  const filterOf = (id: string) => (table.getColumn(id)!.getFilterValue() as string | undefined) ?? '';
  const setFilter = (id: string, value: string) => {
    table.getColumn(id)!.setFilterValue(value || undefined);
    table.setPageIndex(0);
  };

  // A filtered area can vanish when its last row is edited or deleted.
  const areaFilter = filterOf('area');
  useEffect(() => {
    if (areaFilter && !areas.includes(areaFilter)) setFilter('area', '');
  }, [areaFilter, areas]);

  const menuFor = (topic: QuestionTopic): RowMenuActions => ({
    onResults: () => setDialog({ kind: 'results', topic }),
    onEdit: () => setDialog({ kind: 'edit', topic }),
    onDelete: () => setDialog({ kind: 'delete', topic }),
    onPriority: (priority) => actions.onUpdate(topic.id, { priority }),
  });

  return (
    <section class="panel" aria-labelledby="questions-title">
      <PanelHeader id="questions-title" eyebrow="Execução" title="Controle de Questões">
        <button type="button" class="btn-primary gap-1.5" onClick={() => setDialog({ kind: 'add' })}>
          <Plus size={14} aria-hidden="true" />
          Novo assunto
        </button>
      </PanelHeader>

      {questions.length === 0 ? (
        <p class="px-5 py-10 text-center text-fg-3">Nenhum assunto ainda. Adicione o primeiro para acompanhar seus acertos.</p>
      ) : (
        <>
          <div class="flex flex-wrap gap-2 border-b border-line px-5 py-3">
            <input
              type="search"
              class="field min-w-48 flex-1"
              placeholder="Filtrar por assunto"
              aria-label="Filtrar por assunto"
              value={filterOf('topic')}
              onInput={(e) => setFilter('topic', e.currentTarget.value)}
            />
            <select class="field" aria-label="Filtrar por prioridade" value={filterOf('priority')} onChange={(e) => setFilter('priority', e.currentTarget.value)}>
              <option value="">Todas as prioridades</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
            <select class="field" aria-label="Filtrar por área" value={areaFilter} onChange={(e) => setFilter('area', e.currentTarget.value)}>
              <option value="">Todas as áreas</option>
              {areas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full min-w-[52rem] border-collapse text-[13px]">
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
                          class={`px-3 py-2 text-[11px] font-medium text-fg-3 ${align(header.column.id)}`}
                        >
                          <button type="button" class="inline-flex items-center gap-1 whitespace-nowrap hover:text-fg" onClick={header.column.getToggleSortingHandler()}>
                            <table.FlexRender header={header} />
                            <Icon size={11} class={sorted ? 'text-fg' : ''} aria-hidden="true" />
                          </button>
                        </th>
                      );
                    })}
                    <th class="w-14 px-3">
                      <span class="sr-only">Ações</span>
                    </th>
                  </tr>
                ))}
                {/* Like the spreadsheet's subtotal row: it follows the filters, across all pages. */}
                <tr class="border-b border-line-strong bg-surface font-medium" data-summary>
                  <td />
                  <td class="px-3 py-2" colSpan={4}>
                    Assuntos: <span class="num">{totals.topics}</span> · Estudados: <span class="num">{totals.studied}</span>
                  </td>
                  <td class="num px-3 py-2 text-right">{formatDecimal(totals.total)}</td>
                  <td class="num px-3 py-2 text-right">{formatDecimal(totals.correct)}</td>
                  <td class="num px-3 py-2 text-right">{formatAccuracy(totals.accuracy, 2)}</td>
                  <td />
                </tr>
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => {
                  const t = row.original;
                  const menu = menuFor(t);
                  const cell = (id: string) => `px-3 py-2 ${align(id)}`;
                  return (
                    <RowContextMenu
                      key={row.id}
                      topic={t}
                      {...menu}
                      row={<tr class="border-b border-line last:border-b-0 hover:bg-surface data-[popup-open]:bg-surface" />}
                    >
                      <td class={`num text-fg-3 ${cell('index')}`}>{row.getValue<number>('index')}</td>
                      <td class={cell('topic')}>
                        <button type="button" class="text-left font-medium break-words hover:underline" onClick={menu.onEdit}>
                          {t.topic}
                        </button>
                      </td>
                      <td class={cell('priority')}>
                        {t.priority ? (
                          <span class={`rounded-full border px-2 py-0.5 text-[11px] ${t.priority === 'alta' ? 'border-warn text-warn' : 'border-line-strong text-fg-2'}`}>
                            {PRIORITY_LABELS[t.priority]}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td class={`num ${cell('target')}`}>{t.target === null ? '—' : formatDecimal(t.target)}</td>
                      <td class={cell('area')}>{t.area || '—'}</td>
                      <td class={`num ${cell('questions_total')}`}>{formatDecimal(t.questions_total)}</td>
                      <td class={`num ${cell('questions_correct')}`}>{formatDecimal(t.questions_correct)}</td>
                      <td class={`num ${cell('accuracy')}`}>{formatAccuracy(accuracy(t.questions_correct, t.questions_total))}</td>
                      <td class="px-3 py-1 text-right">
                        <RowActionsButton topic={t} {...menu} />
                      </td>
                    </RowContextMenu>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={9} class="px-5 py-10 text-center text-fg-3">
                      Nenhum assunto com esses filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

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

      <QuestionDialogs dialog={dialog} areas={areas} onClose={() => setDialog(null)} {...actions} />
    </section>
  );
}
