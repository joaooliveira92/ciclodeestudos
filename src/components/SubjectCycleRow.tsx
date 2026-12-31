import { BarChart3, CircleAlert, ListChecks, MoreHorizontal, Play } from 'lucide-preact';
import { useContext, useState } from 'preact/hooks';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { Config, Subject } from '../db/types';
import { isOutOfBand } from '../domain/calc';
import { formatDecimal, formatEmphasis, formatHoursMinutes } from '../domain/format';
import { commitEmphasis, EMPHASIS_MAX, EMPHASIS_MIN } from '../domain/parse';
import { formatAccuracy } from '../domain/questions';
import type { bySubject } from '../domain/stats';
import { AccuracyTarget, useTone } from '../state/target';
import { startSession, useSession } from '../state/timer';
import { CommitInput } from './CommitInput';
import { SlidingNumber } from './SlidingNumber';
import { SubjectMark } from './SubjectMark';
import { Tip } from './Tip';

const FLOATING = 'floating border border-line-strong bg-panel shadow-lg';
const ITEM = 'cursor-pointer gap-2 px-2.5 py-1.5 text-[13px] pointer-coarse:min-h-11';

interface Props {
  subject: Subject;
  /** Unrounded; null while the subject count is unknown. */
  allocated: number | null;
  config: Config;
  /** The subject's line of `bySubject`. */
  done: ReturnType<typeof bySubject>[number];
  onEmphasis: (emphasis: number) => void;
}

/** "média × ênfase = tempo", which is how a subject's minutes come about. */
function sum(allocated: number | null, saved: number, emphasis: number) {
  if (allocated === null) return 'Sem tempo calculado ainda';
  const base = allocated / saved;
  return `${formatDecimal(base)} min × ${formatEmphasis(emphasis)} = ${formatDecimal(Math.round(base * emphasis))} min`;
}

/** The weight, typed or dragged without leaving the cycle. */
function Emphasis({ subject, allocated, onEmphasis }: Pick<Props, 'subject' | 'allocated' | 'onEmphasis'>) {
  const [open, setOpen] = useState(false);
  const [dragged, setDragged] = useState<number | null>(null);
  const emphasis = dragged ?? subject.emphasis;

  return (
    <Popover
      open={open}
      onOpenChange={(next: boolean) => {
        // Commits a number being typed before the field goes away.
        if (!next) (document.activeElement as HTMLElement | null)?.blur();
        setOpen(next);
      }}
    >
      <Tooltip disabled={open}>
        <PopoverTrigger
          render={<TooltipTrigger delay={300} />}
          className="num relative z-10 -mx-1.5 whitespace-nowrap rounded-md border border-transparent px-1.5 hover:border-line-strong data-[popup-open]:border-line-strong pointer-coarse:min-h-11"
          aria-label={`Peso de ${subject.name}: ${formatEmphasis(subject.emphasis)}x`}
        >
          Peso <SlidingNumber value={formatEmphasis(subject.emphasis)} />x
        </PopoverTrigger>
        <TooltipContent>Ajustar ênfase</TooltipContent>
      </Tooltip>
      <PopoverContent align="start" className={`${FLOATING} p-3 text-xs`}>
        <PopoverTitle className="text-[13px]">Ênfase de {subject.name}</PopoverTitle>
        <div class="flex items-center gap-3">
          <input
            type="range"
            class="range flex-1"
            min={EMPHASIS_MIN}
            max={EMPHASIS_MAX}
            step="0.1"
            aria-label={`Ênfase de ${subject.name} no ciclo`}
            value={emphasis}
            onInput={(e) => setDragged(Number(e.currentTarget.value))}
            onChange={(e) => {
              setDragged(null);
              onEmphasis(Number(e.currentTarget.value));
            }}
          />
          <CommitInput
            class="field num w-16 text-right"
            inputMode="decimal"
            aria-label={`Valor da ênfase de ${subject.name} no ciclo`}
            value={formatEmphasis(emphasis)}
            onCommit={(raw) => {
              const value = commitEmphasis(raw);
              if (value !== undefined) onEmphasis(value);
            }}
          />
        </div>
        <p class="num text-fg-2">{sum(allocated, subject.emphasis, emphasis)}</p>
      </PopoverContent>
    </Popover>
  );
}

