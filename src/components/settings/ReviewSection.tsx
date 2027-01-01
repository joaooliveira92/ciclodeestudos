import { Minus, Plus, Trash2 } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { DEFAULT_REVIEW_GAPS, MAX_REVIEW_GAP, MAX_REVIEWS } from '../../db/types';
import { commitGap } from '../../domain/parse';
import { ROUND_LABELS } from '../../domain/questions';
import { common } from '../../i18n/common';
import { messages } from '../../i18n/locale';
import { Panel } from './Panel';
import { SaveBar } from './SaveBar';

const msg = messages(
  {
    range: (max: number) => `Use números inteiros de dias, de 1 a ${max}.`,
    daysUntil: (pass: string) => `Dias até ${pass}`,
    days: 'dias',
    remove: (pass: string) => `Remover ${pass}`,
    less: (pass: string) => `Um dia a menos em ${pass}`,
    more: (pass: string) => `Um dia a mais em ${pass}`,
    add: 'Adicionar revisão',
    timeline: 'Sua linha do tempo',
    timelineHint: 'Dias contados do estudo de um assunto.',
    day: (n: number) => `dia ${n}`,
    schedule: 'Revisões',
    scheduleHint: 'Cada intervalo conta a partir da passagem anterior.',
    after: (pass: string) => `depois de ${pass}`,
    presets: 'Modelos',
    preset: { default: 'Padrão', intense: 'Intensivo', spaced: 'Espaçado' },
    note: 'Ao salvar, as revisões pendentes mudam de data. Resultados já registrados e datas escolhidas à mão continuam.',
  },
  {
    range: (max: number) => `Use whole numbers of days, from 1 to ${max}.`,
    daysUntil: (pass: string) => `Days until ${pass}`,
    days: 'days',
    remove: (pass: string) => `Remove ${pass}`,
    less: (pass: string) => `One day less for ${pass}`,
    more: (pass: string) => `One day more for ${pass}`,
    add: 'Add review',
    timeline: 'Your timeline',
    timelineHint: 'Days counted from the study of a topic.',
    day: (n: number) => `day ${n}`,
    schedule: 'Reviews',
    scheduleHint: 'Each interval counts from the previous pass.',
    after: (pass: string) => `after ${pass}`,
    presets: 'Templates',
    preset: { default: 'Default', intense: 'Intensive', spaced: 'Spaced out' },
    note: 'On saving, pending reviews move to new dates. Recorded results and dates chosen by hand stay.',
  },
);

const PRESETS = [
  ['default', DEFAULT_REVIEW_GAPS],
  ['intense', [1, 3, 7, 14, 21]],
  ['spaced', [1, 7, 30, 60, 90]],
] as const;

