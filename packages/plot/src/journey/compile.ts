/** A user journey compiled to its sections, scored steps and actor legend. */
import { maxOf, type Rect } from '@weasel-js/geom';
import { axisMarks, axisRoom } from '../axes';
import { CHART_PAD as PAD, chartTitle } from '../chartTitle';
import { pointMark, spanMark } from '../marks/boxes';
import { ruleMark } from '../marks/paths';
import { textMark } from '../marks/text';
import type { PlotMark } from '../marks/types';
import type { PlotMeasure } from '../measure';
import { bandScale, type BandScale } from '@weasel-js/scale';
import { linearScale, type LinearScale } from '@weasel-js/scale';
import { ordinalScale, type OrdinalScale } from '@weasel-js/scale';
import { seriesColor, type PlotTheme } from '../theme';
import type { JourneyData } from './types';

/** Where a journey's parts landed: the plot area, the score scale up it, and each step's band across it. */
export interface JourneyLayout {
  plot: Rect;
  score: LinearScale;
  /** Over every step in order, keyed by its place among them all from `'0'`. */
  steps: BandScale;
}

const GAP = 6;
const RADIUS = 8;
const DOT = 3;

/** Every step with its section and its place in it, in order. */
export const journeySteps = (data: JourneyData): { section: number; task: number }[] =>
  data.sections.flatMap((s, section) => s.tasks.map((_, task) => ({ section, task })));

/** The actors, each once, in the order they first take part. */
export const journeyActors = (data: JourneyData): string[] =>
  [...new Set(data.sections.flatMap((s) => s.tasks.flatMap((t) => t.actors)))];

/** How many rows the step names take, steps `step` apart: the fewest that keep each name clear of the next one on its
 *  row, at most `most`. */
function labelRowsFor(widths: readonly number[], step: number, most: number): number {
  const cap = Math.max(1, Math.min(widths.length, most));
  for (let rows = 1; rows < cap; rows++) {
    let clear = true;
    for (let k = 0; k + rows < widths.length && clear; k++) clear = (widths[k]! + widths[k + rows]!) / 2 + GAP <= rows * step;
    if (clear) return rows;
  }
  return cap;
}

/** The layout, and how many rows the step names take. */
interface JourneyPlacement {
  layout: JourneyLayout;
  labelRows: number;
}

/** Lays out the plot area in `size` below `top`: room for section headers above, step names (in as many rows as keep
 *  them apart, taking at most half the height) and actors below, the score axis to the left and a legend `legend` wide
 *  to the right. */
function journeyLayout(
  data: JourneyData, size: { width: number; height: number }, top: number, legend: number, theme: PlotTheme, measure: PlotMeasure,
): JourneyPlacement {
  const line = measure('Mg', theme.font).height;
  const probe = linearScale({ domain: [0.5, 5.5], range: [0, 1] });
  const left = PAD + axisRoom({ scale: probe, side: 'left', at: 0, theme, measure });
  const right = size.width - PAD - (legend > 0 ? legend + 2 * GAP : 0);
  const plotTop = top + line + 2 * GAP;
  const width = Math.max(1, right - left);
  const steps = bandScale({ domain: journeySteps(data).map((_, k) => String(k)), range: [left, left + width] });
  const room = size.height - PAD - 3 * GAP - 2 * DOT - plotTop;
  const names = journeySteps(data).map(({ section, task }) => measure(data.sections[section]!.tasks[task]!.name, theme.font).width);
  const labelRows = labelRowsFor(names, steps.step, Math.floor(room / 2 / line));
  const plot = { x: left, y: plotTop, width, height: Math.max(1, room - labelRows * line) };
  return { layout: { plot, score: linearScale({ domain: [0.5, 5.5], range: [plot.y + plot.height, plot.y] }), steps }, labelRows };
}

function sectionMarks(data: JourneyData, layout: JourneyLayout, theme: PlotTheme, measure: PlotMeasure): PlotMark[] {
  const marks: PlotMark[] = [];
  const height = measure('Mg', theme.font).height + GAP;
  let k = 0;
  data.sections.forEach((section, s) => {
    const first = k;
    k += section.tasks.length;
    if (section.tasks.length === 0) return;
    const x0 = layout.steps.start(String(first));
    const x1 = layout.steps.start(String(k - 1)) + layout.steps.bandwidth;
    const y = layout.plot.y - GAP - height;
    marks.push(spanMark({ key: `section:${s}`, x0, x1, y, height, color: seriesColor(theme, s), opacity: 0.35, datum: { section: s } }));
    if (section.name !== undefined) {
      marks.push(textMark({
        key: `section:label:${s}`, text: section.name, x: (x0 + x1) / 2, y: y + height / 2, font: theme.font, color: theme.text, measure, bold: true,
        datum: { edit: 'section', section: s },
      }));
    }
  });
  return marks;
}

