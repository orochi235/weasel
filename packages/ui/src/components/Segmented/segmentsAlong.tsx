import { Fragment, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement, type RefObject } from 'react';
import { clamp, runPlaceAt, trackShapeD, type RunAlign, type TrackRun, type TrackShape } from '@weasel-js/geom';
import { screenDirection } from '../Along/rowRun';
import { useRowRun } from '../Along/useRowRun';
import { RunScope } from '../Run';
import { useItemLengths, useRunGap } from '../Along/useItemLengths';
import { RunBand, RunEnds, useRunRow } from '../Along/useRunRow';
import type { SegmentedRowProps, SegmentPlace, SegmentState } from './segmentedRow';
import seg from './segmentedControl.module.css';
import s from './segmentsAlong.module.css';
import { cssPx, useListenOn, watchResize } from '@weasel-js/react';

const SEGMENT = 'data-segment';
const segmentKeyOf = (child: Element): string | null => child.getAttribute(SEGMENT);

/** Props for {@link SegmentsAlong}: a segmented row's, with the shape it lies along settled. */
export interface SegmentsAlongProps extends SegmentedRowProps {
  shape: TrackShape;
  align: RunAlign;
}

/** A stretch of the run, in px along it. */
interface Stretch {
  lo: number;
  hi: number;
}

/** The stretch one segment covers, and that segment's key, state, and whether it is disabled. */
interface SegmentStretch extends Stretch {
  key: string;
  state: SegmentState;
  disabled?: boolean;
}

/**
 * A segmented row laid along a curved track shape: each segment centered on its spot and tipped to it, edge to edge.
 * The default variant strokes its well along the run behind them and its lit segments as stretches of that well, masked
 * to the well's rounded ends; `'flat'` and `'minimal'` keep each segment's own box. A row too long for its run scrolls
 * along it.
 */
export function SegmentsAlong(props: SegmentsAlongProps): ReactElement {
  const { roving, role, naming, className, height, size, variant = 'default', segments, wrap, shape, align } = props;
  const root = roving.rootRef;
  const run = useRowRun(root, shape);
  const keys = segments.map((segment) => segment.key);
  const lengths = useItemLengths(root, keys, segmentKeyOf);
  const gap = useRunGap(root);
  const { pad, cap } = useWellEnds(root);
  const sizes = segments.map((segment) => lengths.get(segment.key) ?? 0);
  const row = useRunRow({ root, keyOf: segmentKeyOf, keys, run, lengths: sizes, gap, align, ownsPress: props.ownsPress, drags: props.drags });
  const well = variant === 'default';

  const stretches: SegmentStretch[] = segments.map(({ key, state, disabled }, i) => {
    const center = row.place(i).at * run.length;
    return { key, state, disabled, lo: center - (sizes[i] ?? 0) / 2, hi: center + (sizes[i] ?? 0) / 2 };
  });
  const place = (i: number): SegmentPlace => {
    const at = row.place(i);
    const segment = segments[i]!;
    return { className: at.className, style: at.style, 'data-clipped': at.clipped, 'data-segment': segment.key, 'data-state': segment.state, drawsState: well };
  };
  const style = height !== undefined ? ({ '--tb-h': `${height}px` } as CSSProperties) : undefined;
  const rootCls = [s.root, size && seg[`size_${size}`], variant !== 'default' && seg[`variant_${variant}`], className].filter(Boolean).join(' ');
  const drawn = segments.map((segment, i) => <Fragment key={segment.key}>{segment.draw(place(i))}</Fragment>);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: `role` is always one (SegmentedBar's toolbar, radiogroup or group); the keys are its focused segment's, for roving focus.
    <div ref={root as RefObject<HTMLDivElement>} onKeyDown={(e) => roving.onKeyDown(e, screenDirection(run, row.band.current))} {...row.rootProps} className={rootCls} role={role} {...naming} style={style} data-sweeps={props.sweeps ? '' : undefined} data-shape={shape.kind} data-variant={variant} data-size={size}>
      <RunBand row={row} run={run} />
      {well && segments.length > 0 && <Well run={run} pad={pad} cap={cap} stretches={stretches} scrolls={row.scrolls} />}
      <RunScope fresh>{wrap ? wrap(drawn) : drawn}</RunScope>
      <RunEnds row={row} run={run} />
    </div>
  );
}

