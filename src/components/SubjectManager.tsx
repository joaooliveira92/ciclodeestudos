import { Calculator, Ellipsis, Info, MoonStar, Plus, Trash2, X } from 'lucide-preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import type { EmphasisChange, ProgressPatch, StudyModule, Subject, SubjectPatch, SubjectProgress } from '../db/types';
import { isActive, type CycleItem } from '../domain/calc';
import { isNameTaken } from '../domain/catalog';
import { formatDecimal, formatEmphasis, formatForInput } from '../domain/format';
import type { Offer } from '../domain/offer';
import type { Split } from '../domain/split';
import { activeCap, CORE_CAP, isQueued, planDay, planMode } from '../domain/plan';
import { daysBetween } from '../domain/questions';
import { commitLessons, commitPoints, commitWeight, EMPHASIS_MAX, EMPHASIS_MIN } from '../domain/parse';
import { suggestEmphases, totalPoints } from '../domain/relevance';
import { COLOR_SLOTS } from '../domain/subjectColor';
import { confirm } from '../state/confirm';
import { useToday } from '../state/useToday';
import { CommitInput } from './CommitInput';
import { CycleRing } from './CycleRing';
import { PlanOffer } from './PlanOffer';
import { StudySplit } from './StudySplit';
import { SubjectColors } from './SubjectMark';
import { SubjectSearch } from './SubjectSearch';
import { SlidingNumber } from './SlidingNumber';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import { STORAGE_ID } from '../i18n/storage';
import en from '../locales/en-US/components/SubjectManager';
import pt from '../locales/pt-BR/components/SubjectManager';

const msg = messages(en, pt);

/** Kept per device, like the theme. */
const HIDE_QUEUED = `${STORAGE_ID}.hide-queued`;

function loadShowQueued() {
  try {
    return localStorage.getItem(HIDE_QUEUED) === null;
  } catch {
    return true;
  }
}

function saveShowQueued(show: boolean) {
  try {
    if (show) localStorage.removeItem(HIDE_QUEUED);
    else localStorage.setItem(HIDE_QUEUED, '1');
  } catch {
    // Without storage it is remembered until the dialog closes.
  }
}

export interface ManagerActions {
  onAdd: (name: string, moduleId: number | null) => void;
  onUpdate: (id: number, patch: SubjectPatch) => void;
  onDelete: (id: number) => void;
  onAddModule: (name: string) => void;
  onRenameModule: (id: number, name: string) => void;
  onModuleColor: (id: number, color: number | null) => void;
  onDeleteModule: (id: number) => void;
  onSetEmphases: (changes: EmphasisChange[]) => void;
  onTargetChange: (target: number | null) => void;
  onSetPlan: (on: boolean) => void;
  onActivate: (id: number, override: boolean) => void;
  onQueue: (id: number) => void;
  onLessons: (id: number, patch: Pick<ProgressPatch, 'totalLessons' | 'currentLesson'>) => void;
}

interface Props extends ManagerActions {
  titleId: string;
  subjects: Subject[];
  modules: StudyModule[];
  target: number | null;
  /** Day 1 of the progressive plan; null without one. */
  planStart: string | null;
  examDate: string | null;
  offer: Offer | null;
  splits: Map<number, Split>;
  progress: SubjectProgress[];
  /** The cycle the subjects make, in the order of study. */
  items: CycleItem[];
  /** Subjects with recorded progress, which deleting would erase. */
  withProgress: Set<number>;
  onClose: () => void;
}

const ROW = 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2rem] items-center gap-x-2 gap-y-1 sm:grid-cols-[minmax(0,1fr)_5rem_5rem_2rem]';
/** A field that reads as text until it is pointed at or typed in. */
const QUIET = 'field min-w-0 border-transparent bg-transparent hover:border-line focus:bg-canvas';
const ICON = 'btn w-8 border-transparent px-0! text-fg-3';

const Caption = ({ children }: { children: string }) => <span class="shrink-0 text-xs text-fg-3 sm:hidden">{children}</span>;

