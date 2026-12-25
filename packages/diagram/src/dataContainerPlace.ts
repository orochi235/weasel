/**
 * Where `diagramScene`'s regions and the nodes inside boxed regions land once
 * layout has run, and the specs the regions are drawn with.
 */
import type { Vec2 } from '@weasel-js/core/math';
import { maxOf, minOf, rectsOverlap, type Rect } from '@weasel-js/geom';
import type { ClusterInset } from './cluster';
import { containerShape } from './containers/layouts';
import { stackedLanes } from './containers/laneStack';
import { regionSpecs } from './containers/regionSpecs';
import { bodyBox } from './containers/trait';
import { EMPTY_CONTAINER, fittedInset, poolBoxFor, type ContainerLayout, type DataRegion, type DataRegions } from './dataContainers';
import type { DiagramSpec } from './dataTypes';
import { ownNodeStyle } from './dataColors';
import { dataRegionStyle } from './dataStyles';
import { grownBy } from './footprint';
import type { DiagramTheme } from './theme/types';
import type { DiagramNode } from './types';

/** A data node as placement reads it: where it asked to start, its size, and how far past its box it reaches. */
export interface PlacedNodeSize {
  at?: Vec2;
  width: number;
  height: number;
  margin?: ClusterInset;
}

/** Where each item lands, by its footprint: in rows across `body`, in order, wrapping at its width, each clear of
 *  `occupied`, the footprints of what already sits there. Answers each footprint's top-left. */
function seedRows(body: Rect, items: readonly { width: number; height: number }[], pad: number, occupied: readonly Rect[]): Vec2[] {
  const left = body.x + pad;
  let x = left;
  let y = body.y + pad;
  let bottom = y;
  return items.map(({ width, height }) => {
    for (;;) {
      if (x > left && x + width > body.x + body.width - pad) {
        x = left;
        y = bottom + pad;
        bottom = y;
      }
      const at = { x, y, width, height };
      const hit = occupied.find((o) => rectsOverlap(o, at));
      if (hit === undefined) break;
      x = hit.x + hit.width + pad;
      bottom = Math.max(bottom, hit.y + hit.height);
    }
    const at = { x, y };
    x += width + pad;
    bottom = Math.max(bottom, y + height);
    return at;
  });
}

/** Something seeded as one: a node's footprint, or a fitted container with all it holds. `place` puts its footprint's
 *  top-left at a point; `rank` is its first id's place in the data, which seeding follows. */
interface Seedable {
  width: number;
  height: number;
  rank: number;
  place(at: Vec2): void;
}

const unionOf = (rs: readonly Rect[]): Rect => {
  const x = minOf(rs, (b) => b.x), y = minOf(rs, (b) => b.y);
  return { x, y, width: maxOf(rs, (b) => b.x + b.width) - x, height: maxOf(rs, (b) => b.y + b.height) - y };
};

const insetBy = (r: Rect, i: ClusterInset): Rect =>
  ({ x: r.x - i.left, y: r.y - i.top, width: r.width + i.left + i.right, height: r.height + i.top + i.bottom });

/** Each boxed region's box, where layout put it or its own `box` moved with its root, and a pool's lanes stacked in
 *  it. A container with neither is left out, to be seeded at the empty size. */
function boxedRegions(
  regions: readonly DataRegion[], byId: ReadonlyMap<string, DataRegion>, placed: ReadonlyMap<string, Rect>, delta: (id: string) => Vec2,
): Map<string, Rect> {
  const out = new Map<string, Rect>();
  for (const r of regions) {
    if (r.fitted || r.role === 'lane') continue;
    const d = delta(r.id);
    const box = placed.get(r.id) ?? (r.box !== undefined ? { ...r.box, x: r.box.x + d.x, y: r.box.y + d.y } : null);
    if (box === null) continue;
    if (r.role !== 'pool') {
      out.set(r.id, box);
      continue;
    }
    const lanes = r.direct.map((id) => byId.get(id)!);
    const pool = poolBoxFor(r, lanes, box);
    out.set(r.id, pool.box);
    const stacked = stackedLanes(r.axis, pool.box, containerShape('pool', r.axis).header, lanes.map((l, i) => ({ id: l.id, size: pool.sizes[i]! })));
    for (const [id, pose] of stacked) out.set(id, pose);
  }
  return out;
}

