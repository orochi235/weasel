/**
 * Running a layout against a scene: `LAYOUTS`, one batch of pose writes, and
 * the action that reaches both. A layout is a pure function of the graph;
 * `applyLayout` is the only thing that touches a scene.
 */
import {
  carriedDescendants, composeWorldPose, rebaseLocalPose, sceneCarrySource, scenePoseAdapter, settleWithinRounding,
  type Scene, type AnyScene,
} from '@weasel-js/core';
import { ActionDisabledReason, type NodeId, type Action, type ActionDeps } from '@weasel-js/routing';
import { refitContainers } from './fitContainers';
import { force } from './force';
import type { Graph, GraphNodeLike, GraphSource } from './graph';
import { AUTO_LAYOUT_FRAME, frameFor, type FrameOptions, type LayoutFrame } from './layoutFrame';
import { chain } from './chain';
import { grid } from './grid';
import { layered } from './layered';
import { pageGraphsOf, planPages } from './pageGraphs';
import { radial } from './radial';
import { tree } from './tree';
import { planOf, type LayoutFn, type LayoutOptions, type LayoutResult } from './layout';
import { routeWrites, routesOf, type LayoutRoutes } from './routeWrites';
import type { DiagramNodeReader } from './trait';
import { getOwn } from '@weasel-js/registry';

/** The layouts this package ships. A consumer's own go in the same shape. */
export const LAYOUTS: Readonly<Record<string, LayoutFn>> = Object.freeze({
  layered,
  tree,
  force,
  chain,
  radial,
  grid,
});

/** The layout `algorithm` names: itself when it is one, else its key in {@link LAYOUTS}, else `layered`. */
export const layoutOf = (algorithm: string | LayoutFn): LayoutFn =>
  typeof algorithm === 'function' ? algorithm : getOwn(LAYOUTS, algorithm) ?? layered;

/** Options for {@link applyLayout}. */
export interface ApplyLayoutOptions<TPose> extends FrameOptions<TPose> {
  /** The undo entry's name. Default `'Layout'`. */
  label?: string;
  /** Edge routes to write in the same batch, from `routesOf`. */
  routes?: LayoutRoutes;
}

/**
 * Write a layout's answer to the scene, as one undoable batch.
 *
 * Returns how many nodes moved. A layout with nothing to do, nodes or routes,
 * writes nothing and pushes no history entry.
 *
 * Nodes are **translated**, never re-posed from the layout's numbers: a node's
 * pose can be a path or anything else a consumer wired, and only its own
 * frame knows how to move one.
 *
 * A participant that is a container takes what its frame holds along.
 */
export function applyLayout<TPose>(
  scene: Scene<unknown, string, TPose>,
  result: LayoutResult,
  opts: ApplyLayoutOptions<TPose> = {},
): number {
  return writeLayout(scene, result, layoutWrites(scene, result, opts), opts.label);
}

/** What a layout result would write: the poses of the nodes no lock holds, and the edge data. */
interface LayoutWrites<TPose> {
  poses: readonly (readonly [string, TPose])[];
  data: ReadonlyMap<string, unknown>;
}

function layoutWrites<TPose>(
  scene: Scene<unknown, string, TPose>,
  result: LayoutResult,
  opts: ApplyLayoutOptions<TPose>,
): LayoutWrites<TPose> {
  // layoutPoses leaves a locked node where it is, as a live run does.
  const poses = layoutPoses(scene, result, frameFor(opts));
  const data = opts.routes === undefined ? new Map<string, unknown>() : routeWrites(scene as never, opts.routes);
  return { poses: [...poses], data };
}

const writesNothing = (w: LayoutWrites<unknown>): boolean => w.poses.length === 0 && w.data.size === 0;

function writeLayout<TPose>(
  scene: Scene<unknown, string, TPose>,
  result: LayoutResult,
  writes: LayoutWrites<TPose>,
  label = 'Layout',
): number {
  if (writesNothing(writes)) return 0;
  scene.batch(label, () => {
    for (const [id, pose] of writes.poses) scene.setPose(id as never, pose);
    for (const [id, d] of writes.data) scene.update(id as never, { data: d });
  });
  // Participants, not the descendants they carried along: a caller asking how
  // much a layout did means the nodes it placed.
  const wrote = new Set(writes.poses.map(([id]) => id));
  let moved = 0;
  for (const id of result.keys()) if (wrote.has(id)) moved++;
  return moved;
}

