/**
 * A shape layer's items as SVG nodes. As lottie-web reads a group, from its last item to its first,
 * a paint item paints every shape listed above it in its group and in the groups above it there,
 * and a trim cuts them. Each paint becomes one leaf per group holding shapes it paints, its outline
 * the union of those shapes, drawn beneath that group's own paints.
 */
import type { ClipTrack } from '@weasel-js/animator';
import { sampleTrack, type SampledTrack } from '@weasel-js/animator';
import type { Affine } from '@weasel-js/geom';
import type { SvgNode, SvgPathNode } from '@weasel-js/svg';
import { lerpPathData, shapePath } from '@weasel-js/svg/internal';
import { deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import { mintId, type ReadCtx } from './context';
import { outlineOf, type Outline } from './geometry';
import { mapProp, readScalar, trackOf, type Prop } from './keys';
import type { RawProp, RawShape, RawTransform } from './json';
import { readStyle, type Style } from './styles';
import { chainOf } from './transform';

/** A trim item: its edges and offset, in percent and degrees, and how it cuts several shapes. */
interface Trim { s: Prop<number>; e: Prop<number>; o: Prop<number>; together: boolean }

/** A shape a paint reaches, and the trims cutting it, outermost first. */
interface Reached { outline: Outline; trims: readonly Trim[] }

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];
const SHAPES = new Set(['sh', 'rc', 'el', 'sr']);
const MODIFIERS: Record<string, string> = {
  mm: 'merges paths', rd: 'rounds corners', rp: 'repeats', pb: 'puckers and bloats', tw: 'twists', zz: 'zig-zags', op: 'offsets paths', ms: 'merges', of: 'offsets',
};

const isStyle = (e: Style | SvgNode): e is Style => e.kind === 'fill' || e.kind === 'stroke';

/** What a walk of one shape layer shares. */
interface Walk {
  readonly ctx: ReadCtx;
  readonly tracks: ClipTrack[];
  /** The styles that have drawn their first leaf, which carries the style's id. */
  readonly placed: Set<Style>;
}

function readTrim(item: RawShape, ctx: ReadCtx, what: string): Trim {
  return {
    s: readScalar(item.s as RawProp, 0, ctx, `${what}'s start`),
    e: readScalar(item.e as RawProp, 100, ctx, `${what}'s end`),
    o: readScalar(item.o as RawProp, 0, ctx, `${what}'s offset`),
    together: item.m !== 1,
  };
}

/** Outlines `reached` joined into one path's data, keyed where any of them moves. */
function joined(reached: readonly Reached[], ctx: ReadCtx, what: string): Outline {
  const rest = reached.map((r) => r.outline.rest).join(' ');
  const moving = reached.filter((r) => r.outline.keys);
  if (moving.length === 0) return { rest };
  const timing = (o: Outline) => o.keys!.map((k) => [k.t, k.ease]);
  const together = moving.every((r) => deepEqual(timing(r.outline), timing(moving[0].outline)));
  if (!together) ctx.warn(`${what} joins shapes that move on keys of their own; its outline is keyed wherever any of them is, straight between`);
  const times = [...new Set(moving.flatMap((r) => r.outline.keys!.map((k) => k.t)))].sort((a, b) => a - b);
  const at = (o: Outline, t: number): string => {
    if (!o.keys) return o.rest;
    const track: SampledTrack<string> = { kind: 'sampled', keys: o.keys.map((k) => ({ t: k.t, value: k.value, ...(k.ease !== undefined ? { easing: k.ease } : {}) })), interpolate: lerpPathData };
    return sampleTrack(track, t) as string;
  };
  return {
    rest,
    keys: times.map((t, n) => ({ t, value: reached.map((r) => at(r.outline, t)).join(' '), ease: together ? moving[0].outline.keys![n].ease : undefined })),
  };
}

/** The trim edges a stroke leaf takes, as fractions, with tracks for those that move; null for no trim. */
function trimFor(trims: readonly Trim[], id: string, count: number, walk: Walk, what: string): { start: number; end: number } | null {
  if (trims.length === 0) return null;
  const { ctx, tracks } = walk;
  if (trims.length > 1) ctx.warn(`${what} is cut by ${trims.length} trims, which the import does not stack; the innermost cuts it`);
  const trim = trims[trims.length - 1];
  if (!trim.together && count > 1) ctx.warn(`${what} trims each of its shapes on its own, which the import does not carry; they are trimmed as one path`);
  if (trim.o.keys) ctx.warn(`${what}'s trim offset moves, which the import does not carry; it holds its first value`);
  const shift = trim.o.rest / 360;
  const edge = (p: Prop<number>) => mapProp(p, (v) => v / 100 + shift);
  const [s, e] = [edge(trim.s), edge(trim.e)];
  if (!s.keys && !e.keys && (Math.max(s.rest, e.rest) > 1 || Math.min(s.rest, e.rest) < 0)) {
    ctx.warn(`${what}'s trim wraps past the end of its path, which the import does not carry; it is cut off there`);
  }
  for (const [name, p] of [['start', s], ['end', e]] as const) {
    const track = trackOf(`${id}.trim.${name}`, p, ctx, `${what}'s trim ${name}`);
    if (track) tracks.push(track);
  }
  // lottie-web draws from the lesser edge to the greater, whichever is which.
  return { start: Math.min(s.rest, e.rest), end: Math.max(s.rest, e.rest) };
}

