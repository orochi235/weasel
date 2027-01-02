/** A {@link DiagramDocument} as scene specs and document values: what every import draws from. */
import {
  createPageRun, layoutPages, pageRunOf, pasteboardOn, placeOnPages, replaceDoc, type Page, type PlacedPage, type RectPose,
  type Scene, type SerializedDoc,
} from '@weasel-js/core';
import {
  DIAGRAM_THEME_KEY, DIAGRAM_TYPES, DIAGRAM_TYPE_DOC_KEY, diagramScene, diagramThemeFrom, diagramTypeDocValue, diagramTypeOfNotation, themeDocValue,
  type DataEdge, type DiagramData, type DiagramSpec, type DiagramTheme, type DiagramType, type MeasureRowText,
} from '@weasel-js/diagram';
import { getOwn } from '@weasel-js/registry';
import type { DiagramDocument, DocumentPage, GraphPage } from './document';
import { embedSpecs } from './embeds';
import { graphPageMeta } from './graphPageMeta';
import { laidOutPage, needsLayout } from './pageLayout';
import { plotPageSpecs } from './plotPages';
import { sequencePageSize, sequencePageSpecs } from './sequencePage';
import { itemIdsOf, shiftData, shiftEdge } from './shiftData';

/** Options for {@link documentSpecs}. */
export interface DocumentSpecsOptions<TLayer extends string = 'main'> {
  /** The layer every spec goes on. Default `'main'`. */
  layer?: TLayer;
  /** The theme to draw in. Default the one the document names, else the night theme. */
  theme?: DiagramTheme;
  /** Measures text. Default an estimate from character count. */
  measure?: MeasureRowText;
}

/** What {@link documentSpecs} returns: the nodes, placed in world space; the pages, in order; and the
 *  `diagram:theme` and `diagram:type` document values. {@link addDocumentScene} puts it in a scene. */
export interface DocumentScene<TLayer extends string = 'main'> {
  specs: DiagramSpec<TLayer>[];
  pages: Page[];
  doc: SerializedDoc;
}

type Draw = { theme: DiagramTheme; measure?: MeasureRowText };

/** `page` ready to place: a graph laid out if it needs it, a sequence grown to hold its layout. */
function prepared(page: DocumentPage, draw: Draw): DocumentPage {
  if (page.kind === 'sequence') return { ...page, ...sequencePageSize(page, draw) };
  if (page.kind !== 'graph') return page;
  return needsLayout(page) ? laidOutPage(page, draw) : page;
}

/**
 * Every graph page, moved to its place, and the edges between pages, each moved with the page its `from` end is on,
 * drawn by one `diagramScene` call with no layout, so the scene holds places and routes and no layout runs again.
 */
function graphSpecs(pages: readonly { page: GraphPage; at: PlacedPage }[], crossPageEdges: readonly DataEdge[], draw: Draw): DiagramSpec[] {
  const data: DiagramData = { nodes: [], edges: [], clusters: [], containers: [] };
  for (const { page, at } of pages) {
    const shifted = shiftData(page.data, at);
    data.nodes = [...data.nodes, ...shifted.nodes];
    data.edges = [...data.edges, ...shifted.edges];
    data.clusters = [...data.clusters!, ...(shifted.clusters ?? [])];
    data.containers = [...data.containers!, ...(shifted.containers ?? [])];
  }
  const placeOf = new Map(pages.flatMap(({ page, at }) => itemIdsOf(page.data).map((id) => [id, at] as const)));
  data.edges = [...data.edges, ...crossPageEdges.map((e) => shiftEdge(e, placeOf.get(e.from) ?? { x: 0, y: 0 }))];
  return diagramScene(data, { layout: 'none', ...draw });
}

/**
 * The scene a document draws as. Its pages are placed with core's
 * `layoutPages`, as a scene's page run places them, and its nodes are drawn
 * there in world space. A graph page whose
 * nodes all have a place, and whose every pool and empty container has a box,
 * is drawn where they say; any other is laid out first, with the page's
 * `layout` (`layered` when it names none), its placed nodes pinned (and grows
 * to hold the result). A sequence page is drawn from its data, one root holding it, and
 * grows to hold its layout. A plot page is one plot root filling its page, its
 * marks under it (`plotSpecs`), drawn in the theme's colors. A graph page's
 * `embeds`, each a plot or sequence root at its box, go in the container or lane each names, else in a group of
 * its own, so that the page stays a graph page. A graph page's
 * notation, layout, and direction go on its page's `meta`, under
 * `meta['diagram:graph']`, where `documentFromScene` reads them back, and so does its `type`. When
 * every graph page is of one diagram type, its own `type` or the one its notation names, the scene opens as
 * that type (`diagram:type`), its stencils with it.
 */
