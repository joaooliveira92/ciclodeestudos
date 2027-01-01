import { CalendarDays, Clock3, UserRound } from 'lucide-preact';
import type { ComponentChildren, ComponentType } from 'preact';
import type { ProfilePatch, StudentProfile } from '../../db/types';
import { formatDecimal } from '../../domain/format';
import { messages } from '../../i18n/locale';
import { useToday } from '../../state/useToday';
import { CommitInput } from '../CommitInput';
import { DatePicker } from '../DatePicker';
import { Field } from '../Field';
import { SlidingNumber } from '../SlidingNumber';
import { Panel } from './Panel';

const msg = messages(
  {
    anonymous: 'Seu nome aqui',
    noEducation: 'Preencha o perfil abaixo',
    weekly: 'CH semanal',
    countdown: 'Até a prova',
    days: (n: number) => (n === 1 ? '1 dia' : `${n} dias`),
    today: 'É hoje!',
    past: 'Já passou',
    noDate: 'Sem data',
    about: 'Sobre você',
    exam: 'Sua prova',
    saved: 'Cada campo é salvo ao sair dele.',
    name: 'Nome',
    education: 'Formação',
    birth: 'Data de nascimento',
    nextExam: 'Próxima prova',
    targetArea: 'Área ou carreira',
    examDate: 'Data da prova',
    approvals: 'Aprovações',
  },
  {
    anonymous: 'Your name here',
    noEducation: 'Fill in the profile below',
    weekly: 'Weekly hours',
    countdown: 'Until the exam',
    days: (n: number) => (n === 1 ? '1 day' : `${n} days`),
    today: 'It’s today!',
    past: 'Already past',
    noDate: 'No date',
    about: 'About you',
    exam: 'Your exam',
    saved: 'Each field is saved when you leave it.',
    name: 'Name',
    education: 'Education',
    birth: 'Date of birth',
    nextExam: 'Next exam',
    targetArea: 'Field or career',
    examDate: 'Exam date',
    approvals: 'Exams passed',
  },
);

/** The first letter of the first and last names. */
function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts
    .filter((_, i) => i === 0 || i === parts.length - 1)
    .map((part) => part[0].toUpperCase())
    .join('');
}

function Stat({ Icon, label, children }: { Icon: ComponentType<{ size?: number; 'aria-hidden'?: 'true' }>; label: string; children: ComponentChildren }) {
  return (
    <div class="min-w-28 flex-1 rounded-lg border border-line bg-panel px-3 py-2 sm:flex-none">
      <p class="flex items-center gap-1.5 text-[11px] text-fg-3">
        <Icon size={12} aria-hidden="true" />
        {label}
      </p>
      <p class="num mt-0.5 text-lg font-semibold whitespace-nowrap">{children}</p>
    </div>
  );
}

interface Props {
  profile: StudentProfile;
  weekly: number;
  onChange: (patch: ProfilePatch) => void;
}

export function ProfileSection({ profile, weekly, onChange }: Props) {
  const today = useToday();
  const left = profile.exam_date === null ? null : Math.round((Date.parse(profile.exam_date) - Date.parse(today)) / 86_400_000);
  const letters = initials(profile.full_name);
  return (
    <div class="space-y-4">
      <Panel class="flex flex-wrap items-center gap-4 bg-[radial-gradient(120%_140%_at_0%_0%,color-mix(in_srgb,var(--series)_18%,transparent),transparent_60%)]">
        <span class="flex size-14 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface text-lg font-semibold" aria-hidden="true">
          {letters || <UserRound size={22} />}
        </span>
        <div class="min-w-0 flex-1 basis-40">
          <p class={`truncate text-base font-semibold ${letters ? '' : 'text-fg-3'}`}>{profile.full_name || msg.anonymous}</p>
          <p class="truncate text-xs text-fg-2">{profile.education || msg.noEducation}</p>
        </div>
        <div class="flex w-full gap-2 sm:w-auto">
          <Stat Icon={Clock3} label={msg.weekly}>
            <SlidingNumber value={formatDecimal(weekly)} /> h
          </Stat>
          <Stat Icon={CalendarDays} label={msg.countdown}>
            {left === null ? <span class="text-fg-3">{msg.noDate}</span> : left > 0 ? msg.days(left) : left === 0 ? msg.today : msg.past}
          </Stat>
        </div>
      </Panel>

      <Panel title={msg.about}>
        <div class="grid gap-3 sm:grid-cols-6">
          <Field label={msg.name} class="sm:col-span-6">
            <CommitInput class="field w-full" value={profile.full_name} onCommit={(fullName) => onChange({ fullName })} />
          </Field>
          <Field label={msg.education} class="sm:col-span-4">
            <CommitInput class="field w-full" value={profile.education} onCommit={(education) => onChange({ education })} />
          </Field>
          <Field label={msg.birth} class="sm:col-span-2">
            <DatePicker label={msg.birth} value={profile.birth_date} onChange={(birthDate) => onChange({ birthDate })} />
          </Field>
        </div>
      </Panel>

      <Panel title={msg.exam}>
        <div class="grid gap-3 sm:grid-cols-6">
          <Field label={msg.nextExam} class="sm:col-span-4">
            <CommitInput class="field w-full" value={profile.next_exam} onCommit={(nextExam) => onChange({ nextExam })} />
          </Field>
          <Field label={msg.examDate} class="sm:col-span-2">
            <DatePicker label={msg.examDate} value={profile.exam_date} onChange={(examDate) => onChange({ examDate })} />
          </Field>
          <Field label={msg.targetArea} class="sm:col-span-6">
            <CommitInput class="field w-full" value={profile.target_area} onCommit={(targetArea) => onChange({ targetArea })} />
          </Field>
          <Field label={msg.approvals} class="sm:col-span-6">
            <CommitInput class="field w-full" value={profile.approvals} onCommit={(approvals) => onChange({ approvals })} />
          </Field>
        </div>
      </Panel>
      <p class="text-xs text-fg-3">{msg.saved}</p>
    </div>
  );
}
