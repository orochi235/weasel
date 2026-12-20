import { useCallback, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import { runLength, trackRun, type RunAlign, type TrackShape } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';
import { wholeColumns } from '@weasel-js/ui-input';
import { RunScope } from '../Run';
import { useItemLengths, useRunGap } from '../Along/useItemLengths';
import { useInlineDirection } from '../Along/useRowRun';
import { RunBand, RunEnds, useRunRow, type RunItemPlace } from '../Along/useRunRow';
import type { HoldProps } from '../Disabled';
import { useControlHold, type ControlHold } from '../Disabled/controlHold';
import {
  PALETTE_ROOT, SwatchButton, swatchesIn, swatchKeyDown, swatchKeys, swatchMarks, useSwatchApply, useSwatchStop, type SwatchApply, type SwatchSelect,
  type SwatchValue,
} from './SwatchButton';
import type { SwatchGridOption } from './SwatchGrid';
import { useSwatchMetrics } from './swatchMetrics';
import { useSwatchReadout } from './swatchReadout';
import { useFocusInView, useRingFocus } from './ringFocus';
import { fittedRingPlan, inwardSign, ringDepths, ringsOf, ringThicknesses, shareFoldedRings, type SwatchRing } from './ringPlan';
import s from './SwatchGrid.module.css';

/** One palette laid on rings: its swatches, a row of `columns` to a ring, after what leads its first ring. */
export interface SwatchRingGroup {
  key: string;
  label?: string;
  options: readonly SwatchGridOption[];
  /** The id of the swatch to mark current, or the ids of the toggles pressed. */
  value?: SwatchValue;
  columns: number;
  /** First on the group's first ring, before its swatches: a heading, a picker. */
  lead?: ReactNode;
  /** After the lead, when there are no swatches. */
  empty?: ReactNode;
  className?: string;
}

/** Props of {@link SwatchRings}. */
export interface SwatchRingsProps extends HoldProps {
  shape: TrackShape;
  align: RunAlign;
  groups: readonly SwatchRingGroup[];
  onSelect: SwatchSelect;
  onAltSelect?: SwatchSelect;
  onHoverChange?: (option: SwatchGridOption | null) => void;
  className?: string;
}

/**
 * Palettes laid along a curved shape, each row of each on a ring of its own: the first on the shape, every next one a
 * row further in toward its center of curvature, palette after palette. Rings stop where the curve bends too tight to
 * keep two swatches apart; a palette's rows past there share its last ring, which scrolls along itself as any ring
 * too long for its run does, and palettes past there share the last ring, laid end to end along it.
 */
export function SwatchRings({ shape, align, groups, onSelect, onAltSelect, onHoverChange, className, ...own }: SwatchRingsProps): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const { size, gap, leads } = useSwatchMetrics(root);
  const direction = useInlineDirection(root);
  // Keyed by its numbers, so the rings are rebuilt only when a palette's row count changes.
  const rowsKey = groups.map((g) => Math.max(1, Math.ceil(g.options.length / wholeColumns(g.columns)))).join();
  const rows = useMemo(() => rowsKey.split(',').map(Number), [rowsKey]);
  const { plan, rings } = useMemo(() => {
    const kept = fittedRingPlan(shape, inwardSign(shape, trackRun(shape)), rows, leads, size, gap);
    return { plan: kept, rings: ringsOf(shape, ringDepths(ringThicknesses(kept, leads, size), gap), direction) };
  }, [shape, rows, leads, size, gap, direction]);
  // How long each ring's row is, so palettes folded onto one ring are laid end to end on it, a swatch's room apart.
  const [spans, setSpans] = useState<readonly number[]>([]);
  const spanAt = useCallback((k: number, length: number) => setSpans((prev) => {
    if (prev[k] === length) return prev;
    const next = [...prev];
    next[k] = length;
    return next;
  }), []);
  const laid = useMemo(() => shareFoldedRings(rings, spans, align, size + 2 * gap), [rings, spans, align, size, gap]);
  const hold = useControlHold(own, { readonlyRole: false });
  const apply = hold.callbacks(useSwatchApply(onSelect, onAltSelect));
  const firsts = plan.map((_, i) => plan.slice(0, i).reduce((a, b) => a + b, 0));
  return hold.wrap(
    <div ref={root} className={className ? `${s.rings} ${className}` : s.rings} data-held={hold.held}>
      <RunScope fresh>
        {groups.map((g, i) => (
          <RingGroup
            key={g.key} group={g} rings={laid.slice(firsts[i], firsts[i]! + plan[i]!)} align={align} apply={apply} hold={hold} hover={onHoverChange}
            onSpan={(k, length) => spanAt(firsts[i]! + k, length)}
          />
        ))}
      </RunScope>
    </div>
  );
}