/** The shape fraction a point `d` px along `run` falls at. */
function shapeAt(run: TrackRun, d: number): number {
  return run.toShape(run.length > 0 ? clamp(d / run.length, 0, 1) : 0.5);
}

/** SVG path data for the stretch `lo..hi` px along `run`, carried on straight past either end of it. */
function stretchD(run: TrackRun, { lo, hi }: Stretch): string {
  const length = run.length;
  if (length <= 0) return trackShapeD(run.shape, shapeAt(run, lo), shapeAt(run, hi));
  const on = trackShapeD(run.shape, shapeAt(run, Math.max(lo, 0)), shapeAt(run, Math.min(hi, length)));
  const xy = (d: number): string => {
    const { x, y } = runPlaceAt(run, d).point;
    return `${x} ${y}`;
  };
  return `${lo < 0 ? `M ${xy(lo)} L` : 'M'}${on.slice(1)}${hi > length ? ` L ${xy(hi)}` : ''}`;
}

/** The well a curved row's segments sit in, stroked from the first segment on the run to the last and `pad` past each,
 *  with each lit segment's stretch stroked over it inside the well's rim. A lit segment at either end of the well runs on
 *  `cap` past it, under the rim's round cap, which the mask then cuts it to. */
function Well({ run, pad, cap, stretches, scrolls }: {
  run: TrackRun; pad: number; cap: number; stretches: readonly SegmentStretch[]; scrolls: boolean;
}): ReactElement {
  const mask = `wzl-well-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const lo = stretches[0]!.lo;
  const hi = stretches[stretches.length - 1]!.hi;
  const shown = scrolls ? { lo: Math.max(lo, 0), hi: Math.min(hi, run.length) } : { lo, hi };
  const outer = { lo: shown.lo - pad, hi: shown.hi + pad };
  const lit = ({ lo, hi }: Stretch): Stretch | null =>
    hi <= shown.lo || lo >= shown.hi ? null : { lo: lo <= shown.lo ? outer.lo - cap : lo, hi: hi >= shown.hi ? outer.hi + cap : hi };
  return (
    <svg className={s.well} aria-hidden="true">
      <defs>
        <mask id={mask} maskUnits="userSpaceOnUse" x="-100000" y="-100000" width="200000" height="200000">
          <path className={s.wellRim} d={stretchD(run, outer)} />
        </mask>
      </defs>
      <path className={s.wellTrack} d={stretchD(run, outer)} />
      <g mask={`url(#${mask})`}>
        {stretches.map((segment) => {
          const { key, state, disabled } = segment;
          const stretch = state === 'off' ? null : lit(segment);
          return stretch && <path key={key} className={state === 'on' ? s.lit : s.mixed} data-lit={state} data-disabled={disabled ? '' : undefined} d={stretchD(run, stretch)} />;
        })}
      </g>
    </svg>
  );
}

/** The well's ends in px, read once `root` is laid out, again when it or its first segment resizes, and afresh when the
 *  element drawing the first segment changes, a new segment or the same one redrawn as a cell: `pad`, its inline-start
 *  padding, is how far the well runs past its end segments, and `cap`, a segment's thickness, covers the rim's round
 *  cap. */
function useWellEnds(root: RefObject<HTMLElement | null>): { pad: number; cap: number } {
  const [pad, setPad] = useState(0);
  const [cap, setCap] = useState(0);
  const follow = useRef<(() => void) | null>(null);
  useListenOn(root, (el) => {
    let segment: HTMLElement | null = null;
    let unwatch: (() => void) | null = null;
    const measure = (): void => {
      setPad(cssPx(getComputedStyle(el).paddingInlineStart));
      setCap(segment?.offsetHeight ?? 0);
    };
    const moveTo = (): void => {
      const first = el.querySelector<HTMLElement>(`[${SEGMENT}]`);
      if (unwatch !== null && first === segment) return;
      unwatch?.();
      segment = first;
      measure();
      unwatch = watchResize([el, segment], measure);
    };
    follow.current = moveTo;
    moveTo();
    return () => {
      if (follow.current === moveTo) follow.current = null;
      unwatch?.();
    };
  });
  // A segment can change element under the same key, as when it is redrawn as a cell, so every commit asks.
  useLayoutEffect(() => { follow.current?.(); });
  return { pad, cap };
}
