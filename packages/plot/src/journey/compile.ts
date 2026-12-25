/** A user journey compiled to its sections, scored steps and actor legend. */
import type { Rect } from '@weasel-js/geom';
import { axisMarks, axisRoom } from '../axes';
import { CHART_PAD as PAD, chartTitle } from '../chartTitle';
import { legendCellAt, legendEntryFor, legendGridFor, legendShare, type LegendGrid } from '../legendGrid';
import { pointMark, spanMark } from '../marks/boxes';
import { ruleMark } from '../marks/paths';
import { boldFont, textMark } from '../marks/text';
import type { PlotMark } from '../marks/types';
import { scaledText, type PlotMeasure } from '../measure';
import { bandScale, type BandScale } from '@weasel-js/scale';
import { linearScale, type LinearScale } from '@weasel-js/scale';
import { ordinalScale, type OrdinalScale } from '@weasel-js/scale';
import { seriesColor, type PlotTheme } from '../theme';
import type { JourneyData } from './types';
import { appendMarks } from '../marks/append';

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

/** A text and the point along the steps it is centered on. */
interface CenteredLabel { at: number; width: number }

/** How many rows `labels`, in order along the steps, take: the fewest that keep each clear of the next one on its row,
 *  at most `most`. */
function labelRowsFor(labels: readonly CenteredLabel[], most: number): number {
  const cap = Number.isFinite(most) ? Math.max(1, Math.min(labels.length, most)) : 1;
  for (let rows = 1; rows < cap; rows++) {
    let clear = true;
    for (let k = 0; k + rows < labels.length && clear; k++) {
      const [a, b] = [labels[k]!, labels[k + rows]!];
      clear = (a.width + b.width) / 2 + GAP <= b.at - a.at + 1e-9;
    }
    if (clear) return rows;
  }
  return cap;
}

/** A section holding steps: its place among the sections, and its first and last step's among them all. */
interface SectionSpan { section: number; first: number; last: number }

function sectionSpans(data: JourneyData): SectionSpan[] {
  let next = 0;
  return data.sections.flatMap(({ tasks }, section) => {
    const first = next;
    next += tasks.length;
    return tasks.length === 0 ? [] : [{ section, first, last: next - 1 }];
  });
}

/** Where a section's steps start and end across the plot. */
const spanEnds = (steps: BandScale, { first, last }: SectionSpan): { x0: number; x1: number } =>
  ({ x0: steps.start(String(first)), x1: steps.start(String(last)) + steps.bandwidth });

/** The layout, how many rows the section headings and the step names take, and the actor legend's columns. */
interface JourneyPlacement {
  layout: JourneyLayout;
  headingRows: number;
  labelRows: number;
  legend: LegendGrid;
}

/** Lays out the plot area in `size` below `top`: section headings above, step names and actors below, headings and
 *  names each in as many rows as keep them apart, together taking at most half the height; the score axis to the left,
 *  and to the right a legend of `actors` entries `column` wide and `row` tall, within its share of the width and the plot's height. */
function journeyLayout(
  data: JourneyData, size: { width: number; height: number }, top: number, legend: { actors: number; column: number; row: number }, theme: PlotTheme,
  measure: PlotMeasure,
): JourneyPlacement {
  const line = measure('Mg', theme.font).height;
  const headingRow = line + GAP;
  const probe = linearScale({ domain: [0.5, 5.5], range: [0, 1] });
  const left = PAD + axisRoom({ scale: probe, side: 'left', at: 0, theme, measure });
  const room = size.height - PAD - 3 * GAP - 2 * DOT - (top + headingRow + GAP);
  const names = journeySteps(data).map(({ section, task }) => measure(data.sections[section]!.tasks[task]!.name, theme.font).width);
  const headings = sectionSpans(data).flatMap((span) => {
    const { name } = data.sections[span.section]!;
    return name === undefined ? [] : [{ span, width: measure(name, boldFont(theme.font)).width }];
  });
  const place = (headingRows: number, labelRows: number): JourneyPlacement => {
    const plotTop = top + headingRows * headingRow + GAP;
    const height = Math.max(1, room - (headingRows - 1) * headingRow - labelRows * line);
    const grid = legendGridFor(legend.actors, { column: legend.column, row: legend.row, gap: GAP }, { width: legendShare(size.width, 2 * GAP), height });
    const right = size.width - PAD - (grid.width > 0 ? grid.width + 2 * GAP : 0);
    const plot = { x: left, y: plotTop, width: Math.max(1, right - left), height };
    const steps = bandScale({ domain: names.map((_, k) => String(k)), range: [plot.x, plot.x + plot.width] });
    return { layout: { plot, score: linearScale({ domain: [0.5, 5.5], range: [plot.y + plot.height, plot.y] }), steps }, headingRows, labelRows, legend: grid };
  };
  // More rows leave a shorter plot, which may take more legend columns and so narrower steps: settle them together.
  for (let headingRows = 1, labelRows = 1; ;) {
    const placed = place(headingRows, labelRows);
    const { steps } = placed.layout;
    const headingsAt = headings.map(({ span, width }) => { const { x0, x1 } = spanEnds(steps, span); return { at: (x0 + x1) / 2, width }; });
    const wantHeadings = labelRowsFor(headingsAt, 1 + Math.floor((room / 2 - labelRows * line) / headingRow));
    if (wantHeadings > headingRows) { headingRows = wantHeadings; continue; }
    const wantLabels = labelRowsFor(names.map((width, k) => ({ at: steps.position(String(k)), width })), Math.floor((room / 2 - (headingRows - 1) * headingRow) / line));
    if (wantLabels <= labelRows) return placed;
    labelRows = wantLabels;
  }
}

