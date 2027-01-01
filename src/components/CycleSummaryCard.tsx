import { CircleAlert } from 'lucide-preact';
import type { Config } from '../db/types';
import { shortBlocks, type CycleItem, type ShortBlocks } from '../domain/calc';
import { formatDecimal, unit } from '../domain/format';
import { commitSubjectCount } from '../domain/parse';
import { CommitInput } from './CommitInput';
import { PanelHeader } from './PanelHeader';
import { SlidingNumber } from './SlidingNumber';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/CycleSummaryCard';
import pt from '../locales/pt-BR/components/CycleSummaryCard';

const msg = messages(en, pt);

interface Props {
  config: Config;
  weekly: number;
  hours: number;
  minutes: number;
  base: number | null;
  /** The subjects registered, whose number stands in until one is typed. */
  items: CycleItem[];
  onTargetChange: (target: number | null) => void;
}

function Metric({ label, value, unit, hint }: { label: string; value: number; unit: [string, string]; hint?: string }) {
  return (
    <div class="px-5 py-4">
      <dt class="text-xs text-fg-2">{label}</dt>
      <dd class="num mt-2">
        <span class="text-2xl font-medium"><SlidingNumber value={formatDecimal(value)} /></span>{' '}
        <span class="text-xs text-fg-3">{value === 1 ? unit[0] : unit[1]}</span>
        {hint && <span class="mt-1 block text-[11px] text-fg-3">{hint}</span>}
      </dd>
    </div>
  );
}

function warning(short: ShortBlocks, min: number) {
  if (short.kind === 'emphasis') {
    return `${msg.shortSubjects(min, short.names.join(', '))} ${msg.raiseEmphasis(formatDecimal(short.emphasis))}`;
  }
  const fewer = short.subjects > 0 ? msg.orFewer(short.subjects) : '';
  return `${msg.shortAverage(min)} ${msg.addHours(formatDecimal(short.hours))}${fewer}.`;
}

export function CycleSummaryCard({ config, weekly, hours, minutes, base, items, onTargetChange }: Props) {
  const registered = items.length;
  const short = shortBlocks(items, base, config);
  return (
    <section class="panel" aria-labelledby="cycle-title">
      <PanelHeader id="cycle-title" eyebrow={msg.step} title={msg.title} />
      <dl class="grid divide-y divide-line border-b border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <Metric label={msg.weekly} value={weekly} unit={msg.hour} />
        <Metric
          label={msg.total}
          value={hours}
          unit={msg.hour}
          hint={msg.divisor(formatDecimal(config.cycle_divisor))}
        />
        <Metric label={msg.totalMinutes} value={minutes} unit={msg.minute} />
      </dl>
      <div class="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
        <div>
          <label for="target-count">{msg.count}</label>
          {config.target_subject_count === null && registered > 0 && (
            <p class="text-[11px] text-fg-3">{msg.following}</p>
          )}
        </div>
        <CommitInput
          id="target-count"
          class="field num w-24 text-right"
          inputMode="numeric"
          placeholder={registered > 0 ? String(registered) : '—'}
          value={config.target_subject_count === null ? '' : String(config.target_subject_count)}
          onCommit={(raw) => {
            const target = commitSubjectCount(raw);
            if (target !== undefined) onTargetChange(target);
          }}
        />
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div>
          <p class="text-xs text-fg-2">{msg.average}</p>
          {base === null ? (
            <p class="mt-2 text-fg-3">{msg.register}</p>
          ) : (
            <p class="num mt-2">
              <span class="text-2xl font-medium"><SlidingNumber value={formatDecimal(base)} /></span> <span class="text-xs text-fg-3">{unit.minute}</span>
            </p>
          )}
        </div>
        <span class="num inline-flex items-center gap-2 rounded-full border border-line px-2.5 py-1 text-[11px] text-fg-2">
          {base !== null && (
            <span class={`size-1.5 rounded-full ${short ? 'bg-warn' : 'bg-ok'}`} aria-hidden="true" />
          )}
          {msg.ideal(config.ideal_min_minutes, config.ideal_max_minutes)}
        </span>
        {short && (
          <p class="num rise-in flex w-full items-start gap-1.5 text-xs font-medium text-warn">
            <CircleAlert class="mt-px size-3.5 shrink-0" aria-hidden="true" />
            {warning(short, config.ideal_min_minutes)}
          </p>
        )}
      </div>
    </section>
  );
}
