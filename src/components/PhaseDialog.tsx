import { useState } from 'preact/hooks';
import type { StudyPhase } from '../db/types';
import { buildCycle } from '../domain/calc';
import { formatEmphasis } from '../domain/format';
import { POST_DAYS, daysToExam, foundationEmphases, sprintEmphases } from '../domain/phase';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/PhaseCard';
import pt from '../locales/pt-BR/components/PhaseCard';
import { useToday } from '../state/useToday';
import { Modal } from './Modal';
import type { PhaseProps } from './PhaseCard';
import { Checkbox } from './ui/checkbox';

const msg = messages(en, pt);

const toggled = (set: Set<number>, id: number, on: boolean) => {
  const next = new Set(set);
  if (on) next.add(id);
  else next.delete(id);
  return next;
};

/** What the switch would change, subject by subject, for the student to accept. */
export function PhaseDialog({ to, state, practice, onSetPhase, onClose }: PhaseProps & { to: StudyPhase; onClose: () => void }) {
  const today = useToday();
  const [added, setAdded] = useState(new Set<number>());
  const [kept, setKept] = useState(new Set<number>());
  const { days, config, subjects, profile, progress } = state;

  const suggested =
    to === 'post'
      ? sprintEmphases({ subjects, progress, practice, accuracyTarget: config.accuracy_target, added })
      : foundationEmphases(subjects);
  const changes = suggested.filter((c) => !kept.has(c.id));
  const emphasis = new Map(changes.map((c) => [c.id, c.emphasis]));
  const proposed = new Map(suggested.map((c) => [c.id, c.emphasis]));

  const before = buildCycle(days, config, subjects, profile.plan_start, profile.study_phase).items;
  const after = buildCycle(
    days,
    config,
    subjects.map((s) => ({ ...s, emphasis: emphasis.get(s.id) ?? s.emphasis })),
    profile.plan_start,
    to,
  ).items;
  const minutes = (allocated: number | null) => (allocated === null ? '—' : msg.minutes(Math.round(allocated)));
  const left = daysToExam(profile.exam_date, today);

  return (
    <Modal open onClose={onClose} title={msg.switchTitle[to]} description={msg.switchText[to]} class="w-lg! p-5">
      {to === 'post' && left !== null && left >= POST_DAYS && <p class="mt-3 text-xs font-medium text-warn">{msg.farExam(left, POST_DAYS)}</p>}
      {config.scheduling_mode === 'fixed' && <p class="mt-3 text-xs text-fg-2">{msg.fixedBlocks}</p>}
      {before.length > 0 && (
        <ul class="mt-4 max-h-80 divide-y divide-line overflow-y-auto border-y border-line">
          {before.map(({ subject, allocated }, i) => {
            const next = proposed.get(subject.id);
            return (
              <li key={subject.id} class="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <label class="flex min-w-40 flex-1 items-center gap-2">
                  <Checkbox
                    aria-label={msg.apply(subject.name)}
                    disabled={next === undefined}
                    checked={next !== undefined && !kept.has(subject.id)}
                    onCheckedChange={(on) => setKept(toggled(kept, subject.id, on !== true))}
                  />
                  <span class="break-words">{subject.name}</span>
                </label>
                <span class="num text-xs text-fg-2">
                  {msg.change(formatEmphasis(subject.emphasis), formatEmphasis(emphasis.get(subject.id) ?? subject.emphasis))}
                </span>
                <span class="num text-xs">{msg.change(minutes(allocated), minutes(after[i].allocated))}</span>
                {to === 'post' && (
                  <label class="flex items-center gap-1.5 text-xs text-fg-2">
                    <Checkbox
                      aria-label={msg.newInNotice(subject.name)}
                      checked={added.has(subject.id)}
                      onCheckedChange={(on) => setAdded(toggled(added, subject.id, on === true))}
                    />
                    {msg.isNew}
                  </label>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div class="mt-5 flex justify-end gap-2">
        <button type="button" class="btn" onClick={onClose}>
          {common.cancel}
        </button>
        <button
          type="button"
          class="btn-primary"
          onClick={() => {
            onSetPhase(to, changes);
            onClose();
          }}
        >
          {msg.confirm[to]}
        </button>
      </div>
    </Modal>
  );
}
