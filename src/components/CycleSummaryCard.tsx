import type { Config } from '../db/types';
import { isOutOfBand } from '../domain/calc';
import { formatDecimal } from '../domain/format';
import { commitSubjectCount } from '../domain/parse';
import { CommitInput } from './CommitInput';
import { PanelHeader } from './PanelHeader';
import { SlidingNumber } from './SlidingNumber';

interface Props {
  config: Config;
  weekly: number;
  hours: number;
  minutes: number;
  base: number | null;
  /** Subjects registered, which stand in for the number until one is typed. */
  registered: number;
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

export function CycleSummaryCard({ config, weekly, hours, minutes, base, registered, onTargetChange }: Props) {
  return (
    <section class="panel" aria-labelledby="cycle-title">
      <PanelHeader id="cycle-title" eyebrow="Etapas 2 e 3" title="Duração do Ciclo" />
      <dl class="grid divide-y divide-line border-b border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <Metric label="Horas de estudo por semana" value={weekly} unit={['hora', 'horas']} />
        <Metric
          label="Duração total do Ciclo"
          value={hours}
          unit={['hora', 'horas']}
          hint={`divisor ${formatDecimal(config.cycle_divisor)} fixo`}
        />
        <Metric label="Duração total em min" value={minutes} unit={['minuto', 'minutos']} />
      </dl>
      <div class="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
        <div>
          <label for="target-count">Qtde de disciplinas do Ciclo</label>
          {config.target_subject_count === null && registered > 0 && (
            <p class="text-[11px] text-fg-3">Acompanhando as disciplinas cadastradas</p>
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
          <p class="text-xs text-fg-2">Tempo médio para cada disciplina</p>
          {base === null ? (
            <p class="mt-2 text-fg-3">Cadastre as disciplinas ou informe a quantidade</p>
          ) : (
            <p class="num mt-2">
              <span class="text-2xl font-medium"><SlidingNumber value={formatDecimal(base)} /></span> <span class="text-xs text-fg-3">min</span>
            </p>
          )}
        </div>
        <span class="num inline-flex items-center gap-2 rounded-full border border-line px-2.5 py-1 text-[11px] text-fg-2">
          {base !== null && (
            <span class={`size-1.5 rounded-full ${isOutOfBand(base, config) ? 'bg-warn' : 'bg-ok'}`} aria-hidden="true" />
          )}
          Faixa ideal: {config.ideal_min_minutes}–{config.ideal_max_minutes} min/ciclo
        </span>
      </div>
    </section>
  );
}
