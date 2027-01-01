import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/PageSkeleton';
import pt from '../locales/pt-BR/components/PageSkeleton';

const msg = messages(en, pt);
const Block = ({ class: size }: { class: string }) => <div class={`panel motion-safe:animate-pulse ${size}`} />;

/** Holds the page's shape while its data or code arrives. */
export function PageSkeleton() {
  return (
    <div class="shell grid min-h-screen content-start gap-6 py-6 sm:py-10 lg:grid-cols-12" role="status">
      <span class="sr-only">{msg.loading}</span>
      <div class="space-y-6 lg:col-span-7" aria-hidden="true">
        <Block class="h-72" />
        <Block class="h-56" />
      </div>
      <div class="lg:col-span-5" aria-hidden="true">
        <Block class="h-56" />
      </div>
    </div>
  );
}
