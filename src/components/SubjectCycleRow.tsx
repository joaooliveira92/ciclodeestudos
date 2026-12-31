import { ArrowDown, ArrowUp, BarChart3, CircleAlert, ListChecks, MoreHorizontal, Play, Scale } from 'lucide-preact';
import { useContext, useState } from 'preact/hooks';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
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
import { MenuKeys } from './Keys';
import { SlidingNumber } from './SlidingNumber';
import { SubjectColors, SubjectMark } from './SubjectMark';
import { Tip } from './Tip';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    noTime: 'Sem tempo calculado ainda',
    weightOf: (name: string, value: string) => `Peso de ${name}: ${value}x`,
    weight: 'Peso',
    adjust: 'Ajustar ênfase',
    emphasisOf: (name: string) => `Ênfase de ${name}`,
    emphasisInCycle: (name: string) => `Ênfase de ${name} no ciclo`,
    valueInCycle: (name: string) => `Valor da ênfase de ${name} no ciclo`,
    timerBusy: 'Cronômetro em uso',
    startTimer: 'Iniciar cronômetro',
    seeQuestions: 'Ver questões',
    seeStats: 'Ver estatísticas',
    emphasis: 'Ênfase',
    up: 'Mover para cima',
    down: 'Mover para baixo',
    actionsOf: (name: string) => `Ações de ${name}`,
    actions: 'Ações',
    noTopics: 'Nenhum assunto cadastrado ainda.',
    studied: 'Assuntos estudados',
    of: 'de',
    correct: 'Acertos',
    target: 'Meta de acerto',
    lateTopics: 'Assuntos com atraso',
    outOfBand: (min: number, max: number) => `Fora da faixa de ${min}–${max} min`,
    record: 'Registrar questões',
    topic: 'assunto',
    topics: 'assuntos',
    questions: 'questões',
    late: 'com atraso',
    accuracy: 'Acerto nas questões',
  },
  {
    noTime: 'No time calculated yet',
    weightOf: (name: string, value: string) => `Weight of ${name}: ${value}x`,
    weight: 'Weight',
    adjust: 'Adjust emphasis',
    emphasisOf: (name: string) => `Emphasis of ${name}`,
    emphasisInCycle: (name: string) => `Emphasis of ${name} in the cycle`,
    valueInCycle: (name: string) => `Emphasis value of ${name} in the cycle`,
    timerBusy: 'Timer in use',
    startTimer: 'Start timer',
    seeQuestions: 'See questions',
    seeStats: 'See statistics',
    emphasis: 'Emphasis',
    up: 'Move up',
    down: 'Move down',
    actionsOf: (name: string) => `Actions for ${name}`,
    actions: 'Actions',
    noTopics: 'No topics registered yet.',
    studied: 'Topics studied',
    of: 'of',
    correct: 'Correct answers',
    target: 'Accuracy target',
    lateTopics: 'Topics behind',
    outOfBand: (min: number, max: number) => `Outside the ${min}–${max} min range`,
    record: 'Record questions',
    topic: 'topic',
    topics: 'topics',
    questions: 'questions',
    late: 'late',
    accuracy: 'Accuracy on questions',
  },
);

const FLOATING = 'floating border border-line-strong bg-panel shadow-lg';
const ITEM = 'cursor-pointer gap-2 px-2.5 py-1.5 text-[13px] pointer-coarse:min-h-11';
const EMPHASES = [0.5, 0.8, 1, 1.2, 1.5, 2];