/** Each section's span over its steps, its heading centered on it. Headings that would run into each other are
 *  staggered with their spans, the first nearest the plot. */
function sectionMarks(data: JourneyData, { layout, headingRows }: JourneyPlacement, theme: PlotTheme, measure: PlotMeasure): PlotMark[] {
  const marks: PlotMark[] = [];
  const height = measure('Mg', theme.font).height + GAP;
  let headed = 0;
  for (const span of sectionSpans(data)) {
    const s = span.section;
    const { name } = data.sections[s]!;
    const { x0, x1 } = spanEnds(layout.steps, span);
    const row = name === undefined ? 0 : headed++ % headingRows;
    const y = layout.plot.y - GAP - (row + 1) * height;
    marks.push(spanMark({ key: `section:${s}`, x0, x1, y, height, color: seriesColor(theme, s), opacity: 0.35, datum: { section: s } }));
    if (name !== undefined) {
      marks.push(textMark({
        key: `section:label:${s}`, text: name, x: (x0 + x1) / 2, y: y + height / 2, font: theme.font, color: theme.text, measure, bold: true,
        datum: { edit: 'section', section: s },
      }));
    }
  }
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
    // Each dot takes three radii of its step, so a narrow step shrinks its dots and keeps them apart.
    const radius = Math.min(DOT, layout.steps.step / (3 * step.actors.length));
    step.actors.forEach((actor, a) => {
      marks.push(pointMark({
        key: `task:actor:${id}:${a}`, x: x + (a - (step.actors.length - 1) / 2) * 3 * radius, y: dotsY, radius, color: actors.map(actor),
        datum: { section, task, actor },
      }));
    });
  });
  return marks;
}

/** The actor legend in `grid`'s columns, from `x`, centered on the plot's height. */
function legendMarks(names: readonly string[], actors: OrdinalScale<string>, grid: LegendGrid, x: number, plot: Rect, theme: PlotTheme, measure: PlotMeasure): PlotMark[] {
  if (grid.columns === 0) return [];
  const top = plot.y + (plot.height - grid.height) / 2;
  const text = scaledText(theme.font, measure, grid.scale);
  const dot = DOT * grid.scale;
  return names.flatMap((actor, k) => {
    const cell = legendCellAt(grid, k);
    const y = top + cell.y + grid.row / 2;
    const at = x + cell.x;
    return [
      pointMark({ key: `legend:actor:${k}`, x: at + 2 * dot, y, radius: 2 * dot, color: actors.map(actor), datum: { actor } }),
      textMark({
        key: `legend:label:${k}`, text: actor, x: at + 4 * dot + grid.gap, y, anchor: 'start', ...text, color: theme.text, datum: { actor },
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
  const entry = legendEntryFor(names.map((n) => measure(n, theme.font)), 4 * DOT, GAP);
  const placed = journeyLayout(data, size, top, { actors: names.length, ...entry }, theme, measure);
  const { layout } = placed;
  appendMarks(marks, axisMarks({ key: 'axis:score', scale: layout.score, side: 'left', at: layout.plot.x, gridTo: layout.plot.x + layout.plot.width, theme, measure }));
  appendMarks(marks, sectionMarks(data, placed, theme, measure), stepMarks(data, placed, actors, theme, measure));
  appendMarks(marks, legendMarks(names, actors, placed.legend, layout.plot.x + layout.plot.width + 2 * GAP, layout.plot, theme, measure));
  return { marks, layout };
}
