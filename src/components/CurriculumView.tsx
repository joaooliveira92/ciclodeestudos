import { ArrowDown, ArrowUp, Copy, ListTree, Play, Plus, RotateCcw, Search, Trash2, Unlink } from 'lucide-preact';
import { Checkbox } from '@/components/ui/checkbox';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { AppState, CatalogOp, CatalogSubject, CatalogTopic, Curriculum, ExamArea } from '../db/types';
import {
  areaSubjects,
  hasImpact,
  searchAreas,
  searchSubjects,
  searchTopics,
  subjectImpact,
  topicImpact,
  topicTree,
  type Impact,
} from '../domain/curriculum';
import { formatMinutes } from '../domain/activity';
import { formatForInput } from '../domain/format';
import { commitWeight } from '../domain/parse';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/CurriculumView';
import pt from '../locales/pt-BR/components/CurriculumView';
import { confirm } from '../state/confirm';
import { useDragOrder } from '../state/useDragOrder';
import { CommitInput } from './CommitInput';
import { Modal } from './Modal';
import { RemoveDialog, type Removal } from './RemoveDialog';
import { SelectMenu } from './SelectMenu';

const msg = messages(en, pt);

interface Props {
  state: AppState;
  /** The catalog as it is afterwards, or null if the change was refused. */
  onEdit: (op: CatalogOp) => Promise<Curriculum | null>;
}

const ICON = 'btn w-8 border-transparent px-0! text-fg-3';
const ROW = 'block w-full rounded-md px-2.5 py-1.5 text-left text-[13px] hover:bg-surface aria-pressed:bg-surface aria-pressed:font-medium';
const LIST = 'space-y-0.5 p-2';
const EMPTY = 'px-4 py-6 text-center text-xs text-fg-3';
/** Where a dragged row would land. */
const DROP = 'data-[drop=before]:shadow-[0_-2px_var(--color-focus)] data-[drop=after]:shadow-[0_2px_var(--color-focus)] data-[dragged]:opacity-40';

function Action({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ComponentChildren }) {
  return (
    <button type="button" class={ICON} aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

function Arrows({ name, at, count, frozen, onMove }: { name: string; at: number; count: number; frozen: boolean; onMove: (to: number) => void }) {
  return (
    <>
      <Action label={msg.up(name)} onClick={() => onMove(at - 1)} disabled={frozen || at === 0}>
        <ArrowUp size={14} aria-hidden="true" />
      </Action>
      <Action label={msg.down(name)} onClick={() => onMove(at + 1)} disabled={frozen || at === count - 1}>
        <ArrowDown size={14} aria-hidden="true" />
      </Action>
    </>
  );
}

/** A field at the foot of a column that adds what is typed, and keeps it if refused. */
function AddField({ label, onAdd }: { label: string; onAdd: (name: string) => Promise<unknown> }) {
  const [name, setName] = useState('');
  return (
    <form
      class="flex gap-2 border-t border-line p-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim() && (await onAdd(name))) setName('');
      }}
    >
      <input class="field min-w-0 flex-1" autocomplete="off" aria-label={label} placeholder={label} value={name} onInput={(e) => setName(e.currentTarget.value)} />
      <button type="submit" class="btn" aria-label={`${common.add}: ${label}`} disabled={!name.trim()}>
        <Plus size={14} aria-hidden="true" />
        {common.add}
      </button>
    </form>
  );
}

function Column({ title, children, footer }: { title: string; children: ComponentChildren; footer?: ComponentChildren }) {
  return (
    <section class="panel flex min-w-0 flex-col" aria-label={title}>
      <h2 class="border-b border-line px-4 py-2.5 text-sm font-semibold">{title}</h2>
      <div class="flex-1 lg:max-h-[65vh] lg:overflow-y-auto">{children}</div>
      {footer}
    </section>
  );
}

