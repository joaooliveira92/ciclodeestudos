/** Autocomplete 07, ghost completion (shadcn-space), turned from a component search into the subject picker of the timer bar. */
import { SearchIcon } from 'lucide-preact';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useEffect, useId, useState } from 'preact/hooks';
import { normalize } from '../../../domain/catalog';
import { messages } from '../../../i18n/locale';
import en from '../../../locales/en-US/components/shadcn-space/autocomplete/autocomplete-07';
import pt from '../../../locales/pt-BR/components/shadcn-space/autocomplete/autocomplete-07';

const msg = messages(en, pt);

export interface Choice {
  value: string;
  label: string;
}

interface Props {
  value: string;
  options: Choice[];
  /** Entries that do something instead of being chosen, listed after the matches. */
  actions?: Choice[];
  onChange: (value: string) => void;
  placeholder: string;
  'aria-label': string;
}

const SPRING = { type: 'spring', stiffness: 420, damping: 36 } as const;

/** Whether `label` begins with what was typed, accents and case aside. */
const begins = (label: string, typed: string) => normalize(label.slice(0, typed.length)) === normalize(typed);

export default function Autocomplete07({ value, options, actions = [], onChange, placeholder, ...rest }: Props) {
  const id = useId();
  // Null until something is typed: the field then shows the choice, and the list everything.
  const [typed, setTyped] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const chosen = options.find((o) => o.value === value)?.label ?? '';

  const query = normalize(typed ?? '');
  const matches = options.filter((o) => normalize(o.label).includes(query));
  // The ones beginning with it first; the order is otherwise the cycle's.
  if (query) matches.sort((a, b) => Number(begins(b.label, typed!)) - Number(begins(a.label, typed!)));
  const choices = [...matches, ...actions];
  const index = Math.min(active, choices.length - 1);
  const current = open ? choices[index] : undefined;
  const ghost = typed && current && matches.includes(current) && begins(current.label, typed) ? current.label.slice(typed.length) : '';
  const optionId = (choice: Choice) => `${id}-${choice.value}`;

  useEffect(() => {
    if (current) document.getElementById(optionId(current))?.scrollIntoView({ block: 'nearest' });
  }, [current?.value]);

  const show = () => {
    if (open) return;
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setTyped(null);
  };
  const choose = (choice: Choice) => {
    close();
    onChange(choice.value);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div class="relative">
        <div class="field flex w-full items-center gap-2 focus-within:border-fg-3">
          <SearchIcon size={14} class="shrink-0 text-fg-3" aria-hidden="true" />
          <div class="relative min-w-0 flex-1">
            <div aria-hidden="true" class="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre">
              <span class="invisible">{typed}</span>
              <AnimatePresence initial={false}>
                {ghost && (
                  <motion.span key={current!.value} class="text-fg-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
                    {ghost}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <input
              type="text"
              role="combobox"
              aria-label={rest['aria-label']}
              aria-expanded={open}
              aria-controls={`${id}-list`}
              aria-autocomplete="both"
              aria-activedescendant={current ? optionId(current) : undefined}
              autocomplete="off"
              spellcheck={false}
              value={typed ?? chosen}
              placeholder={placeholder}
              onFocus={(e) => {
                e.currentTarget.select();
                show();
              }}
              onClick={show}
              onBlur={close}
              onInput={(e) => {
                setTyped(e.currentTarget.value);
                setActive(0);
                setOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  if (!open) show();
                  else if (choices.length) setActive((index + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length);
                } else if (e.key === 'Enter' && current) {
                  e.preventDefault();
                  choose(current);
                } else if ((e.key === 'Tab' || e.key === 'ArrowRight') && ghost && e.currentTarget.selectionStart === typed!.length) {
                  e.preventDefault();
                  choose(current!);
                } else if (e.key === 'Escape' && open) {
                  e.preventDefault();
                  close();
                }
              }}
              class="relative w-full min-w-0 bg-transparent text-ellipsis outline-none placeholder:text-fg-3"
            />
          </div>
        </div>

        {open && (
          // Above the field: the bar is at the foot of the page.
          <ul
            id={`${id}-list`}
            role="listbox"
            aria-label={msg.list}
            class="absolute bottom-full left-0 z-20 mb-1.5 max-h-72 w-max max-w-[calc(100vw-2rem)] min-w-full overflow-y-auto rounded-lg border border-line-strong bg-panel p-1 shadow-lg"
          >
            {query && matches.length === 0 && (
              <li role="presentation" class="px-2.5 py-1.5 text-fg-3">
                {msg.none}
              </li>
            )}
            {choices.map((choice, i) => {
              const bold = typed && begins(choice.label, typed) ? typed.length : 0;
              return (
                <li
                  key={choice.value}
                  id={optionId(choice)}
                  role="option"
                  aria-selected={i === index}
                  class="relative cursor-pointer rounded-md px-2.5 py-1.5 pointer-coarse:min-h-11"
                  // Keeps the focus in the field.
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(choice)}
                >
                  {i === index && <motion.span layoutId={`${id}-highlight`} transition={SPRING} class="absolute inset-0 rounded-md bg-surface" />}
                  <span class="relative">
                    <span class="font-semibold">{choice.label.slice(0, bold)}</span>
                    {choice.label.slice(bold)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </MotionConfig>
  );
}