type RowProps = Pick<Props, 'modules' | 'withProgress' | 'onUpdate' | 'onDelete'> & {
  subject: Subject;
  /** Saves the name, unless another subject has it. */
  onRename: (id: number, name: string) => void;
  /** Whether it waits in the plan's queue; null without a plan. */
  queued: boolean | null;
  onActivate: (subject: Subject) => void;
  onQueue: (id: number) => void;
  progress: SubjectProgress | undefined;
  onLessons: Props['onLessons'];
  split: Split | undefined;
};

interface ColorMenuProps {
  label: string;
  /** What was chosen, if anything. */
  value: number | null;
  /** The colour shown, which may be an automatic one. */
  slot: number | undefined;
  /** What choosing nothing is called. */
  none: string;
  onChange: (color: number | null) => void;
}

function ColorMenu({ label, value, slot, none, onChange }: ColorMenuProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<HTMLElement | undefined>(undefined);

  return (
    <DropdownMenu onOpenChange={(open: boolean) => open && setContainer(trigger.current?.closest('dialog') ?? undefined)}>
      <DropdownMenuTrigger ref={trigger} className={`${ICON} shrink-0 data-[popup-open]:border-line-strong`} aria-label={label} title={label}>
        <span
          class={`size-3 rounded-full ${slot === undefined ? 'border border-dashed border-fg-3' : ''}`}
          style={slot === undefined ? undefined : { background: `var(--cat-${slot})` }}
          data-subject-color={slot}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent container={container} align="start" className="w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{msg.color}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={String(value ?? '')} onValueChange={(next: string) => onChange(next === '' ? null : Number(next))}>
            <div class="grid grid-cols-4 gap-1 pb-1">
              {Array.from({ length: COLOR_SLOTS }, (_, i) => (
                <DropdownMenuRadioItem
                  key={i}
                  value={String(i + 1)}
                  closeOnClick
                  aria-label={msg.colors[i]}
                  title={msg.colors[i]}
                  // The tick, which comes first, sits over the swatch.
                  className="size-9 justify-center p-0! *:data-[slot=dropdown-menu-radio-item-indicator]:right-2.5 *:data-[slot=dropdown-menu-radio-item-indicator]:z-10 *:data-[slot=dropdown-menu-radio-item-indicator]:text-white!"
                >
                  <span class="absolute inset-1.5 rounded-full" style={{ background: `var(--cat-${i + 1})` }} />
                </DropdownMenuRadioItem>
              ))}
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuRadioItem value="" closeOnClick>
              {none}
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Moving and removing, the two things done rarely, share one menu per subject. */
type MenuProps = Pick<RowProps, 'subject' | 'modules' | 'withProgress' | 'onUpdate' | 'onDelete' | 'queued' | 'onQueue'>;

function RowMenu({ subject, modules, withProgress, onUpdate, onDelete, queued, onQueue }: MenuProps) {
  const name = subject.name.trim() || common.noNameLower;
  const trigger = useRef<HTMLButtonElement>(null);
  // Outside a modal <dialog> the menu would be covered and inert.
  const [container, setContainer] = useState<HTMLElement | undefined>(undefined);

  const remove = async () => {
    const yes =
      !withProgress.has(subject.id) ||
      (await confirm({ title: msg.removeQuestion, description: msg.removeWarning(name), confirmLabel: common.remove }));
    if (yes) onDelete(subject.id);
  };

  return (
    <DropdownMenu onOpenChange={(open: boolean) => open && setContainer(trigger.current?.closest('dialog') ?? undefined)}>
      <DropdownMenuTrigger ref={trigger} className={`${ICON} justify-self-end data-[popup-open]:border-line-strong data-[popup-open]:text-fg`} aria-label={msg.actionsOf(name)}>
        <Ellipsis size={16} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent container={container} align="end" className="w-52">
        {modules.length > 0 && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>{msg.moveTo}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={String(subject.module_id ?? '')}
                onValueChange={(value: string) => onUpdate(subject.id, { module_id: value === '' ? null : Number(value) })}
              >
                {modules.map((m) => (
                  <DropdownMenuRadioItem key={m.id} value={String(m.id)} closeOnClick>
                    <span class="min-w-0 truncate">{m.name || msg.unnamedModule}</span>
                  </DropdownMenuRadioItem>
                ))}
                <DropdownMenuRadioItem value="" closeOnClick>
                  {msg.noModule}
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        {queued === false && (
          <DropdownMenuItem onClick={() => onQueue(subject.id)}>
            <MoonStar aria-hidden="true" />
            {msg.toQueue}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem variant="destructive" onClick={remove}>
          <Trash2 aria-hidden="true" />
          {common.remove}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Where an emphasis falls on the scale from the lowest to the highest. */
const onScale = (emphasis: number) => `${((emphasis - EMPHASIS_MIN) / (EMPHASIS_MAX - EMPHASIS_MIN)) * 100}%`;

/** How points and weight turn into emphasis, with where each rated subject would land. */
function HelpCard({ suggestions }: { suggestions: EmphasisChange[] }) {
  const colors = useContext(SubjectColors);
  const trigger = useRef<HTMLButtonElement>(null);
  // As with the menus, outside a modal <dialog> the card would be covered.
  const [container, setContainer] = useState<HTMLElement | undefined>(undefined);

  return (
    <HoverCard onOpenChange={(open: boolean) => open && setContainer(trigger.current?.closest('dialog') ?? undefined)}>
      <HoverCardTrigger delay={150} render={<button ref={trigger} type="button" />} className={`${ICON} shrink-0 data-[popup-open]:text-fg`} aria-label={msg.help}>
        <Info size={16} aria-hidden="true" />
      </HoverCardTrigger>
      <HoverCardContent
        container={container}
        side="top"
        align="start"
        alignOffset={0}
        sideOffset={8}
        className="floating w-80 border border-line-strong bg-panel p-4 text-xs text-fg-2 shadow-lg"
      >
        <p class="text-[13px] font-medium text-fg">{msg.helpTitle}</p>
        <p class="num mt-2 rounded-md bg-surface px-3 py-2 text-center text-sm font-semibold text-fg">{msg.helpFormula}</p>
        <div class="mx-1.5 mt-4" aria-hidden="true">
          <div class="relative h-1.5 rounded-full bg-linear-to-r from-line to-fg-3">
            <span class="absolute -inset-y-1 w-px bg-fg" style={{ left: onScale(1) }} />
            {suggestions.map(({ id, emphasis }) => (
              <span
                key={id}
                data-mark
                class="absolute top-1/2 size-3 -translate-1/2 rounded-full ring-2 ring-panel"
                style={{ left: onScale(emphasis), background: colors.has(id) ? `var(--cat-${colors.get(id)})` : 'var(--fg-2)' }}
              />
            ))}
          </div>
          <div class="num relative mt-2 flex justify-between">
            <span>{formatEmphasis(EMPHASIS_MIN)}</span>
            <span class="absolute -translate-x-1/2 font-medium text-fg" style={{ left: onScale(1) }}>
              {formatEmphasis(1)} {msg.average}
            </span>
            <span>{formatEmphasis(EMPHASIS_MAX)}</span>
          </div>
        </div>
        <p class="mt-3 border-t border-line pt-2">{msg.helpWhen}</p>
      </HoverCardContent>
    </HoverCard>
  );
}

function Lessons({ name, progress, onLessons }: { name: string; progress: SubjectProgress | undefined; onLessons: (patch: Parameters<Props['onLessons']>[1]) => void }) {
  const field = (label: string, value: number | null, onCommit: (count: number | null) => void) => (
    <CommitInput
      class="field num h-8! w-16 bg-transparent text-right focus:bg-canvas"
      inputMode="numeric"
      placeholder="—"
      aria-label={label}
      value={value === null ? '' : String(value)}
      onCommit={(raw) => {
        const count = commitLessons(raw);
        if (count !== undefined) onCommit(count);
      }}
    />
  );
  return (
    <span class="col-span-full flex items-center gap-2 pl-12 text-xs text-fg-3">
      <span>{msg.lessons}</span>
      {field(msg.lessonsDoneOf(name), progress?.current_lesson || null, (count) => onLessons({ currentLesson: count ?? 0 }))}
      <span>{msg.of}</span>
      {field(msg.lessonsTotalOf(name), progress?.total_lessons ?? null, (totalLessons) => onLessons({ totalLessons }))}
    </span>
  );
}

function Row(props: RowProps) {
  const { subject, onUpdate, onRename } = props;
  const name = subject.name.trim() || common.noNameLower;
  const slot = useContext(SubjectColors).get(subject.id);
  const number = (label: string, aria: string, value: number | null, onCommit: (raw: string) => void) => (
    <span class="row-start-2 flex items-center gap-2 pl-3 sm:row-start-auto sm:pl-0">
      <Caption>{label}</Caption>
      <CommitInput
        class="field num w-full min-w-0 bg-transparent text-right focus:bg-canvas"
        inputMode="decimal"
        placeholder="—"
        aria-label={aria}
        value={value === null ? '' : formatForInput(value)}
        onCommit={onCommit}
      />
    </span>
  );

  return (
    <li class={`${ROW} px-2 py-1.5`} data-subject={name}>
      <span class="col-span-2 flex min-w-0 items-center gap-1 sm:col-span-1">
        {/* The subject's colour, which follows it to the cycle, the tables and the charts. */}
        <ColorMenu
          label={msg.colorOf(name)}
          value={subject.color}
          slot={slot}
          none={msg.automatic}
          onChange={(color) => onUpdate(subject.id, { color })}
        />
        <CommitInput
          class={`${QUIET} flex-1`}
          aria-label={msg.nameOf(name)}
          placeholder={msg.namePlaceholder}
          value={subject.name}
          onCommit={(next) => onRename(subject.id, next)}
        />
        {props.queued && (
          <>
            <span class="shrink-0 text-fg-3" role="img" aria-label={msg.queued} title={msg.queued}>
              <MoonStar size={16} aria-hidden="true" />
            </span>
            <button type="button" class="btn shrink-0" aria-label={msg.activateOf(name)} onClick={() => props.onActivate(subject)}>
              {msg.activate}
            </button>
          </>
        )}
      </span>
      {number(msg.points, msg.pointsOf(name), subject.points, (raw) => {
        const points = commitPoints(raw);
        if (points !== undefined) onUpdate(subject.id, { points });
      })}
      {number(msg.weight, msg.weightOf(name), subject.weight, (raw) => {
        const weight = commitWeight(raw);
        if (weight !== undefined) onUpdate(subject.id, { weight });
      })}
      {/* Beside the name on a phone, at the end of the line on anything wider. */}
      <span class="col-start-3 row-start-1 flex justify-end sm:col-start-4 sm:row-start-auto">
        <RowMenu {...props} />
      </span>
      {/* The plan reads how far the reading got, to know when the next subject is due. */}
      {props.queued === false && <Lessons name={name} progress={props.progress} onLessons={(patch) => props.onLessons(subject.id, patch)} />}
      {props.split && <StudySplit split={props.split} class="col-span-full pl-12 text-xs text-fg-3" />}
    </li>
  );
}

export function SubjectManager(props: Props) {
  const { titleId, subjects, modules, target, onClose } = props;
  const [view, setView] = useState<'list' | 'cycle'>('list');
  const [applied, setApplied] = useState<number | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const rename = (id: number, name: string) => {
    const isTaken = isNameTaken(subjects, name, id);
    setRefused(isTaken ? name : null);
    if (!isTaken) props.onUpdate(id, { name });
  };
  // A new module arrives with its name selected, ready to be replaced.
  const list = useRef<HTMLDivElement>(null);
  const awaited = useRef(false);
  useEffect(() => {
    if (!awaited.current) return;
    awaited.current = false;
    const inputs = list.current!.querySelectorAll<HTMLInputElement>('[data-module-name]');
    const input = inputs[inputs.length - 1];
    input?.focus();
    input?.select();
  }, [modules.length]);

  const taken = subjects.map((s) => s.name);
  const named = subjects.filter(isActive).length;
  const { planStart, examDate } = props;
  const today = useToday();
  const active = subjects.filter((s) => isActive(s) && !isQueued(s, planStart)).length;
  const cap = planStart === null ? null : activeCap(planStart, today);
  const [showQueued, setShowQueued] = useState(loadShowQueued);
  // One still unnamed is never hidden: it is waiting to be typed in.
  const waits = (s: Subject) => isActive(s) && isQueued(s, planStart);
  const queuedCount = subjects.filter(waits).length;

  const activateSubject = async (subject: Subject) => {
    const over = cap !== null && active >= cap;
    const yes =
      !over ||
      (await confirm({ title: msg.overCapQuestion, description: msg.overCapWarning(cap), confirmLabel: msg.activate, tone: 'default' }));
    if (yes) props.onActivate(subject.id, over);
  };

  const stopPlan = async () => {
    const yes = await confirm({ title: msg.stopQuestion, description: msg.stopWarning, confirmLabel: msg.stopPlan, tone: 'default' });
    if (yes) props.onSetPlan(false);
  };
  const points = totalPoints(subjects);
  const suggestions = suggestEmphases(subjects);

  const groups: (StudyModule | null)[] = [...modules];
  if (modules.length === 0 || subjects.some((s) => s.module_id === null)) groups.push(null);

  return (
    <>
      <header class="flex flex-wrap items-center gap-3 border-b border-line px-4 py-4 sm:px-6">
        <div>
          <h2 id={titleId} class="text-base font-semibold tracking-tight">
            {msg.title}
          </h2>
          <p class="mt-0.5 text-[13px] text-fg-2">
            <SlidingNumber value={named} /> {named === 1 ? msg.subject : msg.subjects}
            {modules.length > 0 && <SlidingNumber value={`, ${msg.modules(modules.length)}`} />}
            {points > 0 && <SlidingNumber value={msg.pointsTotal(formatDecimal(points))} />}
          </p>
        </div>
        <div class="order-last flex w-full gap-1 sm:order-none sm:ml-auto sm:w-auto" role="group" aria-label={msg.view}>
          {(['list', 'cycle'] as const).map((value) => (
            <button
              key={value}
              type="button"
              class={`btn ${view === value ? 'border-transparent! bg-surface text-fg!' : ''}`}
              aria-pressed={view === value}
              onClick={() => setView(value)}
            >
              {msg.views[value]}
            </button>
          ))}
        </div>
        <button type="button" class={`${ICON} ml-auto sm:ml-0`} onClick={onClose} aria-label={common.close} title={common.close}>
          <X size={16} aria-hidden="true" />
        </button>
      </header>

      <div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6" data-scroll>
        {view === 'cycle' && <CycleRing items={props.items} />}
        <div ref={list} class="mx-auto max-w-3xl space-y-4" hidden={view !== 'list'}>
          <section class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line px-3 py-2" aria-label={msg.plan}>
            <div class="min-w-0">
              <h3 class="font-medium">{msg.plan}</h3>
              <p class="text-xs text-fg-2">
                {planStart === null
                  ? msg.planOff(CORE_CAP)
                  : `${planMode(examDate, today) === 'post' ? msg.postEdital(daysBetween(today, examDate!)) : msg.preEdital} · ${msg.planStatus(planDay(planStart, today), active, cap!)}`}
              </p>
            </div>
            <button type="button" class="btn" onClick={planStart === null ? () => props.onSetPlan(true) : stopPlan}>
              {planStart === null ? msg.startPlan : msg.stopPlan}
            </button>
            {queuedCount > 0 && (
              <label class="flex w-full items-center gap-2 text-xs text-fg-2">
                <Checkbox
                  checked={showQueued}
                  onCheckedChange={(checked) => {
                    setShowQueued(checked === true);
                    saveShowQueued(checked === true);
                  }}
                />
                {msg.showQueued(queuedCount)}
              </label>
            )}
            {props.offer && (
              <div class="w-full border-t border-line pt-2">
                <PlanOffer offer={props.offer} onActivate={(id) => props.onActivate(id, false)} />
              </div>
            )}
          </section>
          {subjects.length > 0 && (
            <div class={`hidden! px-[calc(0.5rem+1px)] text-xs text-fg-3 sm:grid! ${ROW}`} aria-hidden="true">
              <span class="pl-12">{common.subject}</span>
              <span class="pr-3 text-right">{msg.points}</span>
              <span class="pr-3 text-right">{msg.weight}</span>
            </div>
          )}
          {groups.map((module) => {
            const id = module?.id ?? null;
            const members = subjects.filter((s) => s.module_id === id);
            const title = module ? module.name || msg.unnamedModule : msg.noModule;
            const subtotal = totalPoints(members);
            const shown = showQueued ? members : members.filter((s) => !waits(s));
            return (
              <section key={id ?? 'none'} class="rounded-lg border border-line" aria-label={modules.length > 0 ? title : common.subject}>
                {/* Without modules there is nothing to tell apart, so the list has no heading. */}
                {modules.length > 0 && (
                  <header class="flex items-center gap-1 rounded-t-lg border-b border-line bg-surface px-2 py-1.5">
                    {module && (
                      <ColorMenu
                        label={msg.colorOf(title)}
                        value={module.color}
                        slot={module.color ?? undefined}
                        none={msg.noColor}
                        onChange={(color) => props.onModuleColor(module.id, color)}
                      />
                    )}
                    {module ? (
                      <CommitInput
                        class={`${QUIET} flex-1 font-medium`}
                        data-module-name
                        aria-label={msg.moduleName(title)}
                        placeholder={msg.moduleNamePlaceholder}
                        value={module.name}
                        onCommit={(name) => props.onRenameModule(module.id, name)}
                      />
                    ) : (
                      <h3 class="flex h-9 flex-1 items-center px-3 font-medium text-fg-2">{title}</h3>
                    )}
                    {subtotal > 0 && (
                      <span class="num text-xs whitespace-nowrap text-fg-2">
                        <SlidingNumber value={formatDecimal(subtotal)} /> {msg.pointsUnit}
                      </span>
                    )}
                    {module && (
                      <button
                        type="button"
                        class={`${ICON} enabled:hover:text-danger`}
                        aria-label={msg.removeModule(title)}
                        title={msg.removeModule(title)}
                        onClick={async () => {
                          const yes =
                            members.length === 0 ||
                            (await confirm({
                              title: msg.removeModuleQuestion,
                              description: msg.removeModuleWarning(title),
                              confirmLabel: common.remove,
                            }));
                          if (yes) props.onDeleteModule(module.id);
                        }}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </header>
                )}
                {shown.length > 0 && (
                  <ul class="divide-y divide-line border-b border-line">
                    {shown.map((s) => (
                      <Row
                        key={s.id}
                        subject={s}
                        {...props}
                        onRename={rename}
                        queued={planStart === null || !isActive(s) ? null : isQueued(s, planStart)}
                        onActivate={activateSubject}
                        progress={props.progress.find((p) => p.subject_id === s.id)}
                        split={props.splits.get(s.id)}
                      />
                    ))}
                  </ul>
                )}
                <div class="p-2">
                  <SubjectSearch
                    quiet
                    taken={taken}
                    label={modules.length > 0 ? msg.addIn(title) : msg.addSubject}
                    placeholder={msg.addSubject}
                    onPick={(name) => {
                      // Under a plan a new subject is queued, and must not seem to vanish. The saved choice stands.
                      setShowQueued(true);
                      props.onAdd(name, id);
                    }}
                  />
                </div>
              </section>
            );
          })}
          <button
            type="button"
            class="btn h-10! w-full border-dashed border-line-strong"
            onClick={() => {
              awaited.current = true;
              props.onAddModule(msg.module(modules.length + 1));
            }}
          >
            <Plus size={14} aria-hidden="true" />
            {msg.newModule}
          </button>
        </div>
      </div>

      <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-6" hidden={view !== 'list'}>
        <div class="flex min-w-0 items-center gap-2">
          <HelpCard suggestions={suggestions} />
          <p class={`max-w-md text-xs ${refused !== null ? 'text-danger' : 'text-fg-2'}`} role="status">
            {refused !== null ? msg.notRenamed(refused.trim()) : applied !== null ? msg.updated(applied) : null}
            {refused === null && applied !== null && target !== null && named !== target && (
              <button type="button" class="ml-2 text-fg underline" onClick={() => props.onTargetChange(named)}>
                {msg.useCount(named)}
              </button>
            )}
          </p>
        </div>
        <button
          type="button"
          class="btn"
          title={msg.calculateTip}
          aria-label={msg.calculateTip}
          onClick={async () => {
            const count = suggestions.length;
            const yes =
              count === 0 ||
              (await confirm({
                title: msg.calculateQuestion,
                description: msg.calculateWarning(count),
                confirmLabel: common.replace,
                tone: 'default',
              }));
            if (!yes) return;
            if (count) props.onSetEmphases(suggestions);
            setApplied(count);
            setRefused(null);
          }}
        >
          <Calculator size={14} aria-hidden="true" />
          {msg.calculate}
        </button>
      </footer>
    </>
  );
}
