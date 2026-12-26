import { useId, type ReactElement } from 'react';
import { lerp, trackShapeD, type Point, type TrackRun } from '@weasel-js/geom';
import { rampSamples, type RampSample } from '@weasel-js/paint';
import type { TrackCtx } from './';
import type { GradientTrackOptions } from './paintGradientTrack';
import s from './paintGradientTrack.module.css';

type Hatch = Required<NonNullable<GradientTrackOptions['hatch']>>;

/** The stretch of the run's shape between run fractions `a` and `b`, as path data. */
function stretchD(run: TrackRun, a: number, b: number): string {
  const [lo, hi] = [run.toShape(a), run.toShape(b)].sort((x, y) => x - y) as [number, number];
  return trackShapeD(run.shape, Math.max(0, lo), Math.min(1, hi));
}

/** Where the run's whole shape — the band — starts and ends, in run fractions. */
function bandEnds(run: TrackRun): [number, number] {
  const span = run.to - run.from;
  const g = (f: number) => run.reversed ? (run.to - f) / span : (f - run.from) / span;
  return [g(0), g(1)].sort((x, y) => x - y) as [number, number];
}

/**
 * A gradient track on a curve: the band stroked in pieces, each a linear ramp along its chord between the colors at its
 * ends, with the end colors carried over the band past the value span. On a shape shorter than a
 * thumb, where the span collapses to a point, the band takes the first color up to it and the last after it.
 */
export function GradientCurve({ ctx, gradient, samples, breaks, active, hatch }: {
  ctx: TrackCtx;
  gradient: (t: number) => string;
  samples: number;
  breaks?: readonly number[];
  /** The span kept at full strength, as fractions in order. */
  active: readonly [number, number];
  hatch: Hatch;
}): ReactElement {
  const id = useId();
  const run = ctx.shape;
  // A shape with no length yet: an Along not yet measured.
  if (run.shape.length === 0) return <svg className={s.curve} aria-hidden="true" />;
  const at = rampSamples(gradient, samples, breaks);
  const [low, high] = active;
  const { ramps, ends, dimmed } = run.from === run.to ? collapsedBand(run, at, low, high) : spannedBand(run, at, gradient, low, high, id);
  const pattern = `${id}h`;

  return (
    <svg className={s.curve} aria-hidden="true">
      <defs>
        {ramps.map((r) => (
          <linearGradient key={r.id} id={r.id} gradientUnits="userSpaceOnUse" x1={r.a.x} y1={r.a.y} x2={r.b.x} y2={r.b.y}>
            <stop offset={0} stopColor={r.from} />
            <stop offset={1} stopColor={r.to} />
          </linearGradient>
        ))}
        {dimmed.length > 0 && (
          // CSS measures a gradient's angle from straight up; SVG rotates from the x axis.
          <pattern id={pattern} patternUnits="userSpaceOnUse" width={hatch.stripe + hatch.gap} height={1} patternTransform={`rotate(${hatch.angleDeg - 90})`}>
            <rect className={s.stripe} x={hatch.stripe} width={hatch.gap} height={1} />
          </pattern>
        )}
      </defs>
      {/* The pieces abut, and add up where their antialiased edges meet, so a join shows no seam and a translucent
          color its own alpha everywhere. */}
      <g className={s.pieces}>
        {ends.map((e) => <path key={e.d} className={`${s.stroke} ${s.piece}`} d={e.d} stroke={e.stroke} />)}
        {ramps.map((r) => <path key={r.id} className={`${s.stroke} ${s.piece}`} d={r.d} stroke={`url(#${r.id})`} />)}
      </g>
      {dimmed.map((d) => <path key={`h${d}`} className={s.stroke} d={d} stroke={`url(#${pattern})`} data-hatch="" />)}
      {dimmed.map((d) => <path key={`d${d}`} className={`${s.stroke} ${s.dim}`} d={d} strokeOpacity={hatch.dim / 100} data-dim="" />)}
    </svg>
  );
}

/** What a band paints: the ramp's pieces, solid ends, and the stretches dimmed. */
interface BandPaint {
  ramps: { id: string; a: Point; b: Point; from: string; to: string; d: string }[];
  ends: { d: string; stroke: string }[];
  dimmed: string[];
}

