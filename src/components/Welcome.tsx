import { Check } from 'lucide-preact';
import { messages } from '../i18n/locale';
import { openSettings } from '../state/settings';
import { PanelHeader } from './PanelHeader';

const msg = messages(
  {
    eyebrow: 'Comece aqui',
    title: 'Monte seu plano de estudos',
    hours: 'Informe as horas que você tem para estudar em cada dia.',
    subjects: 'Adicione as disciplinas: o tempo é dividido entre elas.',
    today: 'Veja o que estudar hoje e comece o cronômetro.',
    done: 'Feito:',
    add: 'Adicionar disciplinas',
    go: 'Ver o que estudar hoje',
    restore: 'Já tenho um backup',
  },
  {
    eyebrow: 'Start here',
    title: 'Build your study plan',
    hours: 'Enter the hours you can study on each day.',
    subjects: 'Add your subjects: the time is shared among them.',
    today: 'See what to study today and start the timer.',
    done: 'Done:',
    add: 'Add subjects',
    go: 'See what to study today',
    restore: 'I have a backup',
  },
);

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
          <a class="btn-primary" href="#hoje">
            {msg.go}
          </a>
        ) : (
          // The subject panel further down owns the manager.
          <button type="button" class="btn-primary" aria-haspopup="dialog" onClick={() => document.querySelector<HTMLElement>('[data-cmd=subjects]')?.click()}>
            {msg.add}
          </button>
        )}
        {!hasSubjects && (
          <button type="button" class="btn" onClick={() => openSettings('dados', 'settings-import')}>
            {msg.restore}
          </button>
        )}
      </div>
    </section>
  );
}
