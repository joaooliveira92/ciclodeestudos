import type { ProfilePatch, StudentProfile } from '../db/types';
import { formatDecimal } from '../domain/format';
import { CommitInput } from './CommitInput';
import { DatePicker } from './DatePicker';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';
import { SlidingNumber } from './SlidingNumber';

interface Props {
  profile: StudentProfile;
  weekly: number;
  onChange: (patch: ProfilePatch) => void;
}

export function StudentProfileCard({ profile, weekly, onChange }: Props) {
  return (
    <section class="panel" aria-labelledby="profile-title">
      <PanelHeader id="profile-title" eyebrow="Execução" title="Perfil do aluno">
        <dl class="text-right">
          <dt class="text-[11px] text-fg-3">CH semanal</dt>
          <dd class="num text-xl font-medium"><SlidingNumber value={formatDecimal(weekly)} /> h</dd>
        </dl>
      </PanelHeader>
      <div class="grid gap-3 px-5 py-4 sm:grid-cols-6">
        <Field label="Nome" class="sm:col-span-3">
          <CommitInput class="field w-full" value={profile.full_name} onCommit={(fullName) => onChange({ fullName })} />
        </Field>
        <Field label="Formação" class="sm:col-span-3">
          <CommitInput class="field w-full" value={profile.education} onCommit={(education) => onChange({ education })} />
        </Field>
        <Field label="Data de nascimento" class="sm:col-span-2">
          <DatePicker label="Data de nascimento" value={profile.birth_date} onChange={(birthDate) => onChange({ birthDate })} />
        </Field>
        <Field label="Próxima prova" class="sm:col-span-2">
          <CommitInput class="field w-full" value={profile.next_exam} onCommit={(nextExam) => onChange({ nextExam })} />
        </Field>
        <Field label="Data da prova" class="sm:col-span-2">
          <DatePicker label="Data da prova" value={profile.exam_date} onChange={(examDate) => onChange({ examDate })} />
        </Field>
        <Field label="Aprovações" class="sm:col-span-4">
          <CommitInput class="field w-full" value={profile.approvals} onCommit={(approvals) => onChange({ approvals })} />
        </Field>
      </div>
    </section>
  );
}
