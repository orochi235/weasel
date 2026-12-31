import { useLayoutEffect, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import type { RedrawSource } from 'core/layers/render';
import { createAlphaChanges } from './alphaChanges';
import { useRedrawOn } from '../frame/useRedrawOn';

/**
 * Tell a view's tiled layers which nodes `alphaFor` dims differently: asked again when it is another
 * function, and when a `redrawOn` source, where what it consults changes, notifies. Every node is asked
 * each time. With `repaint` undefined the view tiles nothing, and nothing is asked.
 */
export function useTiledAlphas(
  scene: { readonly nodes: ReadonlyMap<string, unknown> },
  alphaFor: ((id: string) => number) | undefined,
  redrawOn: readonly RedrawSource[] | undefined,
  repaint: ((ids: Iterable<string>) => void) | undefined,
): void {
  const latest = useLatest({ scene, alphaFor, repaint });
  const [read] = useState(() => {
    const changes = createAlphaChanges();
    return () => {
      const { scene: s, alphaFor: f, repaint: tell } = latest.current;
      if (!tell) return;
      const moved = changes.next(s.nodes.keys(), f);
      if (moved.length > 0) tell(moved);
    };
  });
  const tiled = repaint !== undefined;
  // Before the frame this commit asks for, which bakes with the new alphas.
  useLayoutEffect(read, [read, scene, alphaFor, tiled]);
  useRedrawOn(tiled ? redrawOn : undefined, read);
}
