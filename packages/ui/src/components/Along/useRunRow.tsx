import { useRef, type CSSProperties, type FocusEvent as ReactFocusEvent, type ReactElement, type RefObject } from 'react';
import { placeAlongRun, runLength, runPlaceAt, trackShapeD, type RunAlign, type RunPlace, type TrackRun } from '@weasel-js/geom';
import { icon } from '../../icons.gen';
import { Icon } from '../Icon/Icon';
import { placeStyle } from './placeOnRun';
import type { ControlDrag } from '@weasel-js/routing';
import type { RunItemsOf, RunKeyOf } from './useItemLengths';
import { SCROLLS, useRunScroll, type RunPlacement } from './useRunScroll';
import { useRunText } from './runText';
import s from './runRow.module.css';

/** What a run too long for its track does: `'scroll'` along itself, or `'center'` on the track and stay put, what lies
 *  past an end carried on straight along it. */
export type RunOverflow = 'scroll' | 'center';

/** How far, in px, a row may run past its track and still be drawn whole, centered on it, rather than scroll. */
export const RUN_SLACK = 8;

/** The length items `gap` apart may take along `run` and still each have their own stretch of it: an open run's, with
 *  {@link RUN_SLACK} for its ends to overhang; a closed run's less the gap at its seam, where its end meets its start. */
export const runRoom = (run: { length: number; closed: boolean }, gap: number): number =>
  run.closed ? run.length - gap : run.length + RUN_SLACK;

/** What {@link useRunRow} reads. */
export interface RunRowArgs {
  root: RefObject<HTMLElement | null>;
  /** Which of the root's children lie on the run, in run order: those it reads a key off. */
  keyOf: RunKeyOf;
  keys: readonly string[];
  /** Where under the root the items are found. Default: its own children. */
  itemsOf?: RunItemsOf;
  run: TrackRun;
  /** Each item's length along the run, in run order. */
  lengths: readonly number[];
  gap: number;
  align: RunAlign;
  /** Default `'scroll'`. */
  overflow?: RunOverflow;
  /** Whether a press with Cmd, or Ctrl off Apple platforms, is left to a reorder rather than scrolling the row. */
  modReorders?: boolean;
  /** Whether a press on `target` is its own to drag, so the row does not scroll from it. Default: none is. */
  ownsPress?: (target: Element) => boolean;
  /** Drags on the row's root offered a press ahead of its scroll, which has the press only once each of them leaves
   *  it. Default: none. */
  drags?: readonly ControlDrag[];
}

/** Where one item of a run row goes: the class and style that put it there, and its center as a share of the run.
 *  `center` is that center in px, unwrapped: an item scrolled off an end keeps the place past it that it would have,
 *  though it is drawn held at the end. `turned` says it took the half turn that stands it upright. */
export interface RunItemPlace {
  className: string;
  style: CSSProperties;
  clipped: RunPlace['clipped'] | undefined;
  at: number;
  past: 'extend' | 'hold';
  center: number;
  turned: boolean;
}

/** A row of items laid along a run, as {@link useRunRow} places them. */
export interface RunRow {
  place(index: number): RunItemPlace;
  /** Spread on the row's root, whose class composes `root` from `runRow.module.css`: the mark and the handler that scroll it. */
  rootProps: {
    'data-scrolls': '' | undefined;
    onFocusCapture: (e: ReactFocusEvent) => void;
  };
  scrolls: boolean;
  /** Scrolls the item holding `target` into view, as focus reaching it does: for one that moved along the row focused. */
  reveal: (target: Node) => void;
  /** Whether items lie past the run's start and its end, so {@link RunEnds} marks them. */
  past: { start: boolean; end: boolean };
  /** The {@link RunBand}, which pointers and text are mapped through. */
  band: RefObject<SVGSVGElement | null>;
}

/**
 * Items laid along `run`, each centered on its spot and tipped to it, `gap` apart. A row too long for its run scrolls
 * along it, its items fading as they slide off either end and kept focusable past it, or with `overflow: 'center'`
 * sits centered on it, overflowing it straight along its end tangents as a straight row overflows its box. Every item is a child of `root` that `keyOf` reads a key off, drawn in run order.
 */
