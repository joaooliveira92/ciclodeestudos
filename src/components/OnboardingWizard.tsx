import { ArrowLeft, ArrowRight, Check, Sprout } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { DEFAULT_BLOCK_MINUTES, EXPERIENCE_LEVELS, type Curriculum, type ExperienceLevel, type OnboardingInput, type SchedulingMode } from '../db/types';
import { areaSubjects } from '../domain/curriculum';
import { normalize } from '../domain/catalog';
import { formatDate } from '../domain/date';
import { formatDecimal, formatForInput } from '../domain/format';
import { RAMP_CAP, RAMP_WEEKS, rampAdvised, rampSchedule } from '../domain/onboarding';
import { clampHours, HOURS_MAX, parseDecimal } from '../domain/parse';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/OnboardingWizard';
import pt from '../locales/pt-BR/components/OnboardingWizard';
import { useToday } from '../state/useToday';
import { AreaInput } from './AreaInput';
import { DatePicker } from './DatePicker';
import { Hint } from './Hint';
import { Modal } from './Modal';
import { SchedulingFields } from './SchedulingFields';

const msg = messages(en, pt);

interface Props {
  /** Its areas are the ones suggested. */
  catalog: Curriculum;
  open: boolean;
  onClose: () => void;
  onComplete: (input: OnboardingInput) => Promise<void>;
}

/** What is wrong with a control, and the link from the control to it. */
const invalid = (id: string, error: unknown) =>
  error ? ({ 'aria-invalid': true, 'aria-describedby': `${id}-error` } as const) : {};

function Wrong({ id, error }: { id: string; error: string | false }) {
  return error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null;
}

/** Taller than the registry's, to give a finger room. */
const INPUT = 'h-10 px-3 pointer-coarse:h-11';

/** The routine step's controls answer the pointer; a wrong one keeps its red border. */
const HOVER = 'not-aria-invalid:hover:border-fg-3';

/** A label and the note that explains it. */
function Explained({ about, text, children }: { about: string; text: string; children: ComponentChildren }) {
  return (
    <div class="flex items-center gap-1">
      {children}
      <Hint label={msg.about(about)} text={text} />
    </div>
  );
}

