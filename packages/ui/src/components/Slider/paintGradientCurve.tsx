import { useId, type ReactElement } from 'react';
import { cross, dot, lerp, trackShapeD, trimNumber, type Point, type TrackRun, type TrackShape } from '@weasel-js/geom';
import { rampSamples, type RampSample } from '@weasel-js/paint';
import type { TrackCtx } from './';
import type { GradientTrackOptions } from './paintGradientTrack';
import { cornerSplit, reachBefore } from './paintGradientCorner';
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
 * ends, with the end colors carried over the band past the value span. On a shape shorter than a thumb, where the span
 * collapses to a point, the band takes the first color up to it and the last after it.
 *
 * Where pieces meet at a corner, butt ends alone would leave the miter's outer wedge bare and lay the inner overlap
 * twice. There the band is drawn in legs, corner to corner, parted along each corner's bisector: each leg gives up the
 * far side of it, and fills its own side's wedge past its butt end as far as the band's own stroke, whose join so
 * decides the corner's coverage. Masks do all the cutting: Chrome does not antialias a clip path's edges to add up with
 * the other side's, and drawing in software it does not antialias them at all.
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
  const band = run.from === run.to ? collapsedBand(run, at, low, high) : spannedBand(run, at, gradient, low, high, id);
  const { ramps, pieces, dimmed } = band;
  const legs = band.joins.length > 0 ? legsOf(band, id) : null;
  const pattern = `${id}h`;
  const bandD = legs && trackShapeD(run.shape);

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
        {legs?.sides.map((c) => <mask key={c.id} id={c.id} {...FAR_MASK}><polygon className={s.maskAll} points={c.points} /></mask>)}
        {legs?.legs.map((leg) => (
          <mask key={leg.mask} id={leg.mask} {...FAR_MASK}>
            <rect className={s.maskAll} x={-MASK_FAR} y={-MASK_FAR} width={2 * MASK_FAR} height={2 * MASK_FAR} />
            {leg.cuts.map((c) => <path key={c.side} className={`${s.dot} ${s.cut}`} d={c.d} style={{ strokeWidth: c.width }} mask={`url(#${c.side})`} />)}
          </mask>
        ))}
        {legs?.fills.map((f) => (
          <mask key={f.side} id={`${f.side}m`} {...FAR_MASK}>
            <g mask={`url(#${f.side})`}><path className={`${s.stroke} ${s.maskBand}`} d={bandD!} /></g>
          </mask>
        ))}
      </defs>
      {/* The pieces abut, and add up where their antialiased edges meet, so a join shows no seam and a translucent
          color its own alpha everywhere. */}
      <g className={s.pieces}>
        {legs
          ? legs.legs.map((leg) => (
            <g key={leg.mask} className={s.piece} mask={`url(#${leg.mask})`}>
              {leg.pieces.map((p, i) => <path key={i} className={`${s.stroke} ${s.piece}`} d={p.d} stroke={p.stroke} />)}
            </g>
          ))
          : pieces.map((p, i) => <path key={i} className={`${s.stroke} ${s.piece}`} d={p.d} stroke={p.stroke} />)}
        {legs?.fills.map((f) => <path key={f.side} className={`${s.dot} ${s.piece}`} d={f.d} stroke={f.color} style={{ strokeWidth: f.width }} mask={`url(#${f.side}m)`} />)}
      </g>
      {dimmed.map((d) => <path key={`h${d}`} className={s.stroke} d={d} stroke={`url(#${pattern})`} data-hatch="" />)}
      {dimmed.map((d) => <path key={`d${d}`} className={`${s.stroke} ${s.dim}`} d={d} strokeOpacity={hatch.dim / 100} data-dim="" />)}
    </svg>
  );
}

/** A linear ramp along a chord. */
interface Ramp { id: string; a: Point; b: Point; from: string; to: string }

/** A stroke of the band: its path data and paint, the shape fractions it spans, and the color at each end. */
interface Piece { d: string; stroke: string; lo: number; hi: number; atLo: string; atHi: string }

/** One leg's part at a corner: the color it arrives with, the wedge it fills, and the side of the bisector it yields. */
interface CornerSide { leg: number; color: string; wedge: string; yields: string }

/** A corner where two legs of the band meet. `reach` is how far from it, in px, the bisector parts them truly. */
interface Join { point: Point; reach: number; sides: readonly [CornerSide, CornerSide] }

/** What a band paints: its pieces, the ramps they use, the corners they meet at, and the stretches dimmed. */
interface BandPaint {
  ramps: Ramp[];
  pieces: Piece[];
  /** Shape fractions where one leg ends and the next begins, ascending. */
  bounds: number[];
  joins: Join[];
  dimmed: string[];
}

/** Past this turn a chord no longer stands for the stretch under it: a ramp along it bunches toward the ends, and
 *  near a whole turn the chord shrinks to nothing. */
const MAX_TURN = Math.PI / 4;
/** How many places the turn between two cuts is read at. */
const TURN_STEPS = 16;

/** How far the shape's heading turns from shape fraction `a` to `b`, read inside the stretch so a corner or a lift
 *  at either end is not counted. */
