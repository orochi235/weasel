import { clamp } from '@weasel-js/geom';
import { useCallback, useRef, useState, type KeyboardEvent } from 'react';
import { useLatest } from '@weasel-js/react';
import { COARSE_STEPS } from '@weasel-js/ui-input';
import { snapToStep } from '@weasel-js/quantity';
import type { Orientation } from '../Run';
import s from './ResizeHandle.module.css';
import { editRun, type ControlDrag } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { useControlEdits } from '../../useControlEdits';
import { inlineDirection } from '../../useRovingTabIndex';

/**
 * Props for {@link ResizeHandle}. `onInput`, `onChange` and `onCancel` follow
 * the kit's edit protocol (`docs/conventions.md`, "Edit callbacks").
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
   * The pane sits on the handle's *trailing* side: after it along the row
   * (an end sidebar, a bottom drawer), so it grows as the pointer moves
   * back toward the row's start. Leading-side panes don't want it. A
   * `vertical` handle reads its own inline direction, so in a right-to-left
   * row the trailing side is the left and the drag and the arrow keys
   * follow: pass `invert` for a pane after the handle in either direction.
   */
  invert?: boolean;
  /**
   * Fires continuously while dragging and on each keyboard step, always
   * clamped to [min, max]. Drive the live size from this.
   */
  onInput(next: number): void;
  /**
   * Fires once when a drag ends or a keyboard step settles on a new size,
   * with that size. Persist here rather than in `onInput` — one write per
   * gesture instead of one per pointer sample.
   */
  onChange?(next: number): void;
  /**
   * A drag ended with nothing to keep: Escape, a canceled pointer, the window
   * losing focus, an unmount, or a release where it began. `onInput` has just
   * been given the starting size back; `onChange` is not called.
   */
  onCancel?(): void;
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
 * Whether the pane grows toward the axis's start. A right-to-left row starts on the right, which mirrors the sides of
 * a vertical handle. Read at each input: nothing is drawn by it, and a direction held in state lags the page by a frame.
 */
function growsBackward(el: HTMLElement | null, orientation: Orientation, invert = false): boolean {
  return invert !== (orientation === 'vertical' && el !== null && inlineDirection(el) === 'rtl');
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
    orientation = 'vertical', value, min, max, invert, onInput, onChange, onCancel,
    step = 1, 'aria-label': ariaLabel, className,
  } = props;

  // Read live, so a bound or a step changed mid-drag takes effect.
  const latest = useLatest(props);
  const { shown, edits } = useControlEdits<number>(value, { onInput, onChange, onCancel });
  const root = useRef<HTMLDivElement | null>(null);

  const [drags] = useState((): ControlDrag[] => [{ id: 'pane.resize', label: 'Resize', opens: 'press', begin: (press) => {
    const edit = edits.begin<number>({
      read: (size) => size,
      // Everything sent is inside the bounds as they are now, the start a cancel puts back included.
      write: (_, size) => clamp(size, latest.current.min, latest.current.max),
    });
    if (!edit) return null;
    // Measured from the press rather than the last move: adding up moves drifts once the pointer leaves the range.
    // An orientation that changes mid-drag rebases both, to the last pointer and the size last sent, so the pane
    // keeps its size at the switch and follows the new axis from there.
    let axis = latest.current.orientation ?? 'vertical';
    let origin = press.at;
    let base = edit.from;
    let last = press.at;
    let sent = edit.from;
    // preventDefault cancels the press's own focus change, so the handle takes focus itself.
    press.event.preventDefault();
    root.current?.focus({ preventScroll: true });
    return editRun(edit, (at) => {
      const p = latest.current;
      const now = p.orientation ?? 'vertical';
      if (now !== axis) {
        axis = now;
        origin = last;
        base = sent;
      }
      last = at;
      const delta = axis === 'vertical' ? at.x - origin.x : at.y - origin.y;
      const flip = growsBackward(root.current, axis, p.invert);
      sent = delta === 0 ? base : settle(base + (flip ? -delta : delta), p.min, p.max, p.step ?? 1);
      return sent;
    });
  } }]);
  useControlDrags(root, drags);

  const onKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
    const grow = orientation === 'vertical' ? 'ArrowRight' : 'ArrowDown';
    const shrink = orientation === 'vertical' ? 'ArrowLeft' : 'ArrowUp';
    const flip = growsBackward(e.currentTarget, orientation, invert);
    const amount = step * (e.shiftKey ? COARSE_STEPS : 1) * (flip ? -1 : 1);
    let settled: number | undefined;
    if (e.key === grow) settled = settle(value + amount, min, max, step);
    else if (e.key === shrink) settled = settle(value - amount, min, max, step);
    else if (e.key === 'Home') settled = min;
    else if (e.key === 'End') settled = max;
    if (settled === undefined) return;
    e.preventDefault();
    if (settled !== value) edits.step(settled);
  }, [edits, invert, max, min, orientation, step, value]);

  const cls = [s.handle, orientation === 'horizontal' && s.horizontal, className]
    .filter(Boolean).join(' ');

  return (
    <div
      ref={root}
      className={cls}
      role="separator"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-orientation={orientation}
      aria-valuenow={shown}
      aria-valuemin={min}
      aria-valuemax={max}
      onKeyDown={onKeyDown}
    />
  );
}
