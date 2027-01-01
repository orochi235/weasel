import { useElementSize } from '@weasel-js/routing/react';
import { type RefObject, useMemo, useRef } from 'react';
import { snapToStep } from '@weasel-js/quantity';
import { deepEqual } from '@weasel-js/registry';
import { dlog } from '../../../dlog';
import { type ControlPoint, CurveEditor } from '../../CurveEditor';
import { CurveMarks, type CurveMark } from './CurveMarks';
import s from './CurveField.module.css';
import { useControlAccess, type HoldProps } from '../../Disabled';
import { ownHold } from '../../Disabled/controlHold';
import { useResetFocus } from '../rowParts/resetFocus';
import { useHeldCallbacks } from '../../Disabled/heldCallbacks';
import { useFieldControl } from '../../Field/fieldSemantics';
import { useControlEdits } from '../../../useControlEdits';
import type { Edit } from '@weasel-js/ui-input';

export type { CurveMark } from './CurveMarks';

/** Props for `<CurveField>`. */
export interface CurveFieldProps extends HoldProps {
  /** Flat [x0, y0, x1, y1, …] — matches how curve-as-array configs
   *  serialize in JSON snapshots. */
  values: number[];
  min: number;
  max: number;
  step: number;
  /** Plot width in CSS px. Default: the width the field is laid out at. */
  width?: number;
  /** Plot height in CSS px. Default 110. */
  height?: number;
  /** Flat default curve. When provided, a Reset button restores it while the curve differs from it. */
  defaults?: readonly number[];
  /** The kit's edit protocol (`docs/conventions.md`, "Edit callbacks"): a drag, a flip and a reset are each one
   *  edit. Escape cancels a drag. */
  onChange: (next: number[]) => void;
  onInput?: (next: number[]) => void;
  onCancel?: () => void;
  /** Optional vertical marks overlaid on the plot (e.g. landmarks). */
  marks?: readonly CurveMark[];
  /** The field's accessible name: its plot's, and the group's holding its buttons. Omitted, a field in a row is
   *  named by the row's label. */
  'aria-label'?: string;
}

function toPoints(flat: readonly number[]): ControlPoint[] {
  const out: ControlPoint[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) out.push({ x: flat[i], y: flat[i + 1] });
  return out;
}

const reflect = (value: number, min: number, max: number): number =>
  Number((min + (max - value)).toPrecision(15));

type Grid = { min: number; max: number; step: number };

/**
 * `next` as flat values: every height held to the range, and snapped to the step grid only where the edit changed it.
 * A point whose height is its counterpart's, the same point before the edit, keeps that height off the grid.
 */
function onGrid(next: readonly ControlPoint[], before: readonly (ControlPoint | undefined)[], { min, max, step }: Grid): number[] {
  const flat: number[] = new Array(next.length * 2);
  for (let i = 0; i < next.length; i++) {
    const { x, y } = next[i];
    const was = before[i];
    const kept = was !== undefined && was.y === y;
    flat[i * 2] = x;
    const snapped = kept ? y : snapToStep(y, step, min);
    const nearest = !kept && max - y <= Math.abs(snapped - y) ? max : snapped;
    flat[i * 2 + 1] = Math.max(min, Math.min(max, nearest));
  }
  return flat;
}

/**
 * Each point of `next` paired with the point it was in `start`, allowing for one point inserted or deleted, which
 * shifts the indices after it; an inserted point has none. Past one, a point is paired by its x alone.
 */
function counterparts(next: readonly ControlPoint[], start: readonly ControlPoint[]): (ControlPoint | undefined)[] {
  const shift = next.length - start.length;
  if (shift === 0) return [...start];
  if (Math.abs(shift) !== 1) return next.map((p) => start.find((q) => q.x === p.x));
  // Where they part: the inserted point, or the one after the deleted one.
  let at = 0;
  const shorter = Math.min(next.length, start.length);
  while (at < shorter && next[at].x === start[at].x && next[at].y === start[at].y) at++;
  return next.map((_, i) => (i < at ? start[i] : shift > 0 ? (i === at ? undefined : start[i - 1]) : start[i + 1]));
}

/** The field's Reset, which leaves focus on the plot when it goes. */
function CurveReset({ field, ...button }: { field: RefObject<HTMLElement | null>; className: string; onClick: () => void; disabled: boolean }) {
  const own = useRef<HTMLButtonElement>(null);
  useResetFocus(own, { field });
  return <button ref={own} type="button" {...button}>Reset</button>;
}

