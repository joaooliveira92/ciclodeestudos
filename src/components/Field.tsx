import type { ComponentChildren } from 'preact';

/** A control with its caption; the wrapping label names the control for assistive tech. */
export function Field({ label, class: className = '', children }: { label: string; class?: string; children: ComponentChildren }) {
  return (
    <label class={`block min-w-0 ${className}`}>
      <span class="mb-1 block text-xs text-fg-2">{label}</span>
      {children}
    </label>
  );
}
