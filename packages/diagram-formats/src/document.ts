/**
 * The interchange document every format reads and writes: a diagram's pages,
 * each holding a `DiagramData`, and the theme it is drawn in. Only
 * `documentFromScene` and `documentSpecs` know scenes, so a codec is written
 * once for a chart and for a data-backed host alike.
 */
import type { DataEdge, DiagramData, DiagramTheme, LayoutDirection, LayoutOptions, MeasureRowText, SequenceData } from '@weasel-js/diagram';
import type { PoseLinear, Rect } from '@weasel-js/geom';
import type { PlotData } from '@weasel-js/plot';

/** What every page has: its sheet size. Ids share one namespace across the whole document. */
export interface PageBase {
  id: string;
  name?: string;
  width: number;
  height: number;
}

/** A page of nodes and edges, in coordinates from the page's top-left corner. */
export interface GraphPage extends PageBase {
  kind: 'graph';
  data: DiagramData;
  /** The way layout runs when the page is laid out on import, which it is when a node has no `at`. */
  direction?: LayoutDirection;
  /** The layout that runs when the page is laid out on import. Unset, `layered`. */
  layout?: PageLayout;
  /** What the graph models, such as `'class'` or `'state'`: a format with a notation of that name writes it in
   *  that notation. Unset, a plain flowchart; a scene reading it back takes that as following its own diagram type,
   *  so a page that keeps a flowchart among pages of another type says `'flowchart'`. */
  notation?: string;
  /** The diagram type the page was drawn as, by id (`'network'`), where its `notation` cannot tell it: set only when
   *  the type that claims the notation is another. Unset, the type the notation names. */
  type?: string;
  /** The plots and sequences drawn among its shapes, rather than filling a page of their own. */
  embeds?: readonly PageEmbed[];
}

/** What every embed has: its id, its box from the page's corner, and the container or lane it sits in, by id. A
 *  sequence's box is the size its layout gave it, which it takes again when drawn. `rotation` and `transform` are the
 *  turn and the skew or mirror it is drawn with, as a `RectPose` holds them: about the box's center, absent for none. */
export interface EmbedBase {
  id: string;
  box: Rect;
  container?: string;
  /** Radians, about the box's center. */
  rotation?: number;
  /** A skew, per-axis scale, or mirror inside the turned box, about its center (`PoseLinear`). */
  transform?: PoseLinear;
}

/** A plot or sequence drawn on a graph page; `kind` says what its `data` is. */
export type PageEmbed = (EmbedBase & { kind: 'plot'; data: PlotData }) | (EmbedBase & { kind: 'sequence'; data: SequenceData });

/** A layout by its name in `@weasel-js/diagram`'s `LAYOUTS`, and the options a file can carry for it. */
export interface PageLayout {
  name: 'layered' | 'tree' | 'force' | 'chain' | 'radial' | 'grid';
  options?: Pick<LayoutOptions, 'nodeGap' | 'rankGap' | 'order' | 'chainSide' | 'grid'>;
}

/** A page holding one chart, which fills it. */
export interface PlotPage extends PageBase {
  kind: 'plot';
  data: PlotData;
}

/** A sequence diagram, laid out from its data whenever it is drawn. Its `name` is the diagram's title. */
export interface SequencePage extends PageBase {
  kind: 'sequence';
  data: SequenceData;
}

/** One page of a document; `kind` says what its `data` is. */
export type DocumentPage = GraphPage | SequencePage | PlotPage;

/** The kinds of page a document can hold. */
export type PageKind = DocumentPage['kind'];

/** A diagram as every format reads and writes it. */
export interface DiagramDocument {
  pages: readonly DocumentPage[];
  /**
   * Edges the scene splits off-page, and edges whose ends export to different pages: their ends, ports, router,
   * label, and colors. One the scene splits off-page carries no waypoints,
   * since it draws as two stubs ending at off-page tags; one it keeps whole
   * (an end in the gap between pages) keeps them and its label point, from the
   * top-left corner of the page holding its `from` end, as that end's place is.
   */
  crossPageEdges?: readonly DataEdge[];
  /** A shipped theme's id, or a whole theme. Unset, the host's own. */
  theme?: string | DiagramTheme;
}

