/** A diagram scene as a {@link DiagramDocument}: what every format writes from. */
import {
  contentRoots, isPageStructure, pageIdOf, placedPagesOf, rectCorners, rotatedRectCorners, worldPoses, type PlacedPage,
  type RectPose, type Scene,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import {
  DIAGRAM_THEME_KEY, FLOWCHART_NOTATION, clusterLabelIdOf, diagramMarkOf, themeDocValue, diagramLabelOf, diagramNotationOf, diagramTypeOfNotation, endLabelIdOf, diagramThemeFrom, offPageTagOf, sequencePartOf, sequenceRootOf, regionTitleId, type DataContainer,
  type DataEdge, type DataCluster, type DataNode, type DiagramTheme, type SequenceData,
} from '@weasel-js/diagram';
import type { DiagramDocument, DocumentPage, GraphPage, PageEmbed, PlotPage } from './document';
import { embedOf } from './embeds';
import { plotMarkOf, plotRootOf } from '@weasel-js/plot';
import { graphPageSettingsOf, graphPageTypeOf } from './graphPageMeta';
import { plotPageOf } from './plotPages';
import { kindOf, readCluster, readEdge, readRegion, readShape, traitOf, type EndLabelNodes } from './sceneReaders';
import { dataOf, type ReadNode, type ReadScene } from './sceneNodes';
import { exportPageOf } from './exportPage';
import { pageRootsOf } from './pageRoots';

/** Options for {@link documentFromScene}. */
export interface DocumentFromSceneOptions {
  /** The theme colors are read against when the scene's `diagram:theme` names none. Default the night theme. */
  theme?: DiagramTheme;
  /** Hears about authored content the document leaves out, with its page ID. */
  warn?: (message: string, pageId: string) => void;
}

type AnyScene = ReadScene & {
  renderOrderNodes(): readonly ReadNode[];
  doc: { get(key: string): unknown };
};

interface PageBucket {
  nodes: DataNode[]; edges: DataEdge[]; clusters: DataCluster[]; containers: DataContainer[]; embeds: PageEmbed[];
  /** The sequence `pageRootsOf` names for the page, which makes it a sequence page. */
  sequence?: SequenceData;
}

/** One page around everything, for a scene with no page list: around each root as it is drawn, turned and through its
 *  `transform`, and around its upright box too, which the document writes. A connector is left out: it is stored as
 *  an empty box at the origin, and draws between what it joins. So is page structure, such as a run with no pages left. */
function contentPage(scene: AnyScene): PlacedPage {
  const points = scene.roots.map((id) => scene.get(id as never)!)
    .filter((n) => kindOf(n) !== 'edge' && !isPageStructure(n as never))
    // An upright root adds no corners of its own, so an unturned scene's page is exactly its boxes' union.
    .flatMap(({ pose }) => [...rectCorners(pose), ...(pose.rotation || pose.transform ? rotatedRectCorners({ ...pose, rotation: pose.rotation ?? 0 }) : [])]);
  if (points.length === 0) return { id: 'page-1', x: 0, y: 0, width: 0, height: 0, index: 0 };
  const x = points.reduce((m, p) => Math.min(m, p.x), Infinity);
  const y = points.reduce((m, p) => Math.min(m, p.y), Infinity);
  const width = points.reduce((m, p) => Math.max(m, p.x), -Infinity) - x;
  const height = points.reduce((m, p) => Math.max(m, p.y), -Infinity) - y;
  return { id: 'page-1', x, y, width, height, index: 0 };
}

/**
 * Reads a diagram scene into a document: one page per page node (one page
 * around everything when it has none), each holding the shapes, connectors,
 * containers and pools, and clusters on it, in coordinates from the page's
 * corner; a page holding a plot root (an outermost one, `pageRootsOf`) is a plot page of its spec, and whatever
 * else is on it is left out. A shape belongs to the page it is under
 * (`pageIdOf`); one on the pasteboard, to the page its outermost container
 * overlaps most, or the nearest one when it overlaps none. A connector whose
 * ends are on different pages goes in `crossPageEdges`, without waypoints; one
 * whose ends export to different pages with an end on the pasteboard goes
 * there too, with them and its label point from the corner of the page its `from` end exports to. Colors are kept
 * where the scene's theme would not give them: the author's own, and any a
 * theme never set. A page holding a sequence's root is a sequence page holding
 * its data; the parts drawn from it, and anything else on that page, are not read.
 * A plot or sequence below the top of a graph page, in a group or container, is one of its `embeds`, its box from
 * the page's corner and the container or lane holding it named; one on a plot or sequence page is left out, with a
 * `warn`.
 * A graph page takes the notation, layout, and direction its scene page keeps; with no notation there, the one the
 * scene's diagram type writes (`diagramNotationOf`). Where that notation does not name the page's diagram type (a
 * network's, a BPMN diagram's, an org chart's), the page records the type as `type`: the one its scene page keeps,
 * else the scene's when the page keeps no notation of its own.
 */
export function documentFromScene<TData, TLayer extends string>(
  scene: Scene<TData, TLayer, RectPose>, opts: DocumentFromSceneOptions = {},
): DiagramDocument {
  const s = inWorld(scene);
  const themeValue = s.doc.get(DIAGRAM_THEME_KEY) as DiagramDocument['theme'];
  const theme = diagramThemeFrom(themeValue, opts.theme);
  const placed = placedPagesOf(scene);
  const pages = placed.length > 0 ? placed : [contentPage(s)];
  const buckets = new Map(pages.map((p) => [p.id, { nodes: [], edges: [], clusters: [], containers: [], embeds: [] } as PageBucket]));
  const byId = new Map(pages.map((p) => [p.id, p]));
  const onPage = (id: string): string | null => pageIdOf(scene as never, id as NodeId);
  const pageCache = new Map<string, PlacedPage>();
  const pageOf = (node: ReadNode): PlacedPage => {
    if (!pageCache.has(node.id)) pageCache.set(node.id, byId.get(exportPageOf(scene, pages, node.id as NodeId)!)!);
    return pageCache.get(node.id)!;
  };

  const roots = pageRootsOf(scene, pages);
  const plots = new Map<string, PlotPage>();
  for (const [pageId, root] of roots) {
    const page = root.kind === 'plot' ? plotPageOf(byId.get(pageId)!, s.get(root.id as never)!) : null;
    if (page !== null) plots.set(pageId, page);
  }

  const topLevel = new Set<string>(contentRoots(scene));
  /** A plot or sequence that is not its page's root: an embed of a graph page, else left out with a warning. */
  const embedOrWarn = (node: ReadNode, kind: 'plot' | 'sequence') => {
    const page = pageOf(node);
    const root = roots.get(page.id);
    if (root?.id === node.id) return;
    if (root === undefined) {
      const parent = node.parent === null ? undefined : s.get(node.parent as never);
      buckets.get(page.id)!.embeds.push(embedOf(node, parent, page)!);
      return;
    }
    const where = topLevel.has(node.id) ? `on page "${page.name ?? page.id}"` : `inside a group or container on page "${page.name ?? page.id}"`;
    opts.warn?.(`The ${kind} "${node.id}" ${where} was left out: its page exports another plot or sequence.`, page.id);
  };

  const omissions = omittedContent(s, pageOf, opts.warn);
  const labels = new Map<string, ReadNode>();
  const endLabels = new Map<string, EndLabelNodes>();
  const edges: ReadNode[] = [];
  const itemPage = new Map<string, PlacedPage>();
  for (const node of s.renderOrderNodes()) {
    const kind = kindOf(node);
    if (plotRootOf(node) !== null) embedOrWarn(node, 'plot');
    else if (sequenceRootOf(node) !== null) embedOrWarn(node, 'sequence');
    if (kind === null) {
      const deps = node.dependsOn;
      if (diagramLabelOf(node) === null || !Array.isArray(deps) || deps.length !== 1) {
        omissions.add(node);
        continue;
      }
      const edge = deps[0]!;
      const end = node.id === endLabelIdOf(edge, 'from') ? 'from' : node.id === endLabelIdOf(edge, 'to') ? 'to' : null;
      if (end === null) labels.set(edge, node);
      else endLabels.set(edge, { ...endLabels.get(edge), [end]: node });
      continue;
    }
    if (kind === 'edge') {
      edges.push(node);
      continue;
    }
    const page = pageOf(node);
    itemPage.set(node.id, page);
    const bucket = buckets.get(page.id)!;
    if (kind === 'sequence') {
      if (roots.get(page.id)?.id === node.id) bucket.sequence = sequenceRootOf(node)!.sequence;
      continue;
    }
    if (kind === 'shape') bucket.nodes.push(readShape(s, node, page, theme));
    else if (kind === 'cluster') bucket.clusters.push(readCluster(s, node, theme));
    else if (isContainerOrPool(node)) bucket.containers.push(readRegion(s, node, page, theme));
  }

  omissions.report();

  const crossPageEdges: DataEdge[] = [];
  const holdsGraph = (page: PlacedPage) => !roots.has(page.id);
  for (const node of edges) {
    const [from, to] = Array.isArray(node.dependsOn) ? node.dependsOn : [];
    const fromPage = itemPage.get(from ?? '');
    const toPage = itemPage.get(to ?? '');
    if (fromPage === undefined || toPage === undefined || !holdsGraph(fromPage) || !holdsGraph(toPage)) continue;
    const [fromUnder, toUnder] = [onPage(from!), onPage(to!)];
    const split = fromUnder !== null && toUnder !== null && fromUnder !== toUnder;
    const read = (page: PlacedPage | { x: number; y: number } | null) =>
      readEdge(node, { label: labels.get(node.id), ends: endLabels.get(node.id) }, page, theme, fromPage);
    if (fromPage === toPage && !split) buckets.get(fromPage.id)!.edges.push(read(fromPage));
    else crossPageEdges.push(read(split ? null : fromPage));
  }

  const recorded = recordedTheme(themeValue, theme, opts.theme);
  return {
    pages: pages.map((p): DocumentPage => {
      const plot = plots.get(p.id);
      if (plot !== undefined) return plot;
      const { nodes, edges: pageEdges, clusters, containers, embeds, sequence } = buckets.get(p.id)!;
      const base = { id: p.id, ...(p.name !== undefined ? { name: p.name } : {}), width: p.width, height: p.height };
      if (sequence !== undefined) return { kind: 'sequence', ...base, data: sequence };
      const { notation: own, type: _ownType, ...settings } = graphPageSettingsOf(p);
      const notation = own ?? diagramNotationOf(s);
      const type = graphPageTypeOf(s, p).id;
      return {
        kind: 'graph',
        ...base,
        ...settings,
        // A page's own notation is information even when it is a flowchart: unset, the page follows the scene's type.
        ...(own !== undefined || notation !== FLOWCHART_NOTATION ? { notation } : {}),
        ...(type !== diagramTypeOfNotation(notation)?.id ? { type } : {}),
        data: { nodes, edges: pageEdges, ...(clusters.length > 0 ? { clusters } : {}), ...(containers.length > 0 ? { containers } : {}) },
        ...(embeds.length > 0 ? { embeds } : {}),
      } satisfies GraphPage;
    }),
    ...(crossPageEdges.length > 0 ? { crossPageEdges } : {}),
    ...(recorded !== undefined ? { theme: recorded } : {}),
  };
}

function omittedContent(
  scene: ReadScene, pageOf: (node: ReadNode) => PlacedPage, warn: DocumentFromSceneOptions['warn'],
) {
  const pages = new Map<PlacedPage, { first: string; count: number }>();
  return {
    add(node: ReadNode): void {
      if (warn === undefined || !isUnsupportedContent(scene, node)) return;
      const page = pageOf(node);
      const omitted = pages.get(page);
      if (omitted !== undefined) omitted.count++;
      else {
        const text = dataOf(node).text;
        pages.set(page, { first: typeof text === 'string' && text.trim() ? text : node.id, count: 1 });
      }
    },
    report(): void {
      for (const [page, { first, count }] of pages) {
        const others = count === 1 ? '' : ` and ${count - 1} other item${count === 2 ? '' : 's'}`;
        warn?.(`The diagram left out "${first}"${others} on page "${page.name ?? page.id}".`, page.id);
      }
    },
  };
}

function isUnsupportedContent(scene: ReadScene, node: ReadNode): boolean {
  if (node.kind === 'group' || traitOf(node) !== null || plotRootOf(node) !== null || plotMarkOf(node) !== null
    || sequencePartOf(node) !== null || offPageTagOf(node) !== null || diagramMarkOf(node) !== null) return false;
  const parent = node.parent === null ? undefined : scene.get(node.parent as never);
  if (parent !== undefined) {
    const data = dataOf(node);
    if (kindOf(parent) === 'shape' && (typeof data.bodyRow === 'number' || typeof data.bodyPort === 'string')) return false;
    if (kindOf(parent) === 'region' && node.id === regionTitleId(scene, parent.id)) return false;
  }
  const [owner] = Array.isArray(node.dependsOn) ? node.dependsOn : [];
  const cluster = owner === undefined ? undefined : scene.get(owner as never);
  return cluster === undefined || kindOf(cluster) !== 'cluster'
    || (node.id !== clusterLabelIdOf(cluster.id) && !node.id.startsWith(`${cluster.id}/row:`));
}

/** The theme a document records: the one its colors were read against, `theme`, by id when it ships. That is the
 *  scene's own value where it resolved (a shipped id, or a whole theme that checks), kept as written; else, for a value
 *  that did not resolve or none, the fallback it was read against. With neither a scene value nor a fallback, none. */
function recordedTheme(own: DiagramDocument['theme'], theme: DiagramTheme, fallback: DiagramTheme | undefined): DiagramDocument['theme'] {
  if (own === undefined) return fallback === undefined ? undefined : themeDocValue(theme);
  return theme === own || themeDocValue(theme) === own ? own : themeDocValue(theme);
}

const isContainerOrPool = (node: ReadNode): boolean => {
  const trait = (node.data as { diagram?: { container?: { role?: string } } }).diagram;
  return trait?.container?.role === 'container' || trait?.container?.role === 'pool';
};

/** The one page {@link documentFromScene} reads a scene with no page list onto. */
export function contentPageOf<TData, TLayer extends string>(scene: Scene<TData, TLayer, RectPose>): PlacedPage {
  return contentPage(inWorld(scene));
}

/** `scene` read with every node at the pose it is drawn at in document space. */
function inWorld<TData, TLayer extends string>(scene: Scene<TData, TLayer, RectPose>): AnyScene {
  const raw = scene as unknown as AnyScene;
  const world = worldPoses(scene, 'document');
  const placed = (node: ReadNode): ReadNode => ({ ...node, pose: world(node.id as NodeId) });
  return {
    roots: raw.roots,
    doc: raw.doc,
    childrenOf: (id) => raw.childrenOf(id),
    get: (id) => {
      const node = raw.get(id);
      return node === undefined ? undefined : placed(node);
    },
    renderOrderNodes: () => raw.renderOrderNodes().filter((n) => !isPageStructure(n as never)).map(placed),
  };
}
