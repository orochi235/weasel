import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import type { ControlDrag, ControlDragRun, ControlPress, ModifierState } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { Edit } from '@weasel-js/ui-input';
import type { Plot2DHandle } from '../Plot2D';
import { dlog } from '../../dlog';
import { readModifiers } from './layerCtx';
import { dispatchPress, type LayerPoint, type OpenEdit } from './layerDispatch';
import type { LayerEntry } from './layerHost';
import type { LayerCtx, LayerGesture } from './layerTypes';
import type { LayerSnapshot } from './useLayerHistory';

/** A press a layer took with no drag to follow: what it did, it did at once. */
const DONE: ControlDragRun = { move: () => {}, end: () => {} };

/** What a press on the plot reads from the editor around it. */
export interface LayerPressArgs {
  plotRef: RefObject<Plot2DHandle | null>;
  /** Whether a press reaches no layer: the editor is held, or a gesture already runs. */
  refused(): boolean;
  layers(): readonly LayerEntry[];
  snapshot(): LayerSnapshot;
  ctxFor(modifiers: ModifierState): LayerCtx;
  /** Opens a layer's edit as one undo step back to `before`. */
  opening(before: LayerSnapshot): OpenEdit;
  start(entry: LayerEntry, press: ControlPress, gesture: LayerGesture<unknown>, edit: Edit<unknown>): ControlDragRun;
}

/**
 * The plot's presses as one control drag: the topmost layer claiming a press takes it, and runs the gesture it answers.
 * Returns the svg's own `onPointerDown`, which keeps a press a layer took from handlers around the plot.
 */
export function useLayerPresses(args: LayerPressArgs): (e: ReactPointerEvent<SVGSVGElement>) => void {
  // The last press a layer took, which handlers around the plot do not hear.
  const taken = useRef<PointerEvent | null>(null);
  const beginPress = useLatest((down: ControlPress): ControlDragRun | null => {
    const plot = args.plotRef.current;
    if (!plot || args.refused()) return null;
    const at = plot.clientToPlot({ clientX: down.at.x, clientY: down.at.y });
    if (!at) return null;
    const coords: LayerPoint = { plot: at, model: plot.plotToModel(at) };
    const ls = args.layers();
    dlog('layered-curve-editor', 'pointerdown', { plot: coords.plot, model: coords.model, layers: ls.length });
    const before = args.snapshot();
    const press = dispatchPress(ls, coords, down.event, args.ctxFor(readModifiers(down.event)), args.opening(before));
    if (!press) return null;
    taken.current = down.event;
    return press.drag ? args.start(press.entry, down, press.drag.gesture, press.drag.edit) : DONE;
  });
  const [drags] = useState((): ControlDrag[] => [
    { id: 'curve.layer.press', label: 'Edit curve', opens: 'press', begin: (press) => beginPress.current(press) },
  ]);
  // The plot's svg, listened on as any element is; only the type says HTML.
  const [svgRef] = useState(() => ({ get current() { return args.plotRef.current?.svg ?? null; } }));
  useControlDrags(svgRef as RefObject<Element | null> as RefObject<HTMLElement | null>, drags);
  return useCallback((e: ReactPointerEvent<SVGSVGElement>) => {
    if (taken.current === e.nativeEvent) e.stopPropagation();
    taken.current = null;
  }, []);
}