/** What a format read, and what it could not carry into a diagram, one sentence each. */
export interface ImportResult {
  document: DiagramDocument;
  warnings: readonly string[];
}

/** What a format wrote, and what it could not carry out of the diagram, one sentence each. */
export interface ExportResult {
  text: string;
  warnings: readonly string[];
}

/** Options for {@link DiagramFormat.write}. */
export interface WriteOptions {
  /** The page a one-page format writes. Default the first; one the document does not have throws. */
  page?: string;
}

/** How a format reads a file. */
export interface ReadOptions {
  /** Measures label text, for a format that places a node by its center (DOT's `pos`): the box its label grows
   *  past its least size is centered there. Pass the `measure` the diagram is drawn with. Without one, a node is
   *  centered at its least size, so a label that grows it pushes it right and down. */
  measure?: MeasureRowText;
}

/** A file format a diagram can be read from or written to. */
export interface DiagramFormat {
  id: string;
  /** What a menu calls it. */
  name: string;
  /** With their dots, most usual first: `['.dot', '.gv']`. */
  extensions: readonly string[];
  /** Whether `text` looks like this format, from its content alone. */
  detect(text: string): boolean;
  /** Throws on text this format cannot read. */
  read?(text: string, opts?: ReadOptions): ImportResult | Promise<ImportResult>;
  write?(doc: DiagramDocument, opts?: WriteOptions): ExportResult;
  /** Whether {@link write} writes one page rather than the whole document. */
  onePage?: boolean;
  /** The kinds of page it reads and writes. A writer of the whole document leaves out a page of any other kind,
   *  with a warning; a {@link onePage} writer throws when the page it writes is of another kind. */
  kinds: readonly PageKind[];
}

/** The page a one-page format writes: the one `opts.page` names, else the first. `null` for a document with none.
 *  Throws a `RangeError` when `opts.page` names a page the document does not have. */
export function writtenPage(doc: DiagramDocument, opts: WriteOptions = {}): DocumentPage | null {
  if (opts.page === undefined) return doc.pages[0] ?? null;
  const page = doc.pages.find((p) => p.id === opts.page);
  if (page === undefined) throw new RangeError(`The document has no page ${JSON.stringify(opts.page)} to write`);
  return page;
}

/** `page` as a graph, for a format that writes graphs only. Throws on a page of any other kind. */
export function requireGraphPage(page: DocumentPage, format: string): GraphPage {
  if (page.kind !== 'graph') throw new Error(`${format} writes graph pages only; this page holds a ${(page as DocumentPage).kind}`);
  return page;
}

/** The graph pages of `doc`, warning once for each page of another kind left out. */
export function graphPagesOf(doc: DiagramDocument, format: string, warn: (message: string) => void): GraphPage[] {
  const pages: GraphPage[] = [];
  for (const page of doc.pages) {
    if (page.kind === 'graph') pages.push(page);
    else warn(`${format} holds graph pages only; the ${(page as DocumentPage).kind} page "${(page as DocumentPage).name ?? (page as DocumentPage).id}" was left out.`);
  }
  return pages;
}

/** Whether `format` can write every page of `doc`. */
export function formatFits(format: DiagramFormat, doc: DiagramDocument): boolean {
  return formatFitsKinds(format, new Set(doc.pages.map((p) => p.kind)));
}

/** Whether `format` writes every kind in `kinds`: what an export menu asks of `scenePageKinds`. A format with no
 *  `write` fits nothing. */
export function formatFitsKinds(format: DiagramFormat, kinds: ReadonlySet<PageKind>): boolean {
  return format.write !== undefined && [...kinds].every((k) => format.kinds.includes(k));
}
