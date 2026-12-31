import { render } from 'preact';
import { App } from './app';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Keyboard } from './components/Keyboard';
import { Toaster } from './components/Toaster';
import './index.css';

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
