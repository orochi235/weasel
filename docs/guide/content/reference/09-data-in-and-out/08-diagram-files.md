---
packages: [diagram-formats]
---

# 9.8 Diagram files

`@weasel-js/diagram-formats` reads diagram files into a scene and writes a scene back out. Every format reads and
writes one **interchange document**, a `DiagramDocument`: a diagram's pages, each a graph, a sequence diagram, or a
chart, and the theme it is drawn in. Only `documentSpecs` and `documentFromScene` know scenes, so a format is written
once against the document. The same package exports a page as an SVG document or a PNG image, and every page together
as one PDF.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/diagram-formats` | Everything on this page. | Peers `@weasel-js/core`, `@weasel-js/diagram`, `@weasel-js/export`, `@weasel-js/plot`, and `@weasel-js/svg`, none optional. Dependencies `@weasel-js/geom`, `@weasel-js/paint`, `@weasel-js/pdf`, and `@weasel-js/registry`. |

There is no subpath. The package's own code uses no React, but it imports `@weasel-js/core`'s root, and core needs
React, so an app installing it has React ([§1.2](../01-orientation/02-packages.md)).

Neighbors: the diagram model, its layouts, themes, and painters are [§10.3](../10-other-spaces/03-diagrams.md);
charts and `PlotData` are [§10.2](../10-other-spaces/02-scales-and-charts.md); a scene's pages and page run are
[§3.10](../03-the-scene/10-pages.md); weasel's own scene format is [§3.19](../03-the-scene/19-saving-and-loading.md).
The region exports this package wraps are [§9.2](02-export.md), [§9.3](03-svg.md), [§9.4](04-pdf.md), and
[§9.5](05-raster.md).

## The interchange document

```ts
interface DiagramDocument {
  pages: readonly DocumentPage[];
  crossPageEdges?: readonly DataEdge[];
  theme?: string | DiagramTheme;
}
type DocumentPage = GraphPage | SequencePage | PlotPage;
type PageKind = DocumentPage['kind'];   // 'graph' | 'sequence' | 'plot'
```

Ids share one namespace across the whole document. `theme` is a shipped theme's id or a whole theme; unset, the host's
own. Every page extends `PageBase`:

| `PageBase` | Meaning |
|---|---|
| `id` | The page's id. |
| `name` | Optional. A sequence page's `name` is the diagram's title. |
| `width`, `height` | The sheet size. |

| Page | `kind` | `data` | What else it holds |
|---|---|---|---|
| `GraphPage` | `'graph'` | `DiagramData`: nodes, edges, clusters, and containers, in coordinates from the page's top-left corner. | `direction`, `layout`, `notation`, `type`, `embeds` (below). |
| `SequencePage` | `'sequence'` | `SequenceData` from `@weasel-js/diagram`. It holds no places: it is laid out whenever it is drawn. | Nothing. |
| `PlotPage` | `'plot'` | `PlotData` from `@weasel-js/plot`: one chart, which fills the page. | Nothing. |

| `GraphPage` field | Meaning |
|---|---|
| `direction` | A `LayoutDirection`: the way layout runs when the page is laid out on import. |
| `layout` | A `PageLayout`: `{ name, options? }`, `name` one of `'layered'`, `'tree'`, `'force'`, `'chain'`, `'radial'`, `'grid'` (a key of `@weasel-js/diagram`'s `LAYOUTS`), `options` a pick of `nodeGap`, `rankGap`, `order`, `chainSide`, and `grid`. Unset, `layered`. |
| `notation` | What the graph models, such as `'class'` or `'state'`. A format with a notation of that name writes it in that notation. Unset, a plain flowchart. |
| `type` | The diagram type the page was drawn as, by id (`'network'`), set only where the type that claims its `notation` is another. |
| `embeds` | `PageEmbed[]`: plots and sequences drawn among the page's shapes. Each is `EmbedBase` (`id`, `box` from the page's corner, `container`, the container or lane it sits in, by id) with `kind: 'plot'` and `PlotData`, or `kind: 'sequence'` and `SequenceData`. A sequence's `box` is the size its layout gave it. |

**Edges between pages** sit in `crossPageEdges`. One the scene splits off-page draws as two stubs ending at off-page
tags and carries no waypoints. One the scene keeps whole, an end in the gap between pages, keeps its waypoints and
label point, measured from the corner of the page its `from` end is on.

### Graph page settings

A graph page's `direction`, `layout`, `notation`, and `type` survive a trip through the scene on the scene page's
`meta`, under `GRAPH_PAGE_META_KEY` (`'diagram:graph'`).

| Name | Shape |
|---|---|
| `GRAPH_PAGE_META_KEY` | `'diagram:graph'`. |
| `GraphPageSettings` | `Pick<GraphPage, 'direction' | 'layout' | 'notation' | 'type'>`. |
| `graphPageSettingsOf(page)` | The settings scene page `page` keeps; `{}` when it keeps none. |

### Helpers on a document

| Function | Returns | Rule |
|---|---|---|
| `writtenPage(doc, opts?)` | `DocumentPage | null` | The page a one-page format writes: the one `opts.page` names, else the first. `null` for a document with no pages. Throws a `RangeError` when `opts.page` names a page the document lacks. |
| `requireGraphPage(page, format)` | `GraphPage` | Throws when `page` is of another kind, naming `format`. |
| `graphPagesOf(doc, format, warn)` | `GraphPage[]` | The graph pages, calling `warn` once for each page of another kind left out. |
| `formatFits(format, doc)` | `boolean` | Whether `format` can write every page of `doc`. |
| `formatFitsKinds(format, kinds)` | `boolean` | Whether `format.kinds` holds every kind in `kinds`. |
| `scenePageKinds(scene, opts?)` | `ReadonlySet<PageKind>` | The kinds of page `documentFromScene` would make of `scene`, without making them; with `opts.page`, the one page a one-page writer would write. A name the scene has no page for throws a `RangeError`. |

`scenePageKinds` reads only the scene's top-level content, and its doc comment calls it cheap enough to ask on every
menu render. `formatFitsKinds(format, scenePageKinds(scene))` is what a menu asks to enable a format.

## From a document to a scene

```ts
function documentSpecs<TLayer extends string = 'main'>(document: DiagramDocument, opts?: DocumentSpecsOptions<TLayer>): DocumentScene<TLayer>
function addDocumentScene<TData, TLayer extends string>(scene: Scene<TData, TLayer, RectPose>, drawn: DocumentScene<TLayer>, label?: string): void
```

| `DocumentSpecsOptions` | Default | Meaning |
|---|---|---|
| `layer` | `'main'` | The layer every spec goes on. |
| `theme` | The theme the document names, else the night theme | The theme to draw in. |
| `measure` | An estimate from character count | A `MeasureRowText` that measures label text. |

`DocumentScene` is `{ specs, pages, doc }`: the node specs in world space, the scene pages in order, and the document
values `diagram:theme` and, where every graph page is of one diagram type, `diagram:type`. `documentSpecs` changes no
scene. How it draws each page:

1. **Pages are placed** with core's `layoutPages`, as a scene's page run places them ([§3.10](../03-the-scene/10-pages.md)).
2. **A graph page that needs layout is laid out once.** It needs it where a node has no `at`, or a pool or an empty
   container has no `box`. It runs the page's `layout` (default `layered`) the way its `direction` says, with whatever
   it already places pinned. Each node gets an `at`, each such region a box, and each edge its route as `routed` and
   its ports as `routedPorts`, so the route stays layout's. A page that placed nothing is moved to sit 40 inside its
   corner, and the page grows to hold boxes, routes, and edge labels.
3. **Every graph page is drawn by one `diagramScene` call with no layout**, with the edges between pages, each moved
   with the page its `from` end is on. No layout runs again after an import.
4. **An embed** goes in the container or lane it names, else in a group of its own, `<id>/group`, so the page stays a
   graph page.
5. **A sequence page** is one root, `<page id>/sequence`, drawn by `sequenceSpecs` 40 inside the corner; the page grows
   to hold its layout and that margin.
6. **A plot page** is one plot root, `<page id>/plot`, filling the page, drawn by `plotSpecs` in the theme's roles
   (`plotThemeOf`, below).
7. **A graph page's settings** go on its scene page's `meta` ([Graph page settings](#graph-page-settings)).

`addDocumentScene(scene, drawn, label = 'Open')` makes `scene` hold `drawn` and nothing else, as one undo entry
labeled `label`. Everything it held is removed, locked or not, the page run and its pages with it. Its document values
become `drawn.doc` (`replaceDoc`), so any value `drawn` lacks is cleared. The nodes are added, then the pages are made
under a new run that keeps the old run's pasteboard and layer; a page whose id a node already holds gets a fresh node
id. Each root goes on the page under it (`placeOnPages`).

```ts
import { addDocumentScene, documentSpecs, readDocument } from '@weasel-js/diagram-formats';

