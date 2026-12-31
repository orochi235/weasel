/// <reference path="../../css-modules.d.ts" />
/**
 * Fixed-position dev HUD that shows the cursor's current viewport
 * (client) coords next to the equivalent canvas (world) coords. Pins to the
 * top-right corner of the canvas's host; listens to `document` pointermove so it
 * reads the cursor even when it leaves the canvas, and re-reads the world point
 * when the view moves under a still cursor.
 *
 * Mount inside a `<SceneCanvas>` subtree (or anywhere with access to a
 * canvas + view ref) for quick coord-reconciliation during gesture
 * debugging.
 */
import { useEffect, useRef, useState } from 'react';
import { decimal, qty } from '@weasel-js/quantity';
import { useVisibleRaf } from '@weasel-js/react';
import s from './hud.module.css';
import { useHostAnchor } from './useHostAnchor';
import type { View } from 'core/viewport/view';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { useHudPointer, type HudPointer } from './useHudPointer';

/** Props for `<CursorCoordsHud>`. */
export interface CursorCoordsHudProps {
  canvasRef: React.RefObject<HTMLElement | null>;
  /** Element the HUD pins its corner to. Defaults to the canvas's parent — the
   *  wrapper a bare `<canvas>` sits in. A detached canvas passes its own input
   *  box, whose parent is the shared surface every pane sits in. */
  anchorRef?: React.RefObject<HTMLElement | null>;
  viewRef: React.RefObject<View>;
  /** Client coords to world. Defaults to the canvas's rect and `viewRef`. A
   *  canvas whose routing converts some other way (a CSS transform, a 3D host)
   *  passes that conversion, so the readout agrees with the picks.
   *  Null where the point maps nowhere, as while a transform flattens the canvas. */
  toWorld?: (clientX: number, clientY: number) => [number, number] | null;
  /** Completed canvas paints. The frame rate is shown when this is supplied. */
  subscribeFrame?: CanvasExtensionApi['subscribeFrame'];
  /** Inset from the canvas's top-right corner, in px. Default 8 on both axes. */
  offset?: { top?: number; right?: number };
}


/** Debug overlay showing the pointer's client and world coordinates and the
 *  current frame rate, pinned to the canvas's top-right corner. */
export function CursorCoordsHud({ canvasRef, anchorRef, viewRef, toWorld, offset, subscribeFrame }: CursorCoordsHudProps) {
  const [state, setState] = useState<HudPointer>({
    client: { x: 0, y: 0 }, world: null, inCanvas: false,
  });
  const fps = usePaintRate(subscribeFrame);
  const { ref, style: anchorStyle } = useHostAnchor(
    () => anchorRef?.current ?? canvasRef.current?.parentElement ?? canvasRef.current,
    {
      align: { x: 'end', y: 'start' },
      offset: { x: offset?.right ?? 8, y: offset?.top ?? 8 },
    },
  );

  useHudPointer(canvasRef, viewRef, toWorld, setState);

  if (!anchorStyle) return null;

  return (
    <div ref={ref} className={s.hud} style={anchorStyle}>
      <dl className={s.readings}>
        {subscribeFrame && <>
          <dt className={s.muted}>fps</dt>
          <dd>{fps}</dd>
        </>}
        <dt className={s.muted}>client</dt>
        <dd>{point(state.client, 0)}</dd>
        <dt className={s.muted}>world</dt>
        {state.world ? (
          <dd>
            {point(state.world, 1)}
            {state.inCanvas ? null : <span className={s.absent}> off-canvas</span>}
          </dd>
        ) : (
          <dd className={s.absent}>{state.inCanvas ? '— nothing maps here' : '— no canvas or view yet'}</dd>
        )}
      </dl>
    </div>
  );
}

function usePaintRate(subscribeFrame: CursorCoordsHudProps['subscribeFrame']): number {
  const [fps, setFps] = useState(0);
  const frames = useRef(0);
  const lastFlush = useRef(0);
  const reset = () => {
    frames.current = 0;
    lastFlush.current = performance.now();
  };
  const loop = useVisibleRaf((now, self) => {
    const elapsed = now - lastFlush.current;
    if (elapsed >= 1000) {
      setFps(Math.round((frames.current * 1000) / elapsed));
      frames.current = 0;
      lastFlush.current = now;
    }
    self.request();
  }, { onResume: reset });

  useEffect(() => {
    if (!subscribeFrame) return;
    frames.current = 0;
    lastFlush.current = performance.now();
    const off = subscribeFrame(() => { frames.current++; });
    loop.request();
    return () => {
      off();
      loop.cancel();
    };
  }, [loop, subscribeFrame]);

  return fps;
}

/** `(x, y)` at `places` decimals, its negatives written with U+2212. */
function point({ x, y }: { x: number; y: number }, places: number): string {
  const at = decimal({ places, grouping: false });
  return `(${qty(x, at).text}, ${qty(y, at).text})`;
}
