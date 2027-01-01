import { SkipForward } from 'lucide-preact';
import type { StudyCursor } from '../db/types';
import type { CycleItem } from '../domain/calc';
import { blockTime } from '../domain/progress';
import { formatDate } from '../domain/date';
import { followingItem } from '../domain/today';
import { PanelHeader } from './PanelHeader';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/ResumeCursorBar';
import pt from '../locales/pt-BR/components/ResumeCursorBar';
import { unit } from '../domain/format';

const msg = messages(en, pt);

interface Props {
  cursor: StudyCursor;
  items: CycleItem[];
  onAdvance: () => void;
}

/** A value with its caption. */
function Value({ label, class: className, children }: { label: string; class: string; children: string }) {
  return (
    <div class={`min-w-0 ${className}`}>
      <dt class="mb-1 text-xs text-fg-2">{label}</dt>
      <dd class="flex min-h-9 items-center text-sm font-medium break-words tabular-nums">
        {children}
      </dd>
    </div>
  );
}

/** The position in the cycle, which only studying, or moving on, changes: see the undo offered by each move. */
export function ResumeCursorBar({ cursor, items, onAdvance }: Props) {
  // A stored subject whose name was since blanked is not in the cycle, so it reads as unset.
  const stopped = items.find((i) => i.subject.id === cursor.stopped_subject_id);
  const next = followingItem(items, cursor);
  const { remaining, excess } = blockTime(stopped?.allocated ?? null, cursor.elapsed_minutes);

  return (
    <section class="panel" aria-labelledby="resume-title">
      <PanelHeader id="resume-title" eyebrow={msg.resume} title={msg.title}>
        <button type="button" class="btn" disabled={items.length === 0} onClick={onAdvance}>
          <SkipForward size={14} aria-hidden="true" />
          {msg.advance}
        </button>
      </PanelHeader>
      <dl class="grid grid-cols-2 items-start gap-3 px-5 py-4 lg:grid-cols-12">
        <Value label={msg.stopped} class="col-span-2 md:col-span-1 lg:col-span-3">
          {stopped?.subject.name ?? '—'}
        </Value>
        <Value label={msg.next} class="col-span-2 md:col-span-1 lg:col-span-3">
          {next?.subject.name ?? '—'}
        </Value>
        <Value label={common.date} class="lg:col-span-2">
          {cursor.updated_on === null ? '—' : formatDate(cursor.updated_on)}
        </Value>
        <Value label={msg.elapsed} class="lg:col-span-2">
          {String(cursor.elapsed_minutes)}
        </Value>
        <div class="col-span-2 min-w-0 lg:text-right">
          <dt class="mb-1 text-xs text-fg-2">{msg.remaining}</dt>
          <dd class="flex min-h-9 items-center gap-2 lg:justify-end">
            {excess > 0 && (
              <span class="num rounded-full border border-warn px-2 py-0.5 text-[11px] whitespace-nowrap text-warn">
                +{excess} {unit.minute}
              </span>
            )}
            <span class="num text-xl font-medium whitespace-nowrap">{remaining === null ? '—' : `${remaining} ${unit.minute}`}</span>
          </dd>
        </div>
      </dl>
    </section>
  );
}
