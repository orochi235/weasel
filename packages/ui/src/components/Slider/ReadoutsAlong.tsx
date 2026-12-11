import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { useLatest, watchResize } from '@weasel-js/react';
import on from '../Along/onRun.module.css';
import s from './Slider.module.css';
import { stackAlong, type AlongBox } from './stackAlong';
import { GAP } from './staggerRows';

/** The translation a computed `transform` ends in, or null for none or one this cannot read. */
function translationOf(transform: string): { e: number; f: number } | null {
  const m = /^matrix(3d)?\((.*)\)$/.exec(transform.trim());
  if (!m) return null;
  const v = m[2]!.split(',').map(Number);
  const [e, f] = m[1] ? [v[12], v[13]] : [v[4], v[5]];
  return Number.isFinite(e) && Number.isFinite(f) ? { e: e!, f: f! } : null;
}

/**
 * Where `el` renders, in its layer's px. Its `left` and `top` put its untransformed center on its spot along the run,
 * and its transform carries that center straight down the run's normal, so the transform's translation gives both the
 * center and the normal. Null with no layout to read (jsdom, a hidden panel).
 */
function boxOf(el: HTMLElement): AlongBox | null {
  const t = translationOf(getComputedStyle(el).transform);
  const width = el.offsetWidth;
  const height = el.offsetHeight;
  if (!t || width === 0) return null;
  const dx = width / 2 + t.e;
  const dy = height / 2 + t.f;
  const d = Math.hypot(dx, dy);
  if (d === 0) return null;
  return { x: el.offsetLeft + dx, y: el.offsetTop + dy, nx: dx / d, ny: dy / d, width, height };
}

/** Each readout at its `g` along a curve, below the track and tipped to it, stepping down a row where two would overlap. */
export function ReadoutsAlong({ readouts, place }: {
  readouts: readonly { g: number; content: ReactNode }[];
  place: (g: number) => CSSProperties;
}): ReactElement {
  const ref = useRef<HTMLDivElement | null>(null);

  // Rows depend on where the readouts render and how big they are, so they are measured at the first row and written
  // after layout, every render, and again whenever a readout's size or the track's metrics change without one.
  const restack = useLatest(() => {
    const items = [...(ref.current?.querySelectorAll<HTMLElement>(':scope > [data-readout]') ?? [])];
    for (const el of items) el.style.setProperty('--drop', '0px');
    // A readout with nothing to measure (empty, or no layout at all) has nothing to avoid; the rest stack without it.
    const placed = items.flatMap((el) => {
      const box = boxOf(el);
      return box ? [{ el, box }] : [];
    });
    stackAlong(placed.map((p) => p.box), GAP).forEach((drop, i) => {
      placed[i]!.el.style.setProperty('--drop', `${drop}px`);
    });
  });
  useLayoutEffect(() => restack.current());
  // biome-ignore lint/correctness/useExhaustiveDependencies: a readout added or removed is a child to watch or drop
  useEffect(() => {
    // Among the children, the reach probe resizes with the track's metrics, which move every readout without resizing one.
    return watchResize(ref.current?.children, () => restack.current());
  }, [readouts.length, restack]);

  return (
    <div ref={ref} className={s.readoutsAlong}>
      <span className={s.readoutsReach} aria-hidden="true" />
      {readouts.map((r, i) => (
        <span key={i} data-readout="below" className={`${s.readoutAlong} ${on.onRun}`} style={place(r.g)}>
          {r.content}
        </span>
      ))}
    </div>
  );
}
