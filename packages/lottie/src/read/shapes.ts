/**
 * A shape layer's items as SVG nodes. As lottie-web reads a group, from its last item to its first,
 * a paint item paints every shape listed above it in its group and in the groups above it there,
 * and a trim cuts them. Each paint becomes one leaf per group holding shapes it paints, its outline
 * those shapes' path data joined into one path, drawn beneath that group's own paints.
 */
import type { ClipTrack } from '@weasel-js/animator';
import { identity, type Affine } from '@weasel-js/geom';
import type { SvgNode, SvgPathNode } from '@weasel-js/svg';
import { lerpPathData, pathPartsOf, sameCommands, shapePath } from '@weasel-js/svg/internal';
import { getOwn, setOwn } from '@weasel-js/registry';
import { mintId, type ReadCtx } from './context';
import { outlineOf, type Outline } from './geometry';
import { flattened, laneOf } from './flatten';
import { heldFromStart, mapProp, readScalar, trackOf, type Prop } from './keys';
import type { RawGroup, RawGroupTransform, RawShape } from './json';
import { drawnIn, readStyle, type Frame, type Style } from './styles';
import { chainOf } from './transform';
import { bodyOf, readTrim, trimEdges, type Trim } from './trim';
import { checkKeys, SHAPE_KEYS } from './vocabulary';

/** A shape a paint reaches, where it is among the layer's items, and the trims cutting it, outermost first. */
interface Reached { at: string; outline: Outline; trims: readonly Trim[] }

/** A group being read: its id, where it is among the layer's items, and what its shapes are drawn under. */
interface Place { gid: string; at: string; frame: Frame }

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

/** The trim a stroke leaf takes at rest, its edges as fractions, with tracks for those that move; undefined for none or for one that cuts nothing. */
function trimFor(trims: readonly Trim[], id: string, drawn: readonly string[], { ctx, tracks }: Walk, what: string): { start: number; end: number } | undefined {
  const edges = trimEdges(trims, drawn, ctx, what);
  if (!edges) return undefined;
  const [start, end] = edges;
  for (const [name, p] of [['start', start], ['end', end]] as const) {
    const track = trackOf(`${id}.trim.${name}`, p, ctx, `${what}'s trim ${name}`);
    if (track) tracks.push(track);
  }
  return start.rest !== 0 || end.rest !== 1 ? { start: start.rest, end: end.rest } : undefined;
}

/** The leaf `style` draws over the shapes it reaches in one group, or null where they draw nothing. */
function leafOf(style: Style, reached: readonly Reached[], { gid, frame }: Place, walk: Walk, what: string): SvgPathNode | null {
  const { ctx, tracks } = walk;
  const { trims } = reached[0];
  // A trim that lays its shapes end to end starts on the first listed, which the walk reaches last.
  const laid = trims[trims.length - 1]?.laid ? [...reached].reverse() : reached;
  const outline = joined(laid, ctx, what);
  // One that starts with nothing to draw is laid down as it is first drawn, and its track's first key shows the nothing.
  const lowered = (d: string) => shapePath('path', { d }, identity(), () => {});
  const drawn = [outline.rest, ...(outline.keys ?? []).map((k) => k.value)].find((d) => lowered(d) !== null);
  if (drawn === undefined) return null;
  let path = lowered(drawn)!;
  if (style.evenOdd && path.kind === 'polygon') path = { ...path, fillRule: 'evenodd' };
  const first = !walk.placed.has(style);
  walk.placed.add(style);
  const id = first ? style.id : mintId(ctx, `${style.id}@${gid}`);
  if (outline.keys) {
    const keyed: Prop<string> = { rest: outline.rest, keys: outline.keys.map((k) => ({ t: k.t, value: k.value, ease: [k.ease] })) };
    const track = trackOf(`${id}.d`, keyed, ctx, what, 'svg-path')!;
    tracks.push(drawn === outline.rest ? track : heldFromStart(track, ctx));
    setOwn(ctx.shapes, id, { tag: 'path', geometry: { d: drawn }, matrix: frame.ctm });
  }
  const sameTrims = reached.every((r) => r.trims.length === trims.length && r.trims.every((t, k) => t === trims[k]));
  if (!sameTrims) ctx.warn(`${what} paints shapes cut by different trims; each is cut as the first is`);
  if (style.kind === 'fill' && trims.length > 0) ctx.warn(`${what} fills a trimmed shape, which the import does not cut; it is filled whole`);
  const trim = style.kind === 'stroke' ? trimFor(trims, id, laid.map((r) => r.at), walk, what) : undefined;
  const { paint, stroke, animatedFrom } = drawnIn(style, frame, ctx, what);
  return {
    kind: 'path', id, path,
    fill: style.kind === 'fill' ? paint : { kind: 'none' },
    ...(stroke ? { stroke: { ...stroke, ...(trim ? { trim } : {}) } } : {}),
    ...(animatedFrom ? { animatedFrom } : {}),
  };
}

