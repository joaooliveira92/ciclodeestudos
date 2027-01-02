import { PACE_DAYS, PACE_PERCENT, type Offer, type OfferBlock } from '../domain/offer';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/PlanOffer';
import pt from '../locales/pt-BR/components/PlanOffer';

const msg = messages(en, pt);

/** Names shown before the rest are only counted. */
const NAMED = 3;

export function whyHeld(block: OfferBlock) {
  switch (block.kind) {
    case 'core':
      return msg.core(block.day);
    case 'exam':
      return msg.exam;
    case 'schedule':
      return block.day === null ? msg.scheduleDone : msg.schedule(block.day);
    case 'pace':
      return msg.pace(PACE_PERCENT, PACE_DAYS, block.percent);
    case 'unstudied':
      return msg.unstudied(block.names.slice(0, NAMED).join(', '), Math.max(0, block.names.length - NAMED), PACE_DAYS);
  }
}

/** The batch the plan offers next, with the button that takes it, or what holds it back. */
export function PlanOffer({ offer, onActivate }: { offer: Offer; onActivate: (ids: number[]) => void }) {
  const { subjects, blocked } = offer;
  const names = subjects.map((s) => s.name);
  if (blocked) {
    return (
      <p class="text-xs text-fg-2">
        {msg.next(names[0])} {whyHeld(blocked)}
      </p>
    );
  }
  return (
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="min-w-0 font-medium">{msg.ready(names.join(', '), names.length)}</p>
      <button type="button" class="btn-primary" onClick={() => onActivate(subjects.map((s) => s.id))}>
        {names.length === 1 ? msg.activate(names[0]) : msg.activateBatch(names.length)}
      </button>
    </div>
  );
}
