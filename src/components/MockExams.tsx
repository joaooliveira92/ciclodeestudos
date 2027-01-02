import { ClipboardList, Pencil, Plus, Trash2 } from 'lucide-preact';
import { useContext, useState } from 'preact/hooks';
import { Line, LineChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from 'recharts';
import { MAX_NOTES_LENGTH, MAX_TITLE_LENGTH, type MockExam, type MockExamInput } from '../db/types';
import { isActive } from '../domain/calc';
import { formatDate, formatDayMonth } from '../domain/date';
import { formatDecimal, formatForInput } from '../domain/format';
import { evolution, mockProblem } from '../domain/mock';
import { commitOptionalInteger, parseDecimal } from '../domain/parse';
import { accuracy, formatAccuracy } from '../domain/questions';
import { Catalog } from '../state/catalog';
import { useTone } from '../state/target';
import { useToday } from '../state/useToday';
import { toast } from '../state/toast';
import { DatePicker } from './DatePicker';
import { EmptyState } from './EmptyState';
import { Field } from './Field';
import { Modal } from './Modal';
import { PanelHeader } from './PanelHeader';
import { SelectMenu } from './SelectMenu';
import { ChartCard, focusable, Tip, tipOf } from './stats/kit';
import { SubjectMark } from './SubjectMark';
import { ChartContainer, ChartTooltip } from './ui/chart';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/MockExams';
import pt from '../locales/pt-BR/components/MockExams';

const msg = messages(en, pt);

interface Props {
  exams: MockExam[];
  target: number;
  onAdd: (input: MockExamInput) => Promise<boolean>;
  onUpdate: (id: number, input: MockExamInput) => Promise<boolean>;
  onDelete: (id: number) => void;
}

const points = (change: number) => {
  const rounded = Math.round(change * 10) / 10;
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${formatDecimal(Math.abs(rounded))} pts`;
};

type Entry = ReturnType<typeof evolution>[number];

function Evolution({ entries, target }: { entries: Entry[]; target: number }) {
  const data = entries.map(({ exam, ratio }) => ({ ...exam, key: String(exam.id), ratio, percent: ratio * 100 }));
  const dayOf = new Map(data.map((d) => [d.key, formatDayMonth(d.date)]));
  return (
    <ChartCard title={msg.evolution} question={msg.evolutionQuestion(target)}>
      <ChartContainer config={{}} className="aspect-auto h-60 w-full">
        <LineChart ref={focusable} accessibilityLayer data={data} margin={{ top: 20, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="key" tickFormatter={(key: string) => dayOf.get(key) ?? ''} tickLine={false} axisLine={false} padding={{ left: 16, right: 16 }} />
          <YAxis width={32} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} />
          <ReferenceLine y={target} stroke="var(--ok)" strokeDasharray="4 4" />
          <ChartTooltip
            content={tipOf<(typeof data)[number]>((d) => (
              <Tip
                title={d.title}
                lines={[
                  formatDate(d.date),
                  `${msg.hits(d.correct, d.total)} (${formatAccuracy(d.ratio)})`,
                  d.score !== null && msg.score(formatDecimal(d.score)),
                ]}
              />
            ))}
          />
          <Line
            dataKey="percent"
            stroke="var(--series)"
            strokeWidth={2}
            isAnimationActive={false}
            // The value is drawn with its dot: see the note in kit.tsx.
            dot={({ key, cx, cy, value }: any) => (
              <g key={key}>
                <circle cx={cx} cy={cy} r={4} fill="var(--series)" />
                <text x={cx} y={cy - 10} text-anchor="middle" class="fill-foreground">
                  {Math.round(value)}%
                </text>
              </g>
            )}
          />
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
}

function ExamRow({ entry, onEdit, onDelete }: { entry: Entry; onEdit: () => void; onDelete: () => void }) {
  const { subjects } = useContext(Catalog);
  const tone = useTone();
  const { exam, ratio, change } = entry;
  return (
    <li class="px-5 py-3">
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span class="num text-xs text-fg-2">{formatDate(exam.date)}</span>
        <h3 class="min-w-0 flex-1 basis-40 font-medium break-words">{exam.title}</h3>
        <span class={`num font-semibold ${tone(ratio)}`}>{formatAccuracy(ratio)}</span>
        <div class="flex gap-1">
          <button type="button" class="btn w-8 px-0!" aria-label={msg.edit(exam.title)} onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" />
          </button>
          <button type="button" class="btn w-8 px-0!" aria-label={msg.delete(exam.title)} onClick={onDelete}>
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
      <p class="num text-xs text-fg-2">
        {msg.hits(exam.correct, exam.total)}
        {exam.score !== null && ` · ${msg.scoreTitle(formatDecimal(exam.score))}`}
        {change !== null && ` · ${msg.change(points(change))}`}
      </p>
      {exam.notes && <p class="mt-1 text-xs break-words whitespace-pre-line text-fg-3">{exam.notes}</p>}
      {exam.results.length > 0 && (
        <details class="mt-1 text-xs">
          <summary class="cursor-pointer text-fg-2">{msg.bySubject}</summary>
          <ul class="mt-1 space-y-1">
            {exam.results.map((result) => {
              const share = accuracy(result.correct, result.total);
              return (
                <li key={result.id} class="num flex items-baseline gap-3">
                  <span class="min-w-0 flex-1 font-sans break-words">
                    {result.subject_id !== null && <SubjectMark id={result.subject_id} class="mr-2" />}
                    {subjects.find((s) => s.id === result.subject_id)?.name || msg.removedSubject}
                  </span>
                  <span class="text-fg-2">
                    {result.correct} {msg.of} {result.total}
                  </span>
                  <span class={tone(share)}>{formatAccuracy(share)}</span>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </li>
  );
}

interface Row {
  key: number;
  subject: string;
  total: string;
  correct: string;
}

/** A removed subject's row keeps its figures, and stays without one. */
const REMOVED = 'removed';

/** The column names and every row share these, so they line up. Narrow screens give the subject its own line. */
const COLUMNS =
  'grid grid-cols-[1fr_1fr_2.25rem] items-center gap-2 pointer-coarse:grid-cols-[1fr_1fr_2.75rem] sm:grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_2.25rem] sm:pointer-coarse:grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_2.75rem]';

/** A typed count: blank is zero, and anything else that isn't a whole number is NaN. */
const count = (raw: string) => {
  const value = commitOptionalInteger(raw, 0);
  return value ?? (value === null ? 0 : NaN);
};

/** How the subject rows add up against the exam's totals. A partial breakdown may be saved. */
function Balance({ total, correct, rows }: { total: string; correct: string; rows: Row[] }) {
  const all = total.trim() ? count(total) : NaN;
  const right = correct.trim() ? count(correct) : NaN;
  const done = rows.reduce((sum, r) => sum + count(r.total), 0);
  const hits = rows.reduce((sum, r) => sum + count(r.correct), 0);
  if (Number.isNaN(all + done)) return null;
  const [text, off] =
    done < all
      ? [msg.short(all - done), true]
      : done > all
        ? [msg.over(done - all), true]
        : hits !== right && !Number.isNaN(hits + right)
          ? [msg.correctOff(hits, right), true]
          : [msg.distributed(done, all), false];
  return (
    <span class={`num text-xs ${off ? 'text-warn' : 'text-fg-3'}`} aria-live="polite" data-balance>
      {text}
    </span>
  );
}

function ExamForm({ exam, onSave, onClose }: { exam: MockExam | null; onSave: (input: MockExamInput) => Promise<boolean>; onClose: () => void }) {
  const { subjects } = useContext(Catalog);
  const today = useToday();
  const [draft, setDraft] = useState({
    date: exam?.date ?? null,
    title: exam?.title ?? '',
    total: String(exam?.total ?? ''),
    correct: String(exam?.correct ?? ''),
    score: exam?.score == null ? '' : formatForInput(exam.score),
    notes: exam?.notes ?? '',
  });
  const [rows, setRows] = useState<Row[]>(
    () => exam?.results.map((r, key) => ({ key, subject: r.subject_id === null ? REMOVED : String(r.subject_id), total: String(r.total), correct: String(r.correct) })) ?? [],
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
  const setRow = (key: number, patch: Partial<Row>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const named = subjects.filter(isActive);
  const submit = async (e: Event) => {
    e.preventDefault();
    const date = draft.date ?? today;
    const score = draft.score.trim() === '' ? null : (parseDecimal(draft.score) ?? NaN);
    if (date > today) return setError(msg.future);
    if (!draft.total.trim() || !draft.correct.trim()) return setError(msg.missing);
    if (rows.some((r) => !r.subject || !r.total.trim() || !r.correct.trim())) {
      return setError(msg.incomplete);
    }
    const input: MockExamInput = {
      date,
      title: draft.title.trim(),
      total: count(draft.total),
      correct: count(draft.correct),
      score,
      notes: draft.notes.trim(),
      results: rows.map((r) => ({ subjectId: r.subject === REMOVED ? null : Number(r.subject), total: count(r.total), correct: count(r.correct) })),
    };
    const why = mockProblem(input);
    if (why) return setError(why);
    setError('');
    setBusy(true);
    const ok = await onSave(input);
    setBusy(false);
    if (!ok) return;
    toast({ title: msg.saved });
    onClose();
  };

  const number = (name: string, value: string, onInput: (value: string) => void) => (
    <input class="field num w-full text-right" inputMode="numeric" autocomplete="off" aria-label={name} value={value} onInput={(e) => onInput(e.currentTarget.value)} />
  );

  // The popup holds still and only the middle scrolls; the negative margins undo its padding.
  return (
    <form class="-mx-5 mt-4 -mb-5 flex min-h-0 flex-col" onSubmit={submit} noValidate>
      <div class="min-h-0 space-y-3 overflow-y-auto border-t border-line px-5 py-4 [scrollbar-color:var(--line-strong)_transparent] [scrollbar-width:thin]">
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label={msg.title} class="col-span-2 sm:col-span-2">
            <input class="field w-full" autocomplete="off" maxLength={MAX_TITLE_LENGTH} value={draft.title} onInput={(e) => set({ title: e.currentTarget.value })} />
          </Field>
          <Field label={common.date} class="col-span-2 sm:col-span-1">
            <DatePicker label={common.date} value={draft.date ?? today} clearable={false} onChange={(date) => set({ date })} />
          </Field>
          <Field label={msg.done}>{number(msg.done, draft.total, (total) => set({ total }))}</Field>
          <Field label={msg.correct}>{number(msg.correct, draft.correct, (correct) => set({ correct }))}</Field>
          <Field label={msg.scoreField} class="col-span-2 sm:col-span-1">
            <input class="field num w-full text-right" inputMode="decimal" autocomplete="off" placeholder={msg.scoreExample} value={draft.score} onInput={(e) => set({ score: e.currentTarget.value })} />
          </Field>
        </div>

        <div role="group" aria-labelledby="mock-breakdown" class="space-y-2">
          <div class="flex flex-wrap items-baseline justify-between gap-x-3">
            <span id="mock-breakdown" class="text-xs text-fg-2">
              {msg.bySubjectOptional}
            </span>
            {rows.length > 0 && <Balance total={draft.total} correct={draft.correct} rows={rows} />}
          </div>
          {rows.length > 0 && (
            // Only for the eye: each control below carries its own name.
            <div class={`${COLUMNS} text-xs text-fg-3`} aria-hidden="true">
              <span class="max-sm:hidden">{common.subject}</span>
              <span class="text-right">{msg.doneShort}</span>
              <span class="text-right">{msg.correctShort}</span>
            </div>
          )}
          {rows.map((row, i) => {
            const subject = named.find((s) => String(s.id) === row.subject)?.name;
            return (
              <div key={row.key} class={COLUMNS} data-result>
                <div class="col-span-full min-w-0 sm:col-span-1">
                  <SelectMenu
                    aria-label={common.subject}
                    value={row.subject}
                    options={[
                      { value: '', label: msg.choose },
                      ...(row.subject === REMOVED ? [{ value: REMOVED, label: msg.removedSubject }] : []),
                      ...named.map((s) => ({ value: String(s.id), label: s.name })),
                    ]}
                    onChange={(subject) => setRow(row.key, { subject })}
                  />
                </div>
                {number(subject ? msg.doneIn(subject) : msg.doneRow(i + 1), row.total, (total) => setRow(row.key, { total }))}
                {number(subject ? msg.correctIn(subject) : msg.correctRow(i + 1), row.correct, (correct) => setRow(row.key, { correct }))}
                <button
                  type="button"
                  class="btn h-9! w-full border-transparent! px-0! text-fg-3! focus-visible:text-danger! enabled:hover:text-danger!"
                  aria-label={msg.removeRow(i + 1)}
                  onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            );
          })}
          <button type="button" class="btn gap-1.5" disabled={named.length === 0} onClick={() => setRows([...rows, { key: Math.max(-1, ...rows.map((r) => r.key)) + 1, subject: '', total: '', correct: '' }])}>
            <Plus size={14} aria-hidden="true" />
            {msg.addSubject}
          </button>
          <p class="text-xs text-fg-2">{msg.note}</p>
        </div>

        <label class="block">
          <span class="mb-1 block text-xs text-fg-2">{common.notesOptional}</span>
          <textarea class="field h-20 w-full py-2" maxLength={MAX_NOTES_LENGTH} value={draft.notes} onInput={(e) => set({ notes: e.currentTarget.value })} />
        </label>
      </div>
      <div class="border-t border-line px-5 py-3">
        {error && (
          <p class="mb-2 text-xs text-danger" role="alert">
            {error}
          </p>
        )}
        <div class="flex justify-end gap-2">
          <button type="button" class="btn" onClick={onClose}>
            {common.cancel}
          </button>
          <button type="submit" class="btn-primary" disabled={busy}>
            {exam ? msg.saveChanges : common.save}
          </button>
        </div>
      </div>
    </form>
  );
}

export function MockExams({ exams, target, onAdd, onUpdate, onDelete }: Props) {
  // The exam being edited, 'new' for one being registered.
  const [editing, setEditing] = useState<MockExam | 'new' | null>(null);
  const entries = evolution(exams);
  const exam = editing === 'new' ? null : editing;
  const register = (
    <button type="button" class="btn-primary gap-1.5" onClick={() => setEditing('new')}>
      <Plus size={14} aria-hidden="true" />
      {msg.register}
    </button>
  );

  return (
    <>
      {entries.length === 0 ? (
        <div class="panel">
          <EmptyState icon={ClipboardList} title={msg.emptyTitle} action={register}>
            {msg.emptyText}
          </EmptyState>
        </div>
      ) : (
        <>
          <Evolution entries={entries} target={target} />
          <section class="panel" aria-labelledby="mocks-title">
            <PanelHeader id="mocks-title" eyebrow={msg.questions} title={msg.mocks}>
              {register}
            </PanelHeader>
            <ul class="divide-y divide-line" data-mocks>
              {entries
                .slice()
                .reverse()
                .map((entry) => (
                  <ExamRow key={entry.exam.id} entry={entry} onEdit={() => setEditing(entry.exam)} onDelete={() => onDelete(entry.exam.id)} />
                ))}
            </ul>
          </section>
        </>
      )}
      {editing !== null && (
        <Modal
          open
          onClose={() => setEditing(null)}
          title={exam ? msg.editExam : msg.register}
          class="flex max-h-[85dvh]! w-[min(37.5rem,calc(100%-2rem))]! flex-col overflow-hidden! p-5"
        >
          <ExamForm exam={exam} onSave={(input) => (exam ? onUpdate(exam.id, input) : onAdd(input))} onClose={() => setEditing(null)} />
        </Modal>
      )}
    </>
  );
}