interface Props {
  subject: Subject;
  /** Unrounded; null while the subject count is unknown. */
  allocated: number | null;
  config: Config;
  /** The subject's line of `bySubject`. */
  done: ReturnType<typeof bySubject>[number];
  onEmphasis: (emphasis: number) => void;
  /** Absent at the top and at the bottom of the cycle. */
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

/** "média × ênfase = tempo", which is how a subject's minutes come about. */
function sum(allocated: number | null, saved: number, emphasis: number) {
  if (allocated === null) return msg.noTime;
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
          aria-label={msg.weightOf(subject.name, formatEmphasis(subject.emphasis))}
        >
          {msg.weight} <SlidingNumber value={formatEmphasis(subject.emphasis)} />x
        </PopoverTrigger>
        <TooltipContent>{msg.adjust}</TooltipContent>
      </Tooltip>
      <PopoverContent align="start" className={`${FLOATING} p-3 text-xs`}>
        <PopoverTitle className="text-[13px]">{msg.emphasisOf(subject.name)}</PopoverTitle>
        <div class="flex items-center gap-3">
          <input
            type="range"
            class="range flex-1"
            min={EMPHASIS_MIN}
            max={EMPHASIS_MAX}
            step="0.1"
            aria-label={msg.emphasisInCycle(subject.name)}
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
            aria-label={msg.valueInCycle(subject.name)}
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

type MenuProps = Pick<Props, 'subject' | 'allocated' | 'config' | 'onEmphasis' | 'onMoveUp' | 'onMoveDown'>;

/**
 * What can be done with a subject, listed once for the button and the right click: both menus are
 * Base UI's `Menu` underneath, so the same items serve them.
 */
function MenuItems({ subject, allocated, config, onEmphasis, onMoveUp, onMoveDown }: MenuProps) {
  const session = useSession();
  const go = (hash: string) => () => {
    location.hash = hash;
  };
  const base = allocated === null ? null : allocated / subject.emphasis;

  return (
    <>
      <ContextMenuGroup>
        <ContextMenuLabel className="flex items-center gap-2 px-2.5 py-1.5">
          <SubjectMark id={subject.id} />
          <span class="min-w-0 flex-1 truncate text-fg">{subject.name}</span>
          {allocated !== null && <span class="num font-normal">{formatDecimal(Math.round(allocated))} min</span>}
        </ContextMenuLabel>
      </ContextMenuGroup>
      <ContextMenuSeparator />
      {/* One session at a time: the timer bar holds the one that is running. */}
      <ContextMenuItem className={ITEM} data-menu-cmd="menu-timer" disabled={session !== null} onClick={() => startSession(subject.id, null)}>
        <Play aria-hidden="true" />
        {session ? msg.timerBusy : msg.startTimer}
        <MenuKeys id="menu-timer" />
      </ContextMenuItem>
      <ContextMenuItem className={ITEM} data-menu-cmd="menu-questions" onClick={go(`questoes/${subject.id}`)}>
        <ListChecks aria-hidden="true" />
        {msg.seeQuestions}
        <MenuKeys id="menu-questions" />
      </ContextMenuItem>
      <ContextMenuItem className={ITEM} data-menu-cmd="menu-stats" onClick={go(`estatisticas/${subject.id}`)}>
        <BarChart3 aria-hidden="true" />
        {msg.seeStats}
        <MenuKeys id="menu-stats" />
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuSub>
        <ContextMenuSubTrigger className={ITEM} data-menu-cmd="menu-emphasis">
          <Scale aria-hidden="true" />
          {msg.emphasis}
          <span class="num ml-auto text-fg-3">{formatEmphasis(subject.emphasis)}x</span>
          <MenuKeys id="menu-emphasis" />
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className={`${FLOATING} w-48`}>
          <ContextMenuRadioGroup value={subject.emphasis} onValueChange={(value: number) => onEmphasis(value)}>
            {EMPHASES.map((value, i) => {
              // What the choice would give, before it is made.
              const minutes = base === null ? null : base * value;
              return (
                <ContextMenuRadioItem key={value} value={value} className={`${ITEM} pr-8!`} data-menu-cmd={`menu-emphasis-${i + 1}`} closeOnClick>
                  <span class="num">{formatEmphasis(value)}x</span>
                  {minutes !== null && (
                    <span class={`num ml-auto text-xs ${isOutOfBand(minutes, config) ? 'text-warn' : 'text-fg-3'}`}>
                      {formatDecimal(Math.round(minutes))} min
                    </span>
                  )}
                  <MenuKeys id={`menu-emphasis-${i + 1}`} />
                </ContextMenuRadioItem>
              );
            })}
          </ContextMenuRadioGroup>
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuItem className={ITEM} data-menu-cmd="row-move-up" disabled={!onMoveUp} onClick={onMoveUp}>
        <ArrowUp aria-hidden="true" />
        {msg.up}
        <MenuKeys id="row-move-up" />
      </ContextMenuItem>
      <ContextMenuItem className={ITEM} data-menu-cmd="row-move-down" disabled={!onMoveDown} onClick={onMoveDown}>
        <ArrowDown aria-hidden="true" />
        {msg.down}
        <MenuKeys id="row-move-down" />
      </ContextMenuItem>
    </>
  );
}

/** The same actions behind a visible button, for those who don't think to right click. */
function Actions(props: MenuProps) {
  return (
    <DropdownMenu>
      <Tooltip>
        <DropdownMenuTrigger
          render={<TooltipTrigger delay={300} />}
          className="btn relative z-10 -my-1.5 -mr-2 ml-auto w-8 border-transparent! px-0! data-[popup-open]:border-line-strong!"
          aria-label={msg.actionsOf(props.subject.name)}
        >
          <MoreHorizontal size={14} aria-hidden="true" />
        </DropdownMenuTrigger>
        <TooltipContent>{msg.actions}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className={`${FLOATING} w-56`}>
        <MenuItems {...props} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The subject's minutes against the ideal range, drawn while the row is pointed at. */
function Ruler({ minutes, config }: { minutes: number; config: Config }) {
  const scale = Math.max(config.ideal_max_minutes * 1.25, minutes);
  const at = (value: number) => `${(value / scale) * 100}%`;
  return (
    <span class="cycle-ruler" aria-hidden="true">
      <span class="cycle-ruler-band" style={{ left: at(config.ideal_min_minutes), right: `calc(100% - ${at(config.ideal_max_minutes)})` }} />
      <span class="cycle-ruler-fill" style={{ width: at(minutes) }} />
    </span>
  );
}

/** Where the pointer is on the row, for the light that follows it. Written straight to the element. */
function follow(e: PointerEvent) {
  const row = e.currentTarget as HTMLElement;
  const box = row.getBoundingClientRect();
  row.style.setProperty('--mx', `${e.clientX - box.left}px`);
  row.style.setProperty('--my', `${e.clientY - box.top}px`);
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
        <p class="mt-2 border-t border-line pt-2">{msg.noTopics}</p>
      ) : (
        <dl class="num mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-line pt-2">
          <dt>{msg.studied}</dt>
          <dd>
            {done.studied} {msg.of} {done.topics}
          </dd>
          <dt>{msg.correct}</dt>
          <dd>
            {formatDecimal(done.correct)} {msg.of} {formatDecimal(done.total)}
          </dd>
          <dt>{msg.target}</dt>
          <dd>{target}%</dd>
          <dt>{msg.lateTopics}</dt>
          <dd class={done.late > 0 ? 'text-danger' : ''}>{done.late}</dd>
        </dl>
      )}
    </HoverCardContent>
  );
}

function Row({ subject, allocated, config, done, onEmphasis, onMoveUp, onMoveDown }: Props) {
  const tone = useTone();
  const slot = useContext(SubjectColors).get(subject.id);
  const [preview, setPreview] = useState(false);
  const [menu, setMenu] = useState(false);
  const actions = { subject, allocated, config, onEmphasis, onMoveUp, onMoveDown };
  const rounded = allocated === null ? null : Math.round(allocated);
  const outOfBand = allocated !== null && isOutOfBand(allocated, config);
  const extra = rounded === null ? null : formatHoursMinutes(rounded);

  return (
    <ContextMenu
      onOpenChange={(next: boolean) => {
        // The preview would sit under the menu.
        setPreview(false);
        setMenu(next);
      }}
    >
      <ContextMenuTrigger
        render={<div />}
        data-row="cycle"
        tabIndex={-1}
        className="cycle-row relative rounded-md px-3 pt-2 pb-3 select-text pointer-coarse:select-none"
        style={{ '--subject': slot === undefined ? 'var(--fg-2)' : `var(--cat-${slot})` }}
        onPointerMove={follow}
      >
        <div class="flex min-h-5 items-center gap-2 text-xs text-fg-2">
          <SubjectMark id={subject.id} />
          <Emphasis subject={subject} allocated={allocated} onEmphasis={onEmphasis} />
          {outOfBand && (
            <span class="num rise-in inline-flex items-center gap-1 font-medium text-warn">
              <CircleAlert class="size-3.5 shrink-0" aria-hidden="true" />
              {msg.outOfBand(config.ideal_min_minutes, config.ideal_max_minutes)}
            </span>
          )}
          <Actions {...actions} />
        </div>
        <div class="mt-1 flex items-baseline gap-3">
          <span class="min-w-0 flex-1 break-words font-medium">
            <HoverCard open={preview && !menu} onOpenChange={setPreview}>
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
            <span>
              {msg.record} <span class="cycle-arrow">→</span>
            </span>
          ) : (
            <>
              <span class="num">
                <SlidingNumber value={done.topics} /> {done.topics === 1 ? msg.topic : msg.topics} · <SlidingNumber value={formatDecimal(done.total)} /> {msg.questions}
              </span>
              {done.late > 0 && <span class="text-danger"><SlidingNumber value={done.late} /> {msg.late}</span>}
              {done.accuracy !== null && (
                <Tip text={msg.accuracy}>
                  <span class={`num relative z-10 ml-auto ${tone(done.accuracy)}`}>
                    <SlidingNumber value={formatAccuracy(done.accuracy)} />
                  </span>
                </Tip>
              )}
            </>
          )}
        </div>
        {rounded !== null && <Ruler minutes={rounded} config={config} />}
      </ContextMenuTrigger>
      <ContextMenuContent className={`${FLOATING} w-56`}>
        <MenuItems {...actions} />
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** One subject of the cycle. The row opens its questions, a right click its actions; the controls on it sit above that link. */
export function SubjectCycleRow(props: Props) {
  const general = useContext(AccuracyTarget);
  return (
    <AccuracyTarget.Provider value={props.subject.accuracy_target ?? general}>
      <Row {...props} />
    </AccuracyTarget.Provider>
  );
}
