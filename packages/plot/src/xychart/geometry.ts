import { clipPolyline, rectArea } from '../marks/clip';
import type { PlotPoint } from '../marks/types';
import type { XyLayout } from './compile';
import type { XyValueAxis } from './types';

/** A held preview pins a line point to a fitted end when its value runs past it. */
export function xyShownValue(layout: XyLayout, axis: XyValueAxis | undefined, held: boolean, value: number): number | null {
  const [d0, d1] = layout.value.domain;
  if (value >= Math.min(d0, d1) && value <= Math.max(d0, d1)) return value;
  if (!held) return null;
  const pastMin = (value < d0) === (d0 <= d1);
  if (pastMin) return axis?.min === undefined ? d0 : null;
  return axis?.max === undefined ? d1 : null;
}

/** Where the visible end of a bar stands on the value axis. */
export function xyBarEnd(layout: XyLayout, value: number): number {
  const [a, b] = layout.value.range;
  return Math.min(Math.max(a, b), Math.max(Math.min(a, b), layout.value.position(value)));
}

export function xyPoint(layout: XyLayout, along: number, value: number): PlotPoint {
  const across = layout.value.position(value);
  return layout.orientation === 'vertical' ? { x: along, y: across } : { x: across, y: along };
}

/** The consecutive stretches of a series between missing rows. */
export function* xyLineRuns(values: readonly number[], layout: XyLayout): Generator<PlotPoint[]> {
  let run: PlotPoint[] = [];
  for (const [i, value] of values.entries()) {
    const slot = layout.slots[i];
    if (slot !== undefined && Number.isFinite(slot) && Number.isFinite(value)) {
      run.push(xyPoint(layout, slot, value));
    } else if (run.length > 0) {
      yield run;
      run = [];
    }
  }
  if (run.length > 0) yield run;
}

export function clippedXyLine(run: readonly PlotPoint[], layout: XyLayout): PlotPoint[][] {
  return clipPolyline(rectArea(layout.plot), run);
}