/**
 * A function-domain (y = f(x), x ∈ [0,1]) curve editor with per-stop
 * numeric readouts and flip buttons. Wraps weasel-ui's
 * `CurveEditor`; consumers wanting the raw editor (2D paths,
 * custom anchors) should import that instead.
 */
export function CurveField({
  values,
  min,
  max,
  step,
  width,
  height = 110,
  defaults,
  marks,
  'aria-label': ariaLabel,
  ...own
}: CurveFieldProps) {
  const { id: _id, ...named } = useFieldControl({ 'aria-label': ariaLabel });
  // Disabled or read-only, the plot holds itself and the buttons are disabled.
  const access = useControlAccess(own);
  const disabled = access.state !== 'enabled';
  const { onChange, onInput, onCancel } = useHeldCallbacks(access)(own);
  const host = useRef<HTMLDivElement>(null);
  const measured = useElementSize(host);
  const plotWidth = width ?? measured.width;
  // The field's edits are of the flat values it reports, so the protocol's start, putback and "ended where it began"
  // are judged on those, after the snap: the editor inside settles on raw points.
  const { shown, edits } = useControlEdits<number[]>(values, { onInput, onChange, onCancel }, { refuses: disabled });
  const points = useMemo(() => toPoints(shown), [shown]);

  // The drag the editor is running, which its moves are judged against.
  const drag = useRef<Edit<number[]> | null>(null);
  const editor = edits.nested('editor', () => (drag.current = edits.begin()));
  // Read before a move is sent, which opens the edit on the first: until then the start is the value as it stands.
  const startOf = (): readonly number[] => (drag.current?.open ? drag.current.from : values);
  const toFlat = (next: readonly ControlPoint[]): number[] => {
    const start = toPoints(startOf());
    const flat = onGrid(next, counterparts(next, start), { min, max, step });
    dlog('curve-field', 'snapped', { nLen: next.length, flatLen: flat.length, sample: flat.slice(0, 4) });
    return flat;
  };
  const handleInput = (next: ControlPoint[]): void => editor.onInput(toFlat(next));
  const handleSettled = (next: ControlPoint[]): void => editor.onChange(toFlat(next));

  // A flip follows the drag's rule, which snaps only the heights an edit changes, and clamps every point to the
  // range: a vertical flip snaps the heights it moves, a horizontal one moves none. Each is one edit, and one that
  // leaves the curve as it was reports nothing.
  const handleFlip = (): void => {
    const flipped = points.map((p) => ({ from: p, to: { x: reflect(p.x, 0, 1), y: p.y } })).sort((a, b) => a.to.x - b.to.x);
    edits.step(onGrid(flipped.map((f) => f.to), flipped.map((f) => f.from), { min, max, step }));
  };

  const handleFlipVertical = (): void => {
    edits.step(onGrid(points.map((p) => ({ x: p.x, y: reflect(p.y, min, max) })), points, { min, max, step }));
  };

  const handleReset = (): void => {
    // The default exactly, on the step grid or not, as any other reset of the setting writes it.
    if (defaults) edits.step([...defaults]);
  };

  return (
    <div ref={host} className={s.field} role="group" {...named}>
      <div className={s.plot}>
        <CurveEditor
          {...ownHold(own)}
          // Named as the group is, by the row's label element where it has no name of its own.
          aria-label={named['aria-label']}
          aria-labelledby={named['aria-labelledby']}
          value={points}
          onInput={handleInput}
          onChange={handleSettled}
          onCancel={editor.onCancel}
          domain="1d"
          constrain="function"
          xRange={[0, 1]}
          yRange={[min, max]}
          yKeyStep={step}
          width={plotWidth}
          height={height}
          endpoints="pinned-x"
          addPointMode="click-curve"
          minPoints={2}
          grid={{}}
          history={false}
        />
        {marks && marks.length > 0 && <CurveMarks marks={marks} width={plotWidth} height={height} />}
      </div>
      <div className={s.actions}>
        <button type="button" className={s.action} onClick={handleFlip} disabled={disabled}>
          Flip horizontally
        </button>
        <button type="button" className={s.action} onClick={handleFlipVertical} disabled={disabled}>
          Flip vertically
        </button>
        {defaults && !deepEqual(shown, defaults) && (
          <CurveReset className={s.action} onClick={handleReset} disabled={disabled} field={host} />
        )}
      </div>
    </div>
  );
}