function turnOver(shape: TrackShape, a: number, b: number): number {
  let prev: Point | null = null;
  let turn = 0;
  for (let i = 0; i < TURN_STEPS; i++) {
    const t = shape.at(lerp(a, b, (i + 0.5) / TURN_STEPS)).tangent;
    if (prev) turn += Math.abs(Math.atan2(cross(prev.x, prev.y, t.x, t.y), dot(prev.x, prev.y, t.x, t.y)));
    prev = t;
  }
  return (turn * TURN_STEPS) / (TURN_STEPS - 1);
}

/** A place the ramp is cut: its reading fraction `t`, its shape fraction `f`, and the color on each side of it. */
interface Cut { t: number; f: number; before: string; after: string }

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/**
 * A band over a value span. The ramp's pieces run between neighboring samples, cut again at each pen lift and corner
 * and wherever the run turns too far for one chord, the gradient read at each added cut; each chord runs from the
 * station its piece leaves to the one it arrives at, so a piece after a lift starts where its stroke does. The end
 * colors run past each end of the span.
 */
function spannedBand(run: TrackRun, at: readonly RampSample[], gradient: (t: number) => string, low: number, high: number, id: string): BandPaint {
  const shape = run.shape;
  const [f0, f1] = [run.toShape(0), run.toShape(1)];
  const up = f1 > f0;
  const g = (f: number) => (f - f0) / (f1 - f0);
  const corners = (shape.corners ?? []).filter(({ f }) => f > 0 && f < 1);
  const cuts: Cut[] = at.map((c) => ({ ...c, f: run.toShape(c.t) }));
  for (const { f } of [...(shape.lifts ?? []), ...corners]) {
    const t = g(f);
    if (t < -1e-12 || t > 1 + 1e-12) continue;
    const same = cuts.find((c) => Math.abs(c.t - t) < 1e-9);
    if (same) same.f = f;
    else cuts.push({ t, f, before: gradient(t), after: gradient(t) });
  }
  cuts.sort((a, b) => a.t - b.t);

  const ramps: Ramp[] = [];
  const pieces: Piece[] = [];
  const [enter, leave] = up ? (['after', 'before'] as const) : (['before', 'after'] as const);
  const push = (fa: number, fb: number, ca: string, cb: string, stroke: string) => pieces.push(up
    ? { d: trackShapeD(shape, fa, fb), stroke, lo: fa, hi: fb, atLo: ca, atHi: cb }
    : { d: trackShapeD(shape, fb, fa), stroke, lo: fb, hi: fa, atLo: cb, atHi: ca });
  const ramp = (start: Cut, end: Cut) => {
    const rid = `${id}r${ramps.length}`;
    ramps.push({ id: rid, a: shape.at(start.f, { side: enter }).point, b: shape.at(end.f, { side: leave }).point, from: start.after, to: end.before });
    push(start.f, end.f, start.after, end.before, `url(#${rid})`);
  };

  const [first, last] = [at[0]!.before, at.at(-1)!.after];
  const [bandStart, bandEnd] = up ? [0, 1] : [1, 0];
  if (f0 !== bandStart) push(bandStart, f0, first, first, first);
  cuts.slice(1).forEach((end, i) => {
    const start = cuts[i]!;
    const parts = Math.max(1, Math.ceil(turnOver(shape, start.f, end.f) / MAX_TURN - 1e-9));
    let from = start;
    for (let k = 1; k < parts; k++) {
      const t = lerp(start.t, end.t, k / parts);
      const color = gradient(t);
      const cut = { t, f: lerp(start.f, end.f, k / parts), before: color, after: color };
      ramp(from, cut);
      from = cut;
    }
    ramp(from, end);
  });
  if (f1 !== bandEnd) push(f1, bandEnd, last, last, last);

  const [bandLo, bandHi] = bandEnds(run);
  const dimmed = [low > 0 && stretchD(run, bandLo, low), high < 1 && stretchD(run, high, bandHi)].filter((d) => d !== false);
  // A corner inside an end color is turned by that end's own stroke; only one pieces meet at needs parting.
  const bounds = corners.filter(({ f }) => pieces.some((p) => near(p.hi, f))).map(({ f }) => f);
  const seam = shape.closed ? shape.corners?.find(({ f }) => f === 1) : undefined;
  // A seam on a band of one leg parts it at a piece boundary as well, so each side of the seam is a leg of its own.
  if (seam && bounds.length === 0) bounds.push(pieces[Math.floor(pieces.length / 2)]!.lo);
  return { ramps, pieces, bounds, joins: joinsOf(shape, pieces, bounds, seam), dimmed };
}

/** Which leg a shape fraction falls in, legs counted from the shape's start. */
const legAt = (bounds: readonly number[], f: number) => bounds.filter((b) => b < f).length;

/** Points along shape fractions `from` to `to`, `from` itself left out. */
const walk = (shape: TrackShape, from: number, to: number): Point[] =>
  Array.from({ length: 32 }, (_, k) => shape.at(lerp(from, to, (k + 1) / 32)).point);