function Actions({ subject }: { subject: Subject }) {
  const session = useSession();
  const go = (hash: string) => () => {
    location.hash = hash;
  };
  const label = `Ações de ${subject.name}`;

  return (
    <DropdownMenu>
      <Tooltip>
        <DropdownMenuTrigger
          render={<TooltipTrigger delay={300} />}
          className="btn relative z-10 -my-1.5 -mr-2 ml-auto w-8 border-transparent! px-0! data-[popup-open]:border-line-strong!"
          aria-label={label}
        >
          <MoreHorizontal size={14} aria-hidden="true" />
        </DropdownMenuTrigger>
        <TooltipContent>Ações</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className={`${FLOATING} w-52`}>
        <DropdownMenuItem className={ITEM} onClick={go(`questoes/${subject.id}`)}>
          <ListChecks aria-hidden="true" />
          Ver questões
        </DropdownMenuItem>
        <DropdownMenuItem className={ITEM} onClick={go(`estatisticas/${subject.id}`)}>
          <BarChart3 aria-hidden="true" />
          Ver estatísticas
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {/* One session at a time: the timer bar holds the one that is running. */}
        <DropdownMenuItem className={ITEM} disabled={session !== null} onClick={() => startSession(subject.id, null)}>
          <Play aria-hidden="true" />
          {session ? 'Cronômetro em uso' : 'Iniciar cronômetro'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** What the row leaves out, to read and nothing else. */
function Preview({ subject, allocated, done }: Pick<Props, 'subject' | 'allocated' | 'done'>) {
  const target = useContext(AccuracyTarget);
  const time = allocated === null ? null : formatHoursMinutes(Math.round(allocated));
  return (
    <HoverCardContent side="left" align="start" alignOffset={0} sideOffset={24} className={`${FLOATING} w-72 p-3 text-xs text-fg-2`}>
      <p class="text-[13px] font-medium break-words text-fg">{subject.name}</p>
      <p class="num mt-0.5">
        {sum(allocated, subject.emphasis, subject.emphasis)}
        {time && ` (${time})`}
      </p>
      {done.topics === 0 && done.total === 0 ? (
        <p class="mt-2 border-t border-line pt-2">Nenhum assunto cadastrado ainda.</p>
      ) : (
        <dl class="num mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-line pt-2">
          <dt>Assuntos estudados</dt>
          <dd>
            {done.studied} de {done.topics}
          </dd>
          <dt>Acertos</dt>
          <dd>
            {formatDecimal(done.correct)} de {formatDecimal(done.total)}
          </dd>
          <dt>Meta de acerto</dt>
          <dd>{target}%</dd>
          <dt>Assuntos com atraso</dt>
          <dd class={done.late > 0 ? 'text-danger' : ''}>{done.late}</dd>
        </dl>
      )}
    </HoverCardContent>
  );
}

/** One subject of the cycle. The row opens its questions; the controls on it sit above that link. */
export function SubjectCycleRow({ subject, allocated, config, done, onEmphasis }: Props) {
  const tone = useTone();
  const rounded = allocated === null ? null : Math.round(allocated);
  const outOfBand = allocated !== null && isOutOfBand(allocated, config);
  const extra = rounded === null ? null : formatHoursMinutes(rounded);

  return (
    <div data-row="cycle" tabIndex={-1} class="relative rounded-md px-3 py-2 transition-colors hover:bg-surface">
      <div class="flex min-h-5 items-center gap-2 text-xs text-fg-2">
        <SubjectMark id={subject.id} />
        <Emphasis subject={subject} allocated={allocated} onEmphasis={onEmphasis} />
        {outOfBand && (
          <span class="num rise-in inline-flex items-center gap-1 font-medium text-warn">
            <CircleAlert class="size-3.5 shrink-0" aria-hidden="true" />
            Fora da faixa de {config.ideal_min_minutes}–{config.ideal_max_minutes} min
          </span>
        )}
        <Actions subject={subject} />
      </div>
      <div class="mt-1 flex items-baseline gap-3">
        <span class="min-w-0 flex-1 break-words font-medium">
          <HoverCard>
            {/* Stretched over the whole row, which is what is pointed at and clicked. */}
            <HoverCardTrigger
              delay={600}
              data-primary
              href={`#questoes/${subject.id}`}
              className="outline-none! after:absolute after:inset-0 after:rounded-md after:ring-focus after:ring-inset focus-visible:after:ring-2"
            >
              {subject.name}
            </HoverCardTrigger>
            <Preview subject={subject} allocated={allocated} done={done} />
          </HoverCard>
        </span>
        <span class="num shrink-0 text-right">
          {extra && <span class="mr-2 text-xs text-fg-3"><SlidingNumber value={extra} /></span>}
          {rounded === null ? <span class="text-fg-3">—</span> : <SlidingNumber value={`${formatDecimal(rounded)} min`} />}
        </span>
      </div>
      <div class="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-fg-2">
        {done.topics === 0 && done.total === 0 ? (
          'Registrar questões →'
        ) : (
          <>
            <span class="num">
              <SlidingNumber value={done.topics} /> {done.topics === 1 ? 'assunto' : 'assuntos'} · <SlidingNumber value={formatDecimal(done.total)} /> questões
            </span>
            {done.late > 0 && <span class="text-danger"><SlidingNumber value={done.late} /> com atraso</span>}
            {done.accuracy !== null && (
              <Tip text="Acerto nas questões">
                <span class={`num relative z-10 ml-auto ${tone(done.accuracy)}`}>
                  <SlidingNumber value={formatAccuracy(done.accuracy)} />
                </span>
              </Tip>
            )}
          </>
        )}
      </div>
    </div>
  );
}
