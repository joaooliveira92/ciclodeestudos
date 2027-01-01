import { useState } from 'preact/hooks';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { MAX_ACCURACY_TARGET, MIN_ACCURACY_TARGET } from '../../db/types';
import { common } from '../../i18n/common';
import { messages } from '../../i18n/locale';
import { Panel } from './Panel';
import { SaveBar } from './SaveBar';

const msg = messages(
  {
    range: (min: number, max: number) => `Use um número inteiro de ${min} a ${max}.`,
    label: 'Meta de acerto em porcentagem',
    slider: 'Ajustar a meta de acerto',
    title: 'Sua meta geral',
    hint: 'Arraste, escolha um atalho ou digite o número.',
    shortcuts: 'Atalhos',
    meaning: (right: number) => `É o mesmo que acertar ${right} de cada 20 questões.`,
  },
  {
    range: (min: number, max: number) => `Use a whole number from ${min} to ${max}.`,
    label: 'Accuracy target in percent',
    slider: 'Adjust the accuracy target',
    title: 'Your overall target',
    hint: 'Drag, pick a shortcut or type the number.',
    shortcuts: 'Shortcuts',
    meaning: (right: number) => `That is ${right} correct out of every 20 questions.`,
  },
);

const SHORTCUTS = [70, 80, 85, 90];
const ARC = Math.PI * 80;

export function TargetSection({ target, onSave }: { target: number; onSave: (percent: number) => void }) {
  const [text, setText] = useState(String(target));
  const [error, setError] = useState('');
  const typed = /^\d+$/.test(text.trim()) ? Number(text) : NaN;
  const valid = typed >= MIN_ACCURACY_TARGET && typed <= MAX_ACCURACY_TARGET;
  // What the gauge shows while the field holds something else.
  const shown = valid ? typed : target;

  const set = (next: string) => {
    setText(next);
    setError('');
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return setError(msg.range(MIN_ACCURACY_TARGET, MAX_ACCURACY_TARGET));
        onSave(typed);
      }}
    >
      <Panel title={msg.title} hint={msg.hint}>
        <div class="mx-auto flex max-w-sm flex-col items-center">
          <div class="relative w-full max-w-64">
            <svg viewBox="0 0 200 108" class="block w-full" aria-hidden="true">
              <path d="M20 100a80 80 0 0 1 160 0" fill="none" stroke="var(--line)" stroke-width="14" stroke-linecap="round" />
              <path
                d="M20 100a80 80 0 0 1 160 0"
                fill="none"
                stroke="var(--ok)"
                stroke-width="14"
                stroke-linecap="round"
                stroke-dasharray={`${(shown / 100) * ARC} ${ARC * 2}`}
                class="transition-[stroke-dasharray] duration-300 motion-reduce:transition-none"
              />
            </svg>
            <label class="absolute inset-x-0 bottom-0 flex items-baseline justify-center gap-0.5">
              <span class="sr-only">{msg.label}</span>
              <input
                class="num w-[3ch] rounded-md bg-transparent text-right text-5xl font-semibold tracking-tight hover:bg-surface focus:bg-surface"
                inputMode="numeric"
                autocomplete="off"
                aria-invalid={error !== ''}
                value={text}
                onInput={(e) => set(e.currentTarget.value)}
              />
              <span class="text-xl text-fg-3">%</span>
            </label>
          </div>
          <p class="mt-3 text-center text-xs text-fg-2">{msg.meaning(Math.round(shown / 5))}</p>
          <div class="mt-5 w-full">
            <Slider
              thumbLabel={msg.slider}
              min={MIN_ACCURACY_TARGET}
              max={MAX_ACCURACY_TARGET}
              value={[shown]}
              onValueChange={(next) => set(String(Array.isArray(next) ? next[0] : next))}
            />
            <div class="num mt-1.5 flex justify-between text-[11px] text-fg-3" aria-hidden="true">
              <span>{MIN_ACCURACY_TARGET}%</span>
              <span>{MAX_ACCURACY_TARGET}%</span>
            </div>
          </div>
          <div class="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label={msg.shortcuts}>
            {SHORTCUTS.map((percent) => (
              <Button
                key={percent}
                variant={shown === percent ? 'default' : 'outline'}
                className="num rounded-full px-3.5 pointer-coarse:min-h-11"
                aria-pressed={shown === percent}
                onClick={() => set(String(percent))}
              >
                {percent}%
              </Button>
            ))}
          </div>
          {error && (
            <p class="mt-3 text-xs text-danger" role="alert">
              {error}
            </p>
          )}
        </div>
      </Panel>
      <SaveBar dirty={text.trim() !== String(target)} onDiscard={() => set(String(target))} label={common.save} />
    </form>
  );
}
