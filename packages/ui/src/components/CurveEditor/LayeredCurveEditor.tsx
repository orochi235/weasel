import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { undoKeyStep } from '@weasel-js/routing';
import { isEditableTarget, isElement } from '@weasel-js/gestures';
import { arrowMove } from '@weasel-js/quantity';
import { useLatest } from '@weasel-js/react';
import {
  Plot2D,
  type Plot2DHandle,
  type GridSettings,
  type AxesSettings,
  type TickSettings,
} from '../Plot2D';
import { fromKeyboard, watchMenuKeys } from '../Menu/useContextMenu';
import s from './CurveEditor.module.css';
import { dispatchContextMenu, dispatchKey, type LayerPoint } from './layerDispatch';
import { LayerHostContext, openLayer, useLayerRegistry, type LayerEntry, type LayerHost } from './layerHost';
import { readModifiers, usePlotLayerCtx } from './layerCtx';
import type { HoldProps } from '../Disabled';
import { useControlHold } from '../Disabled/controlHold';
import { useLayerHistory, type LayerSnapshot } from './useLayerHistory';
import { useLayerGesture } from './useLayerGesture';
import { useLayerPresses } from './useLayerPresses';

/** Props for {@link LayeredCurveEditor}. Disabled or read-only, no press, key, or context menu reaches a layer
 *  (read-only, see `readOnlyPresses`), and undo and redo do nothing; disabled with no reason, the plot and every mark in it leave the tab order. */
export interface LayeredCurveEditorProps extends HoldProps {
  /** The layers — `FunctionLayer`, `KeyframeLayer`, `CustomLayer` — and any plain SVG, drawn in order: a later
   *  child paints over an earlier one, and the topmost layer claiming a press takes it. */
  children?: ReactNode;

  width: number;
  height: number;
  /** Model-space x range. Default [0, 1]. */
  xRange?: readonly [number, number];
  /** Model-space y range. Default [0, 1]. */
  yRange?: readonly [number, number];
  grid?: GridSettings | false | null;
  axes?: AxesSettings | false | null;
  /** Ticks at x values. See `Plot2D.xTicks`. */
  xTicks?: TickSettings | false | null;
  /** Ticks at y values. See `Plot2D.yTicks`. */
  yTicks?: TickSettings | false | null;

  /** Built-in undo/redo via Cmd/Ctrl+Z (Shift+Z or Y for redo) on the
   *  focused SVG, keeping the last 100 steps. An edit becomes a step once
   *  its consumer takes it, its layer's state arriving changed; one the
   *  consumer declines is no step and leaves what is left to redo. A step
   *  holds the layers the edit changed, the edited one and any its consumer
   *  updated along with it, so undoing it leaves later changes to other
   *  layers alone. An undo or redo is an edit to each layer whose state it
   *  changes, reported as one. Default `true`; turn it off when the consumer
   *  keeps its own undo or builds ops from `onChange`, or each step is
   *  recorded twice. */
  history?: boolean;

  /** Read-only, presses and keys still reach the layers, so a key or segment can be selected; the consumer refuses
   *  whatever edit a layer reports. Undo, redo, and the context menu stay refused. Default false. */
  readOnlyPresses?: boolean;

