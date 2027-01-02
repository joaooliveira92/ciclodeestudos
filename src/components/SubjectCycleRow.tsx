import { ArrowDown, ArrowUp, BarChart3, ListChecks, MoreHorizontal, Play, Scale } from 'lucide-preact';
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
import { anchoredMinutes, isTooShort } from '../domain/calc';
import { formatDecimal, formatEmphasis, formatHoursMinutes, unit } from '../domain/format';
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
import type { SprintSignal } from '../domain/sprint';
import en from '../locales/en-US/components/SubjectCycleRow';
import pt from '../locales/pt-BR/components/SubjectCycleRow';

const msg = messages(en, pt);

const FLOATING = 'floating border border-line-strong bg-panel shadow-lg';
const ITEM = 'cursor-pointer gap-2 px-2.5 py-1.5 text-[13px] pointer-coarse:min-h-11';
const EMPHASES = [0.5, 0.8, 1, 1.2, 1.5, 2];

interface Props {
  subject: Subject;
  /** Whole minutes; null while the subject count is unknown. */
  allocated: number | null;
  /** Only in the post-notice phase, which paces no reviews. */
  signal?: SprintSignal;
  /** The cycle's unrounded average, before emphasis. */
  base: number | null;
  config: Config;
  /** The subject's line of `bySubject`. */
  done: ReturnType<typeof bySubject>[number];
  onEmphasis: (emphasis: number) => void;
  /** Absent at the top and at the bottom of the cycle. */
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  /** A row of the cycle is being dragged. */
  dragging: boolean;
}

const estimate = (config: Config, base: number, emphasis: number) =>
  config.scheduling_mode === 'anchored' ? anchoredMinutes(base, emphasis) : Math.round(base * emphasis);

/** "average × emphasis = time", which is how a subject's minutes come about. */
function sum(config: Config, base: number | null, allocated: number | null, saved: number, emphasis: number, sprint: boolean) {
  if (base === null || allocated === null) return msg.noTime;
  if (config.scheduling_mode === 'fixed' || sprint) return `${formatDecimal(allocated)} ${unit.minute}`;
  // The saved emphasis has its share already; another one is only an estimate.
  const minutes = emphasis === saved ? allocated : estimate(config, base, emphasis);
  return `${formatDecimal(base)} ${unit.minute} × ${formatEmphasis(emphasis)} = ${formatDecimal(minutes)} ${unit.minute}`;
}

/** The weight, typed or dragged without leaving the cycle. */
function Emphasis({ subject, allocated, signal, base, config, onEmphasis }: Pick<Props, 'subject' | 'allocated' | 'signal' | 'base' | 'config' | 'onEmphasis'>) {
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
        <p class="num text-fg-2">{sum(config, base, allocated, subject.emphasis, emphasis, !!signal)}</p>
      </PopoverContent>
    </Popover>
  );
}

type MenuProps = Pick<Props, 'subject' | 'allocated' | 'signal' | 'base' | 'config' | 'onEmphasis' | 'onMoveUp' | 'onMoveDown'>;

/**
 * What can be done with a subject, listed once for the button and the right click: both menus are
 * Base UI's `Menu` underneath, so the same items serve them.
 */
function MenuItems({ subject, allocated, signal, base, config, onEmphasis, onMoveUp, onMoveDown }: MenuProps) {
  const session = useSession();
  const go = (hash: string) => () => {
    location.hash = hash;
  };

  return (
    <>
      <ContextMenuGroup>
        <ContextMenuLabel className="flex items-center gap-2 px-2.5 py-1.5">
          <SubjectMark id={subject.id} />
          <span class="min-w-0 flex-1 truncate text-fg">{subject.name}</span>
          {allocated !== null && <span class="num font-normal">{formatDecimal(allocated)} {unit.minute}</span>}
        </ContextMenuLabel>
      </ContextMenuGroup>
      <ContextMenuSeparator />
      {/* One session at a time: the timer bar holds the one that is running. */}
      <ContextMenuItem className={ITEM} data-menu-cmd="menu-timer" disabled={session !== null} onClick={() => startSession(subject.id, null)}>
        <Play aria-hidden="true" />
        {session ? msg.timerBusy : msg.startTimer}
        <MenuKeys id="menu-timer" />
      </ContextMenuItem>
      <ContextMenuItem className={ITEM} data-menu-cmd="menu-questions" onClick={go(`questions/${subject.id}`)}>
        <ListChecks aria-hidden="true" />
        {msg.seeQuestions}
        <MenuKeys id="menu-questions" />
      </ContextMenuItem>
      <ContextMenuItem className={ITEM} data-menu-cmd="menu-stats" onClick={go(`statistics/${subject.id}`)}>
        <BarChart3 aria-hidden="true" />
        {msg.seeStats}
        <MenuKeys id="menu-stats" />
      </ContextMenuItem>
      <ContextMenuSeparator />
      {config.scheduling_mode !== 'fixed' && (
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
                const minutes = base === null || signal ? null : estimate(config, base, value);
                return (
                  <ContextMenuRadioItem key={value} value={value} className={`${ITEM} pr-8!`} data-menu-cmd={`menu-emphasis-${i + 1}`} closeOnClick>
                    <span class="num">{formatEmphasis(value)}x</span>
                    {minutes !== null && (
                      <span class={`num ml-auto text-xs ${config.scheduling_mode === 'proportional' && isTooShort(minutes, config) ? 'text-warn' : 'text-fg-3'}`}>
                        {formatDecimal(minutes)} {unit.minute}
                      </span>
                    )}
                    <MenuKeys id={`menu-emphasis-${i + 1}`} />
                  </ContextMenuRadioItem>
                );
              })}
            </ContextMenuRadioGroup>
          </ContextMenuSubContent>
        </ContextMenuSub>
      )}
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
          className="btn relative z-10 -my-1.5 -mr-2 w-8 shrink-0 self-center border-transparent! px-0! data-[popup-open]:border-line-strong!"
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
function Preview({ subject, allocated, signal, base, config, done }: Pick<Props, 'subject' | 'allocated' | 'signal' | 'base' | 'config' | 'done'>) {
  const target = useContext(AccuracyTarget);
  const time = allocated === null ? null : formatHoursMinutes(allocated);
  return (
    <HoverCardContent side="left" align="start" alignOffset={0} sideOffset={24} className={`${FLOATING} w-72 p-3 text-xs text-fg-2`}>
      <p class="text-[13px] font-medium break-words text-fg">{subject.name}</p>
      <p class="num mt-0.5">
        {sum(config, base, allocated, subject.emphasis, subject.emphasis, !!signal)}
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
          {!signal && (
            <>
              <dt>{msg.lateTopics}</dt>
              <dd class={done.late > 0 ? 'text-danger' : ''}>{done.late}</dd>
            </>
          )}
        </dl>
      )}
    </HoverCardContent>
  );
}