/** Past this turn a chord no longer stands for the stretch under it: a ramp along it bunches toward the ends, and
 *  near a whole turn the chord shrinks to nothing. */
const MAX_TURN = Math.PI / 4;
/** How many steps the turn between two cuts is read in. */
const TURN_STEPS = 16;

/** How far the run's heading turns from reading fraction `a` to `b`, with no pen lift between them. */
function turnOver(run: TrackRun, a: number, b: number): number {
  let prev = run.at(a, { side: 'after' }).tangent;
  let turn = 0;
  for (let i = 1; i <= TURN_STEPS; i++) {
    const t = run.at(lerp(a, b, i / TURN_STEPS), { side: 'before' }).tangent;
    turn += Math.abs(Math.atan2(prev.x * t.y - prev.y * t.x, prev.x * t.x + prev.y * t.y));
    prev = t;
  }
  return turn;
}

/** A place the ramp is cut, in reading fractions, with the color on each side of it. */
interface Cut { t: number; before: string; after: string }

/**
 * The ramp's pieces over the value span: one between each pair of neighboring samples, cut again at each pen lift and
 * wherever the run turns too far for one chord, the gradient read at each added cut. Each piece's chord runs from the
 * station it leaves to the one it arrives at, so a piece after a lift starts where its stroke does.
 */
function rampPieces(run: TrackRun, at: readonly RampSample[], gradient: (t: number) => string, id: string): BandPaint['ramps'] {
  const sampled = new Set(at.map((s) => s.t));
  const lifts: Cut[] = (run.lifts ?? []).filter(({ f }) => !sampled.has(f)).map(({ f }) => ({ t: f, before: gradient(f), after: gradient(f) }));
  const cuts = [...at, ...lifts].sort((a, b) => a.t - b.t);
  const ramps: BandPaint['ramps'] = [];
  const piece = (start: Cut, end: Cut) => ramps.push({
    id: `${id}r${ramps.length}`,
    a: run.at(start.t, { side: 'after' }).point,
    b: run.at(end.t, { side: 'before' }).point,
    from: start.after,
    to: end.before,
    d: stretchD(run, start.t, end.t),
  });
  cuts.slice(1).forEach((end, i) => {
    const start = cuts[i]!;
    const parts = Math.max(1, Math.ceil(turnOver(run, start.t, end.t) / MAX_TURN - 1e-9));
    let from = start;
    for (let k = 1; k < parts; k++) {
      const t = lerp(start.t, end.t, k / parts);
      const color = gradient(t);
      const cut = { t, before: color, after: color };
      piece(from, cut);
      from = cut;
    }
    piece(from, end);
  });
  return ramps;
}

/** A band over a value span: the ramps along it, the end colors past each end of it. */
function spannedBand(run: TrackRun, at: readonly RampSample[], gradient: (t: number) => string, low: number, high: number, id: string): BandPaint {
  const [bandLo, bandHi] = bandEnds(run);
  const ramps = rampPieces(run, at, gradient, id);
  const ends = [
    bandLo < 0 && { d: stretchD(run, bandLo, 0), stroke: at[0]!.before },
    bandHi > 1 && { d: stretchD(run, 1, bandHi), stroke: at.at(-1)!.after },
  ].filter((e) => e !== false);
  const dimmed = [low > 0 && stretchD(run, bandLo, low), high < 1 && stretchD(run, high, bandHi)].filter((d) => d !== false);
  return { ramps, ends, dimmed };
}

/** A band whose value span collapsed to one point: the first color from the band's reading start to it, the last
 *  from it to the reading end. Worked in shape fractions, the span having no length to divide by. */
function collapsedBand(run: TrackRun, at: readonly RampSample[], low: number, high: number): BandPaint {
  const c = run.from;
  const [before, after] = run.reversed ? [[c, 1], [0, c]] as const : [[0, c], [c, 1]] as const;
  const d = ([a, b]: readonly [number, number]) => (a < b ? trackShapeD(run.shape, a, b) : null);
  const [first, last] = [d(before), d(after)];
  const ends = [first !== null && { d: first, stroke: at[0]!.before }, last !== null && { d: last, stroke: at.at(-1)!.after }].filter((e) => e !== false);
  const dimmed = [low > 0 && first, high < 1 && last].filter((x): x is string => typeof x === 'string');
  return { ramps: [], ends, dimmed };
}
