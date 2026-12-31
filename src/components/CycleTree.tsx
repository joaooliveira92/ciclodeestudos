import { ContextMenu } from '@base-ui/react/context-menu';
import { Menu } from '@base-ui/react/menu';
import { Popover } from '@base-ui/react/popover';
import { PreviewCard } from '@base-ui/react/preview-card';
import { ArrowUpToLine, BarChart3, ChevronLeft, ChevronRight, Equal, ListChecks, Minus, MoreHorizontal, Plus, Scale, Trash2 } from 'lucide-preact';
import type { VNode } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import type { StudyModule, Subject, SubjectPatch } from '../db/types';
import { MenuKeys } from './Keys';
import { isActive } from '../domain/calc';
import { angleOf, arcPath, branchPath, CYCLE_MAX, CYCLE_MIN, indexAt, pointAt, slices } from '../domain/circle';
import { formatDecimal, formatEmphasis } from '../domain/format';
import { commitEmphasis, EMPHASIS_MAX, EMPHASIS_MIN } from '../domain/parse';
import { confirm } from '../state/confirm';
import { CommitInput } from './CommitInput';
import { SubjectColors } from './SubjectMark';
import { Tip } from './Tip';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    unnamedSubject: (n: number) => `disciplina ${n}`,
    removeQuestion: 'Remover disciplina?',
    removeWarning: (name: string) => `O avanço registrado em “${name}” será apagado.`,
    emphasisValue: (value: string) => `ênfase ${value}`,
    studyCycle: 'Ciclo de estudos',
    subject: 'disciplina',
    subjects: 'disciplinas',
    addSubject: 'Adicionar disciplina',
    addToCycle: 'Adicionar disciplina ao ciclo',
    node: (name: string, at: number, count: number, emphasis: string) => `${name}, posição ${at} de ${count}, ênfase ${emphasis}`,
    noModule: 'Sem módulo',
    order: 'Ordem',
    ordinal: (at: number, count: number) => `${at}º de ${count}`,
    slice: 'Fatia do ciclo',
    emphasis: 'Ênfase',
    points: 'Pontos',
    ofCycle: 'do ciclo',
    moreActions: 'Mais ações',
    actionsOf: (name: string) => `Ações de ${name}`,
    adjust: 'Ajustar ênfase',
    seeQuestions: 'Ver questões',
    seeStats: 'Ver estatísticas',
    before: 'Estudar antes',
    after: 'Estudar depois',
    first: 'Começar o ciclo por ela',
    normal: 'Ênfase normal (1,0)',
    emphasisHeading: 'ÊNFASE',
    emphasisOf: (name: string) => `Ênfase de ${name}`,
    less: 'Menos ênfase',
    lessIn: (name: string) => `Menos ênfase em ${name}`,
    valueOf: (name: string) => `Valor da ênfase de ${name}`,
    more: 'Mais ênfase',
    moreIn: (name: string) => `Mais ênfase em ${name}`,
    legend: 'Legenda do ciclo',
    tooFew: (min: number) => `Um ciclo pede ao menos ${min} disciplinas.`,
    tooMany: (max: number) => `Com mais de ${max} disciplinas o círculo fica apertado e cada uma demora a voltar.`,
    howTo: 'Siga no sentido horário. Clique numa disciplina para ajustá-la, clique com o botão direito para ver as ações e arraste para mudar a ordem.',
  },
  {
    unnamedSubject: (n: number) => `subject ${n}`,
    removeQuestion: 'Remove subject?',
    removeWarning: (name: string) => `The progress recorded in “${name}” will be erased.`,
    emphasisValue: (value: string) => `emphasis ${value}`,
    studyCycle: 'Study cycle',
    subject: 'subject',
    subjects: 'subjects',
    addSubject: 'Add subject',
    addToCycle: 'Add subject to the cycle',
    node: (name: string, at: number, count: number, emphasis: string) => `${name}, position ${at} of ${count}, emphasis ${emphasis}`,
    noModule: 'No module',
    order: 'Order',
    ordinal: (at: number, count: number) => `${at} of ${count}`,
    slice: 'Share of cycle',
    emphasis: 'Emphasis',
    points: 'Points',
    ofCycle: 'of the cycle',
    moreActions: 'More actions',
    actionsOf: (name: string) => `Actions for ${name}`,
    adjust: 'Adjust emphasis',
    seeQuestions: 'See questions',
    seeStats: 'See statistics',
    before: 'Study earlier',
    after: 'Study later',
    first: 'Start the cycle with it',
    normal: 'Normal emphasis (1.0)',
    emphasisHeading: 'EMPHASIS',
    emphasisOf: (name: string) => `Emphasis of ${name}`,
    less: 'Less emphasis',
    lessIn: (name: string) => `Less emphasis on ${name}`,
    valueOf: (name: string) => `Emphasis value of ${name}`,
    more: 'More emphasis',
    moreIn: (name: string) => `More emphasis on ${name}`,
    legend: 'Cycle legend',
    tooFew: (min: number) => `A cycle needs at least ${min} subjects.`,
    tooMany: (max: number) => `With more than ${max} subjects the circle gets crowded and each takes long to come round.`,
    howTo: 'Go clockwise. Click a subject to adjust it, right-click to see its actions and drag to change the order.',
  },
);

