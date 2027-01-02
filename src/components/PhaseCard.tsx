import { CircleAlert } from 'lucide-preact';
import { useState } from 'preact/hooks';
import type { AppState, EmphasisChange, StudyPhase } from '../db/types';
import {
  POST_DAYS,
  PRE_DAILY_CAP,
  TAPER_DAYS,
  daysToExam,
  inTaper,
  mockDue,
  phaseDays,
  proposedPhase,
} from '../domain/phase';
import { isActive } from '../domain/calc';
import { formatDecimal } from '../domain/format';
import { isQueued } from '../domain/plan';
import { coveragePace } from '../domain/sprint';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/PhaseCard';
import pt from '../locales/pt-BR/components/PhaseCard';
import { openSettings } from '../state/settings';
import { useToday } from '../state/useToday';
import { lazy, loadFailed } from '../lazy';

const msg = messages(en, pt);

const PhaseDialog = lazy(() => import('./PhaseDialog').then((m) => m.PhaseDialog));

export interface PhaseProps {
  state: AppState;
  onSetPhase: (phase: StudyPhase, changes: EmphasisChange[]) => void;
}

/** The study phase, what it asks for now and the way to the other one. */
export function PhaseCard(props: PhaseProps) {
  const { state } = props;
  const today = useToday();
  const [switching, setSwitching] = useState<StudyPhase | null>(null);
  const { study_phase: phase, exam_date: exam } = state.profile;
  const left = daysToExam(exam, today);
  const proposed = proposedPhase(state.profile, today);
  const other: StudyPhase = phase === 'pre' ? 'post' : 'pre';
  // A sprint needs a dated exam ahead.
  const blocked = other === 'post' && left === null;
  const capped = phaseDays(state.days, phase).some((d, i) => d !== state.days[i]);
  const pace = phase === 'post' ? coveragePace(state, today) : null;
  // Added since the switch, or queued before the sprint took them in.
  const waiting = phase === 'post' ? state.subjects.filter((s) => isActive(s) && isQueued(s, state.profile.plan_start)).map((s) => s.name) : [];

  // Without an exam ahead the foundation has nothing to tell or to offer.
  if (phase === 'pre' && left === null && !capped) return null;

  const warning = (text: string) => (
    <p class="flex items-start gap-1.5 text-xs font-medium text-warn">
      <CircleAlert class="mt-px size-3.5 shrink-0" aria-hidden="true" />
      {text}
    </p>
  );

  return (
    <section class="panel space-y-3 px-5 py-4" aria-labelledby="phase-title">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <p class="text-xs text-fg-2">{msg.phase}</p>
          <h2 id="phase-title" class="text-base font-semibold">
            {msg.name[phase]}
          </h2>
          <p class="mt-1 text-xs text-fg-2">{msg.about[phase]}</p>
        </div>
        {left !== null && (
          <p class="shrink-0 text-right">
            <span class="num block text-3xl font-semibold">{left}</span>
            <span class="text-xs text-fg-2">{msg.daysLeft(left)}</span>
          </p>
        )}
      </div>

      {proposed === 'post' && warning(msg.proposePost(left!))}
      {proposed === 'pre' && warning(msg.proposePre)}
      {phase === 'post' && left !== null && left >= POST_DAYS && warning(msg.farExam(left, POST_DAYS))}
      {waiting.length > 0 && warning(msg.waiting(waiting.join(', ')))}
      {capped && <p class="text-xs text-fg-2">{msg.capped(PRE_DAILY_CAP)}</p>}
      {phase === 'post' && left !== null && (
        <ul class="space-y-1 text-xs">
          <li class={inTaper(phase, exam, today) ? 'font-medium text-warn' : 'text-fg-2'}>
            {inTaper(phase, exam, today) ? msg.taper : msg.taperAhead(left - TAPER_DAYS)}
          </li>
          {pace && (
            <li class="text-fg-2">
              {msg.uncovered(pace.uncovered)} {pace.needed !== null && msg.coverage(formatDecimal(pace.needed), formatDecimal(pace.done))}
            </li>
          )}
          <li class="text-fg-2">
            {mockDue(state.mockExams, today) ? msg.mockDue : msg.mockDone}{' '}
            <a class="underline" href="#mocks">
              {msg.mocks}
            </a>
          </li>
        </ul>
      )}

      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          class={proposed ? 'btn-primary' : 'btn'}
          aria-haspopup="dialog"
          disabled={blocked}
          // Loaded before it mounts, so that it opens whole.
          onClick={() => PhaseDialog.need().then(() => setSwitching(other), loadFailed)}
          onPointerEnter={PhaseDialog.warm}
          onFocus={PhaseDialog.warm}
        >
          {msg.switchTo[other]}
        </button>
        {blocked && (
          <span class="text-xs text-fg-2">
            {msg.needsExam}{' '}
            <button type="button" class="text-fg underline" onClick={() => openSettings('profile')}>
              {msg.setExam}
            </button>
          </span>
        )}
      </div>
      {switching && <PhaseDialog {...props} to={switching} onClose={() => setSwitching(null)} />}
    </section>
  );
}
