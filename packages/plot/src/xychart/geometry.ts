import { clipPolyline, rectArea } from '../marks/clip';
import type { PlotPoint } from '../marks/types';
import type { XyLayout } from './compile';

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