/** The leaf `style` draws over the shapes it reaches in one group, or null where they draw nothing. */
function leafOf(style: Style, reached: readonly Reached[], gid: string, ctm: Affine, walk: Walk, what: string): SvgPathNode | null {
  const { ctx, tracks } = walk;
  const outline = joined(reached, ctx, what);
  let path = shapePath('path', { d: outline.rest }, IDENTITY, () => {});
  if (!path) return null;
  if (style.evenOdd && path.kind === 'polygon') path = { ...path, fillRule: 'evenodd' };
  const first = !walk.placed.has(style);
  walk.placed.add(style);
  const id = first ? style.id : mintId(ctx, `${style.id}@${gid}`);
  if (!first && style.widthMoves) ctx.warn(`${what}'s width moves on the first group it strokes only`);
  if (outline.keys) {
    const keyed: Prop<string> = { rest: outline.rest, keys: outline.keys.map((k) => ({ t: k.t, value: k.value, ease: [k.ease] })) };
    tracks.push(trackOf(`${id}.d`, keyed, ctx, what, 'svg-path')!);
  }
  if (outline.keys || (first && style.widthMoves)) setOwn(ctx.shapes, id, { tag: 'path', geometry: outline.keys ? { d: outline.rest } : {}, matrix: ctm });
  const trims = reached[0].trims;
  const sameTrims = reached.every((r) => r.trims.length === trims.length && r.trims.every((t, k) => t === trims[k]));
  if (!sameTrims) ctx.warn(`${what} paints shapes cut by different trims; each is cut as the first is`);
  if (style.kind === 'fill' && trims.length > 0) ctx.warn(`${what} fills a trimmed shape, which the import does not cut; it is filled whole`);
  const trim = style.kind === 'stroke' ? trimFor(trims, id, reached.length, walk, what) : null;
  return {
    kind: 'path', id, path,
    fill: style.kind === 'fill' ? style.paint : { kind: 'none' },
    ...(style.stroke ? { stroke: { ...style.stroke, ...(trim && (trim.start !== 0 || trim.end !== 1) ? { trim } : {}) } } : {}),
    ...(style.animatedFrom ? { animatedFrom: style.animatedFrom } : {}),
  };
}

/** Group item `item` as a group node with its transform's groups inside, or null where it draws nothing. */
function groupOf(item: RawShape, gid: string, ctm: Affine, styles: readonly Style[], trims: readonly Trim[], walk: Walk): SvgNode | null {
  const { ctx, tracks } = walk;
  const tr = (item.it ?? []).find((i) => i.ty === 'tr');
  const what = `group "${item.nm ?? gid}"`;
  const chain = chainOf(tr as RawTransform | undefined, gid, ctm, ctx, tracks, what);
  const children = itemsOf(item.it ?? [], gid, chain.inner, styles, trims, walk);
  if (children.length === 0) return null;
  const o = mapProp(readScalar(tr?.o as RawProp, 100, ctx, `${what}'s opacity`), (v) => v / 100);
  const fade = trackOf(`${gid}.opacity`, o, ctx, `${what}'s opacity`);
  if (fade) tracks.push(fade);
  return { kind: 'group', id: gid, ...(o.rest !== 1 || fade ? { opacity: o.rest } : {}), children: chain.wrap(children) };
}

/**
 * The nodes of shape items `items` in group `gid`, drawn under `ctm`, bottom first. `inherited`
 * are the paints of enclosing groups that reach these shapes, and `outerTrims` the trims that cut them.
 */
export function itemsOf(
  items: readonly RawShape[], gid: string, ctm: Affine, inherited: readonly Style[], outerTrims: readonly Trim[], walk: Walk,
): SvgNode[] {
  const { ctx } = walk;
  const body = items.filter((i) => i.ty !== 'tr' && i.hd !== true);
  const styles = [...inherited];
  const reached = new Map<Style, Reached[]>(styles.map((s) => [s, []]));
  const trims = [...outerTrims];
  const order: (Style | SvgNode)[] = [];
  for (let n = body.length - 1; n >= 0; n--) {
    const item = body[n];
    const label = `${gid}/${item.nm ?? `${item.ty}${n}`}`;
    const what = `"${item.nm ?? item.ty}" in ${gid}`;
    if (SHAPES.has(item.ty)) {
      const outline = outlineOf(item, ctx, what);
      if (outline) for (const s of styles) reached.get(s)!.push({ outline, trims: [...trims] });
    } else if (item.ty === 'tm') {
      trims.push(readTrim(item, ctx, what));
    } else if (item.ty === 'gr') {
      const node = groupOf(item, mintId(ctx, label), ctm, styles, trims, walk);
      if (node) order.push(node);
    } else {
      const style = readStyle(item, mintId(ctx, label), ctx, walk.tracks, what);
      if (style) {
        styles.push(style);
        reached.set(style, []);
        order.push(style);
      } else {
        ctx.warn(`${what} ${getOwn(MODIFIERS, item.ty) ?? `is a "${item.ty}" item`}, which the import does not carry; it is skipped`);
      }
    }
  }
  const out: SvgNode[] = [];
  for (const entry of [...inherited, ...order]) {
    if (!isStyle(entry)) {
      out.push(entry);
      continue;
    }
    const style = entry;
    const shapes = reached.get(style)!;
    const leaf = shapes.length ? leafOf(style, shapes, gid, ctm, walk, `"${style.id}"`) : null;
    if (leaf) out.push(leaf);
  }
  return out;
}

/** A shape layer's items as nodes drawn under `ctm`, their tracks pushed to `tracks`. */
export function shapeLayerNodes(items: readonly RawShape[], id: string, ctm: Affine, ctx: ReadCtx, tracks: ClipTrack[]): SvgNode[] {
  return itemsOf(items, id, ctm, [], [], { ctx, tracks, placed: new Set() });
}
