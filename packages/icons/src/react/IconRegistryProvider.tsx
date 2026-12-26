import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createEmitter } from '@weasel-js/registry';
import { createIconRegistry, type IconRegistry, type IconTable, type IconVariantLoader } from '../index';

const IconRegistryContext = createContext<IconRegistry | null>(null);

/** Props for {@link IconRegistryProvider}. */
export interface IconRegistryProviderProps {
  /** Tables to register: `virtual:weasel-icons`'s default export, or tables imported by hand. A new value replaces the tables the last one registered. */
  icons?: IconTable | readonly IconTable[];
  /** Variants a component may ask for by name, as dynamic imports: `{ all: () => import('virtual:weasel-icons/all') }`. A new value replaces the last, and a variant it no longer names drops the tables it loaded.
   * Keep it stable, as a module constant: a loader of another identity reopens a failed variant, and is kept for no run by a loaded or loading one. */
  variants?: Readonly<Record<string, IconVariantLoader>>;
  children: ReactNode;
}

/** A registry this component owns, holding `icons` until they change and offering `variants`, and the icons it holds. */
function useOwnedRegistry(
  icons: IconRegistryProviderProps['icons'],
  variants: IconRegistryProviderProps['variants'],
): { registry: IconRegistry; held: IconRegistryProviderProps['icons'] } {
  // The first tables register here so the first render can draw them; the effect below takes them over once,
  // and the registry keeps no hold on them after that.
  const [{ registry, takeSeed, holding }] = useState(() => {
    const created = createIconRegistry();
    if (variants) created.provideVariants(variants);
    let seed = icons && { icons, release: created.add(icons) };
    return { registry: created, takeSeed: () => { const taken = seed; seed = undefined; return taken; }, holding: createHolding(icons) };
  });
  // Which tables the registry holds, announced by the effect that registers them: adding an empty list notifies no one.
  const held = useSyncExternalStore(holding.subscribe, holding.get, holding.get);
  const provided = useRef(variants);
  // Teardown waits a microtask: StrictMode's rehearsal and a new `variants` set up again at once and cancel it,
  // so a load in flight survives them; a real unmount drops every variant, and a load in flight with it.
  const teardown = useRef<{ cancelled: boolean } | null>(null);
  const dropped = useRef(false);
  // Before the tables' effect, so in an update changing both, a dropped variant frees its namespace before a new
  // base table claims it.
  useEffect(() => {
    if (teardown.current) teardown.current.cancelled = true;
    teardown.current = null;
    if (dropped.current || provided.current !== variants) {
      dropped.current = false;
      provided.current = variants;
      registry.provideVariants(variants ?? {}, { replace: true });
    }
    return () => {
      const pending = { cancelled: false };
      teardown.current = pending;
      queueMicrotask(() => {
        if (pending.cancelled) return;
        teardown.current = null;
        dropped.current = true;
        registry.provideVariants({}, { replace: true });
      });
    };
  }, [registry, variants]);
  useEffect(() => {
    const seed = takeSeed();
    let release: (() => void) | undefined;
    if (seed?.icons === icons) release = seed?.release;
    else seed?.release();
    release ??= icons ? registry.add(icons) : undefined;
    holding.set(icons);
    return () => {
      holding.set(undefined);
      release?.();
    };
  }, [registry, takeSeed, holding, icons]);
  return { registry, held };
}

/** A value read through `useSyncExternalStore`, told to its readers whenever it is set to another. */
function createHolding<T>(initial: T) {
  const readers = createEmitter();
  let value = initial;
  return {
    get: () => value,
    set(next: T) {
      if (Object.is(next, value)) return;
      value = next;
      readers.emit();
    },
    subscribe: readers.subscribe,
  };
}

/** Holds one icon registry for everything below it. */
export function IconRegistryProvider({ icons, variants, children }: IconRegistryProviderProps) {
  const { registry } = useOwnedRegistry(icons, variants);
  return <IconRegistryContext.Provider value={registry}>{children}</IconRegistryContext.Provider>;
}

/**
 * Joins the registry in scope, or holds one of its own when given `icons` or `variants` or when none
 * is in scope. Its tree is the same element either way, so switching never remounts the children.
 */
export function IconRegistryScope({ icons, variants, children }: Partial<IconRegistryProviderProps> & { children: ReactNode }) {
  const parent = useContext(IconRegistryContext);
  const own = icons !== undefined || variants !== undefined || !parent;
  const owned = own ? icons : undefined;
  const { registry, held } = useOwnedRegistry(owned, own ? variants : undefined);
  // Taking over from a parent, the registry gets its tables in an effect; until then the parent's glyphs still draw.
  const ready = !parent || held !== undefined || owned === undefined;
  return <IconRegistryContext.Provider value={own && ready ? registry : parent}>{children}</IconRegistryContext.Provider>;
}

/** Mount an empty {@link IconRegistryProvider} only when none is already in scope. */
export function IconRegistryProviderIfRoot({ children }: { children: ReactNode }) {
  return <IconRegistryScope>{children}</IconRegistryScope>;
}

/** The registry in scope, or `null` outside every provider. */
export function useIconRegistry(): IconRegistry | null {
  return useContext(IconRegistryContext);
}
