import { BookOpen, CalendarClock, Database, Download, Languages, RefreshCw, RotateCcw, Search, SunMoon, Target, Timer, Upload, UserRound, X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { downloadBackup, restoreBackup } from '../backup';
import { formatDate } from '../domain/date';
import { chooseAutoBackup, resumeAutoBackup, stopAutoBackup, useAutoBackupStatus } from '../state/autoBackup';
import { useBackupLog, useMayDiscard } from '../state/backupLog';
import type { Backup, ProfilePatch, QuestionTopic, StudentProfile, Subject } from '../db/types';
import { normalize } from '../domain/catalog';
import { confirm } from '../state/confirm';
import { chooseLocale, locale, LOCALES, type Locale } from '../i18n/locale';
import { reopenAfterReload, type SettingsAction, type SettingsSection } from '../state/settings';
import { useTheme, type ThemeChoice } from '../state/theme';
import { chooseShowElapsed, useShowElapsed } from '../state/timer';
import { toast } from '../state/toast';
import { AccuracyTargetForm } from './AccuracyTargetForm';
import { EmptyState } from './EmptyState';
import { ReviewGapsForm } from './ReviewGapsForm';
import { StudentProfileCard } from './StudentProfileCard';
import { SubjectSettings, type SettingsActions } from './SubjectSettings';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';

const msg = messages(
  {
    sections: {
      materias: { title: 'Disciplinas e assuntos', description: 'As disciplinas entram no ciclo de estudos, e os assuntos no Controle de Questões.', terms: 'matérias tópicos edital adicionar' },
      revisoes: { title: 'Intervalos de revisão', description: 'Quantos dias depois da passagem anterior vence cada revisão.', terms: 'dias prazo repetição espaçada' },
      meta: { title: 'Meta de acerto', description: 'O percentual de acerto que você quer alcançar. As cores, os pontos em jogo e os gráficos usam esta meta. Cada disciplina ou assunto pode ter a própria, em Disciplinas e assuntos.', terms: 'porcentagem questões objetivo' },
      cronometro: { title: 'Cronômetro', description: 'O que o relógio mostra numa contagem regressiva, neste aparelho. Clicar duas vezes no relógio também alterna.', terms: 'relógio tempo restante decorrido regressiva' },
      perfil: { title: 'Perfil do aluno', description: 'Seus dados e a próxima prova.', terms: 'nome formação nascimento data aprovações carga horária ch semanal' },
      aparencia: { title: 'Aparência', description: 'Como o app aparece neste aparelho.', terms: 'tema claro escuro cores' },
      idioma: { title: 'Idioma', description: 'O idioma do app neste aparelho. Trocar recarrega a página; o que você digitou não é traduzido.', terms: 'language língua português inglês english' },
      dados: { title: 'Dados e backup', description: 'Tudo fica salvo neste navegador. Exporte um backup para não perder nada ou para levar a outro aparelho.', terms: 'exportar importar restaurar padrões apagar json' },
    },
    theme: 'Tema',
    clock: 'O relógio mostra',
    timeLeft: 'Tempo restante',
    timeElapsed: 'Tempo decorrido',
    themes: { system: 'Igual ao sistema', light: 'Claro', dark: 'Escuro' },
    language: 'Idioma',
    languageNotKept: 'O navegador não deixa guardar a escolha do idioma.',
    exportTitle: 'Exportar',
    exportText: 'Baixa um arquivo com todos os seus dados.',
    lastBackup: (date: string) => `Último backup neste aparelho: ${date}.`,
    noBackup: 'Nenhum backup feito neste aparelho.',
    mayDiscard: 'O navegador pode apagar os dados para liberar espaço. Mantenha um backup recente.',
    autoTitle: 'Backup automático',
    autoOff: 'Grava o backup num arquivo escolhido por você, a cada mudança. Numa pasta sincronizada, há uma cópia fora deste aparelho.',
    autoOn: (file: string) => `Gravando em “${file}” a cada mudança.`,
    autoPaused: (file: string) => `O navegador precisa da sua permissão para voltar a gravar em “${file}”.`,
    autoFailed: (file: string) => `Não foi possível gravar em “${file}”.`,
    autoChoose: 'Escolher arquivo',
    autoResume: 'Reativar',
    autoStop: 'Desligar',
    exportButton: 'Exportar backup',
    importTitle: 'Restaurar',
    importText: 'Substitui os dados atuais pelos de um arquivo de backup.',
    importButton: 'Restaurar backup',
    resetTitle: 'Começar do zero',
    resetText: 'Apaga todos os dados deste navegador.',
    resetButton: 'Restaurar padrões',
    resetQuestion: 'Restaurar padrões?',
    resetWarning: 'Apaga disciplinas, módulos, horas, perfil, avanço, intervalos de revisão, meta de acerto e todo o histórico de questões e de horas estudadas. Não há como desfazer.',
    eraseAll: 'Apagar tudo',
    backupFile: 'Arquivo de backup',
    gapsSaved: 'Intervalos de revisão salvos.',
    targetSaved: 'Meta de acerto salva.',
    heading: 'Configurações',
    search: 'Buscar configurações',
    categories: 'Categorias',
    nothing: 'Nada encontrado',
    noMatch: (query: string) => `Nenhuma configuração corresponde a “${query}”.`,
  },
  {
    sections: {
      materias: { title: 'Subjects and topics', description: 'Subjects go into the study cycle, topics into the Question Tracker.', terms: 'disciplines syllabus exam notice add' },
      revisoes: { title: 'Review intervals', description: 'How many days after the previous pass each review is due.', terms: 'days schedule spaced repetition' },
      meta: { title: 'Accuracy target', description: 'The share of correct answers you want to reach. Colors, points at stake and charts use this target. Each subject or topic can have its own, under Subjects and topics.', terms: 'percentage questions goal' },
      cronometro: { title: 'Timer', description: 'What the clock shows during a countdown, on this device. Double-clicking the clock switches it too.', terms: 'clock time left remaining elapsed countdown' },
      perfil: { title: 'Student profile', description: 'Your details and your next exam.', terms: 'name education birth date approvals weekly hours' },
      aparencia: { title: 'Appearance', description: 'How the app looks on this device.', terms: 'theme light dark colors' },
      idioma: { title: 'Language', description: 'The language of the app on this device. Changing it reloads the page; what you typed is not translated.', terms: 'idioma portuguese english português' },
      dados: { title: 'Data and backup', description: 'Everything is saved in this browser. Export a backup so you lose nothing, or to move to another device.', terms: 'export import restore defaults erase json' },
    },
    theme: 'Theme',
    clock: 'The clock shows',
    timeLeft: 'Time left',
    timeElapsed: 'Elapsed time',
    themes: { system: 'Same as system', light: 'Light', dark: 'Dark' },
    language: 'Language',
    languageNotKept: 'The browser doesn’t allow the language choice to be saved.',
    exportTitle: 'Export',
    exportText: 'Downloads a file with all your data.',
    lastBackup: (date: string) => `Last backup on this device: ${date}.`,
    noBackup: 'No backup made on this device.',
    mayDiscard: 'The browser may delete the data to free up space. Keep a recent backup.',
    autoTitle: 'Automatic backup',
    autoOff: 'Writes the backup to a file you choose, after each change. In a synced folder, a copy leaves this device.',
    autoOn: (file: string) => `Writing to “${file}” after each change.`,
    autoPaused: (file: string) => `The browser needs your permission to write to “${file}” again.`,
    autoFailed: (file: string) => `Could not write to “${file}”.`,
    autoChoose: 'Choose file',
    autoResume: 'Resume',
    autoStop: 'Turn off',
    exportButton: 'Export backup',
    importTitle: 'Restore',
    importText: 'Replaces the current data with a backup file’s.',
    importButton: 'Restore backup',
    resetTitle: 'Start over',
    resetText: 'Erases all data in this browser.',
    resetButton: 'Restore defaults',
    resetQuestion: 'Restore defaults?',
    resetWarning: 'Erases subjects, modules, hours, profile, progress, review intervals, accuracy target and the whole history of questions and study hours. This can’t be undone.',
    eraseAll: 'Erase everything',
    backupFile: 'Backup file',
    gapsSaved: 'Review intervals saved.',
    targetSaved: 'Accuracy target saved.',
    heading: 'Settings',
    search: 'Search settings',
    categories: 'Categories',
    nothing: 'Nothing found',
    noMatch: (query: string) => `No setting matches “${query}”.`,
  },
);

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
const SECTIONS = (
  [
    ['materias', BookOpen],
    ['revisoes', CalendarClock],
    ['meta', Target],
    ['cronometro', Timer],
    ['perfil', UserRound],
    ['aparencia', SunMoon],
    ['idioma', Languages],
    ['dados', Database],
  ] as const
).map(([id, Icon]) => ({ id, Icon, ...msg.sections[id] }));

/** Each in its own language, so that it can be found by someone who reads only that one. */
const LANGUAGES: Record<Locale, string> = { 'pt-BR': 'Português (Brasil)', 'en-US': 'English (US)' };

const THEMES: [ThemeChoice, string][] = [
  ['system', msg.themes.system],
  ['light', msg.themes.light],
  ['dark', msg.themes.dark],
];

function Appearance() {
  const { choice, choose } = useTheme();
  return (
    <fieldset class="space-y-1">
      <legend class="mb-2 text-[13px] font-medium">{msg.theme}</legend>
      {THEMES.map(([value, label]) => (
        <label key={value} class="flex cursor-pointer items-center gap-2 text-[13px] pointer-coarse:min-h-11">
          <input type="radio" name="theme" checked={choice === value} onChange={() => choose(value)} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

function Clock() {
  const showElapsed = useShowElapsed();
  return (
    <fieldset class="space-y-1">
      <legend class="mb-2 text-[13px] font-medium">{msg.clock}</legend>
      {[false, true].map((elapsed) => (
        <label key={String(elapsed)} class="flex cursor-pointer items-center gap-2 text-[13px] pointer-coarse:min-h-11">
          <input type="radio" name="clock" checked={showElapsed === elapsed} onChange={() => chooseShowElapsed(elapsed)} />
          {elapsed ? msg.timeElapsed : msg.timeLeft}
        </label>
      ))}
    </fieldset>
  );
}

function Language() {
  return (
    <fieldset class="space-y-1">
      <legend class="mb-2 text-[13px] font-medium">{msg.language}</legend>
      {LOCALES.map((value) => (
        <label key={value} lang={value} class="flex cursor-pointer items-center gap-2 text-[13px] pointer-coarse:min-h-11">
          <input
            type="radio"
            name="language"
            checked={locale === value}
            onChange={() => {
              reopenAfterReload('idioma');
              if (!chooseLocale(value)) toast({ tone: 'error', title: msg.languageNotKept });
            }}
          />
          {LANGUAGES[value]}
        </label>
      ))}
    </fieldset>
  );
}

function Action({ command, title, description, label, Icon, danger = false, onClick }: {
  /** Rows reachable by a keyboard command name it. */
  command?: SettingsAction;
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
  const { last } = useBackupLog();
  const mayDiscard = useMayDiscard();
  const auto = useAutoBackupStatus();
  const stuck = auto.mode === 'paused' || auto.mode === 'failed';
  // Asked for by its keyboard command.
  useEffect(() => {
    if (action) list.current!.querySelector<HTMLElement>(`[data-cmd=${action}]`)!.click();
  }, []);
  return (
    <div ref={list} class="divide-y divide-line">
      <Action
        command="settings-export"
        title={msg.exportTitle}
        description={`${msg.exportText} ${last === null ? msg.noBackup : msg.lastBackup(formatDate(last))}`}
        label={msg.exportButton}
        Icon={Download}
        onClick={() => void downloadBackup(onExport)}
      />
      {(auto.mode === 'off' || auto.mode === 'on' || stuck) && (
        <>
          <Action
            title={msg.autoTitle}
            description={
              auto.mode === 'on'
                ? msg.autoOn(auto.name)
                : auto.mode === 'paused'
                  ? msg.autoPaused(auto.name)
                  : auto.mode === 'failed'
                    ? msg.autoFailed(auto.name)
                    : msg.autoOff
            }
            label={auto.mode === 'on' ? msg.autoStop : stuck ? msg.autoResume : msg.autoChoose}
            Icon={RefreshCw}
            onClick={() => void (auto.mode === 'on' ? stopAutoBackup() : stuck ? resumeAutoBackup() : chooseAutoBackup())}
          />
          {stuck && (
            <div class="flex justify-end py-2">
              <button type="button" class="btn" onClick={() => void stopAutoBackup()}>
                {msg.autoStop}
              </button>
            </div>
          )}
        </>
      )}
      <Action
        command="settings-import"
        title={msg.importTitle}
        description={msg.importText}
        label={msg.importButton}
        Icon={Upload}
        onClick={() => file.current!.click()}
      />
      <Action
        command="settings-reset"
        title={msg.resetTitle}
        description={msg.resetText}
        label={msg.resetButton}
        Icon={RotateCcw}
        danger
        onClick={() =>
          void confirm({
            title: msg.resetQuestion,
            description: msg.resetWarning,
            confirmLabel: msg.eraseAll,
          }).then((yes) => yes && onReset())
        }
      />
      {mayDiscard && <p class="py-3 text-xs text-warn">{msg.mayDiscard}</p>}
      <input
        ref={file}
        type="file"
        class="hidden"
        accept="application/json,.json"
        aria-label={msg.backupFile}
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
          {msg.heading}
        </h2>
        <label class="relative ml-auto min-w-0 flex-1 sm:max-w-xs">
          <span class="sr-only">{msg.search}</span>
          <Search size={14} class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-3" aria-hidden="true" />
          <input
            type="search"
            class="field w-full pl-9!"
            placeholder={msg.search}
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
        <button type="button" class="btn w-8 shrink-0 px-0!" onClick={onClose} aria-label={common.close} title={common.close}>
          <X size={14} aria-hidden="true" />
        </button>
      </header>

      <div class="flex min-h-0 flex-1 flex-col sm:flex-row">
        <nav class="shrink-0 overflow-x-auto border-b border-line p-2 sm:w-52 sm:overflow-y-auto sm:border-r sm:border-b-0" aria-label={msg.categories}>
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
                        toast({ title: msg.gapsSaved });
                      }}
                    />
                  )}
                  {section.id === 'meta' && (
                    <AccuracyTargetForm
                      target={props.accuracyTarget}
                      onSave={(percent) => {
                        props.onSetAccuracyTarget(percent);
                        toast({ title: msg.targetSaved });
                      }}
                    />
                  )}
                  {section.id === 'cronometro' && <Clock />}
                  {section.id === 'perfil' && <StudentProfileCard profile={props.profile} weekly={props.weekly} onChange={props.onUpdateProfile} />}
                  {section.id === 'aparencia' && <Appearance />}
                  {section.id === 'idioma' && <Language />}
                  {section.id === 'dados' && <Data action={props.action} onExport={props.onExport} onImport={props.onImport} onReset={props.onReset} />}
                </div>
              </div>
            )}
          </section>
        ) : (
          <div class="m-auto">
            <EmptyState icon={Search} title={msg.nothing}>
              {msg.noMatch(query)}
            </EmptyState>
          </div>
        )}
      </div>
    </>
  );
}