/** What one item of a ring draws, given where the ring puts it. */
interface RingEntry {
  key: string;
  render: (place: RunItemPlace) => ReactElement;
}

interface RingGroupProps {
  group: SwatchRingGroup;
  rings: readonly SwatchRing[];
  align: RunAlign;
  apply: SwatchApply;
  hold: ControlHold;
  hover: SwatchRingsProps['onHoverChange'];
  /** How long the row on the group's ring `k` is. */
  onSpan: (k: number, length: number) => void;
}

function RingGroup({ group, rings, align, apply, hold, hover, onSpan }: RingGroupProps): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const { options, value, lead, empty } = group;
  const columns = wholeColumns(group.columns);
  const marks = swatchMarks(options, value);
  const keys = swatchKeys(options);
  const tab = useSwatchStop(marks.first, keys);
  const swatches = () => swatchesIn(root.current);
  // Before the readout, which lets go of a swatch that moved rings unless its focus has followed it.
  const follow = useRingFocus(swatches, keys, !hold.unreachable);
  const readout = useSwatchReadout(hover, swatches);

  const swatch = (i: number): RingEntry => ({
    key: String(i),
    render: (place) => (
      <SwatchButton
        key={keys[i]}
        option={options[i]!}
        tabStop={!hold.unreachable && i === tab.stop}
        current={marks.marked(i)}
        toggle={marks.toggles}
        apply={apply}
        {...hold.focus}
        onKeyDown={hold.unreachable ? undefined : ringKeyDown(i, columns, rings, swatches, swatchKeyDown(i, options, columns, apply, swatches))}
        onFocus={(e) => {
          tab.focused(i);
          follow.focused(keys[i]!, e.currentTarget);
          readout.focus(options[i]!, e.currentTarget);
        }}
        onPointerEnter={hover && ((e) => readout.enter(options[i]!, e.currentTarget))}
        onPointerLeave={hover && ((e) => readout.leave(e.currentTarget))}
        className={place.className}
        style={place.style}
        data-ring-item={String(i)}
        data-clipped={place.clipped}
      />
    ),
  });
  const extra = (key: 'lead' | 'empty', node: ReactNode): RingEntry => ({
    key,
    render: (place) => (
      <div key={key} className={`${place.className} ${s.ringExtra}`} data-ring-item={key} data-clipped={place.clipped} style={place.style}>
        {node}
      </div>
    ),
  });

  return (
    <div ref={root} className={group.className ? `${s.ringGroup} ${group.className}` : s.ringGroup} role="group" aria-label={group.label}
      {...{ [PALETTE_ROOT]: '' }}
      onBlur={(e) => {
        tab.onBlur(e);
        follow.blurred(e);
        readout.blur(e);
      }}
      onPointerLeave={hover && readout.leaveAll}
    >
      {rings.map((ring, k) => {
        const lo = k * columns;
        const hi = k === rings.length - 1 ? options.length : Math.min(options.length, lo + columns);
        const entries: RingEntry[] = [];
        if (k === 0 && lead != null) entries.push(extra('lead', lead));
        if (k === 0 && options.length === 0 && empty != null) entries.push(extra('empty', empty));
        for (let i = lo; i < hi; i++) entries.push(swatch(i));
        return <Ring key={k} ring={ring} align={align} entries={entries} index={k} onLength={(length) => onSpan(k, length)} />;
      })}
    </div>
  );
}

/** The way each arrow points on screen, y down. */
const ARROWS: Partial<Record<string, { x: number; y: number }>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** How nearly a step must point the arrow's way to take it: within about 70 degrees. */
const MIN_ALIGN = 0.35;

/** A swatch's center on screen as {@link ringStep} reads it, with the way along its ring toward the next swatch, a unit
 *  vector, and whether it is held at its ring's end, wholly past it, and so drawn short of where focusing it scrolls it. */
export interface RingSpot {
  x: number;
  y: number;
  ahead?: { x: number; y: number };
  past?: boolean;
}

/** Which of `rings` rings swatch `i` is on. The last holds every swatch past the others, so it can be longer than
 *  `columns`. */
const ringIndexOf = (i: number, columns: number, rings: number): number => Math.min(Math.floor(i / columns), rings - 1);

/** Where an arrow moves focus from swatch `i` on rings: whichever of its neighbors along the ring, or of the swatch in
 *  its column on the ring in and the ring out (the nearest there, where the last ring runs past the columns), lies most
 *  nearly the arrow's way on screen, so Down goes down on a bottom arc and Left goes in on a right one. -1 where none lies that way. A neighbor along the ring held past its end lies the
 *  ring's own way, not where it is drawn. */
