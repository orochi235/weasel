import { useEffect, useState } from 'react';
import type { SceneCanvasApi } from '@weasel-js/core';
import numeric from '@weasel-js/theme/numeric.module.css';

// --8<-- [start:readout-debug]
/** What the readout asks the canvas's debug sink to record: a dot on each node a frame paints, which is also the
 *  count, and the frame panel, which times each layer. */
export const READOUT_DEBUG = { origins: true, fps: true } as const;

const COUNT = new Intl.NumberFormat('en-US');

interface FrameReadoutProps {
  /** The canvas whose frames are counted. Its `debug` prop must turn on {@link READOUT_DEBUG}. */
  canvas: SceneCanvasApi | null;
  /** How many nodes the document holds. */
  total: number;
}

/** How many nodes the canvas's last frame painted, of how many the document holds. The count is the engine's: the
 *  debug sink records each node a scene layer paints, and clears its records as each frame begins. */
export function FrameReadout({ canvas, total }: FrameReadoutProps) {
  const [painted, setPainted] = useState<number | null>(null);
  useEffect(() => {
    if (!canvas) return undefined;
    // Read after every paint. A frame that paints the same count sets the same state, which renders nothing.
    const stop = canvas.subscribeFrame(() => setPainted(canvas.getDebug()?.snapshot().origins.length ?? null));
    // The frame that drew the debug sink may have come before this, and an idle canvas paints no other.
    canvas.requestRedraw();
    return stop;
  }, [canvas]);
  return (
    <output aria-label="Frame readout" className={`stoat-readout ${numeric.numeric}`}>
      {painted === null ? 'Waiting for a frame' : `Painted ${COUNT.format(painted)} of ${COUNT.format(total)} nodes`}
    </output>
  );
}
// --8<-- [end:readout-debug]
