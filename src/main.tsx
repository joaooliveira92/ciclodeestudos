import { render } from 'preact';
import { App } from './app';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Keyboard } from './components/Keyboard';
import { Toaster } from './components/Toaster';
import { subscribeLocale } from './i18n/locale';
import { describePage } from './page';
import { useLocale } from './state/useLocale';
import './index.css';

/** Rendering from the top on a change of language reaches every text, and keeps what each screen holds. */
function Root() {
  useLocale();
  return (
    <>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
      <Toaster />
      <ConfirmDialog />
      <Keyboard />
    </>
  );
}

describePage();
subscribeLocale(describePage);

render(<Root />, document.getElementById('app')!);
