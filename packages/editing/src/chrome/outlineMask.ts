/**
 * The mask behind `outline.mask`: what paints in front of an outlined node
 * covers its outline, as it covers the node.
 *
 * The overlay paints after the whole scene, so the outline is clipped to the
 * world outside every later node's ink. The clip is one evenodd path, a frame
 * around everything with the union of those regions inside it, because nested
 * clips intersect and the renderer allows seven.
 */
import {
  asPolygonPath, boundsOfPath, growRect, joinPaths, rectPath, rectsEqual, rectsOverlap, unionRects,
  type Path, type Rect, type Scale2,
} from '@weasel-js/geom';
import { multiPolygonToPath, pathToMultiPolygon, pathUnion } from '@weasel-js/geom/booleans';
import type { DrawCommand } from '@weasel-js/renderer';
import { isNodeHidden, sceneLayerPaintedFrom, sceneLayerRankFrom, type DrawnBoundsScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { OutlineReach } from './outlineReach';
import { banded, growRectBy, inkAreaOf, inkReachOf } from './inkReach';
import { createPoseWatch } from './poseWatch';
import { edgeOfReach, type EdgeCache, type ShapeOutlineReads } from './shapeOutline';

/** A shapes scene a mask can read: paint order and a version to key on. */
export type MaskScene = DrawnBoundsScene & Required<Pick<DrawnBoundsScene, 'renderOrderNodes' | 'getVersion'>>;

/** What one frame's masks read beyond the outline's own reads. */
export interface MaskReads extends ShapeOutlineReads {
  scene: MaskScene;
  /** Whether the view paints scene layer `id`. Default: every layer. */
  paints?: (layer: string) => boolean;
  /** Where layer `id` comes in the view's own paint order. Default: the scene's order. */
  rank?: (layer: string) => number | undefined;
}

/** `scene` as a {@link MaskScene}, or a throw naming what `outline.mask` is missing. */
export function requireMaskScene(scene: DrawnBoundsScene): MaskScene {
  if (typeof scene.renderOrderNodes !== 'function' || typeof scene.getVersion !== 'function') {
    throw new Error(
      'weasel: outline.mask needs a shapes scene that answers renderOrderNodes() and getVersion(), as a Scene does.',
    );
  }
  return scene as MaskScene;
}

/**
 * The ids the view paints after `id` whose ink meets `area`, a world rect, and the
 * region each covers. `id`'s own subtree is part of it and
 * covers nothing; a group covers with its members, which come after it.
 */
export function occludersOf(
  id: string, area: Rect, reads: MaskReads, scale: Scale2, edges: EdgeCache,
): { ids: string[]; regions: Path[] } {
  const { scene } = reads;
  const order = scene.renderOrderNodes();
  const ids: string[] = [];
  const regions: Path[] = [];
  const at = order.findIndex((n) => n.id === id);
  if (at < 0) return { ids, regions };
  const own = subtreeOf(scene, id as NodeId);
  const ground = rankOf(reads, scene.get(id as NodeId));
  // In the scene's own order nothing before the node paints over it.
  for (let i = reads.rank ? 0 : at + 1; i < order.length; i++) {
    const other = order[i]!.id;
    if (i === at || own.has(other)) continue;
    const node = scene.get(other);
    const rank = rankOf(reads, node);
    if (rank === undefined || ground === undefined || rank === ground ? i < at : rank < ground) continue;
    if (!node || node.kind === 'group' || isNodeHidden(scene, other)) continue;
    if (reads.paints && !reads.paints(node.layer)) continue;
    const reach = inkReachOf(other, node, reads, scale);
    if (!reach || (!reach.filled && !banded(reach))) continue;
    // An open run's heads can reach past its box, so its region is built.
    if (!reach.open && !rectsOverlap(inkAreaOf(reach), area)) continue;
    const region = edgeOfReach(other, reach, 'drawn', reads, edges);
    if (!region || !rectsOverlap(boundsOfPath(region), area)) continue;
    ids.push(other);
    regions.push(region);
  }
  return { ids, regions };
}

const rankOf = (reads: MaskReads, node: { layer: string } | undefined): number | undefined =>
  (node ? reads.rank?.(node.layer) : undefined);

function subtreeOf(scene: DrawnBoundsScene, id: NodeId): Set<string> {
  const out = new Set<string>();
  const walk = (at: NodeId) => {
    for (const child of scene.childrenOf?.(at) ?? []) {
      if (out.has(child)) continue;
      out.add(child);
      walk(child);
    }
  };
  walk(id);
  return out;
}

/** How far a flattened region may stray from its curve, in screen pixels. */
const FLATTEN_PX = 0.25;

/**
 * A clip that keeps out of `regions`: a frame round them and `area` with their
 * union cut out. Each region is flattened to {@link FLATTEN_PX} at `scale`,
 * the view's larger one, first, which a clip cannot tell from the curve and which unites in
 * milliseconds where a curve-kept union of a few hundred ellipses takes a
 * tenth of a second.
 */
export function clipOutside(regions: readonly Path[], area: Rect, scale: number): Path | null {
  return masksOf(regions, area, scale)?.outside ?? null;
}

/** The two clips {@link clipOutside}'s union makes: `outside` it, and
 *  `inside` it, the union itself, where a hidden outline is drawn faintly. */
function masksOf(regions: readonly Path[], area: Rect, scale: number): MaskClips | null {
  if (regions.length === 0) return null;
  const flattenTolerance = FLATTEN_PX / scale;
  const union = pathUnion(...regions.map((r) => multiPolygonToPath(pathToMultiPolygon(r, { flattenTolerance }))));
  if (union.commands.length === 0) return null;
  const frame = growRect(unionRects([boundsOfPath(union), area])!, 1);
  const joined = joinPaths([asPolygonPath(rectPath(frame.x, frame.y, frame.width, frame.height)), union]);
  return { outside: { ...joined, fillRule: 'evenodd' }, inside: union };
}

/** An outlined node's clips: outside what covers it, and inside it. */
export interface MaskClips {
  readonly outside: Path;
  readonly inside: Path;
}

interface HeldMask {
  version: number;
  generation: number;
  poses: number;
  scale: Scale2;
  reach: OutlineReach;
  layers: string;
  inked: Rect;
  clip: MaskClips | null;
  occluders: readonly string[];
}

/**
 * A per-layer builder of outline masks. Each outlined id's clip is kept until
 * the scene's version or override generation moves, a node is previewed or
 * resolved somewhere new, the view's scale or painted layers change, or its
 * own edge is rebuilt; each occluder's region
 * is kept as the outliner keeps an edge.
 */
export function createOutlineMasker(): {
  /** The clip for the outline of each of `ids`, whose ink lies within the
   *  world rect at the same index in `areas`, or `null` where nothing covers
   *  it. `reach` is how far the stroke paints past its edge. */
  clips(ids: readonly string[], areas: readonly Rect[], reads: MaskReads, scale: Scale2, reach: OutlineReach): (MaskClips | null)[];
} {
  const held = new Map<string, HeldMask>();
  const regions: EdgeCache = new Map();
  const watchPoses = createPoseWatch();
  return {
    clips(ids, areas, reads, scale, reach) {
      const version = reads.scene.getVersion();
      const generation = reads.scene.overrides?.getGeneration() ?? 0;
      const poses = watchPoses(reads);
      const layers = paintedKey(reads);
      const sx = Math.abs(scale.x), sy = Math.abs(scale.y);
      const by = { x: (reach.px + 1) / sx + reach.world, y: (reach.px + 1) / sy + reach.world };
      let rebuilt = false;
      const out = ids.map((id, i) => {
        const inked = areas[i]!;
        const h = held.get(id);
        if (h && h.version === version && h.generation === generation && h.poses === poses && h.scale.x === scale.x && h.scale.y === scale.y
          && h.reach.px === reach.px && h.reach.world === reach.world && h.layers === layers && rectsEqual(h.inked, inked)) return h.clip;
        rebuilt = true;
        const area = growRectBy(inked, by);
        const found = occludersOf(id, area, reads, scale, regions);
        const clip = masksOf(found.regions, area, Math.max(sx, sy));
        held.set(id, { version, generation, poses, scale, reach, layers, inked, clip, occluders: found.ids });
        return clip;
      });
      if (rebuilt || held.size > ids.length) prune(held, regions, ids);
      return out;
    },
  };
}

function paintedKey(reads: MaskReads): string {
  if (!reads.paints) return '';
  return (reads.scene.layers ?? []).map((l) => (reads.paints!(l.id) ? reads.rank?.(l.id) ?? '+' : '-')).join();
}

function prune(held: Map<string, HeldMask>, regions: EdgeCache, ids: readonly string[]): void {
  const live = new Set(ids);
  for (const id of held.keys()) if (!live.has(id)) held.delete(id);
  const used = new Set<string>();
  for (const h of held.values()) for (const o of h.occluders) used.add(o);
  for (const id of regions.keys()) if (!used.has(id)) regions.delete(id);
}

/** Which scene layers the view drawing `data` paints, and in what order, as {@link MaskReads} takes them. */
export function viewPaints(data: unknown, scene: DrawnBoundsScene): Pick<MaskReads, 'paints' | 'rank'> {
  if (!scene.layers) return {};
  const paints = sceneLayerPaintedFrom(data, scene.layers.map((l) => ({ id: l.id, visible: true })));
  const asked = sceneLayerRankFrom(data);
  if (!asked) return { paints };
  // Asked once a layer rather than once a node, and dropped where it is the scene's own order.
  const ranks = new Map(scene.layers.map((l) => [l.id as string, asked(l.id)]));
  const inView = [...ranks.values()].filter((r) => r !== undefined);
  if (inView.every((r, i) => i === 0 || r >= inView[i - 1]!)) return { paints };
  return { paints, rank: (layer) => ranks.get(layer) };
}

/** What covers each of a frame's outlines, `null` for one nothing does, and
 *  how opaque the covered part is drawn, 0 for not at all. */
export interface OutlineMask {
  readonly clips: readonly (MaskClips | null)[];
  readonly hidden: number;
}

/** Outline commands for `count` outlines, `draw` making those of the indices
 *  it is given under a clip: those nothing covers together, and each covered
 *  one under its outside clip, then again, faintly, under its inside one. */
export function maskedOutlineCommands(
  count: number,
  draw: (which: readonly number[], clip?: Path) => DrawCommand[],
  { clips, hidden }: OutlineMask = { clips: [], hidden: 0 },
): DrawCommand[] {
  const open: number[] = [];
  for (let i = 0; i < count; i++) if (clips[i] == null) open.push(i);
  const out = draw(open);
  for (let i = 0; i < count; i++) {
    const clip = clips[i];
    if (!clip) continue;
    out.push(...draw([i], clip.outside));
    if (hidden > 0) out.push({ kind: 'group', alpha: Math.min(1, hidden), children: draw([i], clip.inside) });
  }
  return out;
}

/** How opaque `mask` draws the outline where something covers it: 0 for
 *  `true`, else its `hidden`. */
export const hiddenAlphaOf = (mask: boolean | { hidden?: number } | undefined): number =>
  typeof mask === 'object' && mask !== null ? Math.max(0, Math.min(1, mask.hidden ?? 0)) : 0;
