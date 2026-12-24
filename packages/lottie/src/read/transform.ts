/**
 * A Lottie transform as nested SVG groups, outermost first: position, rotation, skew, scale, then
 * the anchor taken away, as lottie-web composes them. Each moving part is a group of its own with
 * one SVG transform type, which the binder's `<id>.transform.<type>` target moves; the parts that
 * hold still between two moving ones share one group. The position of a layer that turns to face along its path moves as an
 * `<animateMotion rotate="auto">` does, its point and its angle together.
 */
import { multiply, type Affine } from '@weasel-js/geom';
import { sampleTrack, type ClipTrack, type ClipValue, type SampledTrack } from '@weasel-js/animator';
import type { SvgNode } from '@weasel-js/svg';
import { setOwn } from '@weasel-js/registry';
import { mintId, type ReadCtx } from './context';
import { axisOf, easesApart, heldFromStart, mapProp, readScalar, readVector, trackOf, type Prop } from './keys';
import type { RawProp, RawTransform } from './json';
import { checkKeys, TRANSFORM_KEYS } from './vocabulary';

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];
const RAD = Math.PI / 180;
const translate = (x: number, y: number): Affine => [1, 0, 0, 1, x, y];
const scale = (x: number, y: number): Affine => [x, 0, 0, y, 0, 0];
const rotate = (deg: number): Affine => [Math.cos(deg * RAD), Math.sin(deg * RAD), -Math.sin(deg * RAD), Math.cos(deg * RAD), 0, 0];
const skewX = (deg: number): Affine => [1, 0, Math.tan(deg * RAD), 1, 0, 0];

/** One part of a transform: a still matrix, or a moving SVG transform type with its values. */
type Part =
  | { still: Affine }
  | { type: 'translate' | 'rotate' | 'scale' | 'skewX' | 'motion'; prop: Prop<number[]>; label: string };

const MATRIX: Record<string, (v: number[]) => Affine> = {
  translate: ([x, y]) => translate(x, y),
  rotate: ([a]) => rotate(a),
  scale: ([x, y]) => scale(x, y),
  skewX: ([a]) => skewX(a),
  motion: ([x, y, a]) => multiply(translate(x, y), rotate(a)),
};

/** A part from `prop`: still where it does not move, else moving through `values`. */
function partOf(type: Extract<Part, { type: string }>['type'], prop: Prop<number[]>, label: string): Part {
  return prop.keys ? { type, prop, label } : { still: MATRIX[type](prop.rest) };
}

const scalarAsVector = (p: Prop<number>): Prop<number[]> => mapProp(p, (v) => [v]);

const pair = (v: readonly number[]): number[] => [v[0] ?? 0, v[1] ?? 0];

/** The parts of a position, split by axis where the file splits it or eases its axes apart; `faces` where the layer turns
 *  to face along it. */
function positionParts(raw: RawTransform['p'], faces: boolean, ctx: ReadCtx, what: string): Part[] {
  const apart = () => {
    if (faces) ctx.warn(`${what} turns to face along its path while its x and y move on keys or easings of their own, which the import does not carry; it moves without turning`);
  };
  if (raw?.s === true) {
    const x = readScalar(raw.x, 0, ctx, `${what}'s position x`);
    const y = readScalar(raw.y, 0, ctx, `${what}'s position y`);
    if (x.keys || y.keys) apart();
    return [partOf('translate', mapProp(x, (v) => [v, 0]), 'x'), partOf('translate', mapProp(y, (v) => [0, v]), 'y')];
  }
  const p = readVector(raw, [0, 0], ctx, `${what}'s position`);
  if (p.spatial || !easesApart(p)) {
    return [faces && p.keys ? partOf('motion', mapProp(p, (v) => [...pair(v), 0], pair), 'p') : partOf('translate', mapProp(p, pair, pair), 'p')];
  }
  apart();
  return [
    partOf('translate', mapProp(axisOf(p, 0), (v) => [v, 0]), 'x'),
    partOf('translate', mapProp(axisOf(p, 1), (v) => [0, v]), 'y'),
  ];
}

function scaleParts(raw: RawProp | undefined, ctx: ReadCtx, what: string): Part[] {
  const s = mapProp(readVector(raw, [100, 100], ctx, `${what}'s scale`), (v) => [(v[0] ?? 100) / 100, (v[1] ?? v[0] ?? 100) / 100]);
  if (!easesApart(s)) return [partOf('scale', s, 's')];
  return [partOf('scale', mapProp(axisOf(s, 0), (v) => [v, 1]), 'sx'), partOf('scale', mapProp(axisOf(s, 1), (v) => [1, v]), 'sy')];
}

