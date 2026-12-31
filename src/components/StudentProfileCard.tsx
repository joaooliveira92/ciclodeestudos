import type { ProfilePatch, StudentProfile } from '../db/types';
import { formatDecimal } from '../domain/format';
import { CommitInput } from './CommitInput';
import { DatePicker } from './DatePicker';
import { Field } from './Field';
import { SlidingNumber } from './SlidingNumber';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    weekly: 'CH semanal:',
    name: 'Nome',
    education: 'Formação',
    birth: 'Data de nascimento',
    nextExam: 'Próxima prova',
    examDate: 'Data da prova',
    approvals: 'Aprovações',
  },
  {
    weekly: 'Weekly hours:',
    name: 'Name',
    education: 'Education',
    birth: 'Date of birth',
    nextExam: 'Next exam',
    examDate: 'Exam date',
    approvals: 'Exams passed',
  },
);

interface Props {
  profile: StudentProfile;
  weekly: number;
  onChange: (patch: ProfilePatch) => void;
}

export function StudentProfileCard({ profile, weekly, onChange }: Props) {
  return (
    <>
      <p class="mb-4 text-xs text-fg-2">
        {msg.weekly} <span class="num font-medium text-fg"><SlidingNumber value={formatDecimal(weekly)} /> h</span>
      </p>
      <div class="grid gap-3 sm:grid-cols-6">
        <Field label={msg.name} class="sm:col-span-3">
          <CommitInput class="field w-full" value={profile.full_name} onCommit={(fullName) => onChange({ fullName })} />
        </Field>
        <Field label={msg.education} class="sm:col-span-3">
          <CommitInput class="field w-full" value={profile.education} onCommit={(education) => onChange({ education })} />
        </Field>
        <Field label={msg.birth} class="sm:col-span-2">
          <DatePicker label={msg.birth} value={profile.birth_date} onChange={(birthDate) => onChange({ birthDate })} />
        </Field>
        <Field label={msg.nextExam} class="sm:col-span-2">
          <CommitInput class="field w-full" value={profile.next_exam} onCommit={(nextExam) => onChange({ nextExam })} />
        </Field>
        <Field label={msg.examDate} class="sm:col-span-2">
          <DatePicker label={msg.examDate} value={profile.exam_date} onChange={(examDate) => onChange({ examDate })} />
        </Field>
        <Field label={msg.approvals} class="sm:col-span-4">
          <CommitInput class="field w-full" value={profile.approvals} onCommit={(approvals) => onChange({ approvals })} />
        </Field>
      </div>
    </>
  );
}