/**
 * Every region's box, and where each node inside a boxed region sits. A node
 * with an `at` moves by as much as layout moved its outermost boxed region.
 * The rest are seeded in their nearest boxed region's body, clear of what sits
 * there, by footprint, innermost first: a node by its box grown by its margin,
 * and a fitted container as one item the size of its fitted box, its members
 * seeded inside it first and carried along. A fitted container already holding
 * something placed stays where that puts it, its other members seeded clear of
 * that, and its whole box counts as occupied for its siblings. A fitted
 * container's box is the union of what it holds, grown by its inset. `placed`
 * is where layout put everything it saw.
 */
export function placeContainers(
  { regions }: DataRegions,
  layout: ContainerLayout,
  placed: ReadonlyMap<string, Rect>,
  sizes: ReadonlyMap<string, PlacedNodeSize>,
  pad: number,
): Map<string, Rect> {
  const byId = new Map(regions.map((r) => [r.id, r]));
  const start = new Map(layout.nodes.map((n) => [n.id, n.bounds]));
  const delta = (id: string): Vec2 => {
    const root = layout.endOf(id);
    const from = start.get(root);
    const to = placed.get(root);
    return from === undefined || to === undefined ? { x: 0, y: 0 } : { x: to.x - from.x, y: to.y - from.y };
  };
  const out = boxedRegions(regions, byId, placed, delta);
  const seated = new Map(sizes);
  for (const r of regions) if (!r.fitted && r.role !== 'lane' && !out.has(r.id)) seated.set(r.id, EMPTY_CONTAINER);
  for (const [id, size] of seated) {
    if (!layout.hidden.has(id) || size.at === undefined || out.has(id)) continue;
    const d = delta(id);
    out.set(id, { x: size.at.x + d.x, y: size.at.y + d.y, width: size.width, height: size.height });
  }
  const footprint = (id: string): Rect | undefined => {
    if (byId.has(id)) return out.get(id);
    const at = out.get(id) ?? placed.get(id);
    return at === undefined ? undefined : grownBy(at, sizes.get(id)?.margin);
  };
  const order = new Map([...seated.keys()].map((id, i) => [id, i]));
  const inset = fittedInset(pad);

  /** What `holder` holds directly that is already placed, as footprints, and what is left to seed. */
  const contentsOf = (holder: DataRegion, wrap: number): { fixed: Rect[]; free: Seedable[] } => {
    const fixed: Rect[] = [];
    const free: Seedable[] = [];
    for (const id of holder.direct) {
      const r = byId.get(id);
      if (r?.role === 'lane') continue;
      if (r?.fitted === true) {
        const block = fittedBlock(r, wrap - 2 * pad - inset.left - inset.right);
        if (block === null) continue;
        if ('box' in block) fixed.push(block.box);
        else free.push(block);
        continue;
      }
      const at = out.has(id) ? footprint(id) : undefined;
      if (at !== undefined) {
        fixed.push(at);
        continue;
      }
      const size = seated.get(id);
      if (size === undefined || !layout.hidden.has(id)) continue;
      const m = byId.has(id) ? undefined : size.margin;
      const [left, top] = [m?.left ?? 0, m?.top ?? 0];
      free.push({
        width: size.width + left + (m?.right ?? 0),
        height: size.height + top + (m?.bottom ?? 0),
        rank: order.get(id) ?? Infinity,
        place: (p) => out.set(id, { x: p.x + left, y: p.y + top, width: size.width, height: size.height }),
      });
    }
    free.sort((a, b) => a.rank - b.rank);
    return { fixed, free };
  };

  /** A hidden fitted container seeded innermost first: its box, where something it holds is placed already, else one
   *  item the size of its fitted box that carries its members along. `null` where it holds nothing to place. */
  function fittedBlock(r: DataRegion, wrap: number): { box: Rect } | Seedable | null {
    const { fixed, free } = contentsOf(r, wrap);
    if (fixed.length > 0) {
      const there = unionOf(fixed);
      const body = { x: there.x - pad, y: there.y - pad, width: Math.max(there.width + 2 * pad, wrap), height: Infinity };
      const at = seedRows(body, free, pad, fixed);
      free.forEach((item, i) => item.place(at[i]!));
      return { box: insetBy(unionOf([...fixed, ...free.map((item, i) => ({ ...at[i]!, width: item.width, height: item.height }))]), inset) };
    }
    if (free.length === 0) return null;
    const local = seedRows({ x: 0, y: 0, width: wrap, height: Infinity }, free, pad, []);
    const box = insetBy(unionOf(free.map((item, i) => ({ ...local[i]!, width: item.width, height: item.height }))), inset);
    return {
      width: box.width,
      height: box.height,
      rank: Math.min(...free.map((item) => item.rank)),
      place: (p) => free.forEach((item, i) => item.place({ x: p.x - box.x + local[i]!.x, y: p.y - box.y + local[i]!.y })),
    };
  }

  for (const seat of regions) {
    if (seat.fitted || seat.role === 'pool') continue;
    const box = out.get(seat.id);
    if (box === undefined) continue;
    const body = bodyBox(box, containerShape(seat.role, seat.axis).header);
    const { fixed, free } = contentsOf(seat, body.width);
    const at = seedRows(body, free, pad, fixed);
    free.forEach((item, i) => item.place(at[i]!));
  }
  for (const r of [...regions].reverse()) {
    if (!r.fitted) continue;
    const rs = r.direct.map(footprint).filter((b): b is Rect => b !== undefined);
    if (rs.length > 0) out.set(r.id, insetBy(unionOf(rs), inset));
  }
  return out;
}

