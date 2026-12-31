/**
 * The pointer scope a canvas mounts, which defers to the host's where there
 * is one.
 *
 * Pairs with `usePointerPublisher`, which publishes the canvas's pointer
 * into the surrounding context.
 */
import type { MutableRefObject, ReactNode, RefObject } from 'react';
import { PointerScope } from '@weasel-js/routing/react';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { useOptionalViewRegistry } from '../subviews/viewRegistry';
import { worldPointAt } from './worldPointAt';
import { usePublishPointer } from '../../input/usePublishPointer';

/** Hand down the pointer store in scope, or one of its own where none is. */
export function PointerProviderIfRoot({ children }: { children: ReactNode }) {
  return <PointerScope>{children}</PointerScope>;
}

/**
 * Publishes the canvas's pointer into the surrounding `<PointerContextProvider>`
 * through {@link usePublishPointer}, placing it with the surface's view
 * resolver so paste-at-pointer lands in the panel the cursor is over. With no
 * views declared it answers the canvas's own camera and rect.
 */
export function usePointerPublisher(
  canvasRef: MutableRefObject<HTMLElement | null>,
  canvasApiRef: RefObject<CanvasExtensionApi | null>,
): void {
  const registry = useOptionalViewRegistry();
  usePublishPointer(canvasRef, (pointerId, clientX, clientY, released) => {
    const api = canvasApiRef.current;
    if (!api) return null;
    const target = registry?.resolver.at(released ? null : pointerId, clientX, clientY);
    const at = worldPointAt(api, target, clientX, clientY);
    return at && { world: { x: at[0], y: at[1] }, viewId: target?.id ?? null };
  });
}
