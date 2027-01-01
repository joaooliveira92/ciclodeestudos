import { Component, type ComponentChildren } from 'preact';
import { ErrorScreen } from './ErrorScreen';
import { messages } from '../i18n/locale';
import en from '../locales/en-US/components/ErrorBoundary';
import pt from '../locales/pt-BR/components/ErrorBoundary';

const msg = messages(en, pt);

interface Props {
  children: ComponentChildren;
  /** A failure is forgotten when this changes. */
  resetKey?: string;
}

/** Shows what went wrong in place of a part that failed to render, instead of a blank page. */
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  componentDidUpdate(previous: Props) {
    // Guarded: it clears the error once, then the condition is false.
    // oxlint-disable-next-line react/no-did-update-set-state
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    const { error } = this.state;
    if (!error) return <>{this.props.children}</>;
    return <ErrorScreen title={msg.wrong} error={error} onRetry={() => this.setState({ error: null })} />;
  }
}
