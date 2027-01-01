import { BookOpen, CalendarClock, Database, Languages, Search, SunMoon, Target, Timer, UserRound, X } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import type { Backup, ProfilePatch, QuestionTopic, StudentProfile, Subject } from '../db/types';
import { isActive } from '../domain/calc';
import { normalize } from '../domain/catalog';
import { common } from '../i18n/common';
import { locale, messages } from '../i18n/locale';
import type { SettingsAction, SettingsSection } from '../state/settings';
import { useTheme } from '../state/theme';
import { useShowElapsed } from '../state/timer';
import { toast } from '../state/toast';
import { EmptyState } from './EmptyState';
import { DataSection, useBackupSummary } from './settings/DataSection';
import { Appearance, Clock, clockName, Language, themeName } from './settings/PreferenceSections';
import { ProfileSection } from './settings/ProfileSection';
import { ReviewSection } from './settings/ReviewSection';
import { TargetSection } from './settings/TargetSection';
import { SubjectSettings, type SettingsActions } from './SubjectSettings';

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
    groups: { study: 'Estudo', you: 'Você e o app', data: 'Seus dados' },
    gapsSaved: 'Intervalos de revisão salvos.',
    targetSaved: 'Meta de acerto salva.',
    heading: 'Configurações',
    search: 'Buscar configurações',
    clearSearch: 'Limpar busca',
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
    groups: { study: 'Study', you: 'You and the app', data: 'Your data' },
    gapsSaved: 'Review intervals saved.',
    targetSaved: 'Accuracy target saved.',
    heading: 'Settings',
    search: 'Search settings',
    clearSearch: 'Clear search',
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

/** `terms` are the other words a search may use for a section; `hue` is the colour of its icon. */
const SECTIONS = (
  [
    ['materias', BookOpen, 'study', 1],
    ['revisoes', CalendarClock, 'study', 3],
    ['meta', Target, 'study', 6],
    ['cronometro', Timer, 'study', 4],
    ['perfil', UserRound, 'you', 7],
    ['aparencia', SunMoon, 'you', 5],
    ['idioma', Languages, 'you', 2],
    ['dados', Database, 'data', 1],
  ] as const
).map(([id, Icon, group, hue]) => ({ id, Icon, group, hue, ...msg.sections[id] }));

const GROUPS = ['study', 'you', 'data'] as const;

const tint = (hue: number) => ({
  color: `var(--cat-${hue})`,
  background: `color-mix(in srgb, var(--cat-${hue}) 14%, transparent)`,
  borderColor: `color-mix(in srgb, var(--cat-${hue}) 30%, transparent)`,
});

/** What each section is set to, shown beside its name so most questions are answered without opening it. */
function useValues({ subjects, reviewGaps, accuracyTarget }: PreferenceProps): Partial<Record<SettingsSection, string>> {
  const { choice } = useTheme();
  const elapsed = useShowElapsed();
  return {
    materias: String(subjects.filter(isActive).length),
    revisoes: `${reviewGaps.length}×`,
    meta: `${accuracyTarget}%`,
    cronometro: clockName(elapsed).split(' ').at(-1),
    aparencia: themeName(choice).split(' ').at(-1),
    idioma: locale.slice(0, 2).toUpperCase(),
  };
}

/** On a narrow screen the categories scroll sideways: brings the open one into sight. */
const reveal = (element: HTMLElement | null) => element?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

