import { ArrowLeft, ArrowRight, Check, Sprout } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EXPERIENCE_LEVELS, type ExperienceLevel, type OnboardingInput } from '../db/types';
import { CAREER_AREAS } from '../domain/areas';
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
    areaPlaceholder: 'Escolha a área',
    otherArea: 'Outra',
    subjects: 'Disciplinas que vamos adicionar',
    subjectsHint: 'Você pode renomear ou remover depois, no Ciclo Pré.',
    noSubjects: 'Você adiciona as disciplinas depois, no Ciclo Pré.',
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
    areaPlaceholder: 'Choose the field',
    otherArea: 'Other',
    subjects: 'Subjects we will add',
    subjectsHint: 'You can rename or remove them later, in Study Cycle.',
    noSubjects: 'You add your subjects later, in Study Cycle.',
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

/** What is wrong with a control, and the link from the control to it. */
const invalid = (id: string, error: unknown) =>
  error ? ({ 'aria-invalid': true, 'aria-describedby': `${id}-error` } as const) : {};

function Wrong({ id, error }: { id: string; error: string | false }) {
  return error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null;
}

/** Taller than the registry's, to give a finger room. */
const INPUT = 'h-10 px-3 pointer-coarse:h-11';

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

  // None for an area outside the list.
  const subjects = CAREER_AREAS.find((a) => a.area === targetArea)?.subjects ?? [];
  const parsed = parseDecimal(hoursText);
  const hours = parsed !== null && parsed >= 0.25 && parsed <= HOURS_MAX ? clampHours(parsed) : null;
  const date = undecided ? null : examDate;
  const errors = [
    {
      name: !fullName.trim() && msg.errors.name,
      area: !targetArea && msg.errors.area,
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
    await onComplete({ fullName, targetArea, goal, level, examDate: date, dailyHours: hours!, rampUp: ramping, subjects });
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
              <Select value={targetArea || null} onValueChange={(value) => setTargetArea(value as string)}>
                <SelectTrigger id="onboarding-area" className="h-10 w-full rounded-lg pointer-coarse:h-11" {...invalid('onboarding-area', tried && profile.area)}>
                  <SelectValue>{(value: string | null) => value ?? <span class="text-fg-3">{msg.areaPlaceholder}</span>}</SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {[...CAREER_AREAS.map((a) => a.area), msg.otherArea].map((area) => (
                    <SelectItem key={area} value={area}>
                      {area}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Wrong id="onboarding-area" error={tried && profile.area} />
              {targetArea && subjects.length === 0 && <FieldDescription>{msg.noSubjects}</FieldDescription>}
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
                <p class="mt-3 text-xs text-fg-3">{msg.subjectsHint}</p>
              </section>
            )}
          </FieldGroup>
        ) : (
          <FieldGroup key="routine" className="gap-7">
            <Field data-invalid={tried && !!routine.goal}>
              <FieldLabel htmlFor="onboarding-goal">{msg.goal}</FieldLabel>
              <Input
                id="onboarding-goal"
                className={INPUT}
                required
                autoFocus
                placeholder={msg.goalPlaceholder}
                value={goal}
                onInput={(e) => setGoal(e.currentTarget.value)}
                {...invalid('onboarding-goal', tried && routine.goal)}
              />
              <Wrong id="onboarding-goal" error={tried && routine.goal} />
            </Field>
            <FieldSet className="gap-3">
              <FieldLegend variant="label">{msg.level}</FieldLegend>
              <RadioGroup aria-label={msg.level} className="gap-3 sm:grid-cols-3" value={level} onValueChange={(value) => setLevel(value as ExperienceLevel)}>
                {EXPERIENCE_LEVELS.map((value) => (
                  <FieldLabel key={value} htmlFor={`onboarding-${value}`} className="border-line-strong has-data-checked:border-fg">
                    <Field orientation="horizontal" className="min-h-11">
                      <RadioGroupItem value={value} id={`onboarding-${value}`} />
                      {msg.levels[value]}
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            </FieldSet>
            <div class="grid items-start gap-7 sm:grid-cols-2 sm:gap-5">
              {/* A past date is wrong as soon as it is picked; a missing one, only on trying to go on. */}
              <Field data-invalid={!!routine.exam && (tried || examDate !== null)}>
                <FieldLabel>{msg.examDate}</FieldLabel>
                <DatePicker
                  label={msg.examDate}
                  value={undecided ? null : examDate}
                  onChange={(value) => {
                    setExamDate(value);
                    setUndecided(false);
                  }}
                  class={`h-10 w-full rounded-lg border border-input px-3 text-sm pointer-coarse:h-11 ${undecided ? 'opacity-50' : ''}`}
                />
                <Field orientation="horizontal" className="min-h-8 pointer-coarse:min-h-11">
                  <Checkbox id="onboarding-undecided" checked={undecided} onCheckedChange={(checked) => setUndecided(checked === true)} />
                  <FieldLabel htmlFor="onboarding-undecided" className="font-normal">
                    {msg.undecided}
                  </FieldLabel>
                </Field>
                {routine.exam && (tried || examDate !== null) && <FieldError>{routine.exam}</FieldError>}
              </Field>
              <Field data-invalid={tried && !!routine.hours}>
                <FieldLabel htmlFor="onboarding-hours">{msg.hours}</FieldLabel>
                <Input
                  id="onboarding-hours"
                  className={`num ${INPUT}`}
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
                      ? msg.weeklyRamp(formatDecimal(schedule[0] * 7), formatDecimal(hours * 7))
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
                  <p>{msg.advice}</p>
                  {ramping && (
                    <p class="mt-2 text-foreground" role="status">
                      {msg.capped(formatDecimal(schedule[0]))}{' '}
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
