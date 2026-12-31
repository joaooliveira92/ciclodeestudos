import { BookOpen, CalendarClock, Database, Download, RotateCcw, Search, SunMoon, Target, Upload, UserRound, X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { downloadBackup, restoreBackup } from '../backup';
import type { Backup, ProfilePatch, QuestionTopic, StudentProfile, Subject } from '../db/types';
import { normalize } from '../domain/catalog';
import { confirm } from '../state/confirm';
import type { SettingsAction, SettingsSection } from '../state/settings';
import { useTheme, type ThemeChoice } from '../state/theme';
import { toast } from '../state/toast';
import { AccuracyTargetForm } from './AccuracyTargetForm';
import { EmptyState } from './EmptyState';
import { ReviewGapsForm } from './ReviewGapsForm';
import { StudentProfileCard } from './StudentProfileCard';
import { SubjectSettings, type SettingsActions } from './SubjectSettings';

export interface PreferenceProps extends SettingsActions {
  subjects: Subject[];
  questions: QuestionTopic[];
  profile: StudentProfile;
  weekly: number;
  onUpdateProfile: (patch: ProfilePatch) => void;
  reviewGaps: number[];
  onSetReviewGaps: (gaps: number[]) => void;
  accuracyTarget: number;
  onSetAccuracyTarget: (percent: number) => void;
  onReset: () => void;
  onExport: () => Promise<Backup>;
  onImport: (data: unknown) => Promise<void>;
}

interface Props extends PreferenceProps {
  titleId: string;
  initial: SettingsSection;
  action?: SettingsAction;
  onClose: () => void;
}

/** `terms` are the other words a search may use for a section. */
const SECTIONS = [
  { id: 'materias', title: 'Disciplinas e assuntos', Icon: BookOpen, description: 'As disciplinas entram no ciclo de estudos, e os assuntos no Controle de Questões.', terms: 'matérias tópicos edital adicionar' },
  { id: 'revisoes', title: 'Intervalos de revisão', Icon: CalendarClock, description: 'Quantos dias depois da passagem anterior vence cada revisão.', terms: 'dias prazo repetição espaçada' },
  { id: 'meta', title: 'Meta de acerto', Icon: Target, description: 'O percentual de acerto que você quer alcançar. As cores, os pontos em jogo e os gráficos usam esta meta. Cada disciplina ou assunto pode ter a própria, em Disciplinas e assuntos.', terms: 'porcentagem questões objetivo' },
  { id: 'perfil', title: 'Perfil do aluno', Icon: UserRound, description: 'Seus dados e a próxima prova.', terms: 'nome formação nascimento data aprovações carga horária ch semanal' },
  { id: 'aparencia', title: 'Aparência', Icon: SunMoon, description: 'Como o app aparece neste aparelho.', terms: 'tema claro escuro cores' },
  { id: 'dados', title: 'Dados e backup', Icon: Database, description: 'Tudo fica salvo neste navegador. Exporte um backup para não perder nada ou para levar a outro aparelho.', terms: 'exportar importar restaurar padrões apagar json' },
] as const;

const THEMES: [ThemeChoice, string][] = [
  ['system', 'Igual ao sistema'],
  ['light', 'Claro'],
  ['dark', 'Escuro'],
];

function Appearance() {
  const { choice, choose } = useTheme();
  return (
    <fieldset class="space-y-1">
      <legend class="mb-2 text-[13px] font-medium">Tema</legend>
      {THEMES.map(([value, label]) => (
        <label key={value} class="flex cursor-pointer items-center gap-2 text-[13px] pointer-coarse:min-h-11">
          <input type="radio" name="theme" checked={choice === value} onChange={() => choose(value)} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

function Action({ command, title, description, label, Icon, danger = false, onClick }: {
  command: SettingsAction;
  title: string;
  description: string;
  label: string;
  Icon: typeof Download;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <div class="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0">
      <div class="min-w-0 flex-1 basis-60">
        <h4 class="text-[13px] font-medium">{title}</h4>
        <p class="mt-0.5 text-xs text-fg-2">{description}</p>
      </div>
      <button type="button" class={`btn ${danger ? 'text-danger!' : ''}`} data-cmd={command} onClick={onClick}>
        <Icon size={14} aria-hidden="true" />
        {label}
      </button>
    </div>
  );
}

function Data({ action, onExport, onImport, onReset }: Pick<Props, 'action' | 'onExport' | 'onImport' | 'onReset'>) {
  const list = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  // Asked for by its keyboard command.
  useEffect(() => {
    if (action) list.current!.querySelector<HTMLElement>(`[data-cmd=${action}]`)!.click();
  }, []);
  return (
    <div ref={list} class="divide-y divide-line">
      <Action
        command="settings-export"
        title="Exportar"
        description="Baixa um arquivo com todos os seus dados."
        label="Exportar backup"
        Icon={Download}
        onClick={() => void downloadBackup(onExport)}
      />
      <Action
        command="settings-import"
        title="Restaurar"
        description="Substitui os dados atuais pelos de um arquivo de backup."
        label="Restaurar backup"
        Icon={Upload}
        onClick={() => file.current!.click()}
      />
      <Action
        command="settings-reset"
        title="Começar do zero"
        description="Apaga todos os dados deste navegador."
        label="Restaurar padrões"
        Icon={RotateCcw}
        danger
        onClick={() =>
          void confirm({
            title: 'Restaurar padrões?',
            description:
              'Apaga disciplinas, módulos, horas, perfil, avanço, intervalos de revisão, meta de acerto e todo o histórico de questões e de horas estudadas. Não há como desfazer.',
            confirmLabel: 'Apagar tudo',
          }).then((yes) => yes && onReset())
        }
      />
      <input
        ref={file}
        type="file"
        class="hidden"
        accept="application/json,.json"
        aria-label="Arquivo de backup"
        onChange={(e) => {
          const input = e.currentTarget;
          const chosen = input.files?.[0];
          // Emptied, so that picking the same file again is noticed.
          input.value = '';
          if (chosen) void restoreBackup(chosen, onImport);
        }}
      />
    </div>
  );
}

/** The app's settings, laid out as in a code editor: a search, the categories and the chosen one. */
export function SettingsDialog({ titleId, initial, onClose, ...props }: Props) {
  const [chosen, setChosen] = useState<SettingsSection>(initial);
  const [query, setQuery] = useState('');
  const words = normalize(query).split(' ').filter(Boolean);
  const matches = SECTIONS.filter((s) => {
    const text = normalize(`${s.title} ${s.description} ${s.terms}`);
    return words.every((word) => text.includes(word));
  });
  const section = matches.find((s) => s.id === chosen) ?? matches[0];

  return (
    <>
      <header class="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
        <h2 id={titleId} class="text-base font-semibold max-sm:sr-only">
          Configurações
        </h2>
        <label class="relative ml-auto min-w-0 flex-1 sm:max-w-xs">
          <span class="sr-only">Buscar configurações</span>
          <Search size={14} class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-3" aria-hidden="true" />
          <input
            type="search"
            class="field w-full pl-9!"
            placeholder="Buscar configurações"
            autocomplete="off"
            value={query}
            onInput={(e) => setQuery(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Escape' || !query) return;
              // Clears the search only; keeps the dialog open.
              e.preventDefault();
              setQuery('');
            }}
          />
        </label>
        <button type="button" class="btn w-8 shrink-0 px-0!" onClick={onClose} aria-label="Fechar" title="Fechar">
          <X size={14} aria-hidden="true" />
        </button>
      </header>

      <div class="flex min-h-0 flex-1 flex-col sm:flex-row">
        <nav class="shrink-0 overflow-x-auto border-b border-line p-2 sm:w-52 sm:overflow-y-auto sm:border-r sm:border-b-0" aria-label="Categorias">
          <ul class="flex gap-0.5 sm:flex-col">
            {matches.map(({ id, title, Icon }) => (
              <li key={id}>
                <button
                  type="button"
                  class={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] whitespace-nowrap pointer-coarse:min-h-11 ${
                    id === section?.id ? 'bg-surface font-medium text-fg' : 'text-fg-2 hover:bg-surface hover:text-fg'
                  }`}
                  aria-current={id === section?.id || undefined}
                  onClick={() => setChosen(id)}
                >
                  <Icon size={14} class="shrink-0" aria-hidden="true" />
                  {title}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {section ? (
          <section class="flex min-h-0 min-w-0 flex-1 flex-col" aria-labelledby="settings-section">
            <header class="border-b border-line px-4 py-3 sm:px-6">
              <h3 id="settings-section" class="text-[15px] font-semibold">
                {section.title}
              </h3>
              <p class="mt-0.5 text-xs text-fg-2">{section.description}</p>
            </header>
            {section.id === 'materias' ? (
              <SubjectSettings
                subjects={props.subjects}
                questions={props.questions}
                onAddSubject={props.onAddSubject}
                onUpdateSubject={props.onUpdateSubject}
                onAddTopic={props.onAddTopic}
                onUpdateTopic={props.onUpdateTopic}
                onDeleteTopic={props.onDeleteTopic}
              />
            ) : (
              <div class="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                <div class={section.id === 'revisoes' || section.id === 'meta' ? 'max-w-sm [&>form]:mt-0' : 'max-w-2xl'}>
                  {section.id === 'revisoes' && (
                    <ReviewGapsForm
                      gaps={props.reviewGaps}
                      onSave={(gaps) => {
                        props.onSetReviewGaps(gaps);
                        toast({ title: 'Intervalos de revisão salvos.' });
                      }}
                    />
                  )}
                  {section.id === 'meta' && (
                    <AccuracyTargetForm
                      target={props.accuracyTarget}
                      onSave={(percent) => {
                        props.onSetAccuracyTarget(percent);
                        toast({ title: 'Meta de acerto salva.' });
                      }}
                    />
                  )}
                  {section.id === 'perfil' && <StudentProfileCard profile={props.profile} weekly={props.weekly} onChange={props.onUpdateProfile} />}
                  {section.id === 'aparencia' && <Appearance />}
                  {section.id === 'dados' && <Data action={props.action} onExport={props.onExport} onImport={props.onImport} onReset={props.onReset} />}
                </div>
              </div>
            )}
          </section>
        ) : (
          <div class="m-auto">
            <EmptyState icon={Search} title="Nada encontrado">
              Nenhuma configuração corresponde a “{query}”.
            </EmptyState>
          </div>
        )}
      </div>
    </>
  );
}