/** The set-up of a brand-new app, one step at a time. It holds what was typed while closed. */
export function OnboardingWizard({ catalog, open, onClose, onComplete }: Props) {
  const today = useToday();
  const [step, setStep] = useState(0);
  // Errors wait for the first attempt to go on, and then follow what is typed.
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  // Picked from the list or typed: only a listed name adds subjects.
  const [area, setArea] = useState('');
  const [goal, setGoal] = useState('');
  const [level, setLevel] = useState<ExperienceLevel>('beginner');
  const [examDate, setExamDate] = useState<string | null>(null);
  const [undecided, setUndecided] = useState(false);
  const [hoursText, setHoursText] = useState(formatForInput(2));
  const [rampUp, setRampUp] = useState(false);
  const [mode, setMode] = useState<SchedulingMode>('proportional');
  const [block, setBlock] = useState(DEFAULT_BLOCK_MINUTES);
  const form = useRef<HTMLFormElement>(null);

  // None for a field outside the list.
  const { areas } = catalog;
  const chosen = areas.find((a) => normalize(a.name) === normalize(area));
  const offered = chosen ? areaSubjects(catalog, chosen.id) : [];
  const subjects = offered.filter((s) => !s.link.queued).map((s) => s.subject.name);
  const queued = offered.filter((s) => s.link.queued).map((s) => s.subject.name);
  const parsed = parseDecimal(hoursText);
  const hours = parsed !== null && parsed >= 0.25 && parsed <= HOURS_MAX ? clampHours(parsed) : null;
  const date = undecided ? null : examDate;
  const errors = [
    {
      name: !fullName.trim() && msg.errors.name,
      area: !area.trim() && msg.errors.area,
    },
    {
      goal: !goal.trim() && msg.errors.goal,
      exam: !undecided && (examDate === null ? msg.errors.noExamDate : examDate <= today && msg.errors.pastExamDate),
      hours: hours === null && msg.errors.hours(HOURS_MAX),
    },
    {},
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
    await onComplete({ fullName, targetArea: chosen?.name ?? area.trim(), goal, level, examDate: date, dailyHours: hours!, rampUp: ramping, areaId: chosen?.id, subjects, queued, scheduling: { mode, blockMinutes: mode === 'proportional' ? null : block } });
    setSaving(false);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={msg.titles[step]}
      description={msg.step(step + 1, errors.length)}
      class="w-[min(36rem,calc(100%-2rem))]! p-6 sm:p-8"
    >
      <Progress className="mt-5" aria-label={msg.progress} value={((step + 1) / errors.length) * 100} />
      <form ref={form} class="mt-8" noValidate onSubmit={submit}>
        {step === 0 ? (
          <FieldGroup key="profile" className="gap-7">
            <Field data-invalid={tried && !!profile.name}>
              <FieldLabel htmlFor="onboarding-name">{msg.name}</FieldLabel>
              <Input
                id="onboarding-name"
                className={INPUT}
                autocomplete="name"
                required
                autoFocus
                placeholder={msg.namePlaceholder}
                value={fullName}
                onInput={(e) => setFullName(e.currentTarget.value)}
                {...invalid('onboarding-name', tried && profile.name)}
              />
              <Wrong id="onboarding-name" error={tried && profile.name} />
            </Field>
            <Field data-invalid={tried && !!profile.area}>
              <FieldLabel htmlFor="onboarding-area">{msg.area}</FieldLabel>
              <AreaInput
                id="onboarding-area"
                className={INPUT}
                required
                placeholder={msg.areaPlaceholder}
                value={area}
                onChange={setArea}
                suggestions={areas.map((a) => a.name)}
                {...invalid('onboarding-area', tried && profile.area)}
              />
              <Wrong id="onboarding-area" error={tried && profile.area} />
              {area.trim() && subjects.length === 0 && <FieldDescription>{msg.noSubjects}</FieldDescription>}
              <a class="text-xs text-fg-2 underline underline-offset-4 hover:text-fg" href="#catalog" onClick={onClose}>
                {msg.catalog}
              </a>
            </Field>
            {subjects.length > 0 && (
              <section class="rounded-lg border border-line bg-surface p-4" aria-labelledby="onboarding-subjects">
                <h3 id="onboarding-subjects" class="text-sm font-medium">
                  {msg.subjects}
                </h3>
                <ul class="mt-3 flex flex-wrap gap-2">
                  {subjects.map((name) => (
                    <li key={name} class="rounded-md border border-line-strong bg-panel px-2.5 py-1 text-xs">
                      {name}
                    </li>
                  ))}
                </ul>
                {queued.length > 0 && <p class="mt-3 text-xs text-fg-2">{msg.queued(queued.join(', '))}</p>}
                <p class="mt-3 text-xs text-fg-3">{msg.subjectsHint}</p>
              </section>
            )}
          </FieldGroup>
        ) : step === 1 ? (
          <FieldGroup key="routine" className="gap-7">
            <Field data-invalid={tried && !!routine.goal}>
              <Explained about={msg.goal} text={msg.tips.goal}>
                <FieldLabel htmlFor="onboarding-goal">{msg.goal}</FieldLabel>
              </Explained>
              <Input
                id="onboarding-goal"
                className={`${INPUT} ${HOVER}`}
                required
                autoFocus
                placeholder={msg.goalPlaceholder}
                value={goal}
                onInput={(e) => setGoal(e.currentTarget.value)}
                {...invalid('onboarding-goal', tried && routine.goal)}
              />
              <Wrong id="onboarding-goal" error={tried && routine.goal} />
            </Field>
            <Field className="gap-3">
              <Explained about={msg.level} text={msg.tips.level(RAMP_CAP)}>
                <span class="text-sm font-medium">{msg.level}</span>
              </Explained>
              <RadioGroup aria-label={msg.level} className="gap-3 sm:grid-cols-3" value={level} onValueChange={(value) => setLevel(value as ExperienceLevel)}>
                {EXPERIENCE_LEVELS.map((value) => (
                  <FieldLabel key={value} htmlFor={`onboarding-${value}`} className="cursor-pointer border-line-strong transition-colors hover:border-fg-3 has-data-checked:border-fg">
                    <Field orientation="horizontal" className="min-h-11">
                      <RadioGroupItem value={value} id={`onboarding-${value}`} />
                      {msg.levels[value]}
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            </Field>
            <div class="grid items-start gap-7 sm:grid-cols-2 sm:gap-5">
              {/* A past date is wrong as soon as it is picked; a missing one, only on trying to go on. */}
              <Field data-invalid={!!routine.exam && (tried || examDate !== null)}>
                <Explained about={msg.examDate} text={msg.tips.examDate}>
                  <FieldLabel>{msg.examDate}</FieldLabel>
                </Explained>
                <DatePicker
                  label={msg.examDate}
                  value={undecided ? null : examDate}
                  onChange={(value) => {
                    setExamDate(value);
                    setUndecided(false);
                  }}
                  class={`h-10 w-full rounded-lg border border-input px-3 text-sm transition-colors hover:border-fg-3 pointer-coarse:h-11 ${undecided ? 'opacity-50' : ''}`}
                />
                <Field orientation="horizontal" className="min-h-8 pointer-coarse:min-h-11">
                  <Checkbox id="onboarding-undecided" className="cursor-pointer hover:border-fg-3" checked={undecided} onCheckedChange={(checked) => setUndecided(checked === true)} />
                  <FieldLabel htmlFor="onboarding-undecided" className="cursor-pointer font-normal hover:text-fg">
                    {msg.undecided}
                  </FieldLabel>
                </Field>
                {routine.exam && (tried || examDate !== null) && <FieldError>{routine.exam}</FieldError>}
              </Field>
              <Field data-invalid={tried && !!routine.hours}>
                <Explained about={msg.hours} text={msg.tips.hours}>
                  <FieldLabel htmlFor="onboarding-hours">{msg.hours}</FieldLabel>
                </Explained>
                <Input
                  id="onboarding-hours"
                  className={`num ${INPUT} ${HOVER}`}
                  inputMode="decimal"
                  required
                  value={hoursText}
                  onInput={(e) => setHoursText(e.currentTarget.value)}
                  {...invalid('onboarding-hours', tried && routine.hours)}
                />
                <Wrong id="onboarding-hours" error={tried && routine.hours} />
                {hours !== null && (
                  <output for="onboarding-hours" class="num text-sm font-semibold">
                    {ramping
                      ? msg.weeklyRamp(RAMP_WEEKS, formatDecimal(schedule[0] * 7), formatDecimal(hours * 7))
                      : msg.weekly(formatDecimal(hours * 7))}
                  </output>
                )}
                <FieldDescription className="text-xs">{msg.hoursHint}</FieldDescription>
              </Field>
            </div>
            {schedule && (
              <Alert className="gap-y-2 border-line bg-surface p-4">
                <Sprout class="text-ok" aria-hidden="true" />
                <AlertTitle>{msg.adviceTitle}</AlertTitle>
                <AlertDescription>
                  <p>{msg.advice(RAMP_CAP, RAMP_WEEKS)}</p>
                  {ramping && (
                    <p class="mt-2 text-foreground" role="status">
                      {msg.capped(RAMP_WEEKS, formatDecimal(schedule[0]))}{' '}
                      {schedule.at(-1) === hours ? msg.rises(formatDecimal(hours!), schedule.length) : msg.noRoom(formatDate(date))}
                    </p>
                  )}
                  <div class="mt-4 flex flex-wrap gap-2">
                    <Button variant={ramping ? 'default' : 'outline'} size="lg" aria-pressed={ramping} onClick={() => setRampUp(true)}>
                      {ramping && <Check data-icon="inline-start" aria-hidden="true" />}
                      {msg.apply}
                    </Button>
                    <Button variant={ramping ? 'outline' : 'secondary'} size="lg" aria-pressed={!ramping} onClick={() => setRampUp(false)}>
                      {msg.keep(formatDecimal(hours!))}
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            )}
          </FieldGroup>
        ) : (
          <SchedulingFields
            key="scheduling"
            mode={mode}
            block={block}
            onChange={(mode, block) => {
              setMode(mode);
              setBlock(block);
            }}
          />
        )}
        <div class="mt-8 flex justify-between gap-3 border-t border-line pt-6">
          {step > 0 ? (
            <Button
              variant="outline"
              size="lg"
              className="h-10 px-4 pointer-coarse:h-11"
              onClick={() => {
                setTried(false);
                setStep(step - 1);
              }}
            >
              <ArrowLeft data-icon="inline-start" aria-hidden="true" />
              {msg.back}
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" size="lg" className="h-10 px-4 pointer-coarse:h-11" disabled={saving}>
            {last ? msg.finish : msg.next}
            {!last && <ArrowRight data-icon="inline-end" aria-hidden="true" />}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
