import { useContext } from 'preact/hooks';
import type { CycleItem } from '../domain/calc';
import { unit } from '../domain/format';
import { SubjectColors } from './SubjectMark';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/CycleSummaryCard';
import pt from '../locales/pt-BR/components/CycleSummaryCard';

const msg = messages(en, pt);

/** One turn of the cycle, left to right, each block as wide as its time. */
export function CycleStrip({ items }: { items: CycleItem[] }) {
  const colors = useContext(SubjectColors);
  const blocks = items.filter((i) => i.allocated);

  if (!blocks.length) {
    return (
      <p class="mx-5 mt-4 flex h-20 items-center justify-center rounded-lg border border-dashed border-line-strong text-xs text-fg-3">{msg.stripEmpty}</p>
    );
  }

  return (
    // A picture of the list beside it, which is what screen readers get.
    <div class="mx-5 mt-4 flex h-20 gap-0.5 overflow-hidden rounded-lg" aria-hidden="true">
      {blocks.map(({ subject, allocated }) => {
        const color = `var(--cat-${colors.get(subject.id) ?? 'other'})`;
        return (
          <div
            key={subject.id}
            class="flex min-w-1 basis-0 flex-col justify-end overflow-hidden border-t-4 p-1.5 transition-[flex-grow] duration-500"
            style={{ flexGrow: allocated!, borderColor: color, background: `color-mix(in srgb, ${color} 22%, var(--panel))` }}
            title={`${subject.name} · ${allocated} ${unit.minute}`}
          >
            <span class="truncate text-xs font-medium">{subject.name}</span>
            <span class="num truncate text-[11px] text-fg-2">{allocated}′</span>
          </div>
        );
      })}
    </div>
  );
}
