import { useId, type ReactElement } from 'react';
import { trackShapeD, type Point, type TrackRun } from '@weasel-js/geom';
import { rampSamples } from '@weasel-js/paint';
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
 * A gradient track on a curve: the band stroked in one segment per sample, each a linear ramp along its chord between
 * the samples at its ends, with the end colors carried over the band past the value span. On a shape shorter than a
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
  const { ramps, ends, dimmed } = run.from === run.to ? collapsedBand(run, at, low, high) : spannedBand(run, at, low, high, id);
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

type Samples = ReturnType<typeof rampSamples>;

/** What a band paints: one ramp per pair of neighboring samples, solid ends, and the stretches dimmed. */
interface BandPaint {
  ramps: { id: string; a: Point; b: Point; from: string; to: string; d: string }[];
  ends: { d: string; stroke: string }[];
  dimmed: string[];
}

/** A band over a value span: the ramps along it, the end colors past each end of it. */
function spannedBand(run: TrackRun, at: Samples, low: number, high: number, id: string): BandPaint {
  const [bandLo, bandHi] = bandEnds(run);
  const ramps = at.slice(1).map((end, i) => {
    const start = at[i]!;
    return { id: `${id}r${i}`, a: run.at(start.t).point, b: run.at(end.t).point, from: start.after, to: end.before, d: stretchD(run, start.t, end.t) };
  });
  const ends = [
    bandLo < 0 && { d: stretchD(run, bandLo, 0), stroke: at[0]!.after },
    bandHi > 1 && { d: stretchD(run, 1, bandHi), stroke: at.at(-1)!.before },
  ].filter((e) => e !== false);
  const dimmed = [low > 0 && stretchD(run, bandLo, low), high < 1 && stretchD(run, high, bandHi)].filter((d) => d !== false);
  return { ramps, ends, dimmed };
}

/** A band whose value span collapsed to one point: the first color from the band's reading start to it, the last
 *  from it to the reading end. Worked in shape fractions, the span having no length to divide by. */
function collapsedBand(run: TrackRun, at: Samples, low: number, high: number): BandPaint {
  const c = run.from;
  const [before, after] = run.reversed ? [[c, 1], [0, c]] as const : [[0, c], [c, 1]] as const;
  const d = ([a, b]: readonly [number, number]) => (a < b ? trackShapeD(run.shape, a, b) : null);
  const [first, last] = [d(before), d(after)];
  const ends = [first !== null && { d: first, stroke: at[0]!.after }, last !== null && { d: last, stroke: at.at(-1)!.before }].filter((e) => e !== false);
  const dimmed = [low > 0 && first, high < 1 && last].filter((x): x is string => typeof x === 'string');
  return { ramps: [], ends, dimmed };
}
