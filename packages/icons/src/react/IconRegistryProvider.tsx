import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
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
  const [{ registry, takeSeed }] = useState(() => {
    const created = createIconRegistry();
    if (variants) created.provideVariants(variants);
    let seed = icons && { icons, release: created.add(icons) };
    return { registry: created, takeSeed: () => { const taken = seed; seed = undefined; return taken; } };
  });
  // Which tables the registry holds, read on its own notices: an add or a release always sends one.
  const holding = useRef(icons);
  const readHeld = () => holding.current;
  const held = useSyncExternalStore(registry.subscribe, readHeld, readHeld);
  useEffect(() => {
    const seed = takeSeed();
    let release: (() => void) | undefined;
    if (seed?.icons === icons) release = seed?.release;
    else seed?.release();
    holding.current = icons;
    release ??= icons ? registry.add(icons) : undefined;
    return () => {
      holding.current = undefined;
      release?.();
    };
  }, [registry, takeSeed, icons]);
  const provided = useRef(variants);
  useEffect(() => {
    if (provided.current === variants) return;
    provided.current = variants;
    registry.provideVariants(variants ?? {}, { replace: true });
  }, [registry, variants]);
  return { registry, held };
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
