import { useLatest } from '@weasel-js/react';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { type LabBodyMarker, useLabBodyMarker } from '../../lab/labBody';
import { useSurfaceOptional } from '../../surface/useSurfaceTile';
import { trackFramePointers } from './framePointers';
import type { LoupePoint } from './lensTypes';

/** What {@link useLabBody} gives a loupe mounted as a lab contribution. */
export interface LabBody extends LabBodyMarker {
  /** The element whose px a lens scene drawn by `LensOverlay` holds: the surface's container, which the lens canvas
   *  covers, or the body with no surface. Read live; hand it to `createLensApi` as `frame` and to `lensClient`. */
  frameRef: RefObject<HTMLElement | null>;
  /** Where the pointer last moved over the body, a same-origin frame in it included, in client coordinates, or null
   *  before it has. */
  pointer: RefObject<LoupePoint | null>;
}

/**
 * The lab body a loupe's lenses sit over, and the pointer moving across it. A loupe renders inside the lab body as
 * an overlay contribution, so it finds the body from a marker element of its own.
 */
export function useLabBody(): LabBody {
  const { body, bodyRef, attachMarker } = useLabBodyMarker();
  const pointer = useRef<LoupePoint | null>(null);
  const surface = useSurfaceOptional();
  const surfaceRef = useLatest(surface);
  const [frameRef] = useState<RefObject<HTMLElement | null>>(() => ({
    get current() {
      return surfaceRef.current?.getContainer() ?? bodyRef.current;
    },
  }));

  useEffect(() => {
    if (!body) return;
    const record = (p: LoupePoint) => {
      pointer.current = p;
    };
    // In capture, so a trial control that stops a move's propagation still moves the point.
    const track = (e: PointerEvent) => record({ x: e.clientX, y: e.clientY });
    body.addEventListener('pointermove', track, { capture: true, passive: true });
    const offFrames = trackFramePointers(body, record);
    return () => {
      body.removeEventListener('pointermove', track, { capture: true });
      offFrames();
    };
  }, [body]);

  return { body, bodyRef, frameRef, pointer, attachMarker };
}