const { document, warnings } = await readDocument(text, file.name);
addDocumentScene(scene, documentSpecs(document, { layer: 'shapes', measure }), 'Import');
```

| Function | Returns | What it does |
|---|---|---|
| `pageSpecs(page, placeAt, opts?)` | `{ page: Page; specs }` | One page as a scene page and its nodes, placed where `placeAt(page)` puts it, drawn as `documentSpecs` draws a page. Without `opts.theme` it draws in the night theme, whatever the scene it joins uses: pass that scene's. |
| `addOnPages` | | Core's, re-exported so imports of it from this package keep working. |
| `plotThemeOf(theme)` | `PlotTheme` | A diagram theme's colors in a chart's roles: text in the label color, axes in the connector stroke, grid lines in the container stroke, series in the theme's `series` (the connector stroke where it has none), and its font. |
| `plotMeasureOf(measure)` | `PlotMeasure` | A row measurer as a plot measures a line. |

## From a scene to a document

```ts
function documentFromScene<TData, TLayer extends string>(scene: Scene<TData, TLayer, RectPose>, opts?: DocumentFromSceneOptions): DiagramDocument
```

| `DocumentFromSceneOptions` | Default | Meaning |
|---|---|---|
| `theme` | The night theme | The theme colors are read against when the scene's `diagram:theme` names none. |
| `warn` | none | `(message, pageId) => void`: hears, one sentence each, of a plot or sequence the document leaves out. |

The scene is read with every node at the pose it draws at in document space: a child's pose is folded through its
parent's frame. Poses are `RectPose`s.

| In the scene | In the document |
|---|---|
| Each page node | One page. A scene with no pages gets one page, `page-1`, around everything but connectors and page structure. |
| A shape, container, pool, or cluster under a page | An item of that page (`pageIdOf`), in coordinates from its corner. |
| One on the pasteboard | An item of the page its outermost container overlaps most, else the nearest. |
| A page whose outermost content holds a plot root | A plot page of the spec the root holds, edits included. Anything else on it is left out. |
| A page whose outermost content holds a sequence root | A sequence page of its data. The parts drawn from it, and anything else on the page, are not read. |
| A plot or sequence root inside a group or container on a graph page | One of the page's `embeds`. On a plot or sequence page, left out, with a `warn`. |
| A connector whose ends are on different pages | In `crossPageEdges`, as [above](#the-interchange-document). |
| Colors | Kept only where the theme would not give them: those the author set by hand (the trait's `ownStyle`) and any that differ from the theme. |
| A route, a port, or an avoiding connector's route that layout chose | `routed` and `routedPorts`, not waypoints. |
| A connector's end labels | `endLabels`. |
| A `field` row | A field while its text still starts with its label. |

Which root makes a page its own follows one rule, shared with `scenePageKinds`: only the scene's outermost content
counts, a page holding both a plot and a sequence root is a plot page, and of two of one kind the first in order wins.

**Notation and type.** A graph page takes the notation, layout, and direction its scene page keeps. With no notation
there, it takes the one the scene's diagram type writes (`diagramNotationOf`), and a flowchart notation is left unset.
Where that notation does not name the page's diagram type, as for a network, the page records the type as `type`.

**The theme recorded** is the scene's own `diagram:theme`; failing that, `opts.theme`, by id when it is a shipped theme.

## Formats

```ts
interface DiagramFormat {
  id: string;
  name: string;
  extensions: readonly string[];
  detect(text: string): boolean;
  read?(text: string, opts?: ReadOptions): ImportResult | Promise<ImportResult>;
  write?(doc: DiagramDocument, opts?: WriteOptions): ExportResult;
  onePage?: boolean;
  kinds: readonly PageKind[];
}
```

| Member | Rule |
|---|---|
| `extensions` | With their dots, most usual first. |
| `detect(text)` | Judges by content alone. |
| `read(text, opts)` | Answers `ImportResult`, `{ document, warnings }`: one sentence per thing the file had that a diagram cannot hold. Throws on text it cannot read. |
| `write(doc, opts)` | Answers `ExportResult`, `{ text, warnings }`: one sentence per thing the format cannot carry. |
| `onePage` | `write` writes one page, `writtenPage(doc, opts)`, and throws when that page's kind is not in `kinds`. Otherwise it writes every page and leaves out, with a warning, each page of another kind. |
| `ReadOptions.measure` | A `MeasureRowText` for a format that places a node by its center (DOT's `pos`). Pass the `measure` the diagram is drawn with; without one, a label that grows a node past its least size pushes it right and down. |
| `WriteOptions.page` | The page a one-page format writes. Default the first. |

| Format | `id` | `extensions` | `kinds` | Writes |
|---|---|---|---|---|
| `DIAGRAM_JSON` | `'weasel-diagram'` | `.diagram.json` | graph, sequence, plot | The whole document. |
| `DIAGRAM_DRAW_XML` | `'draw-xml'` | `.drawio`, `.xml` | graph | Every graph page, uncompressed. |
| `DIAGRAM_MERMAID` | `'mermaid'` | `.mmd`, `.mermaid` | graph, sequence, plot | One page. |
| `DIAGRAM_DOT` | `'graphviz-dot'` | `.dot`, `.gv` | graph | One page. |

### Finding a format

| Function | Returns | Rule |
|---|---|---|
| `DIAGRAM_FORMATS` | `readonly DiagramFormat[]` | The four above, in that order. |
| `detectFormat(text, fileName?, formats = DIAGRAM_FORMATS)` | `DiagramFormat | null` | Of the formats whose `detect` passes, the first claiming `fileName`'s extension (case ignored), else the first. `null` when none passes: an extension alone never picks one. |
| `readDocument(text, fileName?, formats = DIAGRAM_FORMATS, opts?)` | `Promise<ImportResult>` | Reads with the format `detectFormat` picks among those with a `read`, passing `opts`. Rejects when none reads the text. |

### Diagram JSON

The native format: the document as JSON, `{ format: 'weasel-diagram', version: 3, ...doc }`, two-space indented, every
page in one file. It carries everything the model holds and writes no warnings. `detect` is true for JSON whose `format`
is `'weasel-diagram'`.

Reading checks before it builds, and throws on: no numeric version; a version that is not a whole number of at least 1,
or newer than 3; no `pages` list; a page that is not an object or whose `kind` is unknown; a page with no string id, a
non-string name, a size that is not finite and non-negative, or no `data` object; graph data with no `nodes` and `edges`
lists or with items lacking string ids; sequence, plot, or embed data that cannot be drawn; malformed
`crossPageEdges`; an id used twice (a page may share an item's id); and an object `theme` that does not check.

| Version | What reading does |
|---|---|
| Missing `kind` | The page is a graph page: files written before pages had kinds hold only graphs. |
| 1 | A graph page's `groups` is read as `clusters`, and its grid's `groupColumns` as `clusterColumns`. |
| 2 | `crossPageEdges` points, in world coordinates, are moved onto the page holding each `from` end, as `layoutPages` placed the pages. |

### Draw-style XML

`readDrawXml` reads an `<mxfile>` holding one `<diagram>` per page, or a bare `<mxGraphModel>` as one page. Its `read`
answers a promise, since a compressed page (base64 of raw deflate of the URI-encoded model) is inflated with
`DecompressionStream`. `detect` looks at the root element past any declaration, doctype, comments, and processing
instructions, not at the extension.

- **Throws** on text that is not well-formed XML, on another root element, and on a page that holds no graph model or
  whose compressed content does not inflate to one.
- **Pages.** A page named `Page N` in place N reads as unnamed, since that is the name it is written with. `pageWidth`
  and `pageHeight` are its size. An id an earlier page used is prefixed with its page's id.
- **Warned and dropped.** Layers merge into one; hidden shapes, connectors, and layers are left out.
- **Outlines** are read and written from one table, `packages/diagram/diagram-formats/src/drawXml/mapping.ts`: the basic
  shapes, cylinders, documents, notes, UML start, end, and bar, BPMN events and gateways, and network devices. A style
  with `rounded=1` and an arc size of 50 or more is a stadium.

`writeDrawXml` writes every graph page as a `<diagram>` in one `<mxfile>`, uncompressed. Each item's colors are spelled
out as the document's theme draws them, so the file looks the same anywhere. A route is written as its `waypoints`,
else `routed`. `crossPageEdges` and every page's `embeds` are left out, each with a warning.

### Mermaid

One format, with a reader and writer per diagram kind. Reading picks the kind by the first statement's header word;
a header that matches no kind is read as a flowchart, whose reader says what is wrong. A Mermaid kind this package does
not read (`zenuml`, `treemap`) throws an error naming it and the kinds that are read. `read` ignores `ReadOptions`.

| Header | Page | `notation` or chart kind |
|---|---|---|
| `flowchart`, `graph`, `flowchart-elk` | graph | none |
| `classDiagram`, `classDiagram-v2` | graph | `'class'` |
| `stateDiagram`, `stateDiagram-v2` | graph | `'state'` |
| `erDiagram` | graph | `'er'` |
| `mindmap` | graph | `'mindmap'` |
| `requirementDiagram` | graph | `'requirement'` |
| `block-beta`, `block` | graph | `'block'` |
| `architecture-beta`, `architecture` | graph | `'architecture'` |
| `C4Context`, `C4Container`, `C4Component`, `C4Dynamic`, `C4Deployment` | graph | `'c4-context'` through `'c4-deployment'` |
| `kanban` | graph | `'kanban'` |
| `sequenceDiagram` | sequence | |
| `xychart-beta`, `xychart` | plot | `xychart` |
| `gantt`, `timeline`, `pie`, `quadrantChart`, `journey`, `gitGraph` | plot | `gantt`, `timeline`, `pie`, `quadrant`, `journey`, `gitgraph` |
| `sankey-beta`, `packet-beta`, `radar-beta` (each also without `-beta`) | plot | `sankey`, `packet`, `radar` |

**Writing** takes the page `writtenPage` picks and the kind whose page kind, notation, and chart kind match it. A graph
page whose notation no kind has is written as a flowchart, with a warning. A sequence or chart writer handed a page of
another kind throws.

**Flowchart outlines.** `[ ]` rect, `( )` rounded rect, `([ ])` stadium, `(( ))` ellipse, `((( )))` double ellipse,
`{ }` diamond, `{{ }}` hexagon, `[/ /]` and `[\ \]` parallelogram, `[/ \]` and `[\ /]` trapezoid, `[( )]` cylinder;
the `@{ shape: … }` names map onto the same outlines and a few more (`doc`, `cloud`, `tri`). The writer writes the
theme's colors once (`classDef default`, `linkStyle default`) and each item's own where they differ.

**Errors** name the line, through `lineError(format, line, message)`, which answers `new Error('<format>, line <n>: <message>')`.

`readMermaidXychart(text)` and `writeMermaidXychart(page)` are exported on their own: the first reads onto one 800 by 500
plot page, the second writes a plot page holding an `xychart` and throws on another kind of chart.

The README, `packages/diagram/diagram-formats/README.md`, tables what each kind reads and writes, line by line.

### Graphviz DOT

`readDot(text, opts)` reads DOT source into a one-page document and throws, naming the line, on text that is not a DOT
graph. `detect` lexes the header: optional `strict`, `graph` or `digraph`, an optional id, then `{`. A Mermaid
`graph` header followed by a line opening with `{` is left to DOT.

- **Places.** A file reads with no places, and is laid out on import, unless every node has a `pos`. A `pos` is the
  node's center ([`ReadOptions.measure`](#formats)). Without a place for every node, any `pos` is dropped with a
  warning.
- **Shapes.** `box`, `rect`, `rectangle`, `square`, `record` rect; `Mrecord` and a `rounded` box rounded rect; `ellipse`
  (the default), `oval`, `circle`, `point` ellipse; `doublecircle` double ellipse; `trapezium` trapezoid; `box3d` cube;
  `tab` folder; and `diamond`, `hexagon`, `parallelogram`, `cylinder`, `note`, `folder`, `octagon`, `triangle` as
  themselves.
- **Ports.** `node:compass` keeps `n`, `e`, `s`, and `w` only. A cluster's container drops its `cluster_` prefix when
  that id is free.
- **Invisible** nodes and edges are left out, warned.

`writeDot` writes the page as a digraph: regions as `subgraph cluster_<id>`, the theme's colors once as `node` and `edge`
defaults, and every node's `pos`, `width`, and `height` when each has a place and a size, so a file read back keeps the
layout. A stadium is written as a rounded box with a `weasel_outline` attribute naming it, which Graphviz ignores and
the reader reads. A page with a notation is written as a plain graph, with a warning.

### What a graph format cannot hold

DOT and Mermaid's graph writers write one graph page, and all warn of the same losses, then drop them: connectors to
other pages, `embeds`, drawn outlines (written as rectangles), marks, a shape's own ports, routes and bends, layout
settings, connector routers other than the default, trims, and connectors whose ends are not on the page. Pools and
lanes are written as nested clusters or subgraphs, with a warning, except by the state and kanban writers, which have
a form of their own for them; the block writer writes its grid layout without a warning.

## Templates

`PAGE_TEMPLATES` holds a new page of every kind, by id, in menu order: an empty graph page per diagram type, in its
notation; a small sequence diagram (`'sequence'`); and a small chart of each plot kind (`'plot:<kind>'`), the last two
read from Mermaid starters.

| Name | Shape |
|---|---|
| `PageTemplate` | `{ id, label, icon?, group: PageTemplateGroup, diagramType?, page(id, size?) }`. `page` answers the `DocumentPage`; `size` is a graph page's. |
| `PageTemplateGroup` | `'diagram' | 'sequence' | 'chart'`: where a menu lists it. |
| `TEMPLATE_PAGE_SIZE` | `{ width: 1056, height: 816 }`: letter, landscape, at 96 per inch. |
| `templateSpecs(template, opts?)` | A one-page `DocumentScene`, as `documentSpecs` draws it, with the `diagram:type` the template names. `opts` adds `size`. |
| `addTemplatePage(scene, template, opts?)` | Adds the template's page and what it draws, as one undo entry, `Add page`, and returns the new page's id. A scene with content and no pages first gets a page around that content. |

| `AddTemplatePageOptions` | Default | Meaning |
|---|---|---|
| `index` | Last | Where the page goes in the page order. |
| `size` | The template's | A graph page's size. |
| `theme` | The scene's `diagram:theme`, else the night theme | The theme to draw in. |
| `layer`, `measure` | As `documentSpecs` | |

## Pages out

```ts
function exportPageSvg(scene: PageExportScene, page: PageSource, opts?: ExportPageSvgOptions): Promise<string>
function exportPagePng(scene: PageExportScene, page: PageSource, opts: ExportPagePngOptions): Promise<Blob>
function exportPagesPdf(scene: PageExportScene, pages: PagesSource, opts?: ExportPagesPdfOptions): Promise<Blob>
function pageSvgNodes(scene: PageExportScene, page: PageRect): SvgNode[]
```

Each is a region export taken a page at a time, and each option type is that export's less `background`, which is
redefined:

| Function | Wraps | Format |
|---|---|---|
| `exportPageSvg` | `@weasel-js/svg`'s `exportRegionSvg` | [§9.3](03-svg.md) |
| `pageSvgNodes` | `@weasel-js/svg`'s `regionSvgNodes` | [§9.3](03-svg.md) |
| `exportPagePng` | `@weasel-js/export`'s `exportRegionPng`. Needs WebGL2. | [§9.2](02-export.md), [§9.5](05-raster.md) |
| `exportPagesPdf` | `@weasel-js/pdf/export`'s `exportRegionsPdf`, one PDF page per page | [§9.4](04-pdf.md) |

| Rule | Detail |
|---|---|
| `background` | Defaults to the page color of the theme the drawn revision names (`diagramThemeOf(doc).page`), where the region exports paint none. `null` paints none. |
| Painters | The SVG exports draw diagram outlines and drawn marks with the diagram painters whether or not they are registered, and `ExportPageSvgOptions` omits `painters`. The PNG and the PDF draw through the renderer, so the caller registers `registerDiagramShape()` and `registerMarkShape()`, and the fonts the scene uses (for the PDF, their outlines). |
| Page names | Only the rect is used: a page's name titles neither its SVG nor its PDF page. |

| Type | Shape |
|---|---|
| `PageExportScene` | `@weasel-js/export`'s `ExportScene`: world-space `RectPose`s. |
| `PageRect` | `{ x, y, width, height }` in world space. A `PlacedPage` is one. |
| `PageSource` | A `PageRect`, or `(doc) => PageRect` reading it from the document the export draws. |
| `PagesSource` | `readonly PageRect[]`, or `(doc) => readonly PageRect[]`. |

Pass `@weasel-js/export`'s `pageRegionSource(page)` or `pageRegionsSource(pages)` as the source so each page is found
by id in the revision drawn: a page moved while the export loaded is written where it now is.

```ts
import { placedPagesOf } from '@weasel-js/core';
import { pageRegionSource, pageRegionsSource } from '@weasel-js/export';
import { exportPageSvg, exportPagesPdf } from '@weasel-js/diagram-formats';

const pages = placedPagesOf(scene);
const svg = await exportPageSvg(scene, pageRegionSource(pages[0]!), { title: 'Page 1' });
const pdf = await exportPagesPdf(scene, pageRegionsSource(pages));
```

## Who calls it

`apps/chart/src/importExport.tsx` imports with `readDocument` and `documentSpecs`, exports with `documentFromScene` and
the format's `write`, and enables each format's menu item with `formatFitsKinds(format, scenePageKinds(scene, …))`.
`apps/guide-stoat/src/figure/renderFigure.ts` reads a Mermaid figure with `readDocument`, draws it with
`addDocumentScene`, and writes its first page with `exportPageSvg`.

## Read from

`packages/diagram/diagram-formats/package.json` and `README.md`; in `packages/diagram/diagram-formats/src/`: `index.ts`, `document.ts`,
`formats.ts`, `pageKinds.ts`, `pageRoots.ts`, `pageLayout.ts`, `graphPageMeta.ts`, `toScene.ts`, `fromScene.ts`,
`sceneReaders.ts`, `embeds.ts`, `exportPage.ts`, `plotPages.ts`, `sequencePage.ts`, `pageSvg.ts`, `jsonFormat.ts`,
`lineError.ts`, `graphRead.ts`, `graphWrite.ts`; `drawXml/format.ts`, `read.ts`, `write.ts`, `mapping.ts`, and
`readPage.ts`; `mermaid/format.ts`, `common/header.ts`, `flowchart/read.ts`, `flowchart/write.ts`, `flowchart/lex.ts`,
`c4/read.ts`, `xychart/read.ts`, and `xychart/write.ts`; `dot/format.ts`, `read.ts`, `write.ts`, and `values.ts`;
`templates/catalog.ts` and `templateScene.ts`; `packages/export/src/exportPages.ts`; and the two callers above
(2026-12-13).

Not yet covered here, and still to be read from the source: what each Mermaid kind other than the flowchart reads and
writes, statement by statement (`mermaid/<kind>/read.ts` and `write.ts`); draw-style XML's styles, text, routes, ports,
labels, containers, and pools (`drawXml/readStyle.ts`, `cellText.ts`, `writeEdge.ts`, `writePage.ts`); DOT's attribute
scoping, colors, and record labels (`dot/scopes.ts`, `dot/values.ts`, `dot/positions.ts`); and how marks are read back
(`markReaders.ts`).