function NewSubject({ areas, initial, onCreate, onClose }: { areas: ExamArea[]; initial: number | null; onCreate: (name: string, areaIds: number[]) => Promise<boolean>; onClose: () => void }) {
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState(initial === null ? [] : [initial]);
  return (
    <Modal open onClose={onClose} title={msg.newSubject}>
      <form
        class="mt-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await onCreate(name, chosen)) onClose();
        }}
      >
        <input class="field w-full" autocomplete="off" autoFocus aria-label={msg.newSubject} value={name} onInput={(e) => setName(e.currentTarget.value)} />
        {areas.length > 0 && (
          <fieldset class="mt-3 max-h-48 space-y-1.5 overflow-y-auto">
            <legend class="mb-1 text-xs text-fg-2">{msg.inAreas}</legend>
            {areas.map((area) => (
              <label key={area.id} class="flex items-center gap-2 text-[13px]">
                <Checkbox
                  checked={chosen.includes(area.id)}
                  onCheckedChange={(checked) => setChosen(checked === true ? [...chosen, area.id] : chosen.filter((id) => id !== area.id))}
                />
                {area.name}
              </label>
            ))}
          </fieldset>
        )}
        <div class="mt-4 flex justify-end gap-2">
          <button type="button" class="btn" onClick={onClose}>
            {common.cancel}
          </button>
          <button type="submit" class="btn-primary" disabled={!name.trim()}>
            {msg.create}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function impactLines(impact: Impact) {
  return [
    impact.minutes > 0 && msg.studied(formatMinutes(impact.minutes)),
    impact.activities > 0 && msg.activities(impact.activities),
    impact.passes > 0 && msg.passes(impact.passes),
    impact.mocks > 0 && msg.mocks(impact.mocks),
    impact.progress > 0 && msg.progress(impact.progress),
  ].filter((line): line is string => line !== false);
}

interface TopicsProps {
  topics: CatalogTopic[];
  /** All the siblings, which a search may show only part of. */
  siblings: CatalogTopic[];
  selected: number | null;
  frozen: boolean;
  onSelect: (id: number) => void;
  onMove: (id: number, to: number) => void;
  details: (topic: CatalogTopic, at: number, count: number) => ComponentChildren;
  children?: (topic: CatalogTopic) => ComponentChildren;
}

/** One group of siblings, which are reordered among themselves. */
function TopicList({ topics, siblings, selected, frozen, onSelect, onMove, details, children }: TopicsProps) {
  const ids = siblings.map((t) => t.id);
  const drag = useDragOrder(ids, (id, over) => onMove(id, ids.indexOf(over)));
  return (
    <ul class="space-y-0.5">
      {topics.map((topic) => {
        const open = topic.id === selected;
        const props = drag.item(topic.id);
        return (
          <li key={topic.id}>
            {/* A field being edited can't be dragged, or its text couldn't be selected with the mouse. */}
            <div {...props} draggable={props.draggable && !open && !frozen} class={`rounded-md ${DROP}`}>
              {open ? (
                details(topic, ids.indexOf(topic.id), ids.length)
              ) : (
                <button type="button" class={ROW} aria-pressed={false} onClick={() => onSelect(topic.id)}>
                  {topic.title}
                </button>
              )}
            </div>
            {children?.(topic)}
          </li>
        );
      })}
    </ul>
  );
}

