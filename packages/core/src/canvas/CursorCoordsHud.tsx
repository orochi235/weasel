/// <reference path="../css-modules.d.ts" />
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
  /** Inset from the canvas's top-right corner, in px. Default 8 on both axes. */
  offset?: { top?: number; right?: number };
}


/** Debug overlay showing the pointer's client and world coordinates and the
 *  current frame rate, pinned to the canvas's top-right corner. */
export function CursorCoordsHud({ canvasRef, anchorRef, viewRef, toWorld, offset }: CursorCoordsHudProps) {
  const [state, setState] = useState<HudPointer>({
    client: { x: 0, y: 0 }, world: null, inCanvas: false,
  });
  const [fps, setFps] = useState<number>(0);
  const { ref, style: anchorStyle } = useHostAnchor(
    () => anchorRef?.current ?? canvasRef.current?.parentElement ?? canvasRef.current,
    {
      align: { x: 'end', y: 'start' },
      offset: { x: offset?.right ?? 8, y: offset?.top ?? 8 },
    },
  );

  // FPS counter: tally frames per rAF tick; flush once a second.
  const framesRef = useRef(0);
  const lastFlushRef = useRef(0);
  const fpsLoop = useVisibleRaf(
    (_time, fpsLoop) => {
      framesRef.current++;
      const now = performance.now();
      const dt = now - lastFlushRef.current;
      if (dt >= 1000) {
        setFps(Math.round((framesRef.current * 1000) / dt));
        framesRef.current = 0;
        lastFlushRef.current = now;
      }
      fpsLoop.request();
    },
    // Frames not drawn while hidden are not frames that were slow to draw:
    // without this the readout would flush a near-zero rate on resume.
    {
      onResume: () => {
        framesRef.current = 0;
        lastFlushRef.current = performance.now();
      },
    },
  );

  useEffect(() => {
    lastFlushRef.current = performance.now();
    fpsLoop.request();
    return () => fpsLoop.cancel();
  }, [fpsLoop]);

  useHudPointer(canvasRef, viewRef, toWorld, setState);

  if (!anchorStyle) return null;

  return (
    <div ref={ref} className={s.hud} style={anchorStyle}>
      <dl className={s.readings}>
        <dt className={s.muted}>fps</dt>
        <dd>{fps}</dd>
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

/** `(x, y)` at `places` decimals, its negatives written with U+2212. */
function point({ x, y }: { x: number; y: number }, places: number): string {
  const at = decimal({ places, grouping: false });
  return `(${qty(x, at).text}, ${qty(y, at).text})`;
}