const same = (a: readonly (number | undefined)[], b: readonly number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export function ReviewSection({ gaps, onSave }: { gaps: number[]; onSave: (gaps: number[]) => void }) {
  // Keyed, so removing a row doesn't hand its input to the next one.
  const nextKey = useRef(0);
  const toRows = (values: readonly number[]) => values.map((gap) => ({ key: nextKey.current++, text: String(gap) }));
  const [rows, setRows] = useState(() => toRows(gaps));
  const [error, setError] = useState('');
  const days = rows.map((row) => commitGap(row.text));
  const valid = days.every((d) => d !== undefined);
  // The day each pass falls on, up to the first interval that can't be read.
  let sum: number | null = 0;
  const fromStudy = days.map((d) => (sum = sum === null || d === undefined ? null : sum + d));

  const change = (next: typeof rows) => {
    setRows(next);
    setError('');
  };
  const setText = (key: number, text: string) => change(rows.map((r) => (r.key === key ? { ...r, text } : r)));
  const step = (key: number, day: number | undefined, by: number) =>
    setText(key, String(Math.min(MAX_REVIEW_GAP, Math.max(1, (day ?? 0) + by))));

  return (
    <form
      class="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return setError(msg.range(MAX_REVIEW_GAP));
        onSave(days as number[]);
      }}
    >
      <Panel title={msg.timeline} hint={msg.timelineHint}>
        <ol class="isolate flex overflow-x-auto pb-1" aria-label={msg.timeline}>
          {[0, ...fromStudy].map((day, i) => (
            <li key={i} class="relative flex min-w-13 flex-1 flex-col items-center gap-1.5">
              {i > 0 && <span class="absolute top-4 right-1/2 h-0.5 w-full -translate-y-1/2 bg-line-strong" aria-hidden="true" />}
              <span
                class={`num relative z-1 flex size-8 items-center justify-center rounded-full border-2 text-[11px] font-semibold ${
                  i === 0 ? 'border-fg bg-fg text-canvas' : 'border-series bg-panel'
                }`}
              >
                {i === 0 ? '★' : `R${i}`}
              </span>
              <span class="text-[11px] whitespace-nowrap text-fg-2">
                {i === 0 ? ROUND_LABELS[0] : <span class="num">{day === null ? '—' : msg.day(day)}</span>}
              </span>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel
        title={msg.schedule}
        hint={msg.scheduleHint}
        aside={
          <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label={msg.presets}>
            {PRESETS.map(([id, values]) => (
              <Button
                key={id}
                size="sm"
                variant={same(days, values) ? 'default' : 'outline'}
                className="rounded-full px-3 pointer-coarse:min-h-11"
                aria-pressed={same(days, values)}
                title={values.join(' · ')}
                onClick={() => change(toRows(values))}
              >
                {msg.preset[id]}
              </Button>
            ))}
          </div>
        }
      >
        <ul class="divide-y divide-line">
          {rows.map((row, i) => {
            const pass = ROUND_LABELS[i + 1];
            return (
              <li key={row.key} class="flex items-center gap-2 py-2 first:pt-0 sm:gap-3">
                <span class="num flex size-8 shrink-0 items-center justify-center rounded-md bg-surface text-xs font-semibold">{pass}</span>
                <InputGroup className="h-9 w-36 shrink-0 pointer-coarse:h-11 pointer-coarse:w-44">
                  <InputGroupAddon>
                    <InputGroupButton size="icon-xs" className="pointer-coarse:size-9" aria-label={msg.less(pass)} onClick={() => step(row.key, days[i], -1)}>
                      <Minus aria-hidden="true" />
                    </InputGroupButton>
                  </InputGroupAddon>
                  <InputGroupInput
                    className="num text-center"
                    inputMode="numeric"
                    autocomplete="off"
                    aria-label={msg.daysUntil(pass)}
                    aria-invalid={error !== '' && days[i] === undefined}
                    value={row.text}
                    onInput={(e) => setText(row.key, e.currentTarget.value)}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton size="icon-xs" className="pointer-coarse:size-9" aria-label={msg.more(pass)} onClick={() => step(row.key, days[i], 1)}>
                      <Plus aria-hidden="true" />
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                <span class="min-w-0 flex-1 truncate text-xs text-fg-3">
                  {msg.days} <span class="max-sm:hidden">{msg.after(ROUND_LABELS[i])}</span>
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-fg-3 hover:text-danger pointer-coarse:size-11"
                  aria-label={msg.remove(pass)}
                  title={msg.remove(pass)}
                  disabled={rows.length === 1}
                  onClick={() => change(rows.filter((r) => r.key !== row.key))}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
        <Button
          variant="outline"
          className="mt-3 w-full border-dashed pointer-coarse:min-h-11"
          disabled={rows.length >= MAX_REVIEWS}
          onClick={() => change([...rows, { key: nextKey.current++, text: '' }])}
        >
          <Plus aria-hidden="true" />
          {msg.add}
        </Button>
        {error && (
          <p class="mt-3 text-xs text-danger" role="alert">
            {error}
          </p>
        )}
      </Panel>
      <p class="text-xs text-fg-2">{msg.note}</p>
      <SaveBar dirty={!same(days, gaps)} onDiscard={() => change(toRows(gaps))} label={common.save} />
    </form>
  );
}
