import { Check } from 'lucide-preact';
import { messages } from '../i18n/locale';
import { openSettings } from '../state/settings';
import { PanelHeader } from './PanelHeader';
import en from '../locales/en-US/components/Welcome';
import pt from '../locales/pt-BR/components/Welcome';

const msg = messages(en, pt);

/** The way in, shown until something is recorded. */
export function Welcome({ hasHours, hasSubjects }: { hasHours: boolean; hasSubjects: boolean }) {
  const steps = [
    { text: msg.hours, done: hasHours },
    { text: msg.subjects, done: hasSubjects },
    { text: msg.today, done: false },
  ];
  return (
    <section class="panel" aria-labelledby="welcome">
      <PanelHeader id="welcome" eyebrow={msg.eyebrow} title={msg.title} />
      <ol class="space-y-2 px-5 pt-5">
        {steps.map(({ text, done }, i) => (
          <li key={text} class="flex gap-3">
            <span class="num flex w-4 shrink-0 justify-center text-fg-3">
              {done ? <Check size={16} class="text-ok" role="img" aria-label={msg.done} /> : i + 1}
            </span>
            <span class={done ? 'text-fg-2' : ''}>{text}</span>
          </li>
        ))}
      </ol>
      <div class="flex flex-wrap gap-2 px-5 py-5">
        {hasSubjects ? (
          <a class="btn-primary" href="#today">
            {msg.go}
          </a>
        ) : (
          // The subject panel further down owns the manager.
          <button type="button" class="btn-primary" aria-haspopup="dialog" onClick={() => document.querySelector<HTMLElement>('[data-cmd=subjects]')?.click()}>
            {msg.add}
          </button>
        )}
        {!hasSubjects && (
          <button type="button" class="btn" onClick={() => openSettings('data', 'settings-import')}>
            {msg.restore}
          </button>
        )}
      </div>
    </section>
  );
}