export function documentSpecs<TLayer extends string = 'main'>(
  document: DiagramDocument, opts: DocumentSpecsOptions<TLayer> = {},
): DocumentScene<TLayer> {
  const theme = opts.theme ?? diagramThemeFrom(document.theme);
  const draw: Draw = { theme, ...(opts.measure ? { measure: opts.measure } : {}) };
  const pages = document.pages.map((p) => prepared(p, draw));
  const pageList = pages.map(scenePageOf);
  const placed = layoutPages(pageList);
  const specs = placedSpecs(pages.map((page, i) => ({ page, at: placed[i]! })), document.crossPageEdges ?? [], draw, opts.layer);
  const type = typeOfGraphs(pages);
  return {
    specs,
    pages: pageList,
    doc: {
      [DIAGRAM_THEME_KEY]: themeDocValue(theme),
      ...(type !== null ? { [DIAGRAM_TYPE_DOC_KEY]: diagramTypeDocValue(type.id) } : {}),
    },
  };
}

/** `page` as a scene's page, its graph settings in its `meta`. */
function scenePageOf(page: DocumentPage): Page {
  const { id, name, width, height } = page;
  const meta = graphPageMeta(page);
  return { id, ...(name !== undefined ? { name } : {}), width, height, ...(meta !== undefined ? { meta } : {}) };
}

/** Each page's nodes, drawn where it is placed, and the edges between them. */
function placedSpecs<TLayer extends string>(
  pages: readonly { page: DocumentPage; at: PlacedPage }[], crossPageEdges: readonly DataEdge[], draw: Draw, layerIn?: TLayer,
): DiagramSpec<TLayer>[] {
  const layer = (layerIn ?? 'main') as TLayer;
  const graphs = pages.flatMap(({ page, at }) => (page.kind === 'graph' ? [{ page, at }] : []));
  const drawn = graphSpecs(graphs, crossPageEdges, draw);
  const sequences = pages.flatMap(({ page, at }) => (page.kind === 'sequence' ? sequencePageSpecs(page, at, draw) : []));
  // A plot root's scene data is the plot package's, which a diagram scene carries as it carries any node's.
  const plots = pages.flatMap(({ page, at }) => (page.kind === 'plot' ? plotPageSpecs(page, at, { layer, ...draw }) as unknown as DiagramSpec<TLayer>[] : []));
  // An embed's group is minted last, free of every id the rest of the document draws.
  const taken = new Set([...drawn, ...sequences, ...plots].flatMap((s) => (s.id !== undefined ? [s.id as string] : [])));
  const embeds = embedSpecs(graphs, drawn, draw, taken);
  return [...[...drawn, ...embeds, ...sequences].map((s) => ({ ...s, layer })) as DiagramSpec<TLayer>[], ...plots];
}

/**
 * One more page for a scene: `page` as a scene's page, and the nodes it draws as once placed where
 * `placeAt` puts it, as `documentSpecs` draws a page. A graph page with no place for a node is laid out first; a
 * sequence page grows to hold its layout. A page names no theme, so without `opts.theme` it draws in the night
 * theme, whatever theme the scene it joins was drawn in: pass that one.
 */
export function pageSpecs<TLayer extends string = 'main'>(
  page: DocumentPage, placeAt: (page: Page) => PlacedPage, opts: DocumentSpecsOptions<TLayer> = {},
): { page: Page; specs: DiagramSpec<TLayer>[] } {
  const draw: Draw = { theme: opts.theme ?? diagramThemeFrom(undefined), ...(opts.measure ? { measure: opts.measure } : {}) };
  const ready = prepared(page, draw);
  const listed = scenePageOf(ready);
  return { page: listed, specs: placedSpecs([{ page: ready, at: placeAt(listed) }], [], draw, opts.layer) };
}

/** The diagram type of every graph page, its own `type` or else the one its notation names, or `null` when there are
 *  none, they differ, or no type claims one. */
function typeOfGraphs(pages: readonly DocumentPage[]): DiagramType | null {
  const typeOf = (p: GraphPage) => (p.type !== undefined ? getOwn(DIAGRAM_TYPES, p.type) : undefined) ?? diagramTypeOfNotation(p.notation);
  const types = new Set(pages.flatMap((p) => (p.kind === 'graph' ? [typeOf(p)] : [])));
  return types.size === 1 ? [...types][0]! : null;
}

/**
 * Make `scene` hold `drawn` and nothing else, as one undo entry labeled
 * `label`: everything it held is removed, locked or not, the page run and its
 * pages with it; its document values are `drawn`'s (`replaceDoc`); its nodes
 * are added, then its pages made under a new run that keeps the old one's
 * pasteboard and layer, a page whose id a node holds getting a fresh node
 * id; and each root goes on its page (`placeOnPages`).
 */
export function addDocumentScene<TData, TLayer extends string>(
  scene: Scene<TData, TLayer, RectPose>, drawn: DocumentScene<TLayer>, label = 'Open',
): void {
  scene.batch(label, () => {
    const pasteboard = pasteboardOn(scene);
    const old = pageRunOf(scene);
    const layer = old === null ? undefined : scene.get(old)!.layer;
    scene.unlocked(() => { if (scene.roots.length > 0) scene.removeMany([...scene.roots]); });
    replaceDoc(scene, drawn.doc);
    const added = drawn.specs.map((spec) => scene.add(spec as never));
    createPageRun(scene, drawn.pages, { ...(pasteboard ? { pasteboard } : {}), ...(layer !== undefined ? { layer } : {}) });
    placeOnPages(scene, added.filter((id) => scene.get(id)?.parent == null));
  });
}
