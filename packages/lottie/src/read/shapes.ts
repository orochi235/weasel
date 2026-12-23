/**
 * A shape layer's items as SVG nodes. As lottie-web reads a group, from its last item to its first,
 * a paint item paints every shape listed above it in its group and in the groups above it there,
 * and a trim cuts them. Each paint becomes one leaf per group holding shapes it paints, its outline
 * those shapes' path data joined into one path, drawn beneath that group's own paints.
 */
import type { ClipTrack } from '@weasel-js/animator';
import { lerp, type Affine } from '@weasel-js/geom';
import type { SvgNode, SvgPathNode } from '@weasel-js/svg';
import { lerpPathData, pathPartsOf, sameCommands, shapePath } from '@weasel-js/svg/internal';
import { getOwn, setOwn } from '@weasel-js/registry';
import { mintId, type ReadCtx } from './context';
import { outlineOf, type Outline } from './geometry';
import { flattened, laneOf } from './flatten';
import { heldFromStart, mapProp, readScalar, trackOf, type Prop } from './keys';
import type { RawGroup, RawGroupTransform, RawShape, RawTrim } from './json';
import { readStyle, type Style } from './styles';
import { chainOf } from './transform';
import { checkKeys, SHAPE_KEYS } from './vocabulary';

/** A trim item: its edges and offset, in percent and degrees, and whether it lays several shapes end to end (`m: 2`) or cuts each. */
interface Trim { s: Prop<number>; e: Prop<number>; o: Prop<number>; together: boolean }

/** A shape a paint reaches, and the trims cutting it, outermost first. */
interface Reached { outline: Outline; trims: readonly Trim[] }

const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];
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

function readTrim(item: RawTrim, ctx: ReadCtx, what: string): Trim {
  return {
    s: readScalar(item.s, 0, ctx, `${what}'s start`),
    e: readScalar(item.e, 100, ctx, `${what}'s end`),
    o: readScalar(item.o, 0, ctx, `${what}'s offset`),
    together: item.m === 2,
  };
}

/** Outlines `reached` joined into one path's data, keyed as `flattened` keys them. */
function joined(reached: readonly Reached[], ctx: ReadCtx, what: string): Outline {
  const rest = reached.map((r) => r.outline.rest).join(' ');
  if (reached.every((r) => !r.outline.keys)) return { rest };
  const lanes = reached.map(({ outline }) => laneOf<string>({ rest: outline.rest, keys: outline.keys?.map((k) => ({ ...k, ease: [k.ease] })) }, lerpPathData));
  // One that morphs and one that jumps halfway do not move as one path.
  const alike = (from: string[], to: string[]) => new Set(from.flatMap((d, k) => (d === to[k] ? [] : [sameCommands(pathPartsOf(d), pathPartsOf(to[k]))]))).size <= 1;
  const { rows, sampled } = flattened(lanes, ctx.fr, alike);
  if (sampled) ctx.warn(`${what} joins shapes that move as no one easing does; it is keyed at every frame there, straight between frames`);
  return { rest, keys: rows.map(({ t, values, ease }) => ({ t, value: values.join(' '), ease })) };
}

/**
 * Trim edges `s` and `e` as the lesser and the greater at every time, as lottie-web draws from one to
 * the other. Edges that cross are keyed as `flattened` keys them and at each crossing, with a warning.
 */
function ordered(s: Prop<number>, e: Prop<number>, ctx: ReadCtx, what: string): [Prop<number>, Prop<number>] {
  if (!s.keys && !e.keys) return s.rest <= e.rest ? [s, e] : [e, s];
  const gap = ([a, b]: number[]): number => b - a;
  // Edges on one curve cross where the curve says, so only a straight span has its crossing keyed.
  const { rows } = flattened([laneOf(s), laneOf(e)], ctx.fr, (from, to, ease) => ease === undefined || gap(from) * gap(to) >= 0);
  if (rows.every((r) => gap(r.values) >= 0)) return [s, e];
  if (rows.every((r) => gap(r.values) <= 0)) return [e, s];
  ctx.warn(`${what}'s trim edges cross as they move; the import keys them at each key and crossing, and at every frame where they ease apart`);
  const all = rows.flatMap((row, n) => {
    const before = rows[n - 1] as (typeof rows)[number] | undefined;
    if (!before || row.ease !== undefined || gap(before.values) * gap(row.values) >= 0) return [row];
    const u = gap(before.values) / (gap(before.values) - gap(row.values));
    const met = lerp(before.values[0], row.values[0], u);
    return [{ t: lerp(before.t, row.t, u), values: [met, met], ease: undefined }, row];
  });
  const edge = (pick: (x: number, y: number) => number): Prop<number> => {
    const keys = all.map(({ t, values: [a, b], ease }) => ({ t, value: pick(a, b), ease: [ease] }));
    return { rest: keys[0].value, keys };
  };
  return [edge(Math.min), edge(Math.max)];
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
  const [s, e] = ordered(edge(trim.s), edge(trim.e), ctx, what);
  const values = (p: Prop<number>): number[] => [p.rest, ...(p.keys ?? []).map((k) => k.value)];
  if (Math.max(...values(e)) > 1 || Math.min(...values(s)) < 0) {
    ctx.warn(`${what}'s trim wraps past the end of its path, which the import does not carry; it is cut off there`);
  }
  for (const [name, p] of [['start', s], ['end', e]] as const) {
    const track = trackOf(`${id}.trim.${name}`, p, ctx, `${what}'s trim ${name}`);
    if (track) tracks.push(track);
  }
  return { start: s.rest, end: e.rest };
}

