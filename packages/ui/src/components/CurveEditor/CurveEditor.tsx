/**
 * The single-curve editor: a `LayeredCurveEditor` holding one function layer.
 * Several curves on one plot take `LayeredCurveEditor` and `FunctionLayer`.
 */
import {
  useCallback, useMemo, useRef, useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  type GridSettings,
  type AxesSettings,
  type TickSettings,
} from '../Plot2D';
import type { InterpolationMode } from '@weasel-js/geom';
import {
  type ControlPoint,
  type CurveDomain,
  type EndpointMode,
  type AddPointMode,
  type CurveSettings,
  type FillSettings,
  type AnchorRenderCtx,
  type FunctionLayerState,
} from './createFunctionLayer';
import { LayeredCurveEditor } from './LayeredCurveEditor';
import { FunctionLayer } from './FunctionLayer';
import { useLatest } from '@weasel-js/react';
import { deepEqual } from '@weasel-js/registry';
import { useControlAccess, type HoldProps } from '../Disabled';
import { ownHold } from '../Disabled/controlHold';

export type { GridSettings, AxesSettings, TickSettings };
export type {
  ControlPoint, CurveDomain, EndpointMode, AddPointMode,
  CurveSettings, FillSettings, AnchorRenderCtx,
};

/**
 * Props for {@link CurveEditor}. `onInput`, `onChange` and `onCancel` are the kit's edit protocol
 * (`docs/conventions.md`, "Edit callbacks"); `onChange` takes the points the edit began from as `prev`. An undo
 * or redo of the built-in `history` is an edit like any other; a consumer that keeps its own undo turns `history`
 * off. Disabled or read-only, it is held as a {@link LayeredCurveEditor} is.
 */
export interface CurveEditorProps extends HoldProps {
  value: readonly ControlPoint[];
  onInput?: (next: ControlPoint[]) => void;
  onChange?: (next: ControlPoint[], prev: readonly ControlPoint[]) => void;
  onCancel?: () => void;
  domain?: CurveDomain;
  interpolation?: InterpolationMode;
  endpoints?: EndpointMode;
  xRange?: readonly [number, number];
  yRange?: readonly [number, number];
  width: number;
  height: number;
  grid?: GridSettings | false | null;
  axes?: AxesSettings | false | null;
  xTicks?: TickSettings | false | null;
  yTicks?: TickSettings | false | null;
  curve?: CurveSettings | false | null;
  fill?: FillSettings | false | null;
  hideNonInteractive?: boolean;
  constrain?: 'none' | 'function';
  history?: boolean;
  minPoints?: number;
  maxPoints?: number;
  addPointMode?: AddPointMode;
  renderAnchor?: (info: AnchorRenderCtx) => ReactNode;
  /** Drawn under the curve, in order: plain SVG, or more layers, which a press reaches after the curve. */
  children?: ReactNode;
  /** Accessible name for the plot. */
  'aria-label'?: string;
  className?: string;
  style?: CSSProperties;
}

interface Offer {
  points: readonly ControlPoint[];
  drawn: readonly ControlPoint[];
  value: readonly ControlPoint[];
}

/**
 * Editable curve through a list of control points: drag anchors, click to
 * insert, right-click to delete, with optional built-in undo.
 *
 * This is the single-curve API, implemented as one `FunctionLayer` on top of
 * a `LayeredCurveEditor`. Reach for those directly to stack several curves
 * on one plot.
 */
export function CurveEditor(props: CurveEditorProps) {
  const {
    value, onInput, onChange, onCancel,
    domain, endpoints, interpolation, constrain, addPointMode,
    minPoints, maxPoints, curve, fill, hideNonInteractive, renderAnchor,
    width, height, xRange, yRange, grid, axes, xTicks, yTicks, history,
    className, style, children,
  } = props;

  // The points are local only while an anchor is held, so a drag advances
  // without the consumer writing `value` back on every move. Outside one,
  // `value` is what is drawn, including when the consumer declined or
  // normalized what it was offered.
  const [held, setHeld] = useState<FunctionLayerState | null>(null);
  const idle = useMemo<FunctionLayerState>(() => ({ points: value, activeIndex: null }), [value]);
  const layerState = held ?? idle;
  const layerStateRef = useLatest(layerState);
  const valueRef = useLatest(value);
  // The points last offered to `onInput`, and those drawn and the `value` given when they were: until the editor
  // draws again, the offered points are what the consumer holds, though its update may not have rendered yet.
  const offered = useRef<Offer | null>(null);
  const heldRef = useLatest(useControlAccess(ownHold(props)).state !== 'enabled');

  const handleLayerChange = useCallback((next: FunctionLayerState) => {
    const drawn = layerStateRef.current.points;
    const holds = offered.current?.drawn === drawn ? offered.current.points : drawn;
    setHeld(next.activeIndex === null ? null : next);
    if (next.points === holds) return;
    offered.current = { points: next.points, drawn, value: valueRef.current };
    onInput?.(next.points as ControlPoint[]);
  }, [onInput, layerStateRef, valueRef]);

  const handleLayerCommit = useCallback((next: FunctionLayerState, prev: FunctionLayerState) => {
    const offer = offered.current;
    offered.current = null;
    setHeld(null);
    // A drag draws the pointer, not `value`, so what the consumer wrote back for its last step is what it kept.
    const kept = offer?.points === next.points && valueRef.current !== offer.value ? valueRef.current : next.points;
    if (!deepEqual(kept, prev.points)) onChange?.(kept as ControlPoint[], prev.points);
    else if (offer) onCancel?.();
  }, [onChange, onCancel, valueRef]);

  // A press released having previewed only which anchor is active sent `onInput` nothing, so has nothing to
  // cancel; a hold that cuts the press short still tells the caller its drag ended.
  const handleLayerCancel = useCallback(() => {
    const offer = offered.current;
    offered.current = null;
    setHeld(null);
    if (offer || heldRef.current) onCancel?.();
  }, [onCancel, heldRef]);

  return (
    <LayeredCurveEditor
      {...ownHold(props)}
      width={width}
      height={height}
      xRange={xRange}
      yRange={yRange}
      grid={grid}
      axes={axes}
      xTicks={xTicks}
      yTicks={yTicks}
      history={history}
      aria-label={props['aria-label']}
      className={className}
      style={style}
    >
      {children}
      <FunctionLayer
        id="function"
        state={layerState}
        onInput={handleLayerChange}
        onChange={handleLayerCommit}
        onCancel={handleLayerCancel}
        domain={domain} endpoints={endpoints} interpolation={interpolation} constrain={constrain}
        addPointMode={addPointMode} minPoints={minPoints} maxPoints={maxPoints} curve={curve} fill={fill}
        hideNonInteractive={hideNonInteractive} renderAnchor={renderAnchor}
      />
    </LayeredCurveEditor>
  );
}
