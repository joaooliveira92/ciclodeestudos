import { ArrowLeft, ArrowRight, Check, Sprout } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { EXPERIENCE_LEVELS, type ExperienceLevel, type OnboardingInput } from '../db/types';
import { formatDate } from '../domain/date';
import { formatDecimal, formatForInput } from '../domain/format';
import { RAMP_CAP, RAMP_WEEKS, rampAdvised, rampSchedule } from '../domain/onboarding';
import { clampHours, HOURS_MAX, parseDecimal } from '../domain/parse';
import { messages } from '../i18n/locale';
import { useToday } from '../state/useToday';
import { DatePicker } from './DatePicker';
import { Modal } from './Modal';

const msg = messages(
  {
    titles: ['Perfil do Estudante', 'Objetivo e Rotina'],
    step: (n: number, total: number) => `Passo ${n} de ${total}`,
    progress: 'Progresso',
    name: 'Nome',
    namePlaceholder: 'Como podemos chamar você?',
    area: 'Área ou carreira',
    areaPlaceholder: 'Ex.: Fiscal, Tribunais, Policial, TI',
    goal: 'Objetivo de estudo',
    goalPlaceholder: 'Concurso ou órgão. Ex.: Receita Federal',
    level: 'Experiência com estudos',
    levels: { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' } as Record<ExperienceLevel, string>,
    examDate: 'Data da prova',
    undecided: 'Ainda não tenho data',
    hours: 'Horas de estudo por dia',
    hoursHint: 'Vale para os 7 dias. Depois você ajusta dia a dia, inclusive as folgas.',
    weekly: (hours: string) => `${hours} h por semana`,
    weeklyRamp: (first: string, target: string) => `Semanas 1–${RAMP_WEEKS}: ${first} h por semana. Meta: ${target} h.`,
    adviceTitle: 'Comece leve e ganhe constância',
    advice: `Sugerimos no máximo ${RAMP_CAP} h por dia nas ${RAMP_WEEKS} primeiras semanas, subindo aos poucos depois.`,
    apply: 'Aplicar rampa progressiva',
    keep: (hours: string) => `Manter ${hours} h por dia`,
    capped: (hours: string) => `Semanas 1–${RAMP_WEEKS}: ${hours} h por dia.`,
    rises: (hours: string, week: number) => `Depois sobe aos poucos até ${hours} h na semana ${week}.`,
    noRoom: (date: string) => `A prova é em ${date}: não há semanas para subir depois disso.`,
    back: 'Voltar',
    next: 'Avançar',
    finish: 'Concluir e montar o ciclo',
    errors: {
      name: 'Informe seu nome.',
      area: 'Informe a área ou carreira.',
      goal: 'Informe seu objetivo de estudo.',
      noExamDate: 'Escolha a data ou marque que ainda não tem.',
      pastExamDate: 'A data da prova precisa ser depois de hoje.',
      hours: `Informe de 0,25 a ${HOURS_MAX} horas.`,
    },
  },
  {
    titles: ['Student profile', 'Goal and routine'],
    step: (n: number, total: number) => `Step ${n} of ${total}`,
    progress: 'Progress',
    name: 'Name',
    namePlaceholder: 'What should we call you?',
    area: 'Field or career',
    areaPlaceholder: 'E.g. Tax, Courts, Police, IT',
    goal: 'Study goal',
    goalPlaceholder: 'Exam or organization',
    level: 'Study experience',
    levels: { iniciante: 'Beginner', intermediario: 'Intermediate', avancado: 'Advanced' } as Record<ExperienceLevel, string>,
    examDate: 'Exam date',
    undecided: 'No date yet',
    hours: 'Study hours a day',
    hoursHint: 'Applies to all 7 days. You can adjust each one later, days off included.',
    weekly: (hours: string) => `${hours} h a week`,
    weeklyRamp: (first: string, target: string) => `Weeks 1–${RAMP_WEEKS}: ${first} h a week. Goal: ${target} h.`,
    adviceTitle: 'Start light and build consistency',
    advice: `We suggest at most ${RAMP_CAP} h a day for the first ${RAMP_WEEKS} weeks, rising gradually after that.`,
    apply: 'Apply gradual ramp-up',
    keep: (hours: string) => `Keep ${hours} h a day`,
    capped: (hours: string) => `Weeks 1–${RAMP_WEEKS}: ${hours} h a day.`,
    rises: (hours: string, week: number) => `Then it rises gradually to ${hours} h in week ${week}.`,
    noRoom: (date: string) => `The exam is on ${date}: there are no weeks left to rise after that.`,
    back: 'Back',
    next: 'Next',
    finish: 'Finish and build the cycle',
    errors: {
      name: 'Enter your name.',
      area: 'Enter the field or career.',
      goal: 'Enter your study goal.',
      noExamDate: 'Pick a date, or mark that you have none yet.',
      pastExamDate: 'The exam date must be after today.',
      hours: `Enter from 0.25 to ${HOURS_MAX} hours.`,
    },
  },
);

interface Props {
  open: boolean;
  onClose: () => void;
  onComplete: (input: OnboardingInput) => Promise<void>;
}

/** A caption, its control and what is wrong with it. */
function Row({ id, label, error, children }: { id: string; label: string; error?: string | false; children: ComponentChildren }) {
  return (
    <div>
      <label for={id} class="mb-1 block text-xs text-fg-2">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} class="mt-1 text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const invalid = (id: string, error: unknown) =>
  error ? ({ 'aria-invalid': true, 'aria-describedby': `${id}-error` } as const) : {};

const CHOICE = 'flex min-h-9 cursor-pointer items-center gap-2 rounded-md border border-line px-3 text-[13px] has-checked:border-fg has-checked:bg-surface pointer-coarse:min-h-11';

/** The set-up of a brand-new app, one step at a time. It holds what was typed while closed. */
export function OnboardingWizard({ open, onClose, onComplete }: Props) {
  const today = useToday();
  const [step, setStep] = useState(0);
  // Errors wait for the first attempt to go on, and then follow what is typed.
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [targetArea, setTargetArea] = useState('');
  const [goal, setGoal] = useState('');
  const [level, setLevel] = useState<ExperienceLevel>('iniciante');
  const [examDate, setExamDate] = useState<string | null>(null);
  const [undecided, setUndecided] = useState(false);
  const [hoursText, setHoursText] = useState(formatForInput(2));
  const [rampUp, setRampUp] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const parsed = parseDecimal(hoursText);
  const hours = parsed !== null && parsed >= 0.25 && parsed <= HOURS_MAX ? clampHours(parsed) : null;
  const date = undecided ? null : examDate;
  const errors = [
    {
      name: !fullName.trim() && msg.errors.name,
      area: !targetArea.trim() && msg.errors.area,
    },
    {
      goal: !goal.trim() && msg.errors.goal,
      exam: !undecided && (examDate === null ? msg.errors.noExamDate : examDate <= today && msg.errors.pastExamDate),
      hours: hours === null && msg.errors.hours,
    },
  ] as const;
  const [profile, routine] = errors;
  const last = step === errors.length - 1;

  const advised = hours !== null && rampAdvised(level, hours);
  // A past date is refused above, so the preview leaves it out.
  const schedule = advised ? rampSchedule(hours, today, date !== null && date > today ? date : null) : null;
  const ramping = rampUp && schedule !== null;

  const submit = async (event: Event) => {
    event.preventDefault();
    if (Object.values(errors[step]).some(Boolean)) {
      setTried(true);
      // After the errors are on screen.
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus());
      return;
    }
    setTried(false);
    if (!last) return setStep(step + 1);
    setSaving(true);
    await onComplete({ fullName, targetArea, goal, level, examDate: date, dailyHours: hours!, rampUp: ramping });
    setSaving(false);
  };

  return (
    <Modal open={open} onClose={onClose} title={msg.titles[step]} description={msg.step(step + 1, errors.length)}>
      <div class="mt-3 flex gap-1" role="progressbar" aria-label={msg.progress} aria-valuemin={1} aria-valuemax={errors.length} aria-valuenow={step + 1}>
        {errors.map((_, i) => (
          <span key={i} class={`h-1 flex-1 rounded-full ${i <= step ? 'bg-fg' : 'bg-surface'}`} />
        ))}
      </div>
      <form ref={form} class="mt-4 space-y-4" noValidate onSubmit={submit}>
        {step === 0 ? (
          <div key="profile" class="space-y-4">
            <Row id="onboarding-name" label={msg.name} error={tried && profile.name}>
              <input
                id="onboarding-name"
                class="field w-full"
                autocomplete="name"
                required
                autoFocus
                placeholder={msg.namePlaceholder}
                value={fullName}
                onInput={(e) => setFullName(e.currentTarget.value)}
                {...invalid('onboarding-name', tried && profile.name)}
              />
            </Row>
            <Row id="onboarding-area" label={msg.area} error={tried && profile.area}>
              <input
                id="onboarding-area"
                class="field w-full"
                required
                placeholder={msg.areaPlaceholder}
                value={targetArea}
                onInput={(e) => setTargetArea(e.currentTarget.value)}
                {...invalid('onboarding-area', tried && profile.area)}
              />
            </Row>
          </div>
        ) : (
          <div key="routine" class="space-y-4">
            <Row id="onboarding-goal" label={msg.goal} error={tried && routine.goal}>
              <input
                id="onboarding-goal"
                class="field w-full"
                required
                autoFocus
                placeholder={msg.goalPlaceholder}
                value={goal}
                onInput={(e) => setGoal(e.currentTarget.value)}
                {...invalid('onboarding-goal', tried && routine.goal)}
              />
            </Row>
            <fieldset>
              <legend class="mb-1 text-xs text-fg-2">{msg.level}</legend>
              <div class="flex flex-wrap gap-2">
                {EXPERIENCE_LEVELS.map((value) => (
                  <label key={value} class={CHOICE}>
                    <input type="radio" name="onboarding-level" checked={level === value} onChange={() => setLevel(value)} />
                    {msg.levels[value]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <p class="mb-1 text-xs text-fg-2">{msg.examDate}</p>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
                {!undecided && <DatePicker label={msg.examDate} value={examDate} onChange={setExamDate} class="field w-44" />}
                <label class="flex min-h-9 cursor-pointer items-center gap-2 text-[13px] pointer-coarse:min-h-11">
                  <input type="checkbox" checked={undecided} onChange={(e) => setUndecided(e.currentTarget.checked)} />
                  {msg.undecided}
                </label>
              </div>
              {/* A past date is wrong as soon as it is picked; a missing one, only on trying to go on. */}
              {routine.exam && (tried || examDate !== null) && (
                <p class="mt-1 text-xs text-danger" role="alert">
                  {routine.exam}
                </p>
              )}
            </div>
            <Row id="onboarding-hours" label={msg.hours} error={tried && routine.hours}>
              <div class="flex flex-wrap items-center gap-3">
                <input
                  id="onboarding-hours"
                  class="field num w-20 text-center"
                  inputMode="decimal"
                  required
                  value={hoursText}
                  onInput={(e) => setHoursText(e.currentTarget.value)}
                  {...invalid('onboarding-hours', tried && routine.hours)}
                />
                {hours !== null && (
                  <output for="onboarding-hours" class="num font-semibold">
                    {ramping
                      ? msg.weeklyRamp(formatDecimal(schedule[0] * 7), formatDecimal(hours * 7))
                      : msg.weekly(formatDecimal(hours * 7))}
                  </output>
                )}
              </div>
              <p class="mt-1 text-xs text-fg-3">{msg.hoursHint}</p>
            </Row>
            {schedule && (
              <section class="rounded-md border border-line-strong bg-surface p-3" aria-labelledby="onboarding-advice">
                <h3 id="onboarding-advice" class="flex items-center gap-2 font-semibold">
                  <Sprout size={16} class="shrink-0 text-ok" aria-hidden="true" />
                  {msg.adviceTitle}
                </h3>
                <p class="mt-1 text-xs text-fg-2">{msg.advice}</p>
                {ramping && (
                  <p class="mt-2 text-xs" role="status">
                    {msg.capped(formatDecimal(schedule[0]))}{' '}
                    {schedule.at(-1) === hours ? msg.rises(formatDecimal(hours!), schedule.length) : msg.noRoom(formatDate(date))}
                  </p>
                )}
                <div class="mt-2 flex flex-wrap gap-2">
                  <button type="button" class={ramping ? 'btn-primary gap-1.5' : 'btn'} aria-pressed={ramping} onClick={() => setRampUp(true)}>
                    {ramping && <Check size={14} aria-hidden="true" />}
                    {msg.apply}
                  </button>
                  <button type="button" class="btn" aria-pressed={!ramping} onClick={() => setRampUp(false)}>
                    {msg.keep(formatDecimal(hours!))}
                  </button>
                </div>
              </section>
            )}
          </div>
        )}
        <div class="flex justify-between gap-2">
          {step > 0 ? (
            <button
              type="button"
              class="btn gap-1.5"
              onClick={() => {
                setTried(false);
                setStep(step - 1);
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              {msg.back}
            </button>
          ) : (
            <span />
          )}
          <button type="submit" class="btn-primary gap-1.5" disabled={saving}>
            {last ? msg.finish : msg.next}
            {!last && <ArrowRight size={14} aria-hidden="true" />}
          </button>
        </div>
      </form>
    </Modal>
  );
}