/** The corners pieces meet at: each interior boundary, and a closed shape's seam where its heading jumps. */
function joinsOf(shape: TrackShape, pieces: readonly Piece[], bounds: readonly number[], seam: { f: number } | undefined): Join[] {
  const corners = new Map((shape.corners ?? []).map((c) => [c.f, c]));
  const legStart = (leg: number) => (leg === 0 ? 0 : bounds[leg - 1]!);
  const legEnd = (leg: number) => (leg === bounds.length ? 1 : bounds[leg]!);
  const meet = (f: number, legA: number, fB: number, legB: number): Join[] => {
    const corner = corners.get(f)!;
    const point = corner.before.point;
    const split = cornerSplit(point, corner.before.tangent, corner.after.tangent);
    if (!split) return [];
    const reach = Math.min(
      reachBefore(point, walk(shape, f, legStart(legA)), split.side, -1),
      reachBefore(point, walk(shape, fB, legEnd(legB)), split.side, 1),
    );
    const colorA = pieces.find((p) => near(p.hi, f))!.atHi;
    const colorB = pieces.find((p) => near(p.lo, fB))!.atLo;
    return [{
      point,
      reach,
      sides: [
        { leg: legA, color: colorA, wedge: split.wedgeA, yields: split.sideB },
        { leg: legB, color: colorB, wedge: split.wedgeB, yields: split.sideA },
      ],
    }];
  };
  const inner = bounds.flatMap((f, k) => (corners.has(f) ? meet(f, k, f, k + 1) : []));
  return seam ? [...inner, ...meet(seam.f, bounds.length, 0, 0)] : inner;
}

/** How far out the leg masks reach, in px. */
const MASK_FAR = 1e4;
const FAR_MASK = { maskUnits: 'userSpaceOnUse', x: -MASK_FAR, y: -MASK_FAR, width: 2 * MASK_FAR, height: 2 * MASK_FAR } as const;
/** How far from a corner a leg gives up the far side of its bisector, in band widths: far enough to take in the
 *  overlap of legs meeting at about 7 degrees. */
const YIELD_REACH = 'var(--rp-band) * 8';
/** How far a leg fills its wedge: past the miter of the sharpest corner SVG's default miter limit of 4 draws. */
const FILL_REACH = 'var(--rp-band) * 2 + 1px';

/** A dot's stroke width for radius `r`, held inside the reach where the bisector parts the legs truly. */
const dotWidth = (r: string, reach: number) =>
  `calc(2 * (${Number.isFinite(reach) ? `min(${r}, max(0px, ${trimNumber(reach, 2)}px - var(--rp-band)))` : r}))`;

interface Dot { d: string; width: string; side: string }

/** The band's pieces gathered into legs, each with its mask and the dots that cut it at its corners; the dots that
 *  fill each leg's wedges; and the `sides`, masks of one side of a corner, they use. */
function legsOf(band: BandPaint, id: string) {
  const sides: { id: string; points: string }[] = [];
  const legs = Array.from({ length: band.bounds.length + 1 }, (_, i) => ({
    mask: `${id}m${i}`,
    pieces: band.pieces.filter((p) => legAt(band.bounds, (p.lo + p.hi) / 2) === i),
    cuts: [] as Dot[],
  }));
  const fills: (Dot & { color: string })[] = [];
  band.joins.forEach((join, j) => {
    const d = `M ${trimNumber(join.point.x, 4)} ${trimNumber(join.point.y, 4)} h 0`;
    join.sides.forEach((side, k) => {
      const [yields, wedge] = [`${id}j${j}y${k}`, `${id}j${j}w${k}`];
      sides.push({ id: yields, points: side.yields }, { id: wedge, points: side.wedge });
      legs[side.leg]!.cuts.push({ d, width: dotWidth(YIELD_REACH, join.reach), side: yields });
      fills.push({ d, width: dotWidth(FILL_REACH, join.reach), side: wedge, color: side.color });
    });
  });
  return { sides, legs, fills };
}

/** A band whose value span collapsed to one point: the first color from the band's reading start to it, the last
 *  from it to the reading end. Worked in shape fractions, the span having no length to divide by. */
function collapsedBand(run: TrackRun, at: readonly RampSample[], low: number, high: number): BandPaint {
  const c = run.from;
  const [before, after] = run.reversed ? [[c, 1], [0, c]] as const : [[0, c], [c, 1]] as const;
  const d = ([a, b]: readonly [number, number]) => (a < b ? trackShapeD(run.shape, a, b) : null);
  const [first, last] = [d(before), d(after)];
  const solid = (dd: string, [lo, hi]: readonly [number, number], color: string): Piece => ({ d: dd, stroke: color, lo, hi, atLo: color, atHi: color });
  const pieces = [first !== null && solid(first, before, at[0]!.before), last !== null && solid(last, after, at.at(-1)!.after)].filter((p) => p !== false);
  const dimmed = [low > 0 && first, high < 1 && last].filter((x): x is string => typeof x === 'string');
  return { ramps: [], pieces, bounds: [], joins: [], dimmed };
}
