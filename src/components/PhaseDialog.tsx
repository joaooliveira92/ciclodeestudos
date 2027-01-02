import { useState } from 'preact/hooks';
import type { StudyPhase } from '../db/types';
import { buildCycle } from '../domain/calc';
import { formatEmphasis } from '../domain/format';
import { POST_DAYS, daysToExam, foundationEmphases } from '../domain/phase';
import { isQueued } from '../domain/plan';
import { suggestEmphases } from '../domain/relevance';
import { sprintSignals } from '../domain/sprint';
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
export function PhaseDialog({ to, state, onSetPhase, onClose }: PhaseProps & { to: StudyPhase; onClose: () => void }) {
  const today = useToday();
  const [kept, setKept] = useState(new Set<number>());
  const { days, config, subjects, profile } = state;

  // Entering the sprint proposes what points and weight say; what is left to cover and accuracy are read live.
  const current = new Map(subjects.map((s) => [s.id, s.emphasis]));
  const suggested = to === 'post' ? suggestEmphases(subjects).filter((c) => c.emphasis !== current.get(c.id)) : foundationEmphases(subjects);
  const changes = suggested.filter((c) => !kept.has(c.id));
  const emphasis = new Map(changes.map((c) => [c.id, c.emphasis]));
  const proposed = new Map(suggested.map((c) => [c.id, c.emphasis]));

  const signals = sprintSignals(state, today);
  const signalsIn = (phase: StudyPhase) => (phase === 'post' ? signals : undefined);
  const held = buildCycle(days, config, subjects, profile.plan_start, profile.study_phase, signalsIn(profile.study_phase)).items;
  const before = new Map(held.map((i) => [i.subject.id, i.allocated]));
  // The sprint takes the queued subjects in.
  const after = buildCycle(
    days,
    config,
    subjects.map((s) => ({ ...s, emphasis: emphasis.get(s.id) ?? s.emphasis })),
    to === 'post' ? null : profile.plan_start,
    to,
    signalsIn(to),
  ).items;
  const joining = to === 'post' ? after.filter(({ subject }) => isQueued(subject, profile.plan_start)).map((i) => i.subject.name) : [];
  const minutes = (allocated: number | null) => (allocated === null ? '—' : msg.minutes(Math.round(allocated)));
  const left = daysToExam(profile.exam_date, today);

  return (
    <Modal open onClose={onClose} title={msg.switchTitle[to]} description={msg.switchText[to]} class="w-[min(32rem,calc(100%-2rem))]! p-5">
      {to === 'post' && left !== null && left >= POST_DAYS && <p class="mt-3 text-xs font-medium text-warn">{msg.farExam(left, POST_DAYS)}</p>}
      {config.scheduling_mode === 'fixed' && <p class="mt-3 text-xs text-fg-2">{msg.fixedBlocks}</p>}
      {joining.length > 0 && <p class="mt-3 text-xs text-fg-2">{msg.joining(joining.join(', '))}</p>}
      {after.length > 0 && (
        <ul class="mt-4 max-h-80 divide-y divide-line overflow-y-auto border-y border-line">
          {after.map(({ subject, allocated }) => {
            // The stored subject: `after` carries the proposed emphasis.
            const stored = current.get(subject.id)!;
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
                  {msg.change(formatEmphasis(stored), formatEmphasis(subject.emphasis))}
                </span>
                <span class="num text-xs">{msg.change(minutes(before.get(subject.id) ?? null), minutes(allocated))}</span>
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
