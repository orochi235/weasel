import { useEffect, useRef } from 'react';
import type { LoupeLens } from './types';

/** The callback that holds the shown lens, and the lens it was last told, as a key, and as the object it was told. */
interface Told {
  to: ((lens: LoupeLens | null) => void) | undefined;
  key: string;
  lens: LoupeLens | null;
}

const NONE = JSON.stringify(null);

/** Tell `onLens` the lens that shows, or null, on a change in value rather than on every render: a host drawing
 *  into this box would otherwise redraw for each one. A new `onLens` is told the lens that shows, and the one it
 *  replaced is told null, so the drawing moves to its new owner. Unmounting reports null. */
export function useLensReport(
  onLens: ((lens: LoupeLens | null) => void) | undefined,
  shownLens: LoupeLens | null,
): void {
  const told = useRef<Told>({ to: onLens, key: NONE, lens: null });
  const shownKey = JSON.stringify(shownLens);
  useEffect(() => {
    const t = told.current;
    if (t.to !== onLens) {
      const was = t.to;
      t.to = onLens;
      if (t.key !== NONE) {
        was?.(null);
        // The same object again, so a host keeping it in state sees no change.
        if (shownKey === t.key) {
          onLens?.(t.lens);
          return;
        }
        t.key = NONE;
        t.lens = null;
      }
    }
    if (shownKey === t.key) return;
    t.key = shownKey;
    t.lens = JSON.parse(shownKey) as LoupeLens | null;
    onLens?.(t.lens);
  }, [shownKey, onLens]);
  useEffect(
    () => () => {
      const t = told.current;
      if (t.key === NONE) return;
      t.key = NONE;
      t.lens = null;
      t.to?.(null);
    },
    [],
  );
}
