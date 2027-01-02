import { CalendarDays, CircleQuestionMark, RefreshCw, Sun, TrendingUp, type LucideIcon } from 'lucide-preact';
import { ACTIVITY_FORMS, ACTIVITY_VIEWS, PROGRESS_VIEWS, type View } from '../state/useView';
import { useCurrentInView } from '../state/useCurrentInView';
import { useThumb } from '../state/useThumb';
import { preloadView } from '../views';
import { localized, messages } from '../i18n/locale';
import en from '../locales/en-US/components/MainNav';
import pt from '../locales/pt-BR/components/MainNav';

const msg = messages(en, pt);

interface Section {
  label: string;
  icon: LucideIcon;
  /** Read out in place of `label`, where the short one needs context. */
  name?: string;
  /** The pages shown as tabs; the first is where the section opens. */
  tabs: readonly (readonly [View, string])[];
  /** Pages of the section that have no tab. */
  also?: readonly View[];
}

const TAB_LABELS = localized((): Record<(typeof ACTIVITY_VIEWS | typeof PROGRESS_VIEWS)[number], string> => ({
  activities: msg.calendar,
  history: msg.history,
  timeline: msg.tracking,
  annual: msg.annual,
  progress: msg.resume,
}));

const tabsOf = (views: readonly (typeof ACTIVITY_VIEWS | typeof PROGRESS_VIEWS)[number][]) => views.map((view) => [view, TAB_LABELS()[view]] as const);

const SECTIONS = localized((): readonly Section[] => [
  { label: msg.today, icon: Sun, tabs: [['today', msg.today]] },
  { label: msg.cycle, icon: RefreshCw, tabs: [['cycle', msg.availability], ['length', msg.length], ['catalog', msg.catalog]] },
  { label: msg.questions, icon: CircleQuestionMark, name: msg.questionControl, tabs: [['questions', msg.topics], ['statistics', msg.stats], ['mocks', msg.mocks]] },
  { label: msg.activities, icon: CalendarDays, tabs: tabsOf(ACTIVITY_VIEWS), also: ACTIVITY_FORMS },
  { label: msg.progress, icon: TrendingUp, tabs: tabsOf(PROGRESS_VIEWS) },
]);

const holds = (section: Section, view: View) =>
  section.tabs.some(([tab]) => tab === view) || !!section.also?.includes(view);

/**
 * The link to a page, fetching its code as soon as the pointer or focus reaches it.
 * A plain mouse press opens it without waiting for the button to come up.
 */
const linkTo = (view: View) => ({
  href: `#${view}`,
  'data-cmd': `go-${view}`,
  onPointerEnter: () => preloadView(view),
  onFocus: () => preloadView(view),
  onPointerDown: (e: PointerEvent) => {
    const plain = e.button === 0 && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
    // Touch waits for the click, so that a swipe over a link still scrolls.
    if (plain && e.pointerType === 'mouse') location.hash = view;
  },
});

const ITEM =
  'inline-flex h-8 pointer-coarse:h-11 items-center gap-1.5 rounded-md border border-transparent px-3 text-[13px] whitespace-nowrap hover:text-fg max-md:h-12 max-md:pointer-coarse:h-12 max-md:w-full max-md:flex-col max-md:justify-center max-md:gap-0.5 max-md:px-0.5 max-md:text-[10px]';

/** The links of the top bar, or on a phone of the bottom one: one per section, none of which opens a menu. */
export function MainNav({ current, className = '' }: { current: View; className?: string }) {
  const thumb = useThumb<HTMLUListElement>();
  return (
    <nav aria-label={msg.mainNav} class={className}>
      <ul ref={thumb.ref} class="thumbed flex list-none items-center gap-1 max-md:justify-between max-md:gap-0">
        {SECTIONS().map((section) => {
          const [first] = section.tabs[0];
          const inside = holds(section, current);
          return (
            <li key={first} class="max-md:min-w-0 max-md:flex-auto">
              <a
                {...linkTo(first)}
                class={`${ITEM} ${inside ? 'text-fg' : 'text-fg-2'}`}
                aria-label={section.name}
                aria-current={current === first ? 'page' : inside ? 'true' : undefined}
                data-thumb={inside || undefined}
              >
                <section.icon size={15} class="shrink-0" aria-hidden="true" />
                {section.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The pages of the open section, above its content. */
export function SectionTabs({ current }: { current: View }) {
  const section = SECTIONS().find((s) => holds(s, current));
  const row = useCurrentInView(current);
  if (!section || section.tabs.length < 2) return null;
  return (
    <nav ref={row} aria-label={msg.pagesOf(section.label)} class="-mt-3 overflow-x-auto shadow-[inset_0_-1px_var(--color-line)] sm:-mt-6">
      <ul class="flex list-none gap-5">
        {section.tabs.map(([view, label]) => (
          <li key={view}>
            <a
              {...linkTo(view)}
              class="flex h-9 pointer-coarse:h-11 items-center border-b-2 border-transparent text-[13px] whitespace-nowrap text-fg-2 hover:text-fg aria-[current=page]:border-fg aria-[current=page]:text-fg"
              aria-current={current === view ? 'page' : undefined}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
