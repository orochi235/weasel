import { clamp } from '@weasel-js/geom';
import { useCallback, useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { openPointerSession, type PointerSession } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import { COARSE_STEPS } from '@weasel-js/ui-input';
import { snapToStep } from '@weasel-js/quantity';
import type { Orientation } from '../Run';
import s from './ResizeHandle.module.css';
import { isPrimaryPress } from '@weasel-js/gestures';

/**
 * Props for {@link ResizeHandle}. `onInput` fires throughout the drag and
 * `onChange` once at the end.
 */
export interface ResizeHandleProps {
  /**
   * Which way the handle *runs*, matching `aria-orientation` on the
   * separator role: a `vertical` handle is a vertical bar between two
   * side-by-side panes and drags horizontally. `horizontal` is the
   * stacked case (a bar between rows, dragged up and down).
   */
  orientation?: Orientation;
  /** Current size of the pane being resized, in pixels. */
  value: number;
  min: number;
  max: number;
  /**
   * Flip the sign of the drag. Panes docked to the *trailing* edge (a
   * right sidebar, a bottom drawer) grow as the pointer moves toward the
   * start of the axis, so they want `invert`. Leading-edge panes don't.
   */
  invert?: boolean;
  /**
   * Fires continuously while dragging and on each keyboard step, always
   * clamped to [min, max]. Drive the live size from this.
   */
  onInput(next: number): void;
  /**
   * Fires once when a drag ends or a keyboard step settles, with the final
   * size. Persist here rather than in `onInput` — one write per gesture
   * instead of one per pointer sample.
   */
  onChange?(next: number): void;
  /**
   * The granularity of `value`. Arrow keys move by one step (Shift by
   * ten), and pointer drags snap to the same grid — a pointer reports
   * fractional coordinates on a scaled display, and nobody wants
   * `362.9453125` in their persisted layout. Set a fractional step for a
   * pane measured in something finer than whole pixels.
   */
  step?: number;
  'aria-label'?: string;
  className?: string;
}

/**
 * Snap to the step grid, then clamp. Bounds win over the grid: `min`/`max`
 * are hard limits, so a range that isn't a whole number of steps clips to
 * the bound rather than overshooting it.
 */
function settle(n: number, min: number, max: number, step: number): number {
  return clamp(snapToStep(n, step), min, max);
}

/**
 * Draggable divider for resizing a pane — the "window splitter" pattern.
 * Owns no size of its own: the consumer holds `value` and applies it
 * (typically as a CSS custom property on the pane), which keeps the handle
 * usable for flex, grid, and absolutely-positioned layouts alike.
 *
 * Keyboard-operable as a matter of course: it's focusable, arrows step by
 * `step` (Shift for a coarse step), Home/End jump to the bounds, on the grid or not. A splitter
 * that only responds to a pointer drag strands anyone who can't make one.
 */
export function ResizeHandle(props: ResizeHandleProps) {
  const {
    orientation = 'vertical', value, min, max, invert, onInput, onChange,
    step = 1, 'aria-label': ariaLabel, className,
  } = props;

  // The session reads current props rather than the ones the pointerdown
  // closed over, so a bound or a step changed mid-drag takes effect.
  const latest = useLatest(props);

  // Drag origin. Measured on pointerdown so every move is measured against
  // the gesture's start rather than the previous sample — accumulating
  // per-sample deltas drifts once the pointer leaves the clamped range.
  // A key step mid-drag moves `origin` to the pointer and `base` to the
  // key's size, so the drag goes on from what the key set; `startValue`
  // stays for Escape.
  const drag = useRef<{ origin: number; base: number; startValue: number; last: number; axis: number } | null>(null);
  const session = useRef<PointerSession | null>(null);
  useEffect(() => () => { session.current?.cancel(); }, []);

  const valueAt = useCallback((axis: number): number => {
    const d = drag.current!;
    const p = latest.current;
    const delta = axis - d.origin;
    // No distance from the press is no resize: a click that focuses the handle must not snap the pane to the grid.
    if (delta === 0) return clamp(d.base, p.min, p.max);
    return settle(d.base + (p.invert ? -delta : delta), p.min, p.max, p.step ?? 1);
  }, [latest]);

  const finish = useCallback((next: number) => {
    drag.current = null;
    session.current = null;
    latest.current.onChange?.(next);
  }, [latest]);

  const onPointerDown = useCallback((e: PointerEvent<HTMLDivElement>) => {
    if (!isPrimaryPress(e) || session.current) return;
    const p = latest.current;
    const vertical = (p.orientation ?? 'vertical') === 'vertical';
    const axisOf = (ev: { clientX: number; clientY: number }) => (vertical ? ev.clientX : ev.clientY);
    const origin = axisOf(e);
    drag.current = { origin, base: p.value, startValue: p.value, last: p.value, axis: origin };
    session.current = openPointerSession(e.currentTarget, e, {
      onMove: (ev) => {
        const axis = axisOf(ev);
        const next = valueAt(axis);
        drag.current!.axis = axis;
        drag.current!.last = next;
        latest.current.onInput(next);
      },
      // The release can land somewhere no move reported, so the pane is moved there before it is committed.
      onEnd: (ev) => {
        const next = valueAt(axisOf(ev));
        if (next !== drag.current!.last) latest.current.onInput(next);
        finish(next);
      },
      // Escape puts the pane back. Any other cancel settles where it was left: `onInput` has already moved
      // the pane there and the consumer owns the value, so abandoning the commit would persist a size the
      // user is no longer looking at.
      onCancel: (reason) => {
        const { startValue, last } = drag.current!;
        if (reason !== 'escape') { finish(last); return; }
        const { min, max } = latest.current;
        const restored = clamp(startValue, min, max);
        if (last !== restored) latest.current.onInput(restored);
        finish(restored);
      },
    });
    // preventDefault cancels the press's own focus change, so the handle takes focus itself.
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
  }, [finish, latest, valueAt]);

  const onKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
    const grow = orientation === 'vertical' ? 'ArrowRight' : 'ArrowDown';
    const shrink = orientation === 'vertical' ? 'ArrowLeft' : 'ArrowUp';
    const amount = step * (e.shiftKey ? COARSE_STEPS : 1) * (invert ? -1 : 1);
    let settled: number | undefined;
    if (e.key === grow) settled = settle(value + amount, min, max, step);
    else if (e.key === shrink) settled = settle(value - amount, min, max, step);
    else if (e.key === 'Home') settled = min;
    else if (e.key === 'End') settled = max;
    if (settled === undefined) return;
    e.preventDefault();
    if (settled === value) return;
    onInput(settled);
    const d = drag.current;
    // Mid-drag the release commits, so the key only moves the pane.
    if (d) Object.assign(d, { origin: d.axis, base: settled, last: settled });
    else onChange?.(settled);
  }, [invert, max, min, onInput, onChange, orientation, step, value]);

  const cls = [s.handle, orientation === 'horizontal' && s.horizontal, className]
    .filter(Boolean).join(' ');

  return (
    <div
      className={cls}
      role="separator"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-orientation={orientation}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
    />
  );
}
