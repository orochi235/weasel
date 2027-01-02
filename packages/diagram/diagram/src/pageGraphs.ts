/**
 * The graphs of a scene's pages. A layout anchors what it lays out to one
 * corner, so each page's shapes are laid out as a graph of their own, and so
 * are the ones off every page. An edge between pages is in none: no layout
 * places both its ends.
 */
import { isPaged, pageIdOf, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { diagramEdgeOf } from './edgeTrait';
import { buildGraph, graphOf, type BuildGraphOptions, type Graph, type GraphNodeLike, type GraphSource } from './graph';
import { isPromise } from './footprint';
import { diagramLabelOf } from './labelTrait';
import type { LayoutPlan } from './layout';
import { pageCrossing } from './offPage/split';
import { diagramNodeOf, type DiagramNodeReader } from './trait';

/** A scene's graph, whole and by page. */
export interface PageGraphs {
  /** Everything in {@link parts}. With one part, that part. */
  all: Graph;
  parts: readonly Graph[];
  pageOf: (graph: Graph) => string | null;
}

/** The page each of `items` is laid out on: its own, or for an edge, a label, or a cluster the one all it is drawn from is
 *  on. `null` off every page; `undefined` for an edge between pages, and its label. */
function pagesOfItems<TPose>(
  scene: Scene<unknown, string, TPose>, items: readonly { node: GraphNodeLike }[], read: DiagramNodeReader | undefined,
): (id: string) => string | null | undefined {
  const byId = new Map(items.map(({ node }) => [node.id, node]));
  const pages = new Map<string, string | null | undefined>();
  const pageOf = (id: string): string | null | undefined => {
    if (pages.has(id)) return pages.get(id);
    const own = pageIdOf(scene, id as NodeId);
    pages.set(id, own);
    const node = byId.get(id);
    if (node === undefined || !Array.isArray(node.dependsOn) || node.dependsOn.length === 0) return own;
    const edge = diagramEdgeOf(node);
    const deps = node.dependsOn as readonly string[];
    if (edge !== null && deps.length === 2 && pageCrossing(
      pageIdOf(scene, deps[0] as NodeId),
      pageIdOf(scene, deps[1] as NodeId),
    ) !== null) {
      pages.set(id, undefined);
      return undefined;
    }
    const joins = edge !== null || diagramLabelOf(node) !== null;
    if (!joins && diagramNodeOf(node, read)?.cluster === undefined) return own;
    const [first, ...rest] = deps.map(pageOf);
    const shared = rest.every((page) => page === first) ? first : undefined;
    const page = shared === undefined && !joins ? own : shared;
    pages.set(id, page);
    return page;
  };
  return pageOf;
}

/** `source` with every entry the scene locks marked `locked`, so a locked participant is a pin: no layout plans to move a
 *  node that will not move, nor lays out routes around where it would have gone. */
function withSceneLocks<TPose>(scene: Scene<unknown, string, TPose>, source: GraphSource<TPose>): GraphSource<TPose> {
  return () => [...source()].map((entry) =>
    (entry.locked !== true && scene.get(entry.node.id as NodeId) !== undefined && scene.isLocked(entry.node.id as NodeId)
      ? { ...entry, locked: true }
      : entry));
}

/** The graph `source` describes in `scene`, page by page. A participant the scene locks is pinned. */
export function pageGraphsOf<TPose>(
  scene: Scene<unknown, string, TPose>, sourceIn: GraphSource<TPose>, opts: BuildGraphOptions<TPose> = {},
): PageGraphs {
  const source = withSceneLocks(scene, sourceIn);
  if (!isPaged(scene)) {
    const all = buildGraph(source, opts);
    return { all, parts: [all], pageOf: () => null };
  }
  const items = [...source()];
  const pageOf = pagesOfItems(scene, items, opts.read);
  const byPage = new Map<string | null, typeof items>();
  for (const item of items) {
    const page = pageOf(item.node.id);
    if (page === undefined) continue;
    const held = byPage.get(page);
    if (held) held.push(item);
    else byPage.set(page, [item]);
  }
  const pageIds = new Map<Graph, string | null>();
  for (const [page, entries] of byPage) {
    const graph = buildGraph(() => entries, opts);
    if (graph.nodes.length > 0) pageIds.set(graph, page);
  }
  const parts = [...pageIds.keys()];
  const pageOfGraph = (graph: Graph) => pageIds.get(graph) ?? null;
  if (parts.length === 1) return { all: parts[0]!, parts, pageOf: pageOfGraph };
  return {
    all: graphOf(parts.flatMap((g) => [...g.nodes]), parts.flatMap((g) => [...g.edges]), parts.flatMap((g) => [...g.clusters ?? []])),
    parts,
    pageOf: pageOfGraph,
  };
}

/** `plans`, one per page, as one plan for the whole graph. */
function mergedPlan(plans: readonly LayoutPlan[]): LayoutPlan {
  if (plans.length === 1) return plans[0]!;
  const merged = <T>(maps: readonly (ReadonlyMap<string, T> | undefined)[]): ReadonlyMap<string, T> | undefined =>
    maps.every((m) => m === undefined) ? undefined : new Map(maps.flatMap((m) => [...m ?? []]));
  const waypoints = merged(plans.map((p) => p.waypoints));
  const labels = merged(plans.map((p) => p.labels));
  const ports = merged(plans.map((p) => p.ports));
  return {
    moves: new Map(plans.flatMap((p) => [...p.moves])),
    ...(waypoints ? { waypoints } : {}), ...(labels ? { labels } : {}), ...(ports ? { ports } : {}),
  };
}

/** What `plan` makes of each page of `graphs`, as one plan: a promise once any page's answer is one. */
export function planPages(graphs: PageGraphs, plan: (graph: Graph) => LayoutPlan): LayoutPlan;
export function planPages(graphs: PageGraphs, plan: (graph: Graph) => LayoutPlan | Promise<LayoutPlan>): LayoutPlan | Promise<LayoutPlan>;
export function planPages(graphs: PageGraphs, plan: (graph: Graph) => LayoutPlan | Promise<LayoutPlan>): LayoutPlan | Promise<LayoutPlan> {
  const plans = graphs.parts.map(plan);
  const settled = plans.filter((p): p is LayoutPlan => !isPromise(p));
  return settled.length === plans.length ? mergedPlan(settled) : Promise.all(plans).then(mergedPlan);
}