export function ringStep(arrow: { x: number; y: number }, i: number, columns: number, rings: number, centers: readonly (RingSpot | undefined)[]): number {
  const from = centers[i];
  if (from === undefined) return -1;
  const ringOf = (j: number): number => ringIndexOf(j, columns, rings);
  const ring = ringOf(i);
  const steps: number[] = [i - 1, i + 1].filter((j) => j >= 0 && j < centers.length && ringOf(j) === ring);
  // Across, the same column on the next ring; from past the columns on the last ring, the nearest swatch there.
  for (const [r, j] of [[ring - 1, i - columns], [ring + 1, i + columns]] as const) {
    if (r < 0 || r >= rings) continue;
    const across = j >= 0 && j < centers.length && ringOf(j) === r ? j : nearestOnRing(from, r * columns, r === rings - 1 ? centers.length : (r + 1) * columns, centers);
    if (across >= 0) steps.push(across);
  }
  let best = -1;
  let bestAlign = MIN_ALIGN;
  for (const j of steps) {
    const to = centers[j];
    if (to === undefined) continue;
    const ahead = (to.past || from.past) && ringOf(j) === ring ? from.ahead : undefined;
    const dx = ahead ? Math.sign(j - i) * ahead.x : to.x - from.x;
    const dy = ahead ? Math.sign(j - i) * ahead.y : to.y - from.y;
    const len = Math.hypot(dx, dy);
    if (len === 0) continue;
    const align = (dx * arrow.x + dy * arrow.y) / len;
    if (align > bestAlign) {
      best = j;
      bestAlign = align;
    }
  }
  return best;
}

/** Which of the swatches `lo` to `hi` (exclusive) lies nearest `from` on screen, or -1 for none. */
function nearestOnRing(from: RingSpot, lo: number, hi: number, centers: readonly (RingSpot | undefined)[]): number {
  let best = -1;
  let bestDistance = Infinity;
  for (let j = Math.max(0, lo); j < Math.min(hi, centers.length); j++) {
    const to = centers[j];
    if (to === undefined) continue;
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    if (distance < bestDistance) {
      best = j;
      bestDistance = distance;
    }
  }
  return best;
}

/** The key handler of swatch `i` on rings: arrows move by {@link ringStep}, every other key as `fallback` takes it. */
function ringKeyDown(i: number, columns: number, rings: readonly SwatchRing[], swatches: () => HTMLElement[], fallback: (e: KeyboardEvent<HTMLButtonElement>) => void) {
  return (e: KeyboardEvent<HTMLButtonElement>): void => {
    const arrow = getOwn(ARROWS, e.key);
    if (arrow === undefined) return fallback(e);
    e.preventDefault();
    const all = swatches();
    const centers = all.map((el, j) => ringSpotOf(el, rings[ringIndexOf(j, columns, rings.length)]!.run.direction));
    const next = ringStep(arrow, i, columns, rings.length, centers);
    if (next >= 0) all[next]?.focus();
  };
}

/** Where `swatch` is, as {@link ringStep} reads it: its center on screen, the way its ring reads there from the angle
 *  it is placed at, against it where the ring reads right to left, and whether it is held past the ring's end. */
function ringSpotOf(swatch: HTMLElement, direction: 'ltr' | 'rtl'): RingSpot {
  const r = swatch.getBoundingClientRect();
  const sign = direction === 'rtl' ? -1 : 1;
  const angle = (parseFloat(swatch.style.getPropertyValue('--at-angle')) * Math.PI) / 180;
  return {
    x: r.left + r.width / 2,
    y: r.top + r.height / 2,
    ...(Number.isFinite(angle) ? { ahead: { x: sign * Math.cos(angle), y: sign * Math.sin(angle) } } : {}),
    ...(swatch.getAttribute('data-clipped') === 'past' ? { past: true } : {}),
  };
}

const ringKeyOf = (child: Element): string | null => child.getAttribute('data-ring-item');

interface RingProps {
  ring: SwatchRing;
  align: RunAlign;
  entries: readonly RingEntry[];
  index: number;
  /** How long its row is, its items and the gaps between them. */
  onLength: (length: number) => void;
}

function Ring({ ring, align, entries, index, onLength }: RingProps): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const keys = entries.map((e) => e.key);
  const lengths = useItemLengths(root, keys, ringKeyOf);
  const gap = useRunGap(root);
  const itemLengths = keys.map((k) => lengths.get(k) ?? 0);
  const full = runLength(itemLengths, gap);
  useLayoutEffect(() => onLength(full), [full, onLength]);
  const row = useRunRow({ root, keyOf: ringKeyOf, run: ring.run, lengths: itemLengths, gap, align });
  useFocusInView(root, row.reveal);
  return (
    <div ref={root} {...row.rootProps} className={s.ring} data-ring={index}>
      <RunBand row={row} run={ring.run} />
      {entries.map((e, i) => e.render(row.place(i)))}
      <RunEnds row={row} run={ring.run} />
    </div>
  );
}
