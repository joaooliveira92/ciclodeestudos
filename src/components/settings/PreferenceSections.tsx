import type { ComponentChildren } from 'preact';
import { chooseLocale, locale, LOCALES, messages, type Locale } from '../../i18n/locale';
import { reopenAfterReload } from '../../state/settings';
import { useTheme, type ThemeChoice } from '../../state/theme';
import { chooseShowElapsed, useShowElapsed } from '../../state/timer';
import { toast } from '../../state/toast';
import { ChoiceCards } from './ChoiceCards';

const msg = messages(
  {
    theme: 'Tema',
    themes: { system: 'Igual ao sistema', light: 'Claro', dark: 'Escuro' },
    themeHints: { system: 'Acompanha o aparelho', light: 'Para ambientes iluminados', dark: 'Para estudar à noite' },
    clock: 'O relógio mostra',
    timeLeft: 'Tempo restante',
    timeLeftHint: 'Quanto falta para acabar o bloco',
    timeElapsed: 'Tempo decorrido',
    timeElapsedHint: 'Quanto você já estudou no bloco',
    left: 'faltam',
    elapsed: 'decorridos',
    language: 'Idioma',
    hello: 'Olá!',
    helloIn: { 'pt-BR': 'Bons estudos', 'en-US': 'Happy studying' },
    languageNotKept: 'O navegador não deixa guardar a escolha do idioma.',
  },
  {
    theme: 'Theme',
    themes: { system: 'Same as system', light: 'Light', dark: 'Dark' },
    themeHints: { system: 'Follows the device', light: 'For bright rooms', dark: 'For studying at night' },
    clock: 'The clock shows',
    timeLeft: 'Time left',
    timeLeftHint: 'How long until the block ends',
    timeElapsed: 'Elapsed time',
    timeElapsedHint: 'How long you have studied in the block',
    left: 'left',
    elapsed: 'elapsed',
    language: 'Language',
    hello: 'Hello!',
    helloIn: { 'pt-BR': 'Bons estudos', 'en-US': 'Happy studying' },
    languageNotKept: 'The browser doesn’t allow the language choice to be saved.',
  },
);

export const themeName = (theme: ThemeChoice) => msg.themes[theme];
export const clockName = (elapsed: boolean) => (elapsed ? msg.timeElapsed : msg.timeLeft);

/** The app in miniature, painted in a fixed palette so that each theme shows as itself. */
function Miniature({ dark }: { dark: boolean }) {
  const [canvas, panel, line, ink] = dark ? ['#000000', '#111111', '#2a2a2a', '#ededed'] : ['#fafafa', '#ffffff', '#e2e2e2', '#171717'];
  return (
    <svg viewBox="0 0 160 96" class="block h-full w-full" preserveAspectRatio="xMidYMid slice">
      <rect width="160" height="96" fill={canvas} />
      <rect width="160" height="14" fill={panel} />
      <circle cx="9" cy="7" r="2.5" fill={ink} />
      <rect x="18" y="5" width="22" height="4" rx="2" fill={line} />
      <rect x="44" y="5" width="22" height="4" rx="2" fill={line} />
      <rect x="10" y="22" width="88" height="64" rx="5" fill={panel} stroke={line} />
      <rect x="104" y="22" width="46" height="64" rx="5" fill={panel} stroke={line} />
      <rect x="18" y="30" width="36" height="5" rx="2.5" fill={ink} />
      {[44, 56, 68].map((y, i) => (
        <g key={y}>
          <rect x="18" y={y} width="72" height="5" rx="2.5" fill={line} />
          <rect x="18" y={y} width={[54, 34, 20][i]} height="5" rx="2.5" fill={['#338ced', '#00a888', '#e76624'][i]} />
        </g>
      ))}
      <circle cx="127" cy="48" r="13" fill="none" stroke={line} stroke-width="5" />
      <path d="M127 35a13 13 0 1 1-12.4 17" fill="none" stroke="#338ced" stroke-width="5" stroke-linecap="round" />
    </svg>
  );
}

export function Appearance() {
  const { choice, choose } = useTheme();
  const previews: Record<ThemeChoice, ComponentChildren> = {
    system: (
      <span class="relative block h-full">
        <Miniature dark />
        <span class="absolute inset-0 [clip-path:polygon(0_0,62%_0,38%_100%,0_100%)]">
          <Miniature dark={false} />
        </span>
      </span>
    ),
    light: <Miniature dark={false} />,
    dark: <Miniature dark />,
  };
  return (
    <ChoiceCards<ThemeChoice>
      label={msg.theme}
      value={choice}
      onChange={choose}
      class="sm:grid-cols-3"
      choices={(['system', 'light', 'dark'] as const).map((value) => ({
        value,
        label: msg.themes[value],
        hint: msg.themeHints[value],
        preview: <span class="block aspect-[5/3]">{previews[value]}</span>,
      }))}
    />
  );
}

/** A 25-minute block, eight minutes in. */
function Dial({ elapsed }: { elapsed: boolean }) {
  const done = 8 / 25;
  const length = 2 * Math.PI * 44;
  return (
    <span class="flex justify-center py-6">
      <span class="relative flex size-32 items-center justify-center">
        <svg viewBox="0 0 100 100" class="absolute inset-0 -rotate-90">
          <circle cx="50" cy="50" r="44" fill="none" stroke="var(--line)" stroke-width="5" />
          <circle
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke="var(--series)"
            stroke-width="5"
            stroke-linecap="round"
            stroke-dasharray={`${(elapsed ? done : 1 - done) * length} ${length}`}
          />
        </svg>
        <span class="text-center">
          <span class="num block text-2xl font-medium">{elapsed ? '08:00' : '17:00'}</span>
          <span class="block text-[11px] text-fg-3">{elapsed ? msg.elapsed : msg.left}</span>
        </span>
      </span>
    </span>
  );
}

export function Clock() {
  const showElapsed = useShowElapsed();
  return (
    <ChoiceCards
      label={msg.clock}
      value={showElapsed ? 'elapsed' : 'left'}
      onChange={(next) => chooseShowElapsed(next === 'elapsed')}
      choices={[
        { value: 'left', label: msg.timeLeft, hint: msg.timeLeftHint, preview: <Dial elapsed={false} /> },
        { value: 'elapsed', label: msg.timeElapsed, hint: msg.timeElapsedHint, preview: <Dial elapsed /> },
      ]}
    />
  );
}

/** Each in its own language, so that it can be found by someone who reads only that one. */
const LANGUAGES: Record<Locale, { name: string; hello: string }> = {
  'pt-BR': { name: 'Português (Brasil)', hello: 'Olá!' },
  'en-US': { name: 'English (US)', hello: 'Hello!' },
};

export function Language() {
  return (
    <ChoiceCards<Locale>
      label={msg.language}
      value={locale}
      onChange={(value) => {
        reopenAfterReload('idioma');
        if (!chooseLocale(value)) toast({ tone: 'error', title: msg.languageNotKept });
      }}
      choices={LOCALES.map((value) => ({
        value,
        lang: value,
        label: LANGUAGES[value].name,
        preview: (
          <span class="flex h-28 flex-col items-center justify-center">
            <span class="text-3xl font-semibold tracking-tight">{LANGUAGES[value].hello}</span>
            <span class="mt-1 text-xs text-fg-3">{msg.helloIn[value]}</span>
          </span>
        ),
      }))}
    />
  );
}
