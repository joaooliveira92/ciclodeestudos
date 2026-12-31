import { render } from 'preact';
import { App } from './app';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Keyboard } from './components/Keyboard';
import { Toaster } from './components/Toaster';
import { locale } from './i18n/locale';
import './index.css';

document.documentElement.lang = locale;

render(
  <>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
    <Toaster />
    <ConfirmDialog />
    <Keyboard />
  </>,
  document.getElementById('app')!,
);