export function useRunRow({ root, keyOf, keys, itemsOf, run, lengths, gap, align, overflow = 'scroll', modReorders, ownsPress, drags }: RunRowArgs): RunRow {
  const band = useRef<SVGSVGElement>(null);
  const full = runLength(lengths, gap);
  // A zero-length run has no direction to carry items along: they all sit at its one point, and scrolling moves none.
  const flat = run.length <= 0;
  const scrolling = overflow === 'scroll' && !flat && full > runRoom(run, gap);
  const total = scrolling ? full + (run.closed ? gap : 0) : 0;
  const placements = new Map<string, RunPlacement>();
  const scroll = useRunScroll({ root, keyOf, itemsOf, frame: band, run, total, placements, modReorders, ownsPress, drags });

  const past = scrolling ? 'hold' : 'extend';
  const spots = placeAlongRun(run, lengths, { gap, align: scrolling ? 'start' : align, offset: scrolling ? scroll.offset : Math.max(0, (full - run.length) / 2), past });
  for (const [i, key] of keys.entries()) {
    placements.set(key, { center: spots[i]!.center, length: lengths[i]!, past });
  }
  useRunText(root, run, band, function* (el) {
    for (const item of itemsOf ? itemsOf(el) : el.children) {
      const key = keyOf(item);
      const placement = key === null ? undefined : placements.get(key);
      if (placement !== undefined) yield { item: item as HTMLElement, placement };
    }
  });
  const place = (i: number): RunItemPlace => {
    const spot = spots[i]!;
    const style: CSSProperties = placeStyle(flat ? run.at(0.5) : spot);
    if (scrolling) Object.assign(style, { '--along-shown': shownOf(spot.center, lengths[i] ?? 0, run.length) });
    return { className: scrolling ? `${s.item} ${s.scrollItem}` : s.item!, style, past, clipped: scrolling ? spot.clipped : undefined, at: flat ? 0.5 : spot.center / run.length, center: spot.center, turned: spot.turned };
  };
  const scrolls = total > run.length;
  return {
    place,
    rootProps: { [SCROLLS]: scrolls ? '' : undefined, onFocusCapture: scroll.onFocusCapture },
    scrolls,
    reveal: scroll.reveal,
    past: { start: scroll.offset > 0, end: total - scroll.offset > run.length },
    band,
  };
}

/** The share of an item `length` long centered at `center` that lies on a run `room` long: its opacity as it slides off. */
export function shownOf(center: number, length: number, room: number): number {
  if (length <= 0) return center >= 0 && center <= room ? 1 : 0;
  const lo = center - length / 2;
  const on = Math.min(room, lo + length) - Math.max(0, lo);
  return Math.max(0, Math.min(1, on / length));
}

/**
 * The box the row's run is drawn across, which client points are mapped into the run's px through, so a rotated
 * ancestor maps back; while the row scrolls it draws the run itself, only the stretch of its shape the run covers, so
 * a press between items still drags it along.
 */
export function RunBand({ row, run }: { row: RunRow; run: TrackRun }): ReactElement {
  return (
    <svg className={s.band} aria-hidden="true" ref={row.band}>
      {row.scrolls && <path className={s.bandPath} d={trackShapeD(run.shape, run.from, run.to)} />}
    </svg>
  );
}

/** Px a chevron sits out past its run's end, clear of the item fading there. */
const MORE_PAST_OUT = 10;

/** A chevron at each end of a scrolled run that has items past it, pointing out along the run. */
export function RunEnds({ row, run }: { row: RunRow; run: TrackRun }): ReactElement | null {
  if (!row.scrolls) return null;
  // The chevron glyph points down, a quarter turn clockwise from the left to right `angle` tips to.
  const mark = (at: 'start' | 'end') => {
    const left = (at === 'start') === (run.direction === 'ltr');
    const style = placeStyle(runPlaceAt(run, at === 'start' ? -MORE_PAST_OUT : run.length + MORE_PAST_OUT, 0, 'follow'), left ? 90 : -90);
    return (
      <span className={s.morePast} data-more-past={at} aria-hidden="true" style={style}>
        <Icon name={icon('chevron')} size={14} />
      </span>
    );
  };
  return (
    <>
      {row.past.start && mark('start')}
      {row.past.end && mark('end')}
    </>
  );
}
