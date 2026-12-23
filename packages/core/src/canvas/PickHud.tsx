/// <reference path="../css-modules.d.ts" />
/**
 * Dev HUD listing the ids returned by `pickEvery(world)` under the cursor.
 *
 * Anchors to the canvas's top-right corner like `CursorCoordsHud`, offset
 * downward so it sits just below that HUD. Updates on `document`
 * pointermove, and when the view or, given `version`, the scene changes under a still pointer. Refreshes its
 * position on scroll / resize so it tracks the canvas through layout changes.
 */
import { useState } from 'react';
import type { View } from 'core/viewport/view';
import type { WorldPoint } from '@weasel-js/routing';
import { useHudPointer } from './useHudPointer';
import { useHostAnchor } from './useHostAnchor';
import s from './hud.module.css';

/** Props for `<PickHud>`. */
export interface PickHudProps {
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
  /** World-space hit-test. Same shape as `useSelectTool`'s `pickEvery`. */
  pickEvery: (world: WorldPoint) => readonly string[];
  /** Optional single-best resolver — the id this point would select on a
   *  bare click. When supplied, that id is rendered bold in the list. */
  pickBest?: (world: WorldPoint) => string | null;
  /** Read each frame; a new answer re-picks under a still pointer, as an edit, an undo or an
   *  animation can move what lies there. Pass the scene's `getVersion`. */
  version?: () => unknown;
  /** Inset from the canvas's top-right corner. Default `{ top: 76, right: 8 }`
   *  so the HUD clears `CursorCoordsHud`. */
  offset?: { top?: number; right?: number };
}

interface HudState {
  ids: readonly string[];
  best: string | null;
  inCanvas: boolean;
}

/** Debug overlay listing every node under the pointer, with the one a click
 *  would actually select shown in bold. */
export function PickHud({ canvasRef, anchorRef, viewRef, toWorld, pickEvery, pickBest, version, offset }: PickHudProps) {
  const [state, setState] = useState<HudState>({
    ids: [], best: null, inCanvas: false,
  });
  const { ref, style } = useHostAnchor(
    () => anchorRef?.current ?? canvasRef.current?.parentElement ?? canvasRef.current,
    {
      align: { x: 'end', y: 'start' },
      offset: { x: offset?.right ?? 8, y: offset?.top ?? 76 },
    },
  );

  useHudPointer(canvasRef, viewRef, toWorld, ({ world, inCanvas }) => {
    if (!world || !inCanvas) {
      setState({ ids: [], best: null, inCanvas: false });
      return;
    }
    let ids: readonly string[] = [];
    try {
      ids = pickEvery(world);
    } catch {
      ids = [];
    }
    let best: string | null = null;
    if (pickBest) {
      try { best = pickBest(world); } catch { best = null; }
    }
    setState({ ids, best, inCanvas: true });
  }, version);

  if (!style) return null;

  return (
    <div ref={ref} className={`${s.hud} ${s.sized}`} style={style}>
      <div className={`${s.header} ${s.muted}`}>pickEvery ({state.ids.length})</div>
      {state.ids.length === 0 ? (
        <div className={s.absent}>{state.inCanvas ? '—' : 'off-canvas'}</div>
      ) : (
        <ul className={s.list}>
          {/* pickEvery returns back-to-front (topmost last). Display top-first. */}
          {state.ids.slice().reverse().map((id) => (
            <li
              key={id}
              className={id === state.best ? `${s.item} ${s.itemBest}` : s.item}
            >
              {id}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
