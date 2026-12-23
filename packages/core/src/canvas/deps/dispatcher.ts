/**
 * `useDispatcherDepSource` — wires the `dispatcher` dep so actions can
 * abort in-flight handles (`cancelAllAction` is the kit's only
 * built-in consumer today; consumer-app actions wanting drag-cancel
 * semantics use the same surface).
 *
 * Exposes only the control methods actions might legitimately need —
 * `cancelAll(reason)` — not the full dispatcher API. Keeps the dep's
 * blast radius narrow.
 */
import { useMemo } from 'react';
import { useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { DepSchema, Dispatcher } from '@weasel-js/routing';

export function useDispatcherDepSource(dispatcher: Dispatcher): void {
  const ref = useLatest(dispatcher);

  const dep = useMemo((): DepSchema['dispatcher'] => ({
    cancelAll: (reason) => ref.current.cancelAll(reason),
  }), [ref]);
  useDepSource('dispatcher', () => dep);
}
