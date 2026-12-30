import type { Day } from '../db/types';
import { formatForInput } from '../domain/format';
import { commitHours } from '../domain/parse';
import { CommitInput } from './CommitInput';
import { PanelHeader } from './PanelHeader';

export function AvailabilityPanel({ days, onChange }: { days: Day[]; onChange: (dayIndex: number, hours: number) => void }) {
  return (
    <section class="panel" aria-labelledby="availability-title">
      <PanelHeader id="availability-title" eyebrow="Etapa 1" title="Disponibilidade semanal">
        <span class="text-xs text-fg-3">Horas líq.</span>
      </PanelHeader>
      <ul class="divide-y divide-line">
        {days.map((day) => (
          <li key={day.day_index} class="flex items-center justify-between gap-4 px-5 py-2.5">
            <label for={`day-${day.day_index}`}>{day.day_label}</label>
            <CommitInput
              id={`day-${day.day_index}`}
              class="field num w-24 text-right"
              inputMode="decimal"
              aria-label={`Horas líq. de ${day.day_label}`}
              value={formatForInput(day.net_hours)}
              onCommit={(raw) => {
                const hours = commitHours(raw);
                if (hours !== undefined) onChange(day.day_index, hours);
              }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
