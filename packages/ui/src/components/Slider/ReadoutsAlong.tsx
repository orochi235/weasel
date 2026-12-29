import { useLayoutEffect, useRef, type CSSProperties, type ReactElement, type RefObject } from 'react';
import type { ArcTrackShape } from '@weasel-js/geom';
import on from '../Along/onRun.module.css';
import s from './Slider.module.css';
import { alongBoxOf, dropped, type AlongBox } from './alongBox';
import type { Readout } from './ReadoutsBelow';
import { stackAlong } from './stackAlong';
import { GAP } from './staggerRows';
import { useResizeWatch } from './useResizeWatch';

/** The stop labels in `layer`, which fills the slider as the readouts' own does, so both read in the same px. */
const labelsIn = (layer: HTMLElement | null | undefined) => [...(layer?.querySelectorAll<HTMLElement>(':scope > [data-slider-stop-label]') ?? [])];

/** Two boxes this close count as one place: a thumb there is cleared by the offset that clears a readout's own. */
const SAME_PLACE = 1;

/** The distance from the circle center to the box's farthest corner. */
function cornerRadius(box: AlongBox, center: ArcTrackShape['arc']['center']): number {
  const x = box.x - center.x;
  const y = box.y - center.y;
  return Math.hypot(
    Math.abs(x * box.nx + y * box.ny) + box.height / 2,
    Math.abs(y * box.nx - x * box.ny) + box.width / 2,
  );
}

interface Placed {
  el: HTMLElement;
  box: AlongBox;
  i: number;
}

function placeReadouts(placed: Placed[], fixedOf: (i: number) => AlongBox[], arc: ArcTrackShape['arc'] | undefined, band: SVGPathElement | null | undefined): void {
  const thickness = band ? Number.parseFloat(getComputedStyle(band).strokeWidth) : 0;
  const innerRadius = arc ? arc.radius - (Number.isFinite(thickness) ? thickness : 0) / 2 - 1 : 0;
  const inward = new Set(arc ? placed.filter(({ box, el }) =>
    (arc.center.x - el.offsetLeft) * box.nx + (arc.center.y - el.offsetTop) * box.ny > 0) : []);
  for (;;) {
    const drops = stackAlong(placed.map(({ box }) => box), GAP, fixedOf);
    let moved = false;
    placed.forEach((p, i) => {
      const drop = drops[i]!;
      if (arc && inward.has(p) && cornerRadius(dropped(p.box, drop), arc.center) > innerRadius) {
        inward.delete(p);
        p.el.style.setProperty('--readout-side', '-1');
        p.el.style.setProperty('--drop', '0px');
        p.box = alongBoxOf(p.el) ?? p.box;
        moved = true;
      } else {
        p.el.style.setProperty('--drop', `${drop}px`);
      }
    });
    if (!moved) return;
  }
}

/** Each readout at its fraction along a curve, below the track and tipped to it, stepping down a row where it would overlap
 *  another, a stop label, or a thumb other than its own (one across a ring whose normal points inward). */
export function ReadoutsAlong({ readouts, stopLabels, thumbAt, place, arc, band }: {
  readouts: readonly Readout[];
  /** The layer holding the stop labels, when there are any. */
  stopLabels?: RefObject<HTMLElement | null>;
  /** The thumb each readout belongs to, by index, in the root that holds this layer and so in its px. */
  thumbAt?: (i: number) => HTMLElement | null;
  place: (g: number) => CSSProperties;
  arc?: ArcTrackShape['arc'];
  band?: RefObject<SVGPathElement | null>;
}): ReactElement {
  const ref = useRef<HTMLDivElement | null>(null);
  const thumbEls = () => readouts.map((_, i) => thumbAt?.(i) ?? null);

  // Rows depend on where the readouts render and how big they are, so they are measured at the first row and written
  // after layout, every render, and again whenever a readout's size or the track's metrics change without one.
  const restack = () => {
    const items = [...(ref.current?.querySelectorAll<HTMLElement>(':scope > [data-readout]') ?? [])];
    for (const el of items) {
      el.style.setProperty('--drop', '0px');
      el.style.removeProperty('--readout-side');
    }
    // A readout with nothing to measure (empty, or no layout at all) has nothing to avoid; the rest stack without it.
    const placed = items.flatMap((el, i) => {
      const box = alongBoxOf(el);
      return box ? [{ el, box, i }] : [];
    });
    const labels = labelsIn(stopLabels?.current).filter((el) => !el.hasAttribute('data-crowded')).flatMap((el) => alongBoxOf(el) ?? []);
    const thumbs = thumbEls().map((el) => (el ? alongBoxOf(el) : null));
    // A readout's first row already clears its own thumb, and any at the same place.
    const fixedOf = (j: number): AlongBox[] => {
      const own = thumbs[placed[j]!.i];
      const others = thumbs.filter((t): t is AlongBox => t !== null && t !== own && !(own && Math.hypot(t.x - own.x, t.y - own.y) < SAME_PLACE));
      return [...labels, ...others];
    };
    placeReadouts(placed, fixedOf, arc, band?.current);
  };
  useLayoutEffect(restack);
  // Among the children, the reach probe resizes with the track's metrics, which move every readout without resizing one.
  useResizeWatch(() => [...(ref.current?.children ?? []), ...labelsIn(stopLabels?.current), ...thumbEls()], restack);

  return (
    <div ref={ref} className={s.readoutsAlong}>
      <span className={s.reachProbe} aria-hidden="true" />
      {readouts.map((r) => (
        <span key={r.key} data-readout="below" className={`${s.readoutAlong} ${on.onRun}`} style={place(r.fraction)}>
          {r.content}
        </span>
      ))}
    </div>
  );
}
