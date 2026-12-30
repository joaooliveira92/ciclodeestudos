import { Check, Plus, Search } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { CATALOG, normalize, searchCatalog } from '../domain/catalog';

interface Props {
  /** Names already in the cycle, which are shown but cannot be picked again. */
  taken: string[];
  onPick: (name: string) => void;
}

const LIST_ID = 'subject-options';

export function SubjectSearch({ taken, onPick }: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // The field often sits low on the page; bring it up so the suggestions are on screen.
  useEffect(() => {
    if (open && list.current!.getBoundingClientRect().bottom > window.innerHeight) {
      root.current!.scrollIntoView({ block: 'start' });
    }
  }, [open]);

  const used = new Set(taken.map(normalize));
  const groups = searchCatalog(query);
  const typed = query.trim();
  const known = [...taken, ...CATALOG.flatMap((g) => g.names)].some((n) => normalize(n) === normalize(typed));
  const custom = typed !== '' && !known ? typed : null;

  // Keyboard order: every pickable suggestion, then the typed name itself.
  const choices = groups.flatMap((g) => g.names).filter((n) => !used.has(normalize(n)));
  if (custom) choices.push(custom);
  const current = open ? choices[Math.min(active, choices.length - 1)] : undefined;
  const optionId = (name: string) => `subject-option-${normalize(name).replace(/\W+/g, '-')}`;

  useEffect(() => {
    if (current) document.getElementById(optionId(current))?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const pick = (name: string) => {
    onPick(name);
    setQuery('');
    setActive(0);
  };

  const option = (name: string, label = name) => {
    const isUsed = used.has(normalize(name));
    return (
      <li
        key={name}
        id={optionId(name)}
        role="option"
        aria-selected={name === current}
        aria-disabled={isUsed}
        class={`flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 ${
          isUsed ? 'text-fg-3' : 'cursor-pointer hover:bg-surface aria-selected:bg-surface'
        }`}
        // Keeps focus in the input, so several subjects can be picked in a row.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => !isUsed && pick(name)}
      >
        <span class="min-w-0 truncate">{label}</span>
        {isUsed ? (
          <span class="flex shrink-0 items-center gap-1 text-[11px]">
            <Check size={12} aria-hidden="true" /> adicionada
          </span>
        ) : (
          <Plus size={14} class="shrink-0 text-fg-3" aria-hidden="true" />
        )}
      </li>
    );
  };

  return (
    <div ref={root} class="relative scroll-mt-28 border-b border-line px-5 py-3">
      <div class="relative">
        <Search size={14} class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-3" aria-hidden="true" />
        <input
          type="text"
          role="combobox"
          class="field w-full pl-9!"
          placeholder="Buscar matéria, ex.: constitucional"
          aria-label="Buscar matéria"
          aria-expanded={open}
          aria-controls={LIST_ID}
          aria-autocomplete="list"
          aria-activedescendant={current ? optionId(current) : undefined}
          autocomplete="off"
          value={query}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onInput={(e) => {
            setQuery(e.currentTarget.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.isComposing) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const step = e.key === 'ArrowDown' ? 1 : -1;
              if (!open) setOpen(true);
              else if (choices.length) setActive((i) => (Math.min(i, choices.length - 1) + step + choices.length) % choices.length);
            } else if (e.key === 'Enter' && current) {
              e.preventDefault();
              pick(current);
            } else if (e.key === 'Escape') {
              setOpen(false);
              setQuery('');
            }
          }}
        />
      </div>
      <ul
        ref={list}
        id={LIST_ID}
        role="listbox"
        aria-label="Sugestões de matérias"
        hidden={!open}
        class="absolute inset-x-5 top-full z-20 -mt-1.5 max-h-72 overflow-y-auto rounded-lg border border-line-strong bg-panel p-1"
      >
        {groups.map((group) => (
          <li key={group.area} role="presentation">
            <p class="px-2.5 pt-2 pb-1 text-[11px] text-fg-3">{group.area}</p>
            <ul role="group" aria-label={group.area}>
              {group.names.map((name) => option(name))}
            </ul>
          </li>
        ))}
        {custom && option(custom, `Adicionar “${custom}”`)}
        {groups.length === 0 && !custom && <li class="px-2.5 py-2 text-fg-3">Essa matéria já está no ciclo.</li>}
      </ul>
    </div>
  );
}
