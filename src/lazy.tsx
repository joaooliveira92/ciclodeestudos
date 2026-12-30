import type { ComponentChildren, ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';

const registry: (() => void)[] = [];

/** Fetches every part not loaded yet, unless the visitor is saving data or on a very slow connection. */
export function warmAll() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  if (connection?.saveData || connection?.effectiveType?.endsWith('2g')) return;
  registry.forEach((warm) => warm());
}

/**
 * A component fetched on first use. Once loaded it renders synchronously, so a dialog
 * that measures its content on mount can `preload` first and open after.
 */
export function lazy<P extends object>(load: () => Promise<ComponentType<P>>, fallback: ComponentChildren = null) {
  let Loaded: ComponentType<P> | null = null;
  let pending: Promise<void> | null = null;

  const preload = () =>
    (pending ??= load().then(
      (component) => {
        Loaded = component;
      },
      (error) => {
        pending = null;
        throw error;
      },
    ));

  function Lazy(props: P) {
    const [, setReady] = useState(false);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      preload().then(
        () => setReady(true),
        () => setFailed(true),
      );
    }, []);
    if (Loaded) return <Loaded {...props} />;
    if (!failed) return <>{fallback}</>;
    return (
      <p class="p-10 text-center text-danger" role="alert">
        {LOAD_ERROR}
      </p>
    );
  }

  /** Ahead of use: a failure here is reported when the component is actually used. */
  const warm = () => void preload().catch(() => {});
  registry.push(warm);

  return Object.assign(Lazy, { preload, warm });
}

export const LOAD_ERROR = 'Não foi possível carregar esta parte. Recarregue a página.';