/** The leaf `style` draws over the shapes it reaches in one group, or null where they draw nothing. */
function leafOf(style: Style, reached: readonly Reached[], gid: string, ctm: Affine, walk: Walk, what: string): SvgPathNode | null {
  const { ctx, tracks } = walk;
  const outline = joined(reached, ctx, what);
  // One that starts with nothing to draw is laid down as it is first drawn, and its track's first key shows the nothing.
  const lowered = (d: string) => shapePath('path', { d }, IDENTITY, () => {});
  const drawn = [outline.rest, ...(outline.keys ?? []).map((k) => k.value)].find((d) => lowered(d) !== null);
  if (drawn === undefined) return null;
  let path = lowered(drawn)!;
  if (style.evenOdd && path.kind === 'polygon') path = { ...path, fillRule: 'evenodd' };
  const first = !walk.placed.has(style);
  walk.placed.add(style);
  const id = first ? style.id : mintId(ctx, `${style.id}@${gid}`);
  if (!first && style.widthMoves) ctx.warn(`${what}'s width moves on the first group it strokes only`);
  if (outline.keys) {
    const keyed: Prop<string> = { rest: outline.rest, keys: outline.keys.map((k) => ({ t: k.t, value: k.value, ease: [k.ease] })) };
    const track = trackOf(`${id}.d`, keyed, ctx, what, 'svg-path')!;
    tracks.push(drawn === outline.rest ? track : heldFromStart(track, ctx));
  }
  if (outline.keys || (first && style.widthMoves)) setOwn(ctx.shapes, id, { tag: 'path', geometry: outline.keys ? { d: drawn } : {}, matrix: ctm });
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
function groupOf(item: RawGroup, gid: string, ctm: Affine, styles: readonly Style[], trims: readonly Trim[], walk: Walk): SvgNode | null {
  const { ctx, tracks } = walk;
  const tr = (item.it ?? []).find((i): i is RawGroupTransform => i.ty === 'tr');
  const what = `group "${item.nm ?? gid}"`;
  const chain = chainOf(tr, gid, ctm, ctx, tracks, what);
  if (chain.collapsed) return null;
  const children = itemsOf(item.it ?? [], gid, chain.inner, styles, trims, walk);
  if (children.length === 0) return null;
  const o = mapProp(readScalar(tr?.o, 100, ctx, `${what}'s opacity`), (v) => v / 100);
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
  const body = items.filter((i): i is Exclude<RawShape, RawGroupTransform> => i.ty !== 'tr' && i.hd !== true);
  const styles = [...inherited];
  const reached = new Map<Style, Reached[]>(styles.map((s) => [s, []]));
  const trims = [...outerTrims];
  const order: (Style | SvgNode)[] = [];
  for (let n = body.length - 1; n >= 0; n--) {
    const item = body[n];
    const label = `${gid}/${item.nm ?? `${item.ty}${n}`}`;
    const what = `"${item.nm ?? item.ty}" in ${gid}`;
    const keys = getOwn(SHAPE_KEYS, item.ty);
    if (keys) checkKeys(keys, item, what, ctx);
    switch (item.ty) {
      case 'sh': case 'rc': case 'el': case 'sr': {
        const outline = outlineOf(item, ctx, what);
        if (outline) for (const s of styles) reached.get(s)!.push({ outline, trims: [...trims] });
        break;
      }
      case 'tm':
        trims.push(readTrim(item, ctx, what));
        break;
      case 'gr': {
        const node = groupOf(item, mintId(ctx, label), ctm, styles, trims, walk);
        if (node) order.push(node);
        break;
      }
      case 'fl': case 'st': case 'gf': case 'gs': {
        const style = readStyle(item, mintId(ctx, label), ctx, walk.tracks, what);
        styles.push(style);
        reached.set(style, []);
        order.push(style);
        break;
      }
      default:
        ctx.warn(`${what} ${getOwn(MODIFIERS, item.ty) ?? `is a "${(item as RawShape).ty}" item`}, which the import does not carry; it is skipped`);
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
