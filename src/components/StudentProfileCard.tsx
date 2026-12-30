import type { ProfilePatch, StudentProfile } from '../db/types';
import { commitDate, formatDate } from '../domain/date';
import { formatDecimal } from '../domain/format';
import { CommitInput } from './CommitInput';
import { Field } from './Field';
import { PanelHeader } from './PanelHeader';

interface Props {
  profile: StudentProfile;
  weekly: number;
  onChange: (patch: ProfilePatch) => void;
}

export function StudentProfileCard({ profile, weekly, onChange }: Props) {
  return (
    <section class="panel" aria-labelledby="profile-title">
      <PanelHeader id="profile-title" eyebrow="Etapa 2" title="Perfil do aluno">
        <dl class="text-right">
          <dt class="text-[11px] text-fg-3">CH semanal</dt>
          <dd class="num text-xl font-medium">{formatDecimal(weekly)} h</dd>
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
          <CommitInput
            class="field num w-full"
            inputMode="numeric"
            placeholder="DD/MM/AAAA"
            value={formatDate(profile.birth_date)}
            onCommit={(raw) => {
              const birthDate = commitDate(raw);
              if (birthDate !== undefined) onChange({ birthDate });
            }}
          />
        </Field>
        <Field label="Próxima prova" class="sm:col-span-2">
          <CommitInput class="field w-full" value={profile.next_exam} onCommit={(nextExam) => onChange({ nextExam })} />
        </Field>
        <Field label="Data da prova" class="sm:col-span-2">
          <CommitInput
            class="field num w-full"
            inputMode="numeric"
            placeholder="DD/MM/AAAA"
            value={formatDate(profile.exam_date)}
            onCommit={(raw) => {
              const examDate = commitDate(raw);
              if (examDate !== undefined) onChange({ examDate });
            }}
          />
        </Field>
        <Field label="Aprovações" class="sm:col-span-4">
          <CommitInput class="field w-full" value={profile.approvals} onCommit={(approvals) => onChange({ approvals })} />
        </Field>
      </div>
    </section>
  );
}
