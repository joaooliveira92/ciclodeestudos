import type { ComponentChildren, ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { reloadForMissingPart } from './chunkReload';
import { toast } from './state/toast';

const registry: (() => void)[] = [];

/** Whether the visitor is saving data or on a very slow connection, so nothing is fetched ahead. */
export function sparing() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  return !!(connection?.saveData || connection?.effectiveType?.endsWith('2g'));
}

/** Fetches every part not loaded yet. */
export function warmAll() {
  if (sparing()) return;
  registry.forEach((warm) => warm());
}

/**
 * A component fetched on first use. Once loaded it renders synchronously, so a dialog
 * that measures its content on mount can `need` it first and open after.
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

  /** For a part the visitor is waiting on, where a failure may be worth a reload. */
  const need = () =>
    preload().catch((error) => {
      reloadForMissingPart();
      throw error;
    });

  function Lazy(props: P) {
    const [, setReady] = useState(false);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      need().then(
        () => setReady(true),
        () => setFailed(true),
      );
    }, []);
    if (Loaded) return <Loaded {...props} />;
    if (!failed) return <>{fallback}</>;
    return (
      <div class="space-y-3 p-10 text-center" role="alert">
        <p class="text-danger">{LOAD_ERROR}</p>
        <button type="button" class="btn" onClick={() => location.reload()}>
          Recarregar
        </button>
      </div>
    );
  }

  /** Ahead of use: a failure here is reported when the component is actually used. */
  const warm = () => void preload().catch(() => {});
  registry.push(warm);

  return Object.assign(Lazy, { need, warm });
}

const LOAD_ERROR = 'Não foi possível carregar esta parte. Recarregue a página.';

export const loadFailed = () =>
  toast({ tone: 'error', title: LOAD_ERROR, action: { label: 'Recarregar', run: () => location.reload() } });
