import { useEffect, useRef } from 'react';
import type { LoupeLens } from './types';

function sameLens(a: LoupeLens | null, b: LoupeLens | null): boolean {
  return (
    a === b ||
    (a !== null &&
      b !== null &&
      a.center.x === b.center.x &&
      a.center.y === b.center.y &&
      a.shows.x === b.shows.x &&
      a.shows.y === b.shows.y &&
      a.width === b.width &&
      a.height === b.height &&
      a.factor === b.factor &&
      a.shape === b.shape)
  );
}

/** Reports a lens only when it changes, and clears the previous callback when ownership changes. */
export function useLensReport(
  onLens: ((lens: LoupeLens | null) => void) | undefined,
  shownLens: LoupeLens | null,
): void {
  const told = useRef({ to: onLens, lens: null as LoupeLens | null });
  useEffect(() => {
    const t = told.current;
    const changed = !sameLens(t.lens, shownLens);
    const replaced = t.to !== onLens;
    if (replaced && t.lens) t.to?.(null);
    t.to = onLens;
    if (changed)
      t.lens = shownLens && {
        ...shownLens,
        center: { ...shownLens.center },
        shows: { ...shownLens.shows },
      };
    if (changed || (replaced && t.lens)) onLens?.(t.lens);
  }, [shownLens, onLens]);
  useEffect(
    () => () => {
      const t = told.current;
      if (!t.lens) return;
      t.lens = null;
      t.to?.(null);
    },
    [],
  );
}
