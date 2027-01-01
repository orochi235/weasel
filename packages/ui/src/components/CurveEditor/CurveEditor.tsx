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
import { deepEqual } from '@weasel-js/registry';
import { useLatest } from '@weasel-js/react';
import type { Edit } from '@weasel-js/ui-input';
import { useControlEdits } from '../../useControlEdits';
import { trackedIndex } from './gestureTarget';
import { pointsPart, type PointsPart } from './pointsPart';
import { useControlAccess, type HoldProps } from '../Disabled';
import { ownHold } from '../Disabled/controlHold';
import { useHeldCallbacks } from '../Disabled/heldCallbacks';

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
  /** Vertical arrow step in model units, counted from the lower bound. Default: one hundredth of the range. */
  yKeyStep?: number;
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
  /** The ids of the elements naming the plot, in place of `aria-label`. */
  'aria-labelledby'?: string;
  className?: string;
  style?: CSSProperties;
}

/** The edit of the points a layer's edit drives, from the first of its inputs that changes one. */
interface PointsEdit {
  edit: Edit<readonly ControlPoint[]> | null;
  part: PointsPart;
  last: readonly ControlPoint[] | null;
}

type HeldAnchor = {
  point: ControlPoint;
  index: number;
  count: number;
  driven: PointsEdit | null;
};

function heldState(value: readonly ControlPoint[], held: HeldAnchor): FunctionLayerState {
  if (held.driven) return held.driven.part.overlay(value, [held.point]);
  return { points: value, activeIndex: trackedIndex(value, held.point, held.index, held.count) };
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
    value,
    domain, endpoints, interpolation, constrain, addPointMode,
    minPoints, maxPoints, curve, fill, hideNonInteractive, renderAnchor,
    width, height, xRange, yRange, yKeyStep, grid, axes, xTicks, yTicks, history,
    className, style, children,
  } = props;

  const access = useControlAccess(ownHold(props));
  const { onInput, onChange, onCancel } = useHeldCallbacks(access)(props);
  const driven = useRef<PointsEdit | null>(null);
  // The points a layer's edit began from, for `onChange`.
  const began = useRef<readonly ControlPoint[]>(value);
  const { edits } = useControlEdits<readonly ControlPoint[]>(value, {
    onInput: onInput && ((next) => {
      driven.current?.part.sent?.(next);
      onInput(next as ControlPoint[]);
    }),
    onChange: (next) => onChange?.(next as ControlPoint[], began.current),
    onCancel,
  }, { refuses: access.state !== 'enabled' });

  // The layer's state is local only while an anchor is held, so a drag advances without the consumer writing `value`
  // back on every move. Outside one, and once the drag's edit has ended under it, `value` is what is drawn, including
  // when the consumer declined or normalized what it was offered.
  const [held, setHeld] = useState<HeldAnchor | null>(null);
  const idle = useMemo<FunctionLayerState>(() => ({ points: value, activeIndex: null }), [value]);
  const layerState = useMemo(() => (
    held && held.driven?.edit?.open !== false ? heldState(value, held) : idle
  ), [held, idle, value]);
  const layerStateRef = useLatest(layerState);

  const handleLayerChange = useCallback((next: FunctionLayerState) => {
    const current = layerStateRef.current;
    if (!driven.current && next.points !== current.points) {
      const part = pointsPart(current.points, next.points);
      driven.current = { edit: edits.begin(part), part, last: null };
    }
    if (driven.current) {
      const { edit, part, last } = driven.current;
      const index = next.activeIndex ?? (next.points.length === current.points.length ? current.activeIndex : null);
      const input = part.of(next.points, index);
      if (!deepEqual(last, input)) {
        driven.current.last = input;
        edit?.input(input);
      }
    }
    const index = next.activeIndex;
    setHeld(index === null ? null : {
      point: next.points[index], index, count: next.points.length, driven: driven.current,
    });
  }, [edits, layerStateRef]);

  // Committed as the consumer last wrote it: a drag draws the pointer, not `value`, so what it wrote back for the last
  // step is what it kept.
  const handleLayerCommit = useCallback((_next: FunctionLayerState, prev: FunctionLayerState) => {
    const now = driven.current;
    driven.current = null;
    began.current = prev.points;
    setHeld(null);
    now?.edit?.commit();
  }, []);

  const handleLayerCancel = useCallback(() => {
    const now = driven.current;
    driven.current = null;
    setHeld(null);
    now?.edit?.cancel();
  }, []);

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
      aria-labelledby={props['aria-labelledby']}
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
        yKeyStep={yKeyStep}
        hideNonInteractive={hideNonInteractive} renderAnchor={renderAnchor}
      />
    </LayeredCurveEditor>
  );
}
