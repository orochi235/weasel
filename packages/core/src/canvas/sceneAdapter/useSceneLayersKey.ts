import { useCallback, useSyncExternalStore } from 'react';

interface LayerSource {
  getLayers?: () => readonly { id: string }[];
  subscribeLayers?: (listener: () => void) => () => void;
}

const UNSUBSCRIBED = (): void => {};

const read = (adapter: LayerSource | undefined): string =>
  typeof adapter?.getLayers === 'function' ? JSON.stringify(adapter.getLayers().map((l) => l.id)) : '';

/**
 * The adapter's scene-layer ids as a render input: a string that changes when
 * a layer is added, removed, or reordered. A scene write repaints without
 * re-rendering, so the adapter's `subscribeLayers` is what tells React.
 */
export function useSceneLayersKey(adapter: LayerSource | undefined): string {
  const subscribe = useCallback(
    (listener: () => void) => adapter?.subscribeLayers?.(listener) ?? UNSUBSCRIBED,
    [adapter],
  );
  const snapshot = useCallback(() => read(adapter), [adapter]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