/**
 * The poses a layout result implies, without writing any of them: each moved
 * node translated so its box starts where the layout put it, in world, and
 * stored in its container's frame. What a moved container's frame holds rides
 * it; a node under an envelope moved with it is written too. A fitted container
 * holding a moved node is then fitted around what it holds again, as
 * `diagramScene` fits one, innermost first, and what its frame holds is stored
 * again so it stays where the layout put it; one holding a node `fixed` names,
 * which another gesture owns, keeps its frame.
 *
 * A held node, one the scene locks or `fixed` names, is never moved: it is left
 * out before anything is decided, so a node under it is placed against the
 * frame it really has, and no carry or re-fit moves it or its subtree. A
 * container that is held, or holds a held node in its frame, keeps its frame.
 *
 * A node the result names lands at that place in world even where its own
 * document place is unchanged, so a child named where it stands does not ride
 * a parent the result moves.
 *
 * The translation is measured from the node's document pose, which a live run
 * in flight never changes, so a frame's answer does not depend on the frame
 * before it. `layout` is the plane the result's places are on.
 */
export function layoutPoses<TPose>(
  scene: Scene<unknown, string, TPose>,
  result: LayoutResult,
  layout: LayoutFrame<TPose> = AUTO_LAYOUT_FRAME as LayoutFrame<TPose>,
  fixed: (id: string) => boolean = () => false,
): Map<string, TPose> {
  const sc = scene as unknown as AnyScene;
  const { compose, decompose } = sc.composition;
  const stored = scenePoseAdapter(sc);
  const out = new Map<string, TPose>();
  // Reads what is already decided, so a node under a moved one is stored in its new frame.
  const decided = { ...stored, getPose: (id: string) => (out.has(id) ? out.get(id) : stored.getPose(id)) };
  const depth = (id: string) => {
    let d = 0;
    for (let at = scene.get(id as never)?.parent; at != null; at = scene.get(at)?.parent) d++;
    return d;
  };
  const held = (id: string): boolean => scene.isLocked(id as never) || fixed(id);
  const ids = [...result.keys()]
    .filter((id) => scene.get(id as never) !== undefined && !held(id))
    .sort((a, b) => depth(a) - depth(b));
  for (const id of ids) {
    const at = result.get(id)!;
    const world = composeWorldPose(stored, id, compose) as TPose;
    const bounds = layout.box(world);
    // A place a translate already wrote can land an ulp off it; that is no move.
    const dx = settleWithinRounding(bounds.x, at.x, Math.max(Math.abs(at.x), Math.abs(bounds.x))) - bounds.x;
    const dy = settleWithinRounding(bounds.y, at.y, Math.max(Math.abs(at.y), Math.abs(bounds.y))) - bounds.y;
    const parent = scene.get(id as never)!.parent;
    const still = dx === 0 && dy === 0;
    // Unmoved in world, a node needs a write only where something already decided moves its frame or carried it.
    if (still && !out.has(id) && !ancestorDecided(scene, out, parent)) continue;
    const local = rebaseLocalPose(decided, still ? world : layout.translate(world, dx, dy), parent, compose, decompose);
    // A node in a singular frame, which no stored pose places, stays where it is.
    if (local === null) continue;
    out.set(id, local as TPose);
    if (still) continue;
    const carried = carriedDescendants(
      sceneCarrySource(sc), id as NodeId, (w) => layout.translate(w as TPose, dx, dy), (d) => held(d as string),
    );
    for (const [d, pose] of carried) out.set(d, pose as TPose);
  }
  refitContainers({ scene, decided: decided as never, composition: { compose, decompose } as never, frame: layout, fixed: held }, out);
  return out;
}

/** Whether `out` holds a pose for `parent` or any node above it. */
function ancestorDecided(
  scene: { get(id: NodeId): { parent?: NodeId | null } | undefined }, out: ReadonlyMap<string, unknown>, parent: NodeId | null | undefined,
): boolean {
  for (let at = parent; at != null; at = scene.get(at)?.parent) if (out.has(at as string)) return true;
  return false;
}

/** The default action id. */
export const LAYOUT_ACTION_ID = 'diagram.layout';

/** Options for {@link createLayoutAction}. Only `source` is required. */
export interface LayoutActionOptions<TPose> extends FrameOptions<TPose> {
  /** Where the graph is read from. The same thunk the port affordance takes. */
  source: GraphSource<TPose>;
  /** Default {@link LAYOUT_ACTION_ID}. */
  id?: string;
  label?: string;
  /** Which `<ActionBar group>` it lands in. Default `'diagram'`, alongside
   *  connect — give a bar of its own a group of its own. */
  group?: string;
  /** A key in {@link LAYOUTS}, or a layout of the consumer's own. Default
   *  `'layered'`. */
  algorithm?: string | LayoutFn;
  /** Choose a layout per graph page, with `null` as the page ID for pasteboard content. Return null to skip. */
  algorithmForPage?: (page: string | null) => string | LayoutFn | null;
  layout?: LayoutOptions;
  read?: DiagramNodeReader;
}