/** Group item `item` as a group node with its transform's groups inside, or null where it draws nothing. */
function groupOf(item: RawGroup, { gid, at, frame }: Place, styles: readonly Style[], trims: readonly Trim[], walk: Walk): SvgNode | null {
  const { ctx, tracks } = walk;
  const tr = (item.it ?? []).find((i): i is RawGroupTransform => i.ty === 'tr');
  const what = `group "${item.nm ?? gid}"`;
  const chain = chainOf(tr, gid, frame.ctm, ctx, tracks, what);
  if (chain.collapsed) return null;
  const inside: Frame = { ctm: chain.inner, moves: frame.moves + chain.moves, scales: frame.scales + chain.scales };
  const children = itemsOf(item.it ?? [], { gid, at, frame: inside }, styles, trims, walk);
  if (children.length === 0) return null;
  const o = mapProp(readScalar(tr?.o, 100, ctx, `${what}'s opacity`), (v) => v / 100);
  const fade = trackOf(`${gid}.opacity`, o, ctx, `${what}'s opacity`);
  if (fade) tracks.push(fade);
  return { kind: 'group', id: gid, ...(o.rest !== 1 || fade ? { opacity: o.rest } : {}), children: chain.wrap(children) };
}

/**
 * The nodes of shape items `items` in the group at `place`, bottom first. `inherited`
 * are the paints of enclosing groups that reach these shapes, and `outerTrims` the trims that cut them.
 */
export function itemsOf(
  items: readonly RawShape[], place: Place, inherited: readonly Style[], outerTrims: readonly Trim[], walk: Walk,
): SvgNode[] {
  const { ctx } = walk;
  const { gid, frame } = place;
  const body = bodyOf(items);
  const styles = [...inherited];
  const reached = new Map<Style, Reached[]>(styles.map((s) => [s, []]));
  const trims = [...outerTrims];
  const order: (Style | SvgNode)[] = [];
  for (let n = body.length - 1; n >= 0; n--) {
    const item = body[n];
    const label = `${gid}/${item.nm ?? `${item.ty}${n}`}`;
    const what = `"${item.nm ?? item.ty}" in ${gid}`;
    const at = `${place.at}/${n}`;
    const keys = getOwn(SHAPE_KEYS, item.ty);
    if (keys) checkKeys(keys, item, what, ctx);
    switch (item.ty) {
      case 'sh': case 'rc': case 'el': case 'sr': {
        const outline = outlineOf(item, ctx, what);
        if (outline) for (const s of styles) reached.get(s)!.push({ at, outline, trims: [...trims] });
        break;
      }
      case 'tm':
        trims.push(readTrim(item, body.slice(0, n), place.at, ctx, what));
        break;
      case 'gr': {
        const node = groupOf(item, { gid: mintId(ctx, label), at, frame }, styles, trims, walk);
        if (node) order.push(node);
        break;
      }
      case 'fl': case 'st': case 'gf': case 'gs': {
        const style = readStyle(item, mintId(ctx, label), frame, ctx, walk.tracks, what);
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
    const leaf = shapes.length ? leafOf(style, shapes, place, walk, `"${style.id}"`) : null;
    if (leaf) out.push(leaf);
  }
  return out;
}

/** A shape layer's items as nodes drawn under `ctm`, their tracks pushed to `tracks`. */
export function shapeLayerNodes(items: readonly RawShape[], id: string, ctm: Affine, ctx: ReadCtx, tracks: ClipTrack[]): SvgNode[] {
  return itemsOf(items, { gid: id, at: '', frame: { ctm, moves: 0, scales: 0 } }, [], [], { ctx, tracks, placed: new Set() });
}
