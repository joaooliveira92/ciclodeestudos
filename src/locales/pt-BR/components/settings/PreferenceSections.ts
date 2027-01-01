import type en from '../../../en-US/components/settings/PreferenceSections';

const pt: typeof en = {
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
  /** How this language introduces itself in the switcher, whichever one is in use. */
  own: { name: 'Português (Brasil)', hello: 'Olá!', wish: 'Bons estudos' },
  languageNotKept: 'O navegador não deixa guardar a escolha do idioma.',
};

export default pt;
