/** Number Ticker 04 (shadcn-space), turned from a growth counter into an answer accuracy: coloured and pointed by the target. */
import NumberFlow from '@number-flow/react';
import { cn } from 'cn';
import { ArrowDownRight, ArrowUpRight } from 'lucide-preact';
import { useContext } from 'preact/hooks';
import { formatAccuracy } from '../../../domain/questions';
import { locale } from '../../../i18n/locale';
import { AccuracyTarget, useTone } from '../../../state/target';

export function AccuracyTicker({ ratio, class: className }: { ratio: number | null; class?: string }) {
  const tone = useTone();
  const target = useContext(AccuracyTarget);
  if (ratio === null) return <span class={cn('text-fg-3', className)}>—</span>;

  // The same tolerance as `accuracyTone`, against the rounding of a ratio such as 0.57 × 100.
  const Arrow = ratio * 100 + 1e-9 >= target ? ArrowUpRight : ArrowDownRight;
  return (
    <span class={cn('num inline-flex items-center gap-[0.15em] transition-colors duration-500', tone(ratio), className)}>
      <Arrow class="size-[0.7em] shrink-0" aria-hidden="true" />
      {/* The wheels hold all ten digits each, so the text is given apart. */}
      <span class="sr-only">{formatAccuracy(ratio)}</span>
      <NumberFlow
        aria-hidden="true"
        value={ratio}
        locales={locale}
        format={{ style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }}
      />
    </span>
  );
}
