import { useLayoutEffect, type RefObject } from 'react';

type Side = 'left' | 'right' | 'top' | 'bottom';

/** Which way a native range runs, as the browser lays its thumb out: along `x` or `y`, from `start` at `min`. `block`
 *  is the side across the track a WebKit thumb hangs from. */
export interface RangeFlow {
  axis: 'x' | 'y';
  start: Side;
  block: Side;
}

const OPPOSITE: Record<Side, Side> = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' };

/** The flow of a range whose computed `writing-mode` and `direction` are these. A vertical writing mode turns a native
 *  range vertical, its inline axis running top to bottom (bottom to top in `sideways-lr`), reversed by `rtl`. */
export function rangeFlow(writingMode: string, direction: string): RangeFlow {
  const rtl = direction === 'rtl';
  // Legacy SVG values as well: `tb`, `tb-rl` and `tb-lr` are vertical, `lr`, `rl` and their `-tb` horizontal.
  const vertical = /^(vertical|sideways|tb)/.test(writingMode);
  if (!vertical) return { axis: 'x', start: rtl ? 'right' : 'left', block: 'top' };
  const up = writingMode === 'sideways-lr';
  const block: Side = /-lr$/.test(writingMode) ? 'left' : 'right';
  return { axis: 'y', start: up !== rtl ? 'bottom' : 'top', block };
}

/** The custom properties the skin's fill, marks and thumb read for a flow, each `null` where the stylesheet's
 *  fallback, a left-to-right horizontal range's, already says it. */
export function flowProperties(flow: RangeFlow): Record<string, string | null> {
  const across = flow.axis === 'y';
  const shift = flow.block === 'right' ? '-1' : '1';
  return {
    '--wzl-range-start': flow.start === 'left' ? null : flow.start,
    '--wzl-range-end': flow.start === 'left' ? null : OPPOSITE[flow.start],
    // The side a mark's place across the track is measured from, at 50%.
    '--wzl-range-cross': across ? 'left' : null,
    '--wzl-range-mark-size': across ? '75% 1px' : null,
    '--wzl-range-track-mark-size': across ? '100% 1px' : null,
    // How far along each axis a WebKit thumb moves to center on the track it hangs from.
    '--wzl-range-thumb-x': across ? shift : null,
    '--wzl-range-thumb-y': across ? '0' : null,
  };
}

/**
 * Keeps the fill and the marks running the way the native thumb does, in every direction and writing mode: the only
 * writer of the custom properties {@link flowProperties} names. Read after each render, and again whenever the skin's
 * flow signal (a transition on the physical border-color longhands, which the skin's `border-inline-start-color` and
 * `border-block-start-color` flip with the flow) says the computed direction or writing mode changed with no render.
 */
export function useRangeFlow(range: RefObject<HTMLInputElement | null>): void {
  useLayoutEffect(() => syncFlow(range.current));
  useLayoutEffect(() => {
    const el = range.current;
    if (el === null) return;
    const onRun = (ev: TransitionEvent) => {
      if (ev.target === el && ev.propertyName.startsWith('border-')) syncFlow(el);
    };
    el.addEventListener('transitionrun', onRun);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => syncFlow(el));
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      el.removeEventListener('transitionrun', onRun);
    };
  }, [range]);
}

function syncFlow(el: HTMLInputElement | null): void {
  if (el === null) return;
  const style = getComputedStyle(el);
  for (const [name, value] of Object.entries(flowProperties(rangeFlow(style.writingMode, style.direction)))) {
    if (value === null) el.style.removeProperty(name);
    else if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
  }
}