function skewParts(t: RawTransform, ctx: ReadCtx, what: string): Part[] {
  const sk = readScalar(t.sk, 0, ctx, `${what}'s skew`);
  if (!sk.keys && sk.rest === 0) return [];
  const sa = readScalar(t.sa, 0, ctx, `${what}'s skew axis`);
  if (sa.keys) ctx.warn(`${what}'s skew axis moves, which the import does not carry; it holds its first value`);
  // lottie-web turns into the skew axis, skews along it, and turns back: rotate(-sa) skewX(-sk) rotate(sa).
  return [{ still: rotate(-sa.rest) }, partOf('skewX', mapProp(sk, (v) => [-v]), 'sk'), { still: rotate(sa.rest) }];
}

function partsOf(t: RawTransform, faces: boolean, ctx: ReadCtx, what: string): Part[] {
  const back = (v: readonly number[]) => pair(v).map((n) => -n);
  const anchor = readVector(t.a, [0, 0], ctx, `${what}'s anchor`);
  const r = readScalar(t.r ?? t.rz, 0, ctx, `${what}'s rotation`);
  return [
    ...positionParts(t.p, faces, ctx, what),
    partOf('rotate', mapProp(scalarAsVector(r), ([v]) => [v, 0, 0]), 'r'),
    ...skewParts(t, ctx, what),
    ...scaleParts(t.s, ctx, what),
    partOf('translate', mapProp(anchor, back, back), 'a'),
  ];
}

/** Whether `m` maps nothing to a line or a point. */
const invertible = (m: Affine): boolean => Math.abs(m[0] * m[3] - m[1] * m[2]) > 1e-12;

const NEUTRAL: Record<string, number[]> = { translate: [0, 0], rotate: [0, 0, 0], scale: [1, 1], skewX: [0], motion: [0, 0, 0] };

/** What a transform reads as: groups to wrap content in, and the matrix that content is drawn under. */
export interface Chain {
  wrap(children: SvgNode[]): SvgNode[];
  /** Every transform above the content, its own parts included, at rest. */
  readonly inner: Affine;
  /** How many of its parts a track moves, and how many of those scale or skew. */
  readonly moves: number;
  readonly scales: number;
  /** Set where a part that never moves cannot be inverted (a still scale of 0), so the content never shows. */
  readonly collapsed: boolean;
}

/**
 * `t` as nested groups under `above`, the matrix of everything outside them. Each moving part is a
 * group with an id from `owner`, recorded in `ctx.transforms`, with its track pushed to `tracks`.
 * A moving part is laid down at its first value, or where that cannot be inverted (a scale from 0),
 * at the type's neutral value, faded out: the track moves away from it on the clip's first frame, where
 * a constant `<id>.opacity` track of 1 fades it back in. A still part that
 * cannot be inverted collapses the chain, whose content the caller leaves out. `faces` is a layer's
 * auto-orient (`ao`).
 */
export function chainOf(t: RawTransform | undefined, owner: string, above: Affine, ctx: ReadCtx, tracks: ClipTrack[], what: string, faces = false): Chain {
  if (t) checkKeys(TRANSFORM_KEYS, t, what, ctx);
  const groups: { id?: string; transform: Affine; opacity?: number }[] = [];
  let ctm = above;
  let still: Affine | null = null;
  let collapsed = false;
  let moves = 0;
  let scales = 0;
  const flush = () => {
    if (still && still.some((v, k) => v !== IDENTITY[k])) {
      if (!invertible(still)) collapsed = true;
      groups.push({ transform: still });
      ctm = multiply(ctm, still);
    }
    still = null;
  };
  for (const part of t ? partsOf(t, faces, ctx, what) : []) {
    if (collapsed) break;
    if ('still' in part) {
      still = still ? multiply(still, part.still) : part.still;
      continue;
    }
    flush();
    const id = mintId(ctx, `${owner}~${part.label}`);
    const track = trackOf(`${id}.transform.${part.type}`, part.prop as Prop<ClipValue>, ctx, `${what}'s ${part.type}`);
    if (track && part.type === 'motion') track.face = {};
    // A faced position opens turned the way it sets out.
    const opens = track?.face ? sampleTrack({ kind: 'sampled', keys: track.keys, pace: track.pace, face: track.face } as SampledTrack<number[]>, track.keys[0].t) : undefined;
    let own = MATRIX[part.type](opens ?? part.prop.rest);
    const neutral = !invertible(own);
    if (neutral) {
      own = MATRIX[part.type](NEUTRAL[part.type]);
      ctx.concealed.add(id);
      tracks.push({ kind: 'sampled', target: `${id}.opacity`, keys: [{ t: 0, value: 1 }] });
    }
    groups.push({ id, transform: own, ...(neutral ? { opacity: 0 } : {}) });
    moves++;
    if (part.type === 'scale' || part.type === 'skewX') scales++;
    setOwn(ctx.transforms, id, { above: ctm, own, ...(part.type === 'motion' ? { moved: true } : {}) });
    ctm = multiply(ctm, own);
    if (track) tracks.push(neutral ? heldFromStart(track, ctx) : track);
  }
  flush();
  return {
    inner: ctm,
    moves,
    scales,
    collapsed,
    wrap: (children) => groups.reduceRight<SvgNode[]>((inside, g) => [{ kind: 'group', ...g, children: inside }], children),
  };
}