interface Props {
  subjects: Subject[];
  modules: StudyModule[];
  withProgress: Set<number>;
  onUpdate: (id: number, patch: SubjectPatch) => void;
  onMove: (id: number, to: number) => void;
  onDelete: (id: number) => void;
  /** Opens the manager, where subjects are added. */
  onManage: () => void;
}

/** Narrower than this, names don't fit around the circle and are listed below it. */
const LABELS_FROM = 480;
const HUB_RING = 190;
const POPUP = 'floating rounded-lg border border-line-strong bg-panel text-[13px] shadow-lg outline-none';
const ITEM = 'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 outline-none select-none data-[highlighted]:bg-surface data-[disabled]:opacity-35';

const nameOf = (subject: Subject, index: number) => subject.name.trim() || msg.unnamedSubject(index + 1);
const percent = (share: number) => `${formatDecimal(Math.round(share * 1000) / 10)}%`;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * The subjects as a tree bent into a circle: the cycle at the root, a ring sliced by each subject's
 * share of it, and a branch from each slice to its node. Read clockwise from the top, it is the order
 * of study.
 */
export function CycleTree({ subjects, modules, withProgress, onUpdate, onMove, onDelete, onManage }: Props) {
  const colors = useContext(SubjectColors);
  const [box, width] = useWidth();
  const [openId, setOpenId] = useState<number | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [focusId, setFocusId] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ id: number; emphasis: number } | null>(null);
  const [drag, setDrag] = useState<{ id: number; x: number; y: number; to: number } | null>(null);
  const press = useRef<{ id: number; x: number; y: number; moved: boolean; to?: number; held?: boolean } | null>(null);
  const nodes = useRef(new Map<number, HTMLButtonElement>());

  const count = subjects.length;
  const wide = width >= LABELS_FROM;
  const radius = wide ? 290 : 420;
  // Lengths given in pixels, turned into units of the 1000-wide drawing.
  const px = (n: number) => (n * 1000) / (width || 600);

  const emphasisOf = (s: Subject) => (preview?.id === s.id ? preview.emphasis : s.emphasis);
  const parts = slices(subjects.map((s) => (isActive(s) ? emphasisOf(s) : 0)));
  const colorOf = (s: Subject) => `var(--cat-${colors.get(s.id) ?? 1})`;

  // Where each subject sits while one of them is being dragged to another place.
  const order = subjects.map((s) => s.id);
  if (drag) order.splice(drag.to, 0, ...order.splice(order.indexOf(drag.id), 1));

  const shownId = openId ?? activeId ?? focusId;
  const shown = subjects.findIndex((s) => s.id === shownId);
  const tabStop = subjects.some((s) => s.id === focusId) ? focusId : subjects[0]?.id;

  // A node never wider than its share of the ring.
  const gap = count > 1 ? (2 * Math.PI * radius * ((width || 600) / 1000)) / count : 100;
  const sizeOf = (s: Subject) => {
    const scale = (emphasisOf(s) - EMPHASIS_MIN) / (EMPHASIS_MAX - EMPHASIS_MIN);
    return Math.max(24, Math.min(gap - 3, 30 + scale * 14));
  };

  const move = (id: number, to: number) => {
    onMove(id, (to + count) % count);
    setFocusId(id);
  };

  const remove = async (subject: Subject, name: string) => {
    const yes =
      !withProgress.has(subject.id) ||
      (await confirm({ title: msg.removeQuestion, description: msg.removeWarning(name), confirmLabel: common.remove }));
    if (!yes) return;
    setOpenId(null);
    onDelete(subject.id);
  };

  /** What both menus of a subject offer; Base UI's context menu takes the same items as its menu. */
  const items = (subject: Subject, index: number) => (
    <>
      <Menu.Item data-menu-cmd="row-move-up" className={ITEM} disabled={count < 2} onClick={() => move(subject.id, index - 1)}>
        <ChevronLeft size={14} aria-hidden="true" />
        {msg.before}
        <MenuKeys id="row-move-up" />
      </Menu.Item>
      <Menu.Item data-menu-cmd="row-move-down" className={ITEM} disabled={count < 2} onClick={() => move(subject.id, index + 1)}>
        <ChevronRight size={14} aria-hidden="true" />
        {msg.after}
        <MenuKeys id="row-move-down" />
      </Menu.Item>
      <Menu.Item data-menu-cmd="menu-first" className={ITEM} disabled={index === 0} onClick={() => move(subject.id, 0)}>
        <ArrowUpToLine size={14} aria-hidden="true" />
        {msg.first}
        <MenuKeys id="menu-first" />
      </Menu.Item>
      <Menu.Item data-menu-cmd="menu-normal" className={ITEM} disabled={subject.emphasis === 1} onClick={() => onUpdate(subject.id, { emphasis: 1 })}>
        <Equal size={14} aria-hidden="true" />
        {msg.normal}
        <MenuKeys id="menu-normal" />
      </Menu.Item>
      <Menu.Separator className="my-1 h-px bg-line" />
      <Menu.Item data-menu-cmd="menu-remove" className={`${ITEM} text-danger`} onClick={() => remove(subject, nameOf(subject, index))}>
        <Trash2 size={14} aria-hidden="true" />
        {common.remove}
        <MenuKeys id="menu-remove" />
      </Menu.Item>
    </>
  );

  /** A right click, a long press or the menu key on anything that stands for a subject. */
  const withMenu = (subject: Subject, index: number, trigger: VNode<any>) => (
    <ContextMenu.Root
      key={subject.id}
      onOpenChange={(open: boolean) => {
        if (!open) return;
        setOpenId(null);
        setActiveId(null);
        // A long press is still down: it neither drags nor opens the node when released.
        if (press.current) press.current.held = true;
      }}
    >
      <ContextMenu.Trigger render={trigger} />
      <ContextMenu.Portal>
        <ContextMenu.Positioner className="z-40" collisionPadding={8}>
          <ContextMenu.Popup className={`${POPUP} min-w-52 p-1`}>
            <Menu.Group>
              <Menu.GroupLabel className="max-w-60 truncate px-2.5 py-1.5 font-semibold">{subject.name.trim() || common.noName}</Menu.GroupLabel>
            </Menu.Group>
            <Menu.Separator className="my-1 h-px bg-line" />
            <Menu.Item data-menu-cmd="menu-emphasis" className={ITEM} onClick={() => setOpenId(subject.id)}>
              <Scale size={14} aria-hidden="true" />
              {msg.adjust}
              <MenuKeys id="menu-emphasis" />
            </Menu.Item>
            <Menu.Item data-menu-cmd="menu-questions" className={ITEM} onClick={() => (location.hash = `questoes/${subject.id}`)}>
              <ListChecks size={14} aria-hidden="true" />
              {msg.seeQuestions}
              <MenuKeys id="menu-questions" />
            </Menu.Item>
            <Menu.Item data-menu-cmd="menu-stats" className={ITEM} onClick={() => (location.hash = `estatisticas/${subject.id}`)}>
              <BarChart3 size={14} aria-hidden="true" />
              {msg.seeStats}
              <MenuKeys id="menu-stats" />
            </Menu.Item>
            <Menu.Separator className="my-1 h-px bg-line" />
            {items(subject, index)}
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );

  const endDrag = (commit: boolean) => {
    // From the ref: the release can arrive before the last movement has been rendered.
    const held = press.current;
    if (commit && held?.to !== undefined) onMove(held.id, held.to);
    setDrag(null);
  };

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    if (event.key === 'Escape' && drag) {
      press.current = null;
      endDrag(false);
      return;
    }
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    if (event.altKey) move(subjects[index].id, index + step);
    else nodes.current.get(subjects[(index + step + count) % count].id)?.focus();
  };

  return (
    <div class="px-3 py-4 sm:px-5">
      <div ref={box} class="cycle-tree relative mx-auto aspect-square w-full max-w-[40rem]" data-cycle>
        <svg viewBox="0 0 1000 1000" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
          {/* The way round: an arc from each place to the next, with its direction. */}
          {count > 1 &&
            subjects.map((_, i) => {
              const step = 360 / count;
              const clear = ((px(22) / radius) * 180) / Math.PI;
              const middle = angleOf(i, count) + step / 2;
              const [x, y] = pointAt(middle, radius);
              return (
                <g key={i} class="text-line-strong">
                  {step > clear * 2 && <path d={arcPath(radius, angleOf(i, count) + clear, angleOf(i, count) + step - clear)} fill="none" stroke="currentColor" stroke-width={px(1)} />}
                  <path d="M-3 -4 L3 0 L-3 4" transform={`translate(${x} ${y}) rotate(${middle}) scale(${px(1)})`} fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                </g>
              );
            })}

          {subjects.map((subject, i) => {
            const part = parts[i];
            if (!part.share) return null;
            const lit = subject.id === shownId;
            const inset = Math.min(0.8, (part.to - part.from) / 4);
            const middle = (part.from + part.to) / 2;
            const to = angleOf(order.indexOf(subject.id), count);
            // The short way round from the slice to the node.
            const turn = ((((to - middle) % 360) + 540) % 360) - 180;
            const end = radius - px(sizeOf(subject) / 2);
            const d = branchPath(middle, HUB_RING + 18, middle + turn, end);
            return (
              <g key={subject.id} style={{ color: colorOf(subject) }}>
                <path
                  class="cycle-slice"
                  d={arcPath(HUB_RING, part.from + inset, Math.min(part.to - inset, part.from + 359.9))}
                  fill="none"
                  stroke="currentColor"
                  stroke-width={lit ? 34 : 24}
                  opacity={shownId === null || lit ? 0.9 : 0.35}
                />
                <path d={d} fill="none" stroke="currentColor" stroke-width={px(1.5)} opacity={lit ? 0 : shownId === null ? 0.4 : 0.15} />
                {lit && <path class="cycle-branch" d={d} pathLength={1} fill="none" stroke="currentColor" stroke-width={px(2.5)} stroke-linecap="round" />}
              </g>
            );
          })}

          {wide &&
            subjects.map((subject, index) => {
              const at = order.indexOf(subject.id);
              const angle = angleOf(at, count);
              const flip = angle > 180;
              const start = radius + px(sizeOf(subject) / 2 + 8);
              const fits = Math.floor((500 - start) / px(6.6)) + 2;
              const name = subject.name.trim() || common.noName;
              const [x, y] = pointAt(angle, start);
              return withMenu(
                subject,
                index,
                <text
                  transform={`translate(${x} ${y}) rotate(${flip ? angle + 90 : angle - 90})`}
                  text-anchor={flip ? 'end' : 'start'}
                  dominant-baseline="central"
                  font-size={px(12)}
                  fill={subject.id === shownId ? 'var(--fg)' : 'var(--fg-2)'}
                  font-weight={subject.id === shownId ? 600 : 400}
                  class="cursor-pointer select-none"
                  onClick={() => setOpenId(subject.id)}
                >
                  {name.length > fits ? `${name.slice(0, fits - 1).trimEnd()}…` : name}
                </text>,
              );
            })}
        </svg>

        {/* The root of the tree: the cycle, or the subject being looked at. */}
        <div class="pointer-events-none absolute inset-[34%] flex flex-col items-center justify-center text-center" data-cycle-hub>
          {shown >= 0 ? (
            <>
              <p class="line-clamp-2 text-xs font-semibold break-words sm:text-sm">{subjects[shown].name.trim() || common.noName}</p>
              <p class="num text-lg font-semibold sm:text-2xl" style={{ color: colorOf(subjects[shown]) }}>
                {percent(parts[shown].share)}
              </p>
              <p class="num text-[11px] text-fg-3">{msg.emphasisValue(formatEmphasis(emphasisOf(subjects[shown])))}</p>
            </>
          ) : (
            <>
              <p class="text-[10px] font-medium tracking-wider text-fg-3 uppercase sm:text-[11px]">{msg.studyCycle}</p>
              <p class="num text-2xl font-semibold sm:text-3xl">{count}</p>
              <p class="text-[11px] text-fg-3">{count === 1 ? msg.subject : msg.subjects}</p>
              <Tip text={msg.addSubject}>
                <button type="button" class="btn pointer-events-auto mt-1 w-8 rounded-full px-0!" aria-label={msg.addToCycle} onClick={onManage}>
                  <Plus size={14} aria-hidden="true" />
                </button>
              </Tip>
            </>
          )}
        </div>

        <ol class="contents">
          {subjects.map((subject, index) => {
            const name = nameOf(subject, index);
            const module = modules.find((m) => m.id === subject.module_id);
            const emphasis = emphasisOf(subject);
            const size = sizeOf(subject);
            const dragged = drag?.id === subject.id;
            const [x, y] = dragged ? [drag.x, drag.y] : pointAt(angleOf(order.indexOf(subject.id), count), radius);
            const lit = subject.id === shownId;
            const setEmphasis = (value: number) => onUpdate(subject.id, { emphasis: Math.round(Math.min(EMPHASIS_MAX, Math.max(EMPHASIS_MIN, value)) * 100) / 100 });
            return withMenu(
              subject,
              index,
              <li
                class={`absolute list-none ${dragged ? 'z-10' : 'cycle-node'}`}
                style={{ left: `${x / 10}%`, top: `${y / 10}%`, translate: '-50% -50%' }}
              >
                <PreviewCard.Root
                  open={activeId === subject.id && openId === null && !drag}
                  onOpenChange={(open: boolean) => setActiveId((id) => (open ? subject.id : id === subject.id ? null : id))}
                >
                  <Popover.Root
                    open={openId === subject.id}
                    onOpenChange={(open: boolean) => {
                      setPreview(null);
                      setOpenId(open ? subject.id : null);
                    }}
                  >
                    <PreviewCard.Trigger
                      delay={150}
                      closeDelay={50}
                      render={
                        <Popover.Trigger
                          ref={(el: HTMLElement | null) => {
                            if (el) nodes.current.set(subject.id, el as HTMLButtonElement);
                            else nodes.current.delete(subject.id);
                          }}
                          className="num grid touch-none place-items-center rounded-full border-2 text-xs font-semibold text-fg select-none"
                          style={{
                            width: size,
                            height: size,
                            borderColor: colorOf(subject),
                            background: `color-mix(in srgb, ${colorOf(subject)} ${lit ? 45 : 16}%, var(--panel))`,
                            boxShadow: lit ? `0 0 0 4px color-mix(in srgb, ${colorOf(subject)} 25%, transparent)` : undefined,
                            cursor: dragged ? 'grabbing' : 'pointer',
                          }}
                          tabIndex={subject.id === tabStop ? 0 : -1}
                          aria-label={msg.node(name, index + 1, count, formatEmphasis(emphasis))}
                          data-subject-node={name}
                          data-row="subject"
                          data-id={subject.id}
                          onFocus={() => setFocusId(subject.id)}
                          onBlur={(e: FocusEvent) => {
                            // Focus moving into this node's popover keeps the hub on it.
                            if (!(e.relatedTarget as Element | null)?.closest('[data-cycle-popup]')) setFocusId(null);
                          }}
                          onKeyDown={(e: KeyboardEvent) => onKeyDown(e, index)}
                          onPointerDown={(e: PointerEvent) => {
                            if (e.button !== 0) return;
                            press.current = { id: subject.id, x: e.clientX, y: e.clientY, moved: false };
                            (e.currentTarget as Element).setPointerCapture(e.pointerId);
                          }}
                          onPointerMove={(e: PointerEvent) => {
                            const start = press.current;
                            if (!start || start.held || start.id !== subject.id || count < 2) return;
                            if (!start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) return;
                            start.moved = true;
                            const rect = box.current!.getBoundingClientRect();
                            const dx = ((e.clientX - rect.left) / rect.width) * 1000;
                            const dy = ((e.clientY - rect.top) / rect.height) * 1000;
                            start.to = indexAt(dx - 500, dy - 500, count);
                            setDrag({ id: subject.id, x: dx, y: dy, to: start.to });
                          }}
                          onPointerUp={() => endDrag(true)}
                          onPointerCancel={() => endDrag(false)}
                          onClick={(e: MouseEvent & { preventBaseUIHandler?: () => void }) => {
                            // The click that ends a drag opens nothing.
                            if (press.current?.moved || press.current?.held) e.preventBaseUIHandler?.();
                            press.current = null;
                          }}
                        >
                          {index + 1}
                        </Popover.Trigger>
                      }
                    />

                    <PreviewCard.Portal>
                      <PreviewCard.Positioner className="z-30" sideOffset={8} collisionPadding={8}>
                        <PreviewCard.Popup className={`${POPUP} w-52 p-3`}>
                          <p class="font-semibold break-words">{subject.name.trim() || common.noName}</p>
                          <p class="flex items-center gap-1.5 text-[11px] text-fg-3">
                            {module?.color && <span class="size-1.5 shrink-0 rounded-full" style={{ background: `var(--cat-${module.color})` }} data-module-color={module.color} />}
                            {module?.name || msg.noModule}
                          </p>
                          <dl class="num mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-xs">
                            <dt class="text-fg-3">{msg.order}</dt>
                            <dd>{msg.ordinal(index + 1, count)}</dd>
                            <dt class="text-fg-3">{msg.slice}</dt>
                            <dd>{percent(parts[index].share)}</dd>
                            <dt class="text-fg-3">{msg.emphasis}</dt>
                            <dd>{formatEmphasis(emphasis)}</dd>
                            {subject.points !== null && (
                              <>
                                <dt class="text-fg-3">{msg.points}</dt>
                                <dd>{formatDecimal(subject.points)}</dd>
                              </>
                            )}
                          </dl>
                        </PreviewCard.Popup>
                      </PreviewCard.Positioner>
                    </PreviewCard.Portal>

                    <Popover.Portal>
                      <Popover.Positioner className="z-30" sideOffset={8} collisionPadding={8}>
                        <Popover.Popup className={`${POPUP} w-64 space-y-3 p-3`} data-cycle-popup>
                          <div class="flex items-start gap-2">
                            <div class="min-w-0 flex-1">
                              <Popover.Title className="font-semibold break-words">{subject.name.trim() || common.noName}</Popover.Title>
                              <p class="num text-[11px] text-fg-3">
                                {msg.ordinal(index + 1, count)}, {percent(parts[index].share)} {msg.ofCycle}
                              </p>
                            </div>
                            <Menu.Root>
                              <Tip text={msg.moreActions}>
                                <Menu.Trigger className="btn w-8 px-0!" aria-label={msg.actionsOf(name)}>
                                  <MoreHorizontal size={14} aria-hidden="true" />
                                </Menu.Trigger>
                              </Tip>
                              <Menu.Portal>
                                <Menu.Positioner className="z-40" sideOffset={4} align="end" collisionPadding={8}>
                                  <Menu.Popup className={`${POPUP} min-w-52 p-1`} data-cycle-popup>
                                    {items(subject, index)}
                                  </Menu.Popup>
                                </Menu.Positioner>
                              </Menu.Portal>
                            </Menu.Root>
                          </div>

                          <div>
                            <p class="mb-1 text-[11px] font-medium tracking-wider text-fg-3">{msg.emphasisHeading}</p>
                            <input
                              type="range"
                              class="range"
                              min={EMPHASIS_MIN}
                              max={EMPHASIS_MAX}
                              step="0.1"
                              aria-label={msg.emphasisOf(name)}
                              value={emphasis}
                              onInput={(e) => setPreview({ id: subject.id, emphasis: Number(e.currentTarget.value) })}
                              onChange={(e) => {
                                setPreview(null);
                                setEmphasis(Number(e.currentTarget.value));
                              }}
                            />
                            <div class="flex items-center justify-center gap-1">
                              <Tip text={msg.less}>
                                <button type="button" class="btn w-8 px-0!" disabled={subject.emphasis <= EMPHASIS_MIN} aria-label={msg.lessIn(name)} onClick={() => setEmphasis(subject.emphasis - 0.1)}>
                                  <Minus size={14} aria-hidden="true" />
                                </button>
                              </Tip>
                              <CommitInput
                                class="field num w-16 text-center"
                                inputMode="decimal"
                                aria-label={msg.valueOf(name)}
                                value={formatEmphasis(emphasis)}
                                onCommit={(raw) => {
                                  const value = commitEmphasis(raw);
                                  if (value !== undefined) onUpdate(subject.id, { emphasis: value });
                                }}
                              />
                              <Tip text={msg.more}>
                                <button type="button" class="btn w-8 px-0!" disabled={subject.emphasis >= EMPHASIS_MAX} aria-label={msg.moreIn(name)} onClick={() => setEmphasis(subject.emphasis + 0.1)}>
                                  <Plus size={14} aria-hidden="true" />
                                </button>
                              </Tip>
                            </div>
                          </div>
                        </Popover.Popup>
                      </Popover.Positioner>
                    </Popover.Portal>
                  </Popover.Root>
                </PreviewCard.Root>
              </li>,
            );
          })}
        </ol>
      </div>

      {width > 0 && !wide && (
        <ul class="mt-3 flex flex-wrap justify-center gap-1.5" aria-label={msg.legend}>
          {subjects.map((subject, index) => (
            <li key={subject.id}>
              {withMenu(
                subject,
                index,
                <button type="button" class="btn max-w-44" onClick={() => setOpenId(subject.id)}>
                <span class="num text-[11px]" style={{ color: colorOf(subject) }}>
                  {index + 1}
                </span>
                <span class="truncate">{subject.name.trim() || common.noName}</span>
                </button>,
              )}
            </li>
          ))}
        </ul>
      )}

      <p class="mt-3 text-center text-[11px] text-balance text-fg-3">
        {count < CYCLE_MIN
          ? msg.tooFew(CYCLE_MIN)
          : count > CYCLE_MAX
            ? msg.tooMany(CYCLE_MAX)
            : msg.howTo}
      </p>
    </div>
  );
}