export function CurriculumView({ state, onEdit }: Props) {
  const { catalog } = state;
  const [query, setQuery] = useState('');
  // Null stands for every subject, linked or not.
  const [areaId, setAreaId] = useState<number | null | undefined>(undefined);
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [topicId, setTopicId] = useState<number | null>(null);
  const [parentId, setParentId] = useState<number | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [creating, setCreating] = useState(false);

  const searching = query.trim() !== '';
  const areas = searchAreas(catalog, query);
  const area = areaId === null ? undefined : (areas.find((a) => a.id === areaId) ?? areas[0]);
  const linked = area ? areaSubjects(catalog, area.id) : [];
  const subjects = searchSubjects(catalog, area ? linked.map((l) => l.subject) : catalog.subjects, query);
  const subject = subjects.find((s) => s.id === subjectId) ?? subjects[0];
  const tree = subject ? searchTopics(catalog, subject, query) : [];
  const whole = subject ? topicTree(catalog.topics, subject.id) : [];
  const parent = whole.find((n) => n.topic.id === parentId)?.topic;

  const edit = (op: CatalogOp) => void onEdit(op);

  const areaDrag = useDragOrder(catalog.areas.map((a) => a.id), (id, over) =>
    edit({ type: 'moveArea', id, to: catalog.areas.findIndex((a) => a.id === over) }),
  );
  const linkIds = linked.map((l) => l.subject.id);
  const linkDrag = useDragOrder(linkIds, (id, over) => area && edit({ type: 'moveLink', areaId: area.id, subjectId: id, to: linkIds.indexOf(over) }));

  const removeArea = (target: ExamArea) => {
    const own = areaSubjects(catalog, target.id);
    const only = own.filter(({ subject }) => catalog.links.filter((l) => l.subject_id === subject.id).length === 1);
    const impact = subjectImpact(state, own.map((s) => s.subject.id));
    setRemoval({
      title: msg.removeArea(target.name),
      impact: own.length === 0 ? [] : [msg.linked(own.length, only.length), ...impactLines(impact)],
      confirmLabel: common.delete,
      ways:
        own.length === 0
          ? [{ label: msg.keepSubjects, apply: () => edit({ type: 'deleteArea', id: target.id }) }]
          : [
              { label: msg.keepSubjects, apply: () => edit({ type: 'deleteArea', id: target.id }) },
              {
                label: msg.moveSubjects,
                targets: catalog.areas.filter((a) => a.id !== target.id).map((a) => ({ value: String(a.id), label: a.name })),
                apply: (moveTo) => edit({ type: 'deleteArea', id: target.id, moveTo }),
              },
              { label: msg.cascadeSubjects, apply: () => edit({ type: 'deleteArea', id: target.id, cascade: true }) },
            ],
    });
  };

  const unlink = (target: CatalogSubject, from: ExamArea) => {
    const impact = subjectImpact(state, [target.id]);
    const apply = () => edit({ type: 'unlink', areaId: from.id, subjectId: target.id });
    // Nothing is lost, but where something was recorded it says what stays behind the link.
    if (!hasImpact(impact)) return apply();
    setRemoval({
      title: msg.unlinkSubject(target.name),
      note: msg.unlinkWarning,
      impact: impactLines(impact),
      confirmLabel: common.remove,
      ways: [{ label: msg.keepSubject, apply }],
    });
  };

  const removeSubject = (target: CatalogSubject) => {
    const count = catalog.topics.filter((t) => t.subject_id === target.id).length;
    setRemoval({
      title: msg.removeSubject(target.name),
      impact: [...(count ? [msg.count(count)] : []), ...impactLines(subjectImpact(state, [target.id]))],
      confirmLabel: common.delete,
      ways: [
        ...(area ? [{ label: msg.keepSubject, apply: () => edit({ type: 'unlink', areaId: area.id, subjectId: target.id }) }] : []),
        {
          label: msg.mergeSubject,
          targets: catalog.subjects.filter((s) => s.id !== target.id).map((s) => ({ value: String(s.id), label: s.name })),
          apply: (moveTo) => edit({ type: 'deleteSubject', id: target.id, moveTo }),
        },
        { label: msg.cascadeSubject, apply: () => edit({ type: 'deleteSubject', id: target.id }) },
      ],
    });
  };

  const removeTopic = (target: CatalogTopic) => {
    const children = catalog.topics.filter((t) => t.parent_topic_id === target.id);
    const ids = [target.id, ...children.map((t) => t.id)];
    setRemoval({
      title: msg.removeTopic(target.title),
      impact: [...(children.length ? [msg.subtopics(children.length)] : []), ...impactLines(topicImpact(state, ids))],
      confirmLabel: common.delete,
      ways: [
        {
          label: msg.mergeTopic,
          targets: catalog.topics
            .filter((t) => t.subject_id === target.subject_id && !ids.includes(t.id))
            .map((t) => ({ value: String(t.id), label: t.title })),
          apply: (moveTo) => edit({ type: 'deleteTopic', id: target.id, moveTo }),
        },
        { label: msg.cascadeTopic, apply: () => edit({ type: 'deleteTopic', id: target.id }) },
      ],
    });
  };

  const reset = async () => {
    const yes = await confirm({ title: msg.resetQuestion, description: msg.resetWarning, confirmLabel: msg.reset, tone: 'default' });
    if (yes) edit({ type: 'restoreCatalog' });
  };

  const topicDetails = (topic: CatalogTopic, at: number, count: number) => (
    <div class="rounded-md bg-surface p-1.5">
      <CommitInput
        class="field w-full"
        aria-label={msg.topicName(topic.title)}
        value={topic.title}
        onCommit={(title) => edit({ type: 'renameTopic', id: topic.id, title })}
      />
      <div class="mt-1 flex flex-wrap items-center gap-1">
        <Arrows name={topic.title} at={at} count={count} frozen={searching} onMove={(to) => edit({ type: 'moveTopic', id: topic.id, to })} />
        {topic.parent_topic_id === null && (
          <Action label={msg.addSubtopic(topic.title)} onClick={() => setParentId(topic.id)}>
            <ListTree size={14} aria-hidden="true" />
          </Action>
        )}
        <Action label={msg.remove(topic.title)} onClick={() => removeTopic(topic)}>
          <Trash2 size={14} aria-hidden="true" />
        </Action>
        <div class="ml-auto min-w-0">
          <SelectMenu
            class="field h-8! max-w-44 text-xs"
            aria-label={msg.moveTo(topic.title)}
            value=""
            options={[
              { value: '', label: msg.moveToPlaceholder },
              ...catalog.subjects.filter((s) => s.id !== topic.subject_id).map((s) => ({ value: String(s.id), label: s.name })),
            ]}
            onChange={(next) => next && edit({ type: 'transferTopic', id: topic.id, subjectId: Number(next) })}
          />
        </div>
      </div>
    </div>
  );

  const topicList = { selected: topicId, frozen: searching, onSelect: setTopicId, onMove: (id: number, to: number) => edit({ type: 'moveTopic', id, to }), details: topicDetails };

  return (
    <div class="space-y-4">
      <div class="flex flex-wrap items-center gap-2">
        <div class="relative min-w-56 flex-1">
          <Search size={14} class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-3" aria-hidden="true" />
          <input type="search" class="field w-full pl-9!" aria-label={msg.search} placeholder={msg.search} value={query} onInput={(e) => setQuery(e.currentTarget.value)} />
        </div>
        <button type="button" class="btn" onClick={reset}>
          <RotateCcw size={14} aria-hidden="true" />
          {msg.reset}
        </button>
      </div>

      <div class="grid items-start gap-4 lg:grid-cols-3">
        <Column title={msg.areas} footer={<AddField label={msg.newArea} onAdd={async (name) => {
          const next = await onEdit({ type: 'addArea', name });
          if (next) setAreaId(next.areas.at(-1)!.id);
          return next;
        }} />}>
          <ul class={LIST}>
            <li>
              <button type="button" class={ROW} aria-pressed={areaId === null} onClick={() => setAreaId(null)}>
                {msg.allSubjects}
              </button>
            </li>
            {areas.map((a) => {
              const open = a.id === area?.id;
              const at = catalog.areas.findIndex((x) => x.id === a.id);
              const props = areaDrag.item(a.id);
              return (
                <li key={a.id} {...props} draggable={props.draggable && !open && !searching} class={`rounded-md ${DROP}`}>
                  {!open ? (
                    <button type="button" class={ROW} aria-pressed={false} onClick={() => setAreaId(a.id)}>
                      {a.name}
                    </button>
                  ) : (
                    <div class="space-y-1 rounded-md bg-surface p-1.5">
                      <CommitInput class="field w-full font-medium" aria-label={msg.areaName(a.name)} value={a.name} onCommit={(name) => edit({ type: 'updateArea', id: a.id, name })} />
                      <CommitInput
                        class="field w-full text-xs"
                        aria-label={msg.description(a.name)}
                        placeholder={msg.descriptionPlaceholder}
                        value={a.description}
                        onCommit={(description) => edit({ type: 'updateArea', id: a.id, description })}
                      />
                      <div class="flex flex-wrap items-center gap-1">
                        <Arrows name={a.name} at={at} count={catalog.areas.length} frozen={searching} onMove={(to) => edit({ type: 'moveArea', id: a.id, to })} />
                        <Action label={msg.duplicate(a.name)} onClick={() => edit({ type: 'duplicateArea', id: a.id })}>
                          <Copy size={14} aria-hidden="true" />
                        </Action>
                        <Action label={msg.remove(a.name)} onClick={() => removeArea(a)}>
                          <Trash2 size={14} aria-hidden="true" />
                        </Action>
                        {linked.length > 0 && (
                          <button type="button" class="btn ml-auto" onClick={() => edit({ type: 'useInCycle', subjectIds: linkIds, areaId: a.id })}>
                            <Play size={14} aria-hidden="true" />
                            {msg.addAll}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {areas.length === 0 && <p class={EMPTY}>{searching ? msg.none : msg.noAreas}</p>}
        </Column>

        <Column
          title={msg.subjects}
          footer={
            <div class="flex flex-col gap-2 border-t border-line p-2">
              {area && (
                <SelectMenu
                  aria-label={msg.linkExisting}
                  value=""
                  options={[
                    { value: '', label: msg.linkExisting },
                    ...catalog.subjects.filter((s) => !linkIds.includes(s.id)).map((s) => ({ value: String(s.id), label: s.name })),
                  ]}
                  onChange={(next) => {
                    if (!next) return;
                    edit({ type: 'link', areaId: area.id, subjectId: Number(next) });
                    setSubjectId(Number(next));
                  }}
                />
              )}
              <button type="button" class="btn w-full" onClick={() => setCreating(true)}>
                <Plus size={14} aria-hidden="true" />
                {msg.newSubject}
              </button>
            </div>
          }
        >
          <ul class={LIST}>
            {subjects.map((s) => {
              const open = s.id === subject?.id;
              const link = linked.find((l) => l.subject.id === s.id)?.link;
              const at = linkIds.indexOf(s.id);
              const props = link ? linkDrag.item(s.id) : undefined;
              return (
                <li key={s.id} {...props} draggable={props?.draggable && !open && !searching} class={`rounded-md ${open ? 'bg-surface' : ''} ${DROP}`}>
                  <div class="flex items-center gap-1">
                    <button type="button" class={`${ROW} min-w-0 flex-1`} aria-pressed={open} onClick={() => { setSubjectId(s.id); setTopicId(null); setParentId(null); }}>
                      <span class="block break-words">{s.name}</span>
                      <span class="block text-[11px] font-normal text-fg-3">
                        {msg.count(catalog.topics.filter((t) => t.subject_id === s.id).length)}
                        {!link && ` · ${msg.areaCount(catalog.links.filter((l) => l.subject_id === s.id).length)}`}
                        {s.in_cycle === 1 && ` · ${msg.inCycle}`}
                      </span>
                    </button>
                    {link && area && (
                      <label class="flex shrink-0 items-center gap-1 pr-1 text-[11px] text-fg-3">
                        {msg.weight}
                        <CommitInput
                          class="field num w-14 px-2! text-right"
                          inputMode="decimal"
                          aria-label={msg.weightOf(s.name)}
                          value={formatForInput(link.default_weight)}
                          onCommit={(raw) => {
                            const weight = commitWeight(raw);
                            if (weight) edit({ type: 'setWeight', areaId: area.id, subjectId: s.id, weight });
                          }}
                        />
                      </label>
                    )}
                  </div>
                  {open && (
                    <div class="space-y-1 px-1.5 pb-1.5">
                      <div class="flex gap-1">
                        <CommitInput class="field min-w-0 flex-2" aria-label={msg.subjectName(s.name)} value={s.name} onCommit={(name) => edit({ type: 'updateSubject', id: s.id, name })} />
                        <CommitInput
                          class="field min-w-0 flex-1 text-xs"
                          aria-label={msg.shortName(s.name)}
                          placeholder={msg.shortNamePlaceholder}
                          value={s.short_name}
                          onCommit={(shortName) => edit({ type: 'updateSubject', id: s.id, shortName })}
                        />
                      </div>
                      <div class="flex flex-wrap items-center gap-1">
                        {link && area && (
                          <>
                            <Arrows name={s.name} at={at} count={linkIds.length} frozen={searching} onMove={(to) => edit({ type: 'moveLink', areaId: area.id, subjectId: s.id, to })} />
                            <Action label={msg.unlink(s.name)} onClick={() => unlink(s, area)}>
                              <Unlink size={14} aria-hidden="true" />
                            </Action>
                          </>
                        )}
                        <Action label={msg.remove(s.name)} onClick={() => removeSubject(s)}>
                          <Trash2 size={14} aria-hidden="true" />
                        </Action>
                        {s.in_cycle !== 1 && (
                          <button type="button" class="btn ml-auto" aria-label={msg.addToCycleOf(s.name)} onClick={() => edit({ type: 'useInCycle', subjectIds: [s.id], areaId: area?.id ?? null })}>
                            <Play size={14} aria-hidden="true" />
                            {msg.addToCycle}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {subjects.length === 0 && <p class={EMPTY}>{searching ? msg.none : msg.noSubjects}</p>}
        </Column>

        <Column
          title={msg.topics}
          footer={
            subject && (
              <>
                <AddField
                  key={`${subject.id}:${parent?.id}`}
                  label={parent ? msg.newSubtopic(parent.title) : msg.newTopic}
                  onAdd={(title) => onEdit({ type: 'addTopic', subjectId: subject.id, title, parentId: parent?.id ?? null })}
                />
                {parent && (
                  <button type="button" class="btn m-2 mt-0" onClick={() => setParentId(null)}>
                    {msg.newTopic}
                  </button>
                )}
              </>
            )
          }
        >
          {subject ? (
            <div class="p-2">
              <TopicList {...topicList} topics={tree.map((n) => n.topic)} siblings={whole.map((n) => n.topic)}>
                {(topic) => {
                  const shown = tree.find((n) => n.topic.id === topic.id)!.children;
                  if (shown.length === 0) return null;
                  return (
                    <div class="ml-4 border-l border-line pl-2">
                      <TopicList {...topicList} topics={shown} siblings={whole.find((n) => n.topic.id === topic.id)!.children} />
                    </div>
                  );
                }}
              </TopicList>
              {tree.length === 0 && <p class={EMPTY}>{searching ? msg.none : msg.noTopics}</p>}
            </div>
          ) : (
            <p class={EMPTY}>{msg.pickSubject}</p>
          )}
        </Column>
      </div>

      {removal && <RemoveDialog removal={removal} onClose={() => setRemoval(null)} />}
      {creating && (
        <NewSubject
          areas={catalog.areas}
          initial={area?.id ?? null}
          onClose={() => setCreating(false)}
          onCreate={async (name, areaIds) => {
            const next = await onEdit({ type: 'createSubject', name, areaIds });
            if (next) setSubjectId(next.subjects.reduce((max, s) => Math.max(max, s.id), 0));
            return next !== null;
          }}
        />
      )}
    </div>
  );
}