function stepMarks(data: JourneyData, { layout, labelRows }: JourneyPlacement, actors: OrdinalScale<string>, theme: PlotTheme, measure: PlotMeasure): PlotMark[] {
  const marks: PlotMark[] = [];
  const baseline = layout.plot.y + layout.plot.height;
  const line = measure('Mg', theme.font).height;
  journeySteps(data).forEach(({ section, task }, k) => {
    const step = data.sections[section]!.tasks[task]!;
    const x = layout.steps.position(String(k));
    const id = `${section}:${task}`;
    const datum = { section, task };
    // A step without a score keeps its name and actors but draws no face.
    if (!Number.isNaN(step.score)) {
      const y = layout.score.position(Math.min(5, Math.max(1, step.score)));
      marks.push(ruleMark({ key: `task:rule:${id}`, from: { x, y: Math.min(y + RADIUS, baseline) }, to: { x, y: baseline }, color: theme.axis, datum }));
      marks.push(pointMark({ key: `task:${id}`, x, y, radius: RADIUS, color: seriesColor(theme, section), datum }));
    }
    marks.push(textMark({
      key: `task:label:${id}`, text: step.name, x, y: baseline + GAP + (k % labelRows) * line, baseline: 'top', font: theme.font, color: theme.text, measure,
      datum: { edit: 'task', section, task },
    }));
    const dotsY = baseline + GAP + labelRows * line + GAP + DOT;
    // Narrowed so a step's dots stay within its own step, a dot's width clear of the next step's.
    const spread = step.actors.length < 2 ? 0 : Math.min(3 * DOT, Math.max(0, layout.steps.step - 3 * DOT) / (step.actors.length - 1));
    step.actors.forEach((actor, a) => {
      marks.push(pointMark({
        key: `task:actor:${id}:${a}`, x: x + (a - (step.actors.length - 1) / 2) * spread, y: dotsY, radius: DOT, color: actors.map(actor),
        datum: { section, task, actor },
      }));
    });
  });
  return marks;
}

function legendMarks(names: readonly string[], actors: OrdinalScale<string>, x: number, midY: number, theme: PlotTheme, measure: PlotMeasure): PlotMark[] {
  const row = measure('Mg', theme.font).height + GAP;
  const top = midY - (row * names.length - GAP) / 2;
  return names.flatMap((actor, k) => {
    const y = top + k * row + (row - GAP) / 2;
    return [
      pointMark({ key: `legend:actor:${k}`, x: x + 2 * DOT, y, radius: 2 * DOT, color: actors.map(actor), datum: { actor } }),
      textMark({
        key: `legend:label:${k}`, text: actor, x: x + 4 * DOT + GAP, y, anchor: 'start', font: theme.font, color: theme.text, measure, datum: { actor },
      }),
    ];
  });
}

/** Lays out a journey in a box of `size`: its title, its steps left to right under their sections' headers, each at
 *  its score up a 1-to-5 axis with its name and its actors' dots under it, and a legend of actors at the right. */
export function compileJourney(
  data: JourneyData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure,
): { marks: PlotMark[]; layout: JourneyLayout } {
  const { marks, top } = chartTitle(data.title, size.width, theme, measure);
  const names = journeyActors(data);
  const actors = ordinalScale({ domain: names, range: theme.series });
  const legend = names.length === 0 ? 0 : 4 * DOT + GAP + maxOf(names, (n) => measure(n, theme.font).width);
  const placed = journeyLayout(data, size, top, legend, theme, measure);
  const { layout } = placed;
  marks.push(...axisMarks({ key: 'axis:score', scale: layout.score, side: 'left', at: layout.plot.x, gridTo: layout.plot.x + layout.plot.width, theme, measure }));
  marks.push(...sectionMarks(data, layout, theme, measure), ...stepMarks(data, placed, actors, theme, measure));
  marks.push(...legendMarks(names, actors, layout.plot.x + layout.plot.width + 2 * GAP, layout.plot.y + layout.plot.height / 2, theme, measure));
  return { marks, layout };
}
