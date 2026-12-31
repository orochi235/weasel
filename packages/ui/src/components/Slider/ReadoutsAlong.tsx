import { useLayoutEffect, useRef, type CSSProperties, type ReactElement, type RefObject } from 'react';
import type { ArcTrackShape, TrackRun } from '@weasel-js/geom';
import on from '../Along/onRun.module.css';
import s from './Slider.module.css';
import { alongBoxOf, dropped, type AlongBox } from './alongBox';
import type { Readout } from './ReadoutsBelow';
import { stackAlong } from './stackAlong';
import { GAP } from './staggerRows';
import { thicknessOf } from './sliderGeometry';
import { useResizeWatch } from './useResizeWatch';

/** The stop labels in `layer`, which fills the slider as the readouts' own does, so both read in the same px. */
const labelsIn = (layer: HTMLElement | null | undefined) => [...(layer?.querySelectorAll<HTMLElement>(':scope > [data-slider-stop-label]') ?? [])];

/** Two boxes this close count as one place: a thumb there is cleared by the offset that clears a readout's own. */
const SAME_PLACE = 1;

/** The inward side of a circular track ends at the inner edge of its band. */
function insideBand(run: TrackRun, thickness: number): ((box: AlongBox) => boolean) | undefined {
  if (run.flipped || run.shape.kind !== 'arc' || !('arc' in run.shape)) return undefined;
  const { center, radius } = (run.shape as ArcTrackShape).arc;
  const interior = radius - thickness / 2;
  return ({ x, y, nx, ny, width, height }) => {
    const dx = x - center.x;
    const dy = y - center.y;
    return Math.hypot(
      Math.abs(dx * nx + dy * ny) + height / 2,
      Math.abs(-dx * ny + dy * nx) + width / 2,
    ) <= interior;
  };
}

/** Each readout at its fraction along a curve, below the track and tipped to it, stepping down a row where it would overlap
 *  another, a stop label, or a thumb other than its own (one across a ring whose normal points inward). */
export function ReadoutsAlong({ readouts, stopLabels, thumbAt, place, run, band }: {
  readouts: readonly Readout[];
  /** The layer holding the stop labels, when there are any. */
  stopLabels?: RefObject<HTMLElement | null>;
  /** The thumb each readout belongs to, by index, in the root that holds this layer and so in its px. */
  thumbAt?: (i: number) => HTMLElement | null;
  place: (g: number) => CSSProperties;
  run: TrackRun;
  band: RefObject<SVGPathElement | null>;
}): ReactElement {
  const ref = useRef<HTMLDivElement | null>(null);
  const reach = useRef<HTMLSpanElement | null>(null);
  const thumbEls = () => readouts.map((_, i) => thumbAt?.(i) ?? null);

  // Rows depend on where the readouts render and how big they are, so they are measured at the first row and written
  // after layout, every render, and again whenever a readout's size or the track's metrics change without one.
  const restack = () => {
    const items = [...(ref.current?.querySelectorAll<HTMLElement>(':scope > [data-readout]') ?? [])];
    for (const el of items) {
      el.style.setProperty('--drop', '0px');
      el.removeAttribute('data-outer');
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
    const edge = reach.current && Number.parseFloat(getComputedStyle(reach.current).width);
    const inside = insideBand(run, edge || thicknessOf(band.current) + 2);
    for (;;) {
      const drops = stackAlong(placed.map((p) => p.box), GAP, fixedOf);
      const overflow = inside ? placed.filter(({ el, box }, i) => !el.hasAttribute('data-outer') && !inside(dropped(box, drops[i]!))) : [];
      if (overflow.length === 0) {
        drops.forEach((drop, i) => placed[i]!.el.style.setProperty('--drop', `${drop}px`));
        break;
      }
      for (const item of overflow) {
        item.el.setAttribute('data-outer', '');
        item.box = alongBoxOf(item.el) ?? item.box;
      }
    }
  };
  useLayoutEffect(restack);
  // Among the children, the reach probe resizes with the track's metrics, which move every readout without resizing one.
  useResizeWatch(() => [...(ref.current?.children ?? []), ...labelsIn(stopLabels?.current), ...thumbEls()], restack);

  return (
    <div ref={ref} className={s.readoutsAlong}>
      <span ref={reach} className={s.reachProbe} aria-hidden="true" />
      {readouts.map((r) => (
        <span key={r.key} data-readout="below" className={`${s.readoutAlong} ${on.onRun}`} style={place(r.fraction)}>
          {r.content}
        </span>
      ))}
    </div>
  );
}
