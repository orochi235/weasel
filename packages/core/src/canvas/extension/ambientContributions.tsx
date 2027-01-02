/**
 * Ambient contributions supplied from above a canvas: every `<SceneCanvas>`
 * below an {@link AmbientContributionsProvider} installs its entries beside its
 * own `ambient` prop.
 */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { SurfaceContribution } from './surfaceContribution';

const NONE: readonly SurfaceContribution[] = [];

const AmbientContributionsContext = createContext<readonly SurfaceContribution[]>(NONE);

/** Props for {@link AmbientContributionsProvider}. */
export interface AmbientContributionsProviderProps {
  /** Installed on every `<SceneCanvas>` below. A stable array avoids registering
   *  menus and actions again. A fresh array of the same entries keeps existing
   *  attachments. Pass a new attach callback to reinstall an attachment. */
  contributions: readonly SurfaceContribution[];
  children?: ReactNode;
}

/**
 * Installs `contributions` on every `<SceneCanvas>` below it, ahead of the canvas's own `ambient` entries, so a menu
 * both define lists the provided sections first. An `ambient` entry with the same id replaces a provided one. Nested
 * providers accumulate, and an inner provider's entry replaces an outer one of the same id. Under a `tools` takeover,
 * an entry whose id the takeover holds is the takeover's.
 */
export function AmbientContributionsProvider({ contributions, children }: AmbientContributionsProviderProps) {
  const outer = useContext(AmbientContributionsContext);
  const value = useMemo(() => withOverrides(outer, contributions), [outer, contributions]);
  return <AmbientContributionsContext.Provider value={value}>{children}</AmbientContributionsContext.Provider>;
}

/** Props for {@link AmbientContributionsBoundary}. */
export interface AmbientContributionsBoundaryProps {
  children?: ReactNode;
}

/**
 * Below it, no enclosing {@link AmbientContributionsProvider}'s entries reach a canvas: a `<SceneCanvas>` installs
 * only its own `ambient`, and those of providers inside the boundary, as on a page with none above it.
 */
export function AmbientContributionsBoundary({ children }: AmbientContributionsBoundaryProps) {
  return <AmbientContributionsContext.Provider value={NONE}>{children}</AmbientContributionsContext.Provider>;
}

/**
 * The entries the enclosing {@link AmbientContributionsProvider}s supply, inner ones' replacing outer ones' of the same
 * id: what a canvas mounted here would install before its own `ambient`. A host deciding whether to add an entry of
 * its own reads this to defer to one an app already provided.
 */
export function useProvidedAmbient(): readonly SurfaceContribution[] {
  return useContext(AmbientContributionsContext);
}

/** What the enclosing providers supply that `ambient` has no entry of the same id for, then `ambient`. */
export function useWithProvidedAmbient(
  ambient: readonly SurfaceContribution[] | undefined,
): readonly SurfaceContribution[] | undefined {
  const provided = useContext(AmbientContributionsContext);
  return useMemo(() => (provided.length ? withOverrides(provided, ambient ?? []) : ambient), [ambient, provided]);
}

/** `base`, less the entries `own` has an id for, then `own`. */
function withOverrides(
  base: readonly SurfaceContribution[],
  own: readonly SurfaceContribution[],
): readonly SurfaceContribution[] {
  if (!base.length) return own;
  if (!own.length) return base;
  const ids = new Set(own.map((e) => e.id));
  return [...base.filter((e) => !ids.has(e.id)), ...own];
}
