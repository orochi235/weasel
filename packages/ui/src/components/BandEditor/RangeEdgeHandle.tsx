import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
} from 'react';
import { edgeReach, qty, scaleEdges, type Band, type Display, type Quantity, type RangeEdge } from '@weasel-js/quantity';
import s from './BandEditor.module.css';
import { unitEdges, unitScale } from './scale';
import type { ContinuousScaleFactory } from '@weasel-js/scale';
import { useFieldLocale } from '../../useFieldLocale';
import { KEY_STEP, pct } from './track';
import { rangeKey } from '@weasel-js/ui-input';
import { isPrimaryPress } from '@weasel-js/gestures';
import { SeamHit } from './SeamHit';
import type { ControlHold } from '../Disabled/controlHold';

/** A rescale of the whole range: the new ends and the bands refitted between them. `bands` is the committed
 *  array itself when the end is where it started. */
export type RangeEdit<T> = { range: [number, number]; bands: Band<T>[] };

export interface RangeEdgeHandleProps<T> {
  edge: RangeEdge;
  /** The bands and range as committed, which every edit is measured from. */
  committed: Band<T>[];
  min: number;
  max: number;
  /** Where this end is drawn right now: mid-drag, not yet `min` / `max`. */
  at: number;
  limits?: readonly [number, number];
  scale: ContinuousScaleFactory;
  display: Display;
  /** This end's value as the consumer tagged it, if it did. */
  tagged?: Quantity;
  /** Track position as drawn, `[0, 1]`. */
  toUnit: (value: number) => number;
  /** A key step: its preview and its commit at once, with no drag drawn. */
  onStep: (edit: RangeEdit<T>) => void;
  /** Width of the neighboring band on the drawn axis, in track units. */
  neighborSpan: number;
  /** The editor's hold: held, the end neither drags nor steps. */
  hold: ControlHold;
}

/** The attribute naming which end of the range a handle is. */
export const RANGE_EDGE_ATTR = 'data-range-edge';

/** Where one end of the range may go, in track units of the committed axis, and the rescale that takes it to a place
 *  there, or null for none. */
export function edgeRescale<T>(
  { edge, committed, min, max, limits, scale }: Pick<RangeEdgeHandleProps<T>, 'edge' | 'committed' | 'min' | 'max' | 'limits' | 'scale'>,
): { reach: readonly [number, number]; fromBase: (u: number) => number; position: (v: number) => number; fit: (to: number) => RangeEdit<T> | null } {
  const edges = unitEdges(committed, scale, min, max);
  // With no bands the track's one span stands for none, and nothing there can stretch: the ends hold.
  const locked = committed.length === 0 ? [true] : committed.map((b) => b.locked === true);
  const unit = unitScale(scale, min, max);
  const toBase = (v: number, fallback: number): number => {
    if (!Number.isFinite(v)) return v;
    const u = unit.position(v);
    return Number.isNaN(u) ? fallback : u;
  };
  const unitLimits: [number, number] | undefined = limits && [toBase(limits[0], -Infinity), toBase(limits[1], Infinity)];
  // A limit reached exactly reads back as the limit, not its round trip through track units.
  const fromBase = (u: number): number =>
    limits && unitLimits && u === unitLimits[0] ? limits[0]
      : limits && unitLimits && u === unitLimits[1] ? limits[1]
        : unit.invert(u);
  // One key step short of the other end, so Home and End have somewhere to go short of collapsing the range.
  const reach = edgeReach(edges, locked, edge, unitLimits, KEY_STEP);

  const fit = (to: number): RangeEdit<T> | null => {
    const next = scaleEdges(edges, locked, edge, to, unitLimits, KEY_STEP);
    if (!next) return null;
    if (next === edges) return { range: [min, max], bands: committed };
    const range: [number, number] = edge === 'min' ? [fromBase(next[0]), max] : [min, fromBase(next[next.length - 1])];
    if (!Number.isFinite(range[0]) || !Number.isFinite(range[1]) || range[0] >= range[1]) return null;
    // A seam the rescale left in place keeps its committed value, not its round trip through track units.
    const bands: Band<T>[] = [];
    let previous = range[0];
    for (const [i, band] of committed.entries()) {
      const from = i === 0 ? range[0] : next[i] === edges[i] ? band.from : fromBase(next[i]);
      if (!Number.isFinite(from) || from < previous || from > range[1]) return null;
      bands.push({ ...band, from });
      previous = from;
    }
    return { range, bands };
  };
  return { reach, fromBase, position: (v) => unit.position(v), fit };
}

/**
 * One end of a `BandEditor`'s range. Dragging it, which the editor runs, rescales the whole sequence
 * with the other end held, in track units of the axis the drag started on —
 * so on a log scale a locked band keeps its ratio, on a linear one its span.
 */
export function RangeEdgeHandle<T>(props: RangeEdgeHandleProps<T>): ReactElement {
  const { edge, committed, at, display } = props;
  const locale = useFieldLocale();
  const { reach: [reachLo, reachHi], fromBase, fit } = edgeRescale(props);

  const lower = Number.isFinite(reachLo) ? fromBase(reachLo) : undefined;
  const upper = Number.isFinite(reachHi) ? fromBase(reachHi) : undefined;
  const bounded = Number.isFinite(lower) && Number.isFinite(upper);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!isPrimaryPress(e)) return;
    e.preventDefault();
    e.currentTarget.focus();
    e.stopPropagation();
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = rangeKey(e.key, e.shiftKey);
    const to = key === 'home' ? reachLo : key === 'end' ? reachHi : key === null ? NaN : (edge === 'min' ? 0 : 1) + key * KEY_STEP;
    if (!Number.isFinite(to)) return;
    e.preventDefault();
    const edit = fit(to);
    if (edit && edit.bands !== committed) props.onStep(edit);
  };

  return (
    <div
      role={bounded ? 'slider' : 'spinbutton'}
      tabIndex={props.hold.tabIndex(0)}
      {...props.hold.focus}
      aria-readonly={props.hold.access.state === 'readOnly' ? true : undefined}
      className={[s.seam, s.edge].join(' ')}
      style={{ '--be-at': pct(props.toUnit(at)) } as CSSProperties}
      aria-label={edge === 'min' ? 'Range start' : 'Range end'}
      aria-orientation={bounded ? 'horizontal' : undefined}
      aria-valuemin={Number.isFinite(lower) ? lower : undefined}
      aria-valuemax={Number.isFinite(upper) ? upper : undefined}
      aria-valuenow={at}
      aria-valuetext={qty(props.tagged ?? at, display, { locale }).spoken}
      {...{ [RANGE_EDGE_ATTR]: edge }}
      onPointerDown={props.hold.gate(onPointerDown)}
      onKeyDown={props.hold.gate(onKeyDown)}
    >
      <SeamHit left={edge === 'min' ? 1 : props.neighborSpan} right={edge === 'max' ? 1 : props.neighborSpan} />
    </div>
  );
}
