import { useLayoutEffect, useMemo, useRef, type ReactElement, type ReactNode } from 'react';
import { linearScale } from '@weasel-js/scale';
import { useElementSize } from '@weasel-js/routing/react';
import type { Span } from '@weasel-js/ui-input';
import { repeatKeys } from '../../repeatKeys';
import { Ruler, RulerMark, type RulerTick } from '../Ruler';
import { SpanStrip, type SpanStripProps } from './SpanStrip';
import { atFraction } from './spanLayout';
import s from './SpanStrip.module.css';

/** A row's grid line, which its lead and strip both take: placed rows leave no cell for the playhead to push them out of. */
const rowAt = (el: HTMLElement | null, i: number): void => { el?.style.setProperty('--row', String(i + 1)); };

/** Minimum gap between the ruler's ticks, in px. */
const TICK_SPACING_PX = 64;

/** One row of a `SpanStrips` stack: a strip on the stack's clock, and what sits before it. */
export interface SpanStripsRow extends Omit<SpanStripProps, 'className' | 'window' | 'at' | 'onSeek'> {
  id: string;
  /** Before the strip, in a column as wide as the widest, up to 40% of the stack: a longer one is cut short. */
  lead?: ReactNode;
  /** On the row. */
  className?: string;
}

/** The ruler under a stack: ticks at a round step of the clock, each labeled by `format`. */
export interface SpanStripsRuler {
  /** Tick steps to choose from, in ms, smallest first: the stack takes the first that leaves ticks far enough apart, or
   *  a whole multiple of the last when none does. Each must be positive. */
  steps: readonly number[];
  /** Ticks fall on `origin` plus whole steps. Default: 0, so every step counts from the epoch. */
  origin?: number;
  /** A tick's label, given its time. */
  format: (ms: number) => ReactNode;
}

/** The ruler's ticks across `win` at the first of `steps` that keeps them `TICK_SPACING_PX` apart at `widthPx`, or at
 *  the least whole multiple of the last that does. Throws on a step that is not a positive finite number. */
export function rulerTicks(win: Span, widthPx: number, ruler: SpanStripsRuler): RulerTick[] {
  return tickLayout(win, widthPx, ruler).ticks;
}

function tickLayout(win: Span, widthPx: number, { steps, origin = 0, format }: SpanStripsRuler) {
  const ticks: RulerTick[] = [];
  let endTick: RulerTick | undefined;
  const bad = steps.find((st) => !(st > 0 && Number.isFinite(st)));
  if (bad !== undefined) throw new RangeError(`SpanStrips ruler: a tick step must be a positive number of ms, not ${bad}`);
  const length = win.to - win.from;
  if (!(length > 0) || !(widthPx > 0) || steps.length === 0) return { ticks, endTick };
  const least = (TICK_SPACING_PX / widthPx) * length;
  const largest = steps.at(-1)!;
  const step = steps.find((st) => st >= least) ?? largest * Math.ceil(least / largest);
  // A step's float error must not drop the tick on either end of the window.
  const slack = step * 1e-9;
  const first = Math.ceil((win.from - origin - slack) / step);
  const count = Math.floor((win.to + slack - origin) / step) - first + 1;
  // Counted, not stepped until past the end: beyond 2^53 an index stops moving when one is added, and its ticks repeat.
  for (let k = 0; k < count; k++) {
    const at = origin + (first + k) * step;
    if (at === ticks.at(-1)?.at) continue;
    const tick = { at, label: format(at) };
    ticks.push(tick);
    if (Math.abs(at - win.to) <= slack) endTick = tick;
  }
  return { ticks, endTick };
}

/** Props for `<SpanStrips>`. */
export interface SpanStripsProps {
  rows: readonly SpanStripsRow[];
  /** The clock every row's strip is drawn on, in ms. */
  window: Span;
  /** The one playhead, a line down the whole stack. Not given, there is none, and every strip plays to its end. */
  at?: number;
  /** Given, a ruler under the stack. */
  ruler?: SpanStripsRuler;
  'aria-label'?: string;
  className?: string;
}

/**
 * `SpanStrip`s stacked flush on one clock, neighbors sharing a single border line, with one playhead down the whole
 * stack, a column of leads before the strips, and optionally a ruler under them.
 */
export function SpanStrips({ rows, window: win, at, ruler, 'aria-label': label, className }: SpanStripsProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const fraction = at === undefined ? 1 : atFraction(win, at);
  useLayoutEffect(() => {
    ref.current?.style.setProperty('--rows', String(Math.max(1, rows.length)));
    ref.current?.style.setProperty('--at', fraction.toFixed(5));
  }, [rows.length, fraction]);
  const rulerRef = useRef<HTMLDivElement>(null);
  const { width } = useElementSize(rulerRef);
  const scale = useMemo(() => linearScale({ domain: [win.from, win.to], range: [0, 1] }), [win.from, win.to]);
  const { ticks, endTick } = ruler ? tickLayout(win, width, ruler) : { ticks: [], endTick: undefined };
  const keys = repeatKeys(rows, (r) => r.id);
  return (
    <div ref={ref} className={className ? `${s.stack} ${className}` : s.stack}>
      <ul className={s.rows} aria-label={label}>
        {rows.map(({ id: _id, lead, className: rowClass, ...strip }, i) => (
          <li key={keys[i]} ref={(el) => rowAt(el, i)} className={rowClass ? `${s.row} ${rowClass}` : s.row}>
            <span className={s.lead}>{lead}</span>
            <SpanStrip {...strip} window={win} at={at ?? win.to} />
          </li>
        ))}
      </ul>
      {at !== undefined && <span className={s.stackHead} aria-hidden="true" />}
      {ruler && (
        <Ruler ref={rulerRef} className={s.ruler} look="line" scale={scale} ticks={endTick ? ticks.slice(0, -1) : ticks} aria-hidden="true">
          {endTick && <RulerMark at={win.to} label={endTick.label} side="end" className={s.endTick} />}
        </Ruler>
      )}
    </div>
  );
}