/** Options for {@link layoutDiagram}. */
export interface LayoutDiagramOptions<TPose> extends FrameOptions<TPose> {
  /** Choose a layout per graph page, with `null` as the page ID for pasteboard content. Return null to skip. */
  algorithmForPage?: (page: string | null) => string | LayoutFn | null;
  layout?: LayoutOptions;
  read?: DiagramNodeReader;
  /** The undo entry's name. Default `'Layout'`. */
  label?: string;
}

/** Builds the graph `source` reads, runs `algorithm` on it — a key of {@link LAYOUTS} or a layout of
 *  the caller's own — and writes the moves and routes as one undo entry. In a paged scene each page is laid out on its
 *  own, where its shapes already are, and an edge between pages is left as it is. Returns how many nodes moved. */
export function layoutDiagram<TPose>(
  scene: Scene<unknown, string, TPose>,
  source: GraphSource<TPose>,
  algorithm: string | LayoutFn,
  opts: LayoutDiagramOptions<TPose> = {},
): number {
  const { result, writes } = planDiagram(scene, source, algorithm, opts);
  return writeLayout(scene, result, writes, opts.label);
}

/** A diagram layout's moves, and what writing them would change. */
interface DiagramPlan<TPose> {
  result: LayoutResult;
  writes: LayoutWrites<TPose>;
}

function planDiagram<TPose>(
  scene: Scene<unknown, string, TPose>,
  source: GraphSource<TPose>,
  algorithm: string | LayoutFn,
  opts: LayoutDiagramOptions<TPose>,
): DiagramPlan<TPose> {
  const frame = frameFor(opts);
  const graphs = pageGraphsOf(scene, source, { ...(opts.read ? { read: opts.read } : {}), frame });
  const layout = layoutOf(algorithm);
  const routed: Graph['edges'][number][] = [];
  const plan = planPages(graphs, (graph) => {
    const selected = opts.algorithmForPage === undefined ? algorithm : opts.algorithmForPage(graphs.pageOf(graph));
    if (selected === null) return { moves: new Map() };
    routed.push(...graph.edges);
    return planOf(selected === algorithm ? layout : layoutOf(selected), graph, opts.layout);
  });
  const writes = layoutWrites(scene, plan.moves, { frame, routes: routesOf({ ...graphs.all, edges: routed }, plan) });
  return { result: plan.moves, writes };
}

type SourceEntry<TPose> = { node: GraphNodeLike; pose: TPose };

const sameEntries = <TPose>(a: readonly SourceEntry<TPose>[], b: readonly SourceEntry<TPose>[]): boolean =>
  a.length === b.length && a.every((e, i) => e.node === b[i]!.node && e.pose === b[i]!.pose);

/**
 * `diagram.layout` — rebuild the graph, run a layout, write the result. Disabled
 * where the layout would write nothing: no graph, one laid out already, or every
 * participant it would move locked. Lays each page out on its own, as {@link layoutDiagram} does.
 */
export function createLayoutAction<TPose>(opts: LayoutActionOptions<TPose>): Action {
  const { read, layout, label, algorithmForPage } = opts;
  const options = {
    ...(algorithmForPage ? { algorithmForPage } : {}),
    ...(read ? { read } : {}), frame: frameFor(opts), ...(layout ? { layout } : {}), ...(label ? { label } : {}),
  };
  const algorithm = opts.algorithm ?? 'layered';
  // `enabled` is asked on every render of a bar holding it, so the plan is kept
  // until the scene or anything the source yields changes.
  let memo: { scene: Scene<unknown, string, TPose>; version: number; entries: SourceEntry<TPose>[]; plan: DiagramPlan<TPose> } | null = null;
  const planFor = (scene: Scene<unknown, string, TPose>): DiagramPlan<TPose> => {
    const entries = [...opts.source()];
    const version = scene.getContentVersion();
    if (memo?.scene === scene && memo.version === version && sameEntries(memo.entries, entries)) return memo.plan;
    const plan = planDiagram(scene, () => entries, algorithm, options);
    memo = { scene, version, entries, plan };
    return plan;
  };
  const sceneOf = (deps: ActionDeps | undefined) => deps?.['scene'] as Scene<unknown, string, TPose> | undefined;
  return {
    id: opts.id ?? LAYOUT_ACTION_ID,
    label: opts.label ?? 'Lay out diagram',
    group: opts.group ?? 'diagram',
    requires: ['scene'],
    invoker: {
      timing: 'immediate',
      run: (deps) => {
        const scene = sceneOf(deps);
        if (scene === undefined) return;
        const { result, writes } = planFor(scene);
        writeLayout(scene, result, writes, label);
      },
    },
    enabled: (deps) => {
      const scene = sceneOf(deps);
      return scene !== undefined && !writesNothing(planFor(scene).writes) ? true : ActionDisabledReason.NotApplicable;
    },
  };
}