  /** Accessible name for the plot, which is exposed as a group so the
   *  focusable marks layers render inside it stay reachable. */
  'aria-label'?: string;
  /** The ids of the elements naming the plot, in place of `aria-label`. */
  'aria-labelledby'?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * Where a context menu points: the pointer's place, or, for one raised from the keyboard, whose point the browser
 * puts at a corner of the focused element or at zero, the middle of the mark focused in the plot. Null for a keyboard
 * menu on the plot itself, which points at no mark.
 */
function menuPoint(e: ReactMouseEvent<SVGSVGElement>, pointer: LayerPoint, plot: Plot2DHandle | null): LayerPoint | null {
  if (!fromKeyboard(e.nativeEvent)) return pointer;
  if (!plot || !isElement(e.target) || e.target === e.currentTarget) return null;
  const r = e.target.getBoundingClientRect();
  const at = plot.clientToPlot({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
  return at && { plot: at, model: plot.plotToModel(at) };
}

/**
 * A `Plot2D` that hosts a stack of composable curve layers, given as its
 * children. It owns the pointer gestures and the coordinate mapping; each
 * layer supplies its own drawing, hit testing and gesture behavior.
 *
 * Layer state stays with the consumer: each layer reports an edit through its
 * `onInput` while it runs and its `onChange` at the end, and the editor reads
 * the state back from the layer's props each frame. That is what lets one
 * layer's drag update another layer's state mid-gesture. Escape cancels a drag.
 */
export function LayeredCurveEditor(props: LayeredCurveEditorProps) {
  const {
    width, height,
    xRange = [0, 1], yRange = [0, 1],
    grid, axes, xTicks, yTicks,
    className, style, children,
  } = props;

  const historyEnabled = props.history !== false;
  const hold = useControlHold(props);
  const presses = props.readOnlyPresses && !hold.disabled;

  const { ctxFor: makeCtx, base: renderCtxBase } = usePlotLayerCtx(xRange, yRange, width, height);
  const { register, layers, onLeaveRef } = useLayerRegistry();
  const plotRef = useRef<Plot2DHandle | null>(null);
  useEffect(() => {
    const view = plotRef.current?.svg?.ownerDocument.defaultView;
    return view ? watchMenuKeys(view) : undefined;
  }, []);

  const { snapshot, record, begin, arrived, undo, redo } = useLayerHistory(layers);

  // A held editor's consumer declines what a layer reports, so its edits are no undo steps: one would drop the redo branch.
  const records = historyEnabled && !hold.refuses;

  const recordLatest = useLatest((before: LayerSnapshot, entry: LayerEntry) => { if (records) record(before, entry); });

  /** Opens a layer's edit as one undo step back to `before`, recorded if it commits and its consumer takes it. */
  const opening = useCallback((before: LayerSnapshot) => (entry: LayerEntry) =>
    openLayer(entry, () => recordLatest.current(before, entry)), [recordLatest]);

  /** The layers' states as a new press, key, or menu begins, which settles what the last edit's consumer answered. */
  const beginning = useCallback((): LayerSnapshot => {
    begin();
    return snapshot();
  }, [begin, snapshot]);

  const { start, busy, cancel, activeEntry } = useLayerGesture({
    toModel: (e) => plotRef.current?.clientToModel(e) ?? null,
    ctxFor: makeCtx,
  });
  useLayoutEffect(() => { onLeaveRef.current = cancel; }, [onLeaveRef, cancel]);

  // A hold that starts mid-drag ends the drag, as it would refuse the press that began it.
  useLayoutEffect(() => { if (hold.refuses) cancel(); }, [hold.refuses, presses, cancel]);

  const onSvgPointerDown = useLayerPresses({
    plotRef,
    // A second touch mid-gesture is ignored.
    refused: () => busy() || (hold.refuses && !presses),
    layers, snapshot: beginning, ctxFor: makeCtx, opening, start,
  });

  const onSvgKeyDown = useCallback((e: ReactKeyboardEvent<SVGSVGElement>) => {
    // A drag in flight owns the edit until it ends; Escape reaches its session, which cancels it. A key a mark inside
    // the plot already handled is spent.
    if (e.nativeEvent.defaultPrevented) return;
    const step = historyEnabled ? undoKeyStep(e.nativeEvent) : null;
    if (busy()) {
      const activation = (e.key === ' ' || e.key === 'Enter') && !isEditableTarget(e.target);
      if (step || activation || arrowMove(e.key, e.shiftKey)) e.preventDefault();
      return;
    }
    if (step && hold.refuses) return;
    if (step) {
      if (step === 'redo' ? redo() : undo()) e.preventDefault();
      return;
    }
    // A layer prevents default on the native event, which the synthetic
    // event's `isDefaultPrevented` does not observe.
    begin();
    dispatchKey(layers(), e.nativeEvent, makeCtx(readModifiers(e)), (entry, made) =>
      opening(new Map([...snapshot(), ...made]))(entry));
  }, [busy, historyEnabled, hold.refuses, undo, redo, makeCtx, begin, snapshot, opening, layers]);

  const onSvgContextMenu = useCallback((
    e: ReactMouseEvent<SVGSVGElement>,
    coords: LayerPoint,
  ) => {
    // A long press opens a menu after its pointerdown has started a drag; the menu wins, as from where the drag began.
    if (busy()) flushSync(() => cancel());
    if (e.nativeEvent.defaultPrevented) return;
    const at = menuPoint(e, coords, plotRef.current);
    if (!at) return;
    const before = beginning();
    dispatchContextMenu(layers(), at, e.nativeEvent, makeCtx(readModifiers(e)), opening(before));
  }, [busy, cancel, makeCtx, beginning, opening, layers]);

  // ── render ─────────────────────────────────────────────────────────
  const host = useMemo<LayerHost>(
    () => ({ register, base: renderCtxBase, active: activeEntry, arrived }),
    [register, renderCtxBase, activeEntry, arrived],
  );

  const cls = [s.root, className].filter(Boolean).join(' ');

  return hold.wrap(
    <Plot2D
      ref={plotRef}
      className={cls}
      style={style}
      width={width}
      height={height}
      xRange={xRange}
      yRange={yRange}
      grid={grid}
      axes={axes}
      xTicks={xTicks}
      yTicks={yTicks}
      tabIndex={hold.tabIndex(0)}
      role="group"
      aria-label={props['aria-label']}
      aria-labelledby={props['aria-labelledby']}
      aria-disabled={hold.focus['aria-disabled']}
      aria-describedby={hold.focus['aria-describedby']}
      data-held={hold.held}
      inert={hold.unreachable || undefined}
      onPointerDown={onSvgPointerDown}
      onContextMenu={hold.gate(onSvgContextMenu)}
      onKeyDown={presses ? onSvgKeyDown : hold.gate(onSvgKeyDown)}
    >
      <LayerHostContext.Provider value={host}>{hold.scope(children)}</LayerHostContext.Provider>
    </Plot2D>
  );
}
