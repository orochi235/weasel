import { isDev } from '@weasel-js/registry';
import type { IconTable, IconVariantLoader } from './table';

/** Where a named icon variant stands: no loader for it (`unknown`), a loader not yet run (`idle`), in flight, in, or failed. */
export type IconVariantState = 'unknown' | 'idle' | 'loading' | 'loaded' | 'failed';

/** Loads each named variant at most once at a time; a failure leaves it retryable, and a new loader for it idle.
 *  `batch` holds the registry's notices, so a replacement is announced once, complete. */
export function createVariants(
  addTables: (tables: readonly IconTable[]) => () => void,
  changed: () => void,
  batch: <T>(fn: () => T) => T,
) {
  const loaders = new Map<string, IconVariantLoader>();
  const states = new Map<string, IconVariantState>();
  const pending = new Map<string, Promise<void>>();
  const releases = new Map<string, () => void>();

  const drop = (name: string) => {
    loaders.delete(name);
    states.delete(name);
    pending.delete(name);
    const release = releases.get(name);
    releases.delete(name);
    release?.();
  };

  const set = (name: string, state: IconVariantState) => {
    states.set(name, state);
    changed();
  };

  return {
    provide(next: Readonly<Record<string, IconVariantLoader>>, options?: { replace?: boolean }): void {
      // A dropped variant's release notifies; held to the end, a listener sees the whole new set, never half of it.
      batch(() => {
        let fresh = false;
        if (options?.replace) {
          for (const name of [...states.keys()]) {
            if (Object.hasOwn(next, name)) continue;
            drop(name);
            fresh = true;
          }
        }
        for (const [name, loader] of Object.entries(next)) {
          const replaced = loaders.get(name) !== loader;
          loaders.set(name, loader);
          // A name never seen, or one whose loader failed and has been replaced, is loadable again.
          if (!states.has(name) || (replaced && states.get(name) === 'failed')) {
            states.set(name, 'idle');
            fresh = true;
          }
        }
        if (fresh) changed();
      });
    },
    state(name: string): IconVariantState {
      return states.get(name) ?? 'unknown';
    },
    load(name: string): Promise<void> {
      const loader = loaders.get(name);
      if (!loader || states.get(name) === 'loaded') return Promise.resolve();
      const inFlight = pending.get(name);
      if (inFlight) return inFlight;
      const current = () => pending.get(name) === run;
      const run: Promise<void> = Promise.resolve()
        // A variant dropped before its turn never runs the loader: a discarded import is not fetched.
        .then(() => (current() ? loader() : undefined))
        .then((mod) => {
          if (!current()) return;
          // The whole success in one notice: a listener sees the glyphs, their owner and `loaded` together, and a
          // drop during it finds the release and frees the namespace at once.
          batch(() => {
            if (mod) releases.set(name, addTables(mod.default));
            pending.delete(name);
            set(name, 'loaded');
          });
        })
        .catch((error: unknown) => {
          // Out of flight after a success, so this acts on no variant a listener dropped or reloaded meanwhile.
          if (!current()) return;
          if (isDev()) console.error(`icon variant "${name}" failed to load`, error);
          // Out of flight before the notice, so a listener retrying a failure starts a fresh load.
          pending.delete(name);
          // A loader handed over while this one ran was kept for no run; once this one fails, it is the next to try.
          set(name, loaders.get(name) !== loader ? 'idle' : 'failed');
        });
      // In flight before the notice, so a listener asking for it again joins this load.
      pending.set(name, run);
      set(name, 'loading');
      return run;
    },
  };
}