/** The size `r` was built at: a lane's along its pool's stack, its size across being the pool's. */
const builtSize = (r: DataRegion, { width, height }: Rect) => (r.role !== 'lane' ? { width, height } : r.axis === 'y' ? { height } : { width });

/** Each region's specs and its title's, outer regions first, as `createScene` needs parents before what they hold.
 *  Titles are set in `fontFamily`, the diagram's face, and a fitted container keeps `pad` round its members. */
export function containerSpecs(
  { regions }: DataRegions,
  boxes: ReadonlyMap<string, Rect>,
  theme: DiagramTheme | undefined,
  look: { fontFamily: string; pad: number },
): DiagramSpec[] {
  const { fontFamily, pad } = look;
  return regions.flatMap((r) => {
    const box = boxes.get(r.id);
    if (box === undefined) return [];
    const specs = regionSpecs(r.role, r.axis, { ...box }, r.label ?? null, {
      id: r.id, layer: 'main', parent: r.parent ?? null, style: dataRegionStyle(r, theme, r.index), fitted: r.fitted, fontFamily,
      ...(r.fitted ? { inset: fittedInset(pad) } : {}),
      ...(r.reorder !== undefined ? { reorder: r.reorder } : {}),
    });
    const [region, ...rest] = specs;
    const trait = region!.data.diagram as DiagramNode;
    const marks = {
      ...(r.pinned ? { pinned: true } : {}), ...(r.style !== undefined ? { style: r.style } : {}), ...ownNodeStyle(r.colors),
      ...(r.unsized && !r.fitted ? { container: { ...trait.container, laidOut: builtSize(r, box) } } : {}),
    };
    if (Object.keys(marks).length === 0) return specs as DiagramSpec[];
    return [{ ...region!, data: { ...region!.data, diagram: { ...trait, ...marks } as never } }, ...rest] as DiagramSpec[];
  });
}
