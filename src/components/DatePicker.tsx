import { Calendar } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import { formatDate } from '../domain/date';
import { loadFailed } from '../lazy';
import { DatePopup } from '../views';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/DatePicker';
import pt from '../locales/pt-BR/components/DatePicker';

const msg = messages(en, pt);

interface Props {
  /** Names the button, followed by the chosen date. */
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  clearable?: boolean;
  placeholder?: string;
  class?: string;
  /** Off where many dates sit side by side and the icons would only add noise. */
  icon?: boolean;
}

export function DatePicker({ label, value, onChange, clearable = true, placeholder = msg.placeholder, class: className = 'field w-full', icon = true }: Props) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  // Stays mounted after the first use, so the popover can close itself properly.
  const [used, setUsed] = useState(false);
  const text = value === null ? placeholder : formatDate(value);

  const toggle = () => {
    if (open) return setOpen(false);
    DatePopup.need().then(() => {
      setUsed(true);
      setOpen(true);
    }, loadFailed);
  };

  return (
    <>
      <button
        ref={anchor}
        type="button"
        class={`inline-flex cursor-pointer items-center justify-between gap-2 text-left ${className}`}
        aria-label={`${label}: ${value === null ? msg.noDate : text}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
        onPointerEnter={DatePopup.warm}
        onFocus={DatePopup.warm}
      >
        <span class={`num truncate ${value === null ? 'text-fg-3' : ''}`}>{text}</span>
        {icon && <Calendar size={14} class="shrink-0 text-fg-3" aria-hidden="true" />}
      </button>
      {used && (
        <DatePopup
          anchor={anchor}
          open={open}
          label={label}
          value={value}
          onSelect={onChange}
          onClose={() => setOpen(false)}
          clearable={clearable}
        />
      )}
    </>
  );
}
