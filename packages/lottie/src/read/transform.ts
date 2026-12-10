/**
 * A Lottie transform as nested SVG groups, outermost first: position, rotation, skew, scale, then
 * the anchor taken away, as lottie-web composes them. Each moving part is a group of its own with
 * one SVG transform type, which the binder's `<id>.transform.<type>` target moves; the parts that
 * hold still between two moving ones share one group.
 */
import { multiply, type Affine } from '@weasel-js/geom';
import type { ClipTrack, ClipValue } from '@weasel-js/animator';
import type { SvgNode } from '@weasel-js/svg';
import { setOwn } from '@weasel-js/registry';
import { mintId, type ReadCtx } from './context';
import { axisOf, easesApart, mapProp, readScalar, readVector, trackOf, type Prop } from './keys';
import type { RawProp, RawTransform } from './json';

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];
const RAD = Math.PI / 180;
const translate = (x: number, y: number): Affine => [1, 0, 0, 1, x, y];
const scale = (x: number, y: number): Affine => [x, 0, 0, y, 0, 0];
const rotate = (deg: number): Affine => [Math.cos(deg * RAD), Math.sin(deg * RAD), -Math.sin(deg * RAD), Math.cos(deg * RAD), 0, 0];
const skewX = (deg: number): Affine => [1, 0, Math.tan(deg * RAD), 1, 0, 0];

/** One part of a transform: a still matrix, or a moving SVG transform type with its values. */
type Part =
  | { still: Affine }
  | { type: 'translate' | 'rotate' | 'scale' | 'skewX'; prop: Prop<number[]>; label: string };

const MATRIX: Record<string, (v: number[]) => Affine> = {
  translate: ([x, y]) => translate(x, y),
  rotate: ([a]) => rotate(a),
  scale: ([x, y]) => scale(x, y),
  skewX: ([a]) => skewX(a),
};

/** A part from `prop`: still where it does not move, else moving through `values`. */
function partOf(type: Extract<Part, { type: string }>['type'], prop: Prop<number[]>, label: string): Part {
  return prop.keys ? { type, prop, label } : { still: MATRIX[type](prop.rest) };
}

const scalarAsVector = (p: Prop<number>): Prop<number[]> => mapProp(p, (v) => [v]);

/** The parts of a position, split by axis where the file splits it or eases its axes apart. */
function positionParts(raw: RawTransform['p'], ctx: ReadCtx, what: string): Part[] {
  if (raw?.s === true) {
    const x = readScalar(raw.x as RawProp, 0, ctx, `${what}'s position x`);
    const y = readScalar(raw.y, 0, ctx, `${what}'s position y`);
    return [partOf('translate', mapProp(x, (v) => [v, 0]), 'x'), partOf('translate', mapProp(y, (v) => [0, v]), 'y')];
  }
  const p = readVector(raw, [0, 0], ctx, `${what}'s position`);
  if (p.spatial) ctx.warn('a position moves along a curve between its keys, which the import does not carry yet; it moves in a straight line');
  if (!easesApart(p)) return [partOf('translate', mapProp(p, (v) => [v[0] ?? 0, v[1] ?? 0]), 'p')];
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

function partsOf(t: RawTransform, ctx: ReadCtx, what: string): Part[] {
  const anchor = readVector(t.a, [0, 0], ctx, `${what}'s anchor`);
  if (anchor.spatial) ctx.warn('an anchor moves along a curve between its keys, which the import does not carry yet; it moves in a straight line');
  const r = readScalar(t.r ?? t.rz, 0, ctx, `${what}'s rotation`);
  return [
    ...positionParts(t.p, ctx, what),
    partOf('rotate', mapProp(scalarAsVector(r), ([v]) => [v, 0, 0]), 'r'),
    ...skewParts(t, ctx, what),
    ...scaleParts(t.s, ctx, what),
    partOf('translate', mapProp(anchor, (v) => [-(v[0] ?? 0), -(v[1] ?? 0)]), 'a'),
  ];
}

/** Whether `m` maps nothing to a line or a point. */
const invertible = (m: Affine): boolean => Math.abs(m[0] * m[3] - m[1] * m[2]) > 1e-12;

const NEUTRAL: Record<string, number[]> = { translate: [0, 0], rotate: [0, 0, 0], scale: [1, 1], skewX: [0] };

/** What a transform reads as: groups to wrap content in, and the matrix that content is drawn under. */
export interface Chain {
  wrap(children: SvgNode[]): SvgNode[];
  /** Every transform above the content, its own parts included, at rest. */
  readonly inner: Affine;
  /** Set where a part that never moves cannot be inverted (a still scale of 0), so the content never shows. */
  readonly collapsed: boolean;
}

/**
 * `t` as nested groups under `above`, the matrix of everything outside them. Each moving part is a
 * group with an id from `owner`, recorded in `ctx.transforms`, with its track pushed to `tracks`.
 * A moving part is laid down at its first value, or where that cannot be inverted (a scale from 0),
 * at the type's neutral value, which the track moves away from on its first frame. A still part that
 * cannot be inverted collapses the chain, whose content the caller leaves out.
 */
export function chainOf(t: RawTransform | undefined, owner: string, above: Affine, ctx: ReadCtx, tracks: ClipTrack[], what: string): Chain {
  const groups: { id?: string; transform: Affine }[] = [];
  let ctm = above;
  let still: Affine | null = null;
  let collapsed = false;
  const flush = () => {
    if (still && still.some((v, k) => v !== IDENTITY[k])) {
      if (!invertible(still)) collapsed = true;
      groups.push({ transform: still });
      ctm = multiply(ctm, still);
    }
    still = null;
  };
  for (const part of t ? partsOf(t, ctx, what) : []) {
    if (collapsed) break;
    if ('still' in part) {
      still = still ? multiply(still, part.still) : part.still;
      continue;
    }
    flush();
    const id = mintId(ctx, `${owner}~${part.label}`);
    let own = MATRIX[part.type](part.prop.rest);
    if (!invertible(own)) own = MATRIX[part.type](NEUTRAL[part.type]);
    groups.push({ id, transform: own });
    setOwn(ctx.transforms, id, { above: ctm, own });
    ctm = multiply(ctm, own);
    const track = trackOf(`${id}.transform.${part.type}`, part.prop as Prop<ClipValue>, ctx, `${what}'s ${part.type}`);
    if (track) tracks.push(track);
  }
  flush();
  return {
    inner: ctm,
    collapsed,
    wrap: (children) => groups.reduceRight<SvgNode[]>((inside, g) => [{ kind: 'group', ...g, children: inside }], children),
  };
}