function Row({ subject, allocated, signal, base, config, done, onEmphasis, onMoveUp, onMoveDown, dragging }: Props) {
  const tone = useTone();
  const slot = useContext(SubjectColors).get(subject.id);
  const [preview, setPreview] = useState(false);
  const [menu, setMenu] = useState(false);
  const actions = { subject, allocated, signal, base, config, onEmphasis, onMoveUp, onMoveDown };
  const tagged = !!signal && (signal.maintenance || signal.uncovered > 0 || signal.weak.length > 0);
  const extra = allocated === null ? null : formatHoursMinutes(allocated);
  const recorded = done.topics > 0 || done.total > 0;
  // A fixed block ignores emphasis, so a changed one is not shown.
  const emphasised = config.scheduling_mode !== 'fixed' && subject.emphasis !== 1;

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
        data-row="subject"
        data-id={subject.id}
        tabIndex={-1}
        className="cycle-row relative rounded-md px-3 pt-2 pb-3 select-text pointer-coarse:select-none"
        style={{ '--subject': slot === undefined ? 'var(--fg-2)' : `var(--cat-${slot})` }}
        onPointerMove={follow}
        // The preview would cover the rows a dragged one is headed for.
        onDragStart={() => setPreview(false)}
      >
        <div class="flex items-baseline gap-2">
          <SubjectMark id={subject.id} />
          <span class="min-w-0 flex-1 break-words font-medium">
            <HoverCard open={preview && !menu} onOpenChange={(next: boolean) => setPreview(next && !dragging)}>
              {/* Stretched over the whole row, which is what is pointed at and clicked. */}
              <HoverCardTrigger
                delay={600}
                data-primary
                // Dragging the link would carry its address; undraggable, it hands the drag to the row.
                draggable={false}
                href={`#questions/${subject.id}`}
                className="outline-none! after:absolute after:inset-0 after:rounded-md after:ring-focus after:ring-inset focus-visible:after:ring-2"
              >
                {subject.name}
              </HoverCardTrigger>
              <Preview subject={subject} allocated={allocated} signal={signal} base={base} config={config} done={done} />
            </HoverCard>
          </span>
          <span class="num shrink-0 text-right">
            {extra && <span class="mr-2 text-xs text-fg-3"><SlidingNumber value={extra} /></span>}
            {allocated === null ? <span class="text-fg-3">—</span> : <SlidingNumber value={`${formatDecimal(allocated)} ${unit.minute}`} />}
          </span>
          <Actions {...actions} />
        </div>
        {(emphasised || recorded || tagged) && (
          <div class="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-fg-2">
            {emphasised && <Emphasis subject={subject} allocated={allocated} signal={signal} base={base} config={config} onEmphasis={onEmphasis} />}
            {signal?.maintenance && <span class="rounded-full border border-line-strong px-1.5 text-[11px]">{msg.maintenance}</span>}
            {!!signal?.uncovered && <span class="num">{msg.uncovered(signal.uncovered)}</span>}
            {!!signal?.weak.length && <span class="num text-caution">{msg.weak(signal.weak.length)}</span>}
            {recorded && (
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
        )}
        {allocated !== null && config.scheduling_mode === 'proportional' && <Ruler minutes={allocated} config={config} />}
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
