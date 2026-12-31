import { type RefObject, useState } from 'react';
import type { TargetCanvas } from '../annotations/overlay/canvasTarget';
import type { CanvasLayerDescriptor } from '../canvas/useLayerScheduler';
import type { Instrument } from '../instrument/types';

/** What an instrument's `canvas` annotation targets read of the trial's canvas, `null` where it declares none. The
 *  trial's layers are made after its marks, so `keep` hands them over once they commit; an export reads them later. */
export function useTargetCanvas(
  { canvas: declared }: Instrument,
  host: RefObject<HTMLElement | null>,
): { canvas: TargetCanvas | null; keep: (layers: readonly CanvasLayerDescriptor[]) => void } {
  const [drawn] = useState(() => {
    let kept: readonly CanvasLayerDescriptor[] = [];
    return {
      layers: () => kept,
      keep: (layers: readonly CanvasLayerDescriptor[]): void => {
        kept = layers;
      },
    };
  });
  const canvas = declared
    ? { ref: host, worldSpec: declared.worldSpec, layers: drawn.layers }
    : null;
  return { canvas, keep: drawn.keep };
}
