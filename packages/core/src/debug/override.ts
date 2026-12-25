import { useMemo, useState } from 'react';
import type { DebugFlags } from './types';
import { resolveDebugFlags } from './parseDebugFlags';
import { DEBUG_FEATURES } from './features';

/** Whether `flags` shows anything: a feature on, or a node highlighted. */
const showsAny = (flags: DebugFlags): boolean =>
  DEBUG_FEATURES.some((f) => flags[f] === true) || (flags.highlight?.length ?? 0) > 0;

/** `debug` as the canvas resolves it, with `override` over it. Absent `debug` reads `?debug=` from the URL. An
 *  override that shows nothing leaves an overlay that is off, off. */
export function withOverride<D extends DebugFlags>(
  debug: D | false | undefined,
  override: DebugFlags | null,
): D | DebugFlags | false | undefined {
  if (!override) return debug;
  const own = resolveDebugFlags(debug);
  if (!own && !showsAny(override)) return debug;
  return { ...(own ?? {}), ...override };
}

/**
 * A canvas's `debug` prop with the flags an inspector laid over it, and the setter for them. `D` is the canvas's own
 * config type; the result may be the plain `DebugFlags` an override made of `false` or `undefined`, so it is typed as
 * either. Recomputed when the URL's `?debug=` changes under an absent `debug`, as the canvas itself reads it.
 */
export function useDebugOverride<D extends DebugFlags>(debug: D | false | undefined): {
  debug: D | DebugFlags | false | undefined;
  setOverride: (flags: DebugFlags | null) => void;
} {
  const [override, setOverride] = useState<DebugFlags | null>(null);
  const search = debug === undefined && override && typeof window !== 'undefined' ? window.location.search : null;
  // `search` is read by `withOverride` itself; it is a dependency so a navigation recomputes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const effective = useMemo(() => withOverride(debug, override), [debug, override, search]);
  return { debug: effective, setOverride };
}
