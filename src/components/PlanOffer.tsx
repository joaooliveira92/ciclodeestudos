import { EXAM_LOCK_DAYS, PACE_DAYS, PACE_PERCENT, type Offer, type OfferBlock } from '../domain/offer';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/PlanOffer';
import pt from '../locales/pt-BR/components/PlanOffer';

const msg = messages(en, pt);

/** Names shown before the rest are only counted. */
const NAMED = 3;

function why(block: OfferBlock) {
  switch (block.kind) {
    case 'limit':
      return msg.limit(block.cap);
    case 'exam':
      return msg.exam(EXAM_LOCK_DAYS);
    case 'reading':
      return block.tracked ? msg.reading : msg.untracked;
    case 'spacing':
      return msg.spacing(block.days);
    case 'pace':
      return msg.pace(PACE_PERCENT, PACE_DAYS, block.percent);
    case 'unstudied':
      return msg.unstudied(block.names.slice(0, NAMED).join(', '), Math.max(0, block.names.length - NAMED), PACE_DAYS);
  }
}

/** The subject the plan offers next, with the button that takes it, or what holds it back. */
export function PlanOffer({ offer, onActivate }: { offer: Offer; onActivate: (id: number) => void }) {
  const { subject, blocked } = offer;
  if (blocked) {
    return (
      <p class="text-xs text-fg-2">
        {msg.next(subject.name)} {why(blocked)}
      </p>
    );
  }
  return (
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="min-w-0 font-medium">{msg.ready(subject.name)}</p>
      <button type="button" class="btn-primary" onClick={() => onActivate(subject.id)}>
        {msg.activate(subject.name)}
      </button>
    </div>
  );
}