/** The app's settings: a sidebar with a search and the categories, and the chosen one beside it. */
export function SettingsDialog({ titleId, initial, onClose, ...props }: Props) {
  const [chosen, setChosen] = useState<SettingsSection>(initial);
  const [query, setQuery] = useState('');
  const values = useValues(props);
  const backup = useBackupSummary();
  const words = normalize(query).split(' ').filter(Boolean);
  const matches = SECTIONS.filter((s) => {
    const text = normalize(`${s.title} ${s.description} ${s.terms}`);
    return words.every((word) => text.includes(word));
  });
  const section = matches.find((s) => s.id === chosen) ?? matches[0];

  return (
    <div class="relative flex min-h-0 flex-1 flex-col sm:flex-row">
      <aside class="flex shrink-0 flex-col border-b border-line bg-canvas sm:w-60 sm:border-r sm:border-b-0">
        <div class="space-y-3 p-3 pr-14 sm:pr-3">
          <h2 id={titleId} class="px-1.5 pt-1 text-base font-semibold tracking-tight max-sm:sr-only">
            {msg.heading}
          </h2>
          <InputGroup className="h-9 pointer-coarse:h-11">
            <InputGroupAddon>
              <Search aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              className="[&::-webkit-search-cancel-button]:hidden"
              aria-label={msg.search}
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
            {query && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" aria-label={msg.clearSearch} onClick={() => setQuery('')}>
                  <X aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
        </div>

        <nav class="min-h-0 overflow-x-auto px-3 pb-2 sm:flex-1 sm:overflow-y-auto" aria-label={msg.categories}>
          <div class="flex gap-1 sm:flex-col sm:gap-4">
            {GROUPS.map((group) => {
              const inGroup = matches.filter((s) => s.group === group);
              if (!inGroup.length) return null;
              return (
                <div key={group} class="contents sm:block">
                  <p class="mb-1 px-1.5 text-[11px] font-medium text-fg-3 max-sm:hidden">{msg.groups[group]}</p>
                  <ul class="contents sm:block sm:space-y-0.5">
                    {inGroup.map(({ id, title, Icon, hue }) => {
                      const active = id === section?.id;
                      return (
                        <li key={id}>
                          <button
                            ref={active ? reveal : undefined}
                            type="button"
                            class={`flex w-full items-center gap-2.5 rounded-lg border px-1.5 py-1.5 text-left text-[13px] whitespace-nowrap pointer-coarse:min-h-11 max-sm:pr-3 ${
                              active ? 'border-line-strong bg-surface font-medium text-fg' : 'border-transparent text-fg-2 hover:bg-surface hover:text-fg'
                            }`}
                            aria-current={active || undefined}
                            onClick={() => setChosen(id)}
                          >
                            <span class="flex size-6 shrink-0 items-center justify-center rounded-md border" style={tint(hue)}>
                              <Icon size={13} aria-hidden="true" />
                            </span>
                            <span class="min-w-0 flex-1 truncate">{title}</span>
                            {values[id] !== undefined && (
                              <span class="text-[11px] font-normal text-fg-3 capitalize tabular-nums max-sm:hidden" aria-hidden="true">
                                {values[id]}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </nav>

        <div class="border-t border-line p-3 max-sm:hidden">
          <Button
            variant="ghost"
            className="h-auto w-full justify-start gap-2 px-1.5 py-1.5 text-xs font-normal text-fg-2"
            onClick={() => {
              setQuery('');
              setChosen('dados');
            }}
          >
            <span class={`mx-2 size-2 rounded-full ${backup.tone === 'ok' ? 'bg-ok' : 'bg-warn'}`} aria-hidden="true" />
            <span class="truncate">{backup.text}</span>
          </Button>
        </div>
      </aside>

      <Button
        variant="ghost"
        size="icon"
        className="absolute top-3 right-3 z-10 text-fg-2 pointer-coarse:size-11"
        onClick={onClose}
        aria-label={common.close}
        title={common.close}
      >
        <X aria-hidden="true" />
      </Button>

      {section ? (
        <section class="flex min-h-0 min-w-0 flex-1 flex-col" aria-labelledby="settings-section">
          <header class="flex items-start gap-3 border-b border-line px-4 py-4 sm:px-6 sm:pr-16">
            <span class="flex size-10 shrink-0 items-center justify-center rounded-xl border max-sm:hidden" style={tint(section.hue)}>
              <section.Icon size={19} aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <h3 id="settings-section" class="text-lg leading-6 font-semibold tracking-tight">
                {section.title}
              </h3>
              <p class="mt-0.5 max-w-2xl text-xs text-pretty text-fg-2">{section.description}</p>
            </div>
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
              <div key={section.id} class="view-enter mx-auto max-w-2xl">
                {section.id === 'revisoes' && (
                  <ReviewSection
                    gaps={props.reviewGaps}
                    onSave={(gaps) => {
                      props.onSetReviewGaps(gaps);
                      toast({ title: msg.gapsSaved });
                    }}
                  />
                )}
                {section.id === 'meta' && (
                  <TargetSection
                    target={props.accuracyTarget}
                    onSave={(percent) => {
                      props.onSetAccuracyTarget(percent);
                      toast({ title: msg.targetSaved });
                    }}
                  />
                )}
                {section.id === 'cronometro' && <Clock />}
                {section.id === 'perfil' && <ProfileSection profile={props.profile} weekly={props.weekly} onChange={props.onUpdateProfile} />}
                {section.id === 'aparencia' && <Appearance />}
                {section.id === 'idioma' && <Language />}
                {section.id === 'dados' && <DataSection action={props.action} onExport={props.onExport} onImport={props.onImport} onReset={props.onReset} />}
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
  );
}
