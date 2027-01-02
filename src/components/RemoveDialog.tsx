import { useState } from 'preact/hooks';
import { common } from '../i18n/common';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/CurriculumView';
import pt from '../locales/pt-BR/components/CurriculumView';
import { Modal } from './Modal';
import { SelectMenu } from './SelectMenu';

const msg = messages(en, pt);

export interface Handling {
  label: string;
  /** Where a reassignment may go; choosing this way needs one. */
  targets?: { value: string; label: string }[];
  apply: (target: number) => void;
}

export interface Removal {
  title: string;
  /** What is tied to it. */
  impact: string[];
  note?: string;
  confirmLabel: string;
  /** The first is chosen to begin with, so it should be the safest. */
  ways: Handling[];
}

/** A confirmation that says what a removal touches and lets its handling be chosen. */
export function RemoveDialog({ removal, onClose }: { removal: Removal; onClose: () => void }) {
  const { title, impact, note, confirmLabel } = removal;
  // A way with nowhere to reassign to is not offered.
  const ways = removal.ways.filter((w) => w.targets === undefined || w.targets.length > 0);
  const [chosen, setChosen] = useState(0);
  const [target, setTarget] = useState('');
  const way = ways[chosen];

  return (
    <Modal open onClose={onClose} title={title} description={note}>
      {impact.length > 0 && (
        <div class="mt-3 rounded-lg border border-line bg-surface px-3 py-2 text-xs" data-impact>
          <p class="font-medium">{msg.impact}</p>
          <ul class="mt-1 list-disc pl-4 text-fg-2">
            {impact.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      )}
      {ways.length > 1 && (
        <fieldset class="mt-3 space-y-2">
          <legend class="text-xs text-fg-2">{msg.handling}</legend>
          {ways.map((w, i) => (
            <label key={w.label} class="flex items-start gap-2 text-[13px]">
              <input type="radio" name="handling" class="mt-0.5" checked={chosen === i} onChange={() => { setChosen(i); setTarget(''); }} />
              <span>{w.label}</span>
            </label>
          ))}
        </fieldset>
      )}
      {way.targets && (
        <div class="mt-3">
          <SelectMenu aria-label={msg.target} value={target} options={[{ value: '', label: msg.target }, ...way.targets]} onChange={setTarget} />
        </div>
      )}
      <div class="mt-5 flex justify-end gap-2">
        <button type="button" class="btn" onClick={onClose}>
          {common.cancel}
        </button>
        <button
          type="button"
          class="btn border-danger! text-danger!"
          disabled={way.targets !== undefined && target === ''}
          onClick={() => {
            onClose();
            way.apply(Number(target));
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
