import { useMemo, type RefObject, type MutableRefObject } from 'react';
import { useLatest } from '@weasel-js/react';
import type { SceneCanvasHit } from '../SceneCanvas/SceneCanvas';
import type { WorldPoint } from '@weasel-js/routing';

import type { View } from 'core/viewport/view';
import { useOptionalViewRegistry } from '../subviews/viewRegistry';
import { pickViewFor } from '../SceneCanvas/useScenePickers';
import type { BestHitPicker } from '../SceneCanvas/useBestHit';

/** Turns a consumer's hit callback into the world-point observer the gesture
 *  dispatcher takes, resolving the hit in the view that received the click. Identity
 *  changes only between wired and not, so the dispatcher isn't rebuilt per
 *  render. */
export function useHitObserver(
  cb: ((hit: SceneCanvasHit | null) => void) | undefined,
  pickerRef: MutableRefObject<BestHitPicker | undefined>,
  viewRef: RefObject<View>,
): ((world: WorldPoint, viewId: string | null) => void) | undefined {
  const registry = useOptionalViewRegistry();
  const cbRef = useLatest(cb);
  const wired = Boolean(cb);
  return useMemo(() => {
    if (!wired) return undefined;
    return (world, viewId) => {
      const view = viewId === null ? undefined : pickViewFor(registry, viewId, viewRef.current);
      const result = pickerRef.current?.(world, view);
      cbRef.current?.(result ? {
        id: result.id, kind: result.kind, world: { x: world.x, y: world.y },
        ...(viewId === null ? {} : { viewId }),
      } : null);
    };
  }, [wired, cbRef, pickerRef, registry, viewRef]);
}
