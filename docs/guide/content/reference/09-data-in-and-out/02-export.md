---
packages: [export]
---

# 9.2 Export

An export writes **regions** of a scene to a file. A region is a world-space rectangle of the document: a page, a
selection's drawn bounds, the rect a view shows, or any other. A **format** is one way of writing regions, held in a
registry by id. `@weasel-js/export` registers `png` and leaves the rest to the packages that can write them, so it
depends on none of them. Every export draws the document, not what an open gesture or edit is showing, writes
nothing to the scene, leaves annotation layers out, and reads one revision of the document.

| Names | Import from |
|---|---|
| `ExportRegion`, `ExportRegions`, `ExportRegionSource`, `ExportScene`, `pageRegion`, `pageRegionSource`, `pageRegionsSource`, `selectionRegion`, `selectionRegionSource`, `selectionRegionsSource`, `SelectionRegionOptions` | `@weasel-js/export` |
| `ExportFormat`, `ExportOptions`, `ExportBackground`, `exportBackgroundOf`, `exportFormatRegistry`, `exportFormats`, `registerExportFormat`, `pickExportOptions` | `@weasel-js/export` |
| `exportRegions`, `exportPages`, `exportRegionPng`, `ExportRegionPngOptions`, `PngExportOptions`, `regionRenderArgs`, `RegionRenderArgs`, `RegionRenderArgsOptions` | `@weasel-js/export` |
| `captureExport`, `ExportCaptureSteps`, `EXPORT_CAPTURE_ATTEMPTS`, `ExportRevisionError`, `exportRegionsOf`, `regionsOfOne`, `exportReporter`, `ExportReporter`, `ExportDiagnostic`, `ExportIncompleteError` | `@weasel-js/export` |
| `registerSvgExport`, `SVG_EXPORT`, `SvgExportOptions` | `@weasel-js/svg` |
| `registerPdfExport`, `PDF_EXPORT`, `PdfExportOptions` | `@weasel-js/pdf/export` |

`@weasel-js/export` has one entry point, and its own code uses no React; it imports `@weasel-js/core`, which needs React ([§1.2](../01-orientation/02-packages.md)). `@weasel-js/core` is its required peer, and it depends on
`@weasel-js/geom`, `@weasel-js/registry`, and `@weasel-js/renderer`. `@weasel-js/svg` takes `@weasel-js/export` as a
required peer. `@weasel-js/pdf` takes it as an optional peer, needed only under the `@weasel-js/pdf/export` subpath.
The `png` format needs WebGL 2.

Rendering a scene off screen, `renderSceneToPixels` and the Node host included, is
[§4.10](../04-drawing/10-rendering-off-screen.md). Pages and `PlacedPage` are [§3.10](../03-the-scene/10-pages.md).
Views and parallax are [§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md); registries in general,
`createReflectable` and its stacking, are [§2.3](../02-foundations/03-registries.md). The SVG and PDF formats in full
are [§9.3](03-svg.md) and [§9.4](04-pdf.md); raster files are
[§9.5](05-raster.md), and print and one-bit output [§9.6](06-print-and-one-bit-output.md).
Saving a document is [§9.1](01-documents-in-storage.md).

## Regions

```ts
interface ExportRegion extends Rect { readonly name?: string }
type ExportRegions = readonly ExportRegion[] | ((doc: ExportScene) => readonly ExportRegion[]);
type ExportRegionSource = ExportRegion | ((doc: ExportScene) => ExportRegion);
type ExportScene = Scene<unknown, string, RectPose>;
```

A region is `{ x, y, width, height }` in world units, with an optional `name`: what a format that labels its pages or
documents calls it, a PDF page's label or an SVG's `<title>`. `ExportRegions` is what a multi-region call takes, and
`ExportRegionSource` is one region, for a single-region call.

**A region may be a function of the document.** It is called each time the export reads the document, so bounds
measured from it, a page's or a selection's, belong to the same revision as what is drawn in them. Fixed regions are
copied when the export starts, so a later edit to the caller's object reaches no export in flight.

| Region | Made by | Read from the drawn revision |
|---|---|---|
| A page | `pageRegion(page)`: the `PlacedPage`'s rect, named `pageName(page, page.index)`, its own name or "Page" and its place | `pageRegionsSource(pages)`, `pageRegionSource(page)` |
| A selection | `selectionRegion(scene, ids, opts?)`, below | `selectionRegionsSource(ids, opts?)`, `selectionRegionSource(ids, opts?)` |
| The view | `viewportWorldRect(view, size)` from `@weasel-js/core`: the world rect a camera shows in a host `size` CSS pixels across | |
| Any world rect | An object literal | A function `(doc) => regions` of your own |

- **`pageRegionsSource(pages)`** keeps only the pages' ids. Each read places them as that document places them
  (`placedPagesOf(doc)`), finds each by id, and names it. A page the document no longer holds throws
  `exportPages: the document holds no page "<id>"`, which fails the export.
- **`pageRegionSource(page)`** is the same for one page, the source of a single-region export.
- **`selectionRegionSource(ids, opts?)`** copies `ids`, and throws when the selection draws nothing in the document
  exported, failing the export. `selectionRegionsSource` wraps it as the one-element list `exportRegions` takes.

### How a selection's region is measured

```ts
function selectionRegion(scene: ExportScene, ids: readonly string[], opts?: string | SelectionRegionOptions): ExportRegion | null
```

The world box `ids` cover as the document draws them: each node's drawn bounds at its world pose, strokes included,
and every copy a container above or within it draws, cut to the clips above what each draws. A string third argument is
the name.

| `SelectionRegionOptions` | Default | Meaning |
|---|---|---|
| `name` | none | What the region is called. |
| `scale` | `1` | The output pixels per world unit the export draws at, which a screen-pixel (`{ px }`) stroke is measured at. Pass the export's `scale` so such a stroke is not cut at its edge. |

What is left out of `ids` before measuring:

- **Pages and the page run.**
- **A hidden node**, and its subtree.
- **An operand drawn only as part of the node consuming it**: any id with an ancestor whose `consumesChildren` is true.
- **A node on a hidden or annotation layer.** Its children still count, as the render walk paints them, unless it
  consumes them.

Returns `null` when none of what is left draws anything with area (a width or height of zero included). Reads the
document (`documentOf`), so an override an open gesture shows does not move the box.

## The format registry

```ts
interface ExportFormat<TOptions extends ExportOptions = ExportOptions> {
  readonly id: string;
  readonly label: string;
  readonly mimeType: string;
  readonly extension: string;
  readonly multiRegion: boolean;
  readonly options?: readonly Exclude<keyof TOptions, keyof ExportOptions>[];
  export(scene: ExportScene, regions: ExportRegions, opts: TOptions): Promise<Blob>;
}
```

| Field | Meaning |
|---|---|
| `id` | The id `exportRegions` names it by. |
| `label` | What a menu calls it. |
| `mimeType` | The file's MIME type. |
| `extension` | The file extension, without the dot. |
| `multiRegion` | Whether one file holds several regions, as a PDF's pages do. A format that is not takes exactly one. |
| `options` | The option keys it reads beyond `ExportOptions`. Left out, nothing is checked. |
| `export` | Writes the file. It gets whatever the caller passed, so each of its own options is optional: `registerExportFormat` does not compile for a `TOptions` that requires one. |

| Function | What it does |
|---|---|
| `registerExportFormat(format, options?)` | Registers `format` under its `id` and returns a disposer for this registration. Registering an id already held overrides it, `png` included; disposing uncovers what it displaced. `options.fallback` marks an engine default, which a later registration replaces without the development clash warning. |
| `exportFormats()` | Every registered format, `png` first, then in registration order. A frozen array, the same one until the registry changes. |
| `exportFormatRegistry` | The registry's `Reflection<ExportFormat>`: `get`, `has`, `entries` (each with the overrides it displaced), `subscribe`, and `getVersion`, for a menu that lists the formats. |
| `pickExportOptions(format, opts)` | The options `format` reads out of `opts`: the shared ones and those in its `options`, leaving out any `undefined`. A format that lists no `options` gets only the shared ones. |

**PNG is built in on first use**, not at module load: the first call to any of these, `exportRegions` included,
pushes it with `{ source: 'kit', fallback: true }`. A bundler may drop an import kept only for its side effect, and
the registry would come up empty.

**SVG and PDF register themselves** when the app calls their registrars, each as a fallback, so an app's own format
under the same id overrides it without a warning:

| Format | Registrar | `label` | `mimeType` | `multiRegion` | Its own `options` |
|---|---|---|---|---|---|
| `png` | built in (`PNG_EXPORT`, not exported) | PNG Image | `image/png` | `false` | `scale`: output pixels per world unit, default `1` |
| `svg` | `registerSvgExport()` from `@weasel-js/svg` (`SVG_EXPORT`) | SVG Document | `image/svg+xml` | `false` | `title`, `pretty`, `text`, `painters` ([§9.3](03-svg.md)) |
| `pdf` | `registerPdfExport()` from `@weasel-js/pdf/export` (`PDF_EXPORT`) | PDF Document | `application/pdf` | `true` | `title`, `lang`, `compress` ([§9.4](04-pdf.md)) |

Each registrar returns the disposer `registerExportFormat` gave it. An SVG's `<title>` is its `title` option, else the
region's `name`. A PDF writes each region as a page, `region × 0.75` points in size (72 points to the inch over 96
world units to the inch), labeled with the region's `name`.

## `exportRegions` and `exportPages`

```ts
function exportRegions<TOptions extends object>(
  scene: ExportScene, regions: ExportRegions, formatId: string,
  opts?: TOptions & ExportOptions,
): Promise<Blob>
function exportPages<TOptions extends object>(
  scene: ExportScene, pages: readonly PlacedPage[], formatId: string,
  opts?: TOptions & ExportOptions,
): Promise<Blob>
```

`exportRegions` writes `regions` of `scene` in the format registered as `formatId` and resolves the file. `exportPages`
is `exportRegions` over `pageRegionsSource(pages)`: each page a region named for the page, placed by id in the
revision drawn. `opts` defaults to `{}`.

Every format reads `ExportOptions`; the rest of `opts` goes to the format. `opts` is any object whose shared options
have `ExportOptions`' types, so a value typed as a format's own options interface (`PngExportOptions`, or one of your
own) is passed as it is.

| Option | Default | Meaning |
|---|---|---|
| `background` | none: core holds no page color | The color painted under each region: a CSS color, `null` for none, or a function `(doc) => string | null` reading it from the document drawn, so it belongs to the revision drawn. With none, a PNG is transparent where nothing is drawn. |
| `onDiagnostic` | none | Hears each thing the export could not draw or load, once. See [Diagnostics](#diagnostics). |
| `strict` | `false` | Write nothing when anything is diagnosed, and reject with `ExportIncompleteError`. |
| `scale` | `1` | `png` only: output pixels per world unit, on both axes. `2` makes an image twice the region's size. |

Names are not options: a region's `name` rides on the region, and `svg` and `pdf` also take a `title`.

`exportBackgroundOf(background, doc)` resolves a `background` as of `doc`: the function called, `undefined` read as
`null`.

The rules:

- **Every failure rejects**, a format's synchronous throw included, so the returned promise is the one channel to hear
  it on. Nothing throws out of the call itself.
- **An id nothing registered** rejects with `exportRegions: no export format "<id>" is registered (registered: …)`.
- **The count is checked.** No regions rejects; more than one handed to a format that is not `multiRegion` rejects
  with a message saying to export them one at a time. Regions given as a function are counted each time the export
  reads them, so `exportPages` with several pages and `'png'` rejects once the format reads the document.
- **An option the format does not read warns.** In development, for a format that lists `options`, each key passed
  that neither the shared options nor the format's list names draws one `console.warn` per format and key. An
  `undefined` value is skipped. Nothing is checked for a format that lists no `options`.
- **The file is a `Blob`**, typed with the format's MIME type. Downloading it is the app's: draw hands the call to
  `downloadExport` from `@weasel-js/editor`.

### PNG on its own

```ts
function exportRegionPng(scene: ExportScene, region: ExportRegionSource, opts: ExportRegionPngOptions): Promise<Blob>
```

The `png` format without the registry: `region` drawn through the renderer the canvas draws with, `region × scale`
pixels, cut to the region's edges. `ExportRegionPngOptions` is `onDiagnostic`, `strict`, `background`, and a required
`scale`. It holds the plan's pictures open until the image is drawn, then rasterizes in a raster session of its own
and disposes it. The caller has registered what the scene needs painting with, its painters (in the scene's own registry, `nodeShapesOf(scene).register`, or for every scene with `registerNodeShape`) and
its fonts; paint kinds and faces that load on demand are waited for.

### The render a region draws with

```ts
function regionRenderArgs(scene: ExportScene, region: ExportRegion, opts: RegionRenderArgsOptions): RegionRenderArgs
type RegionRenderArgs = Pick<RenderSceneToPixelsArgs<unknown, string, RectPose>, 'scene' | 'sourceRect' | 'scale' | 'background'>
```

The `renderSceneToPixels` arguments a region decides: `scene` is the scene's document, `sourceRect` is the region (its
`name` dropped), `scale` is `opts.scale` on both axes, and `background` is present only when it resolves to a color.
`opts.scale` is required; `opts.background` defaults to none. The PNG and PDF exports draw through these. They satisfy
`@weasel-js/headless`'s `NodeRenderArgs` as they are, to render a page or any region from Node.

## Diagnostics

What an export draws without, or draws in part, is an `ExportDiagnostic`, core's `RenderDiagnostic`:
`{ kind, subject, message }`.

| `kind` | What it was |
|---|---|
| `image` | A picture that did not load, drawn as a placeholder. |
| `font` | A face that did not load. |
| `paint-kind` | A paint kind nothing registered, or one that failed to load. |
| `shader` | A shader program with no source the target draws. |
| `marker` | A stroke's marker head nothing registered. |
| `unsupported` | Anything else the format cannot hold. |

`subject` names the picture's source, the font family, the paint kind's, program's, or marker's id, or what the format
could not hold. `message` is a sentence for a person.

- **Best-effort is the default.** The file is written without what was reported, so a caller that heard nothing has a
  complete file. Nothing goes to the console.
- **Each diagnostic reaches `onDiagnostic` once**, however often it is found: two are the same when `kind`, `subject`,
  and `message` all match.
- **`strict: true` writes nothing.** When anything was reported, the export rejects with `ExportIncompleteError`,
  whose `diagnostics` lists them in the order first heard. The PNG export checks after reading the document and
  before rasterizing.
- **Only the attempt that is written reports.** What a discarded attempt heard (see below) never reaches
  `onDiagnostic`.

```ts
function exportReporter(opts: Pick<ExportOptions, 'onDiagnostic' | 'strict'>): ExportReporter
interface ExportReporter { readonly report: RenderDiagnosticSink; settle(): void }
```

The reporter a format reports through: `report` hears each diagnostic, and `settle` ends the export's reporting,
throwing `ExportIncompleteError` for a strict export that reported anything. A format of your own makes one from its
`opts`, passes `report` to `captureExport`, and calls `settle` before writing.

## One revision of the document

```ts
function captureExport<T>(
  scene: ExportScene, regions: ExportRegions, steps: ExportCaptureSteps<T>, report?: RenderDiagnosticSink,
): Promise<T>
interface ExportCaptureSteps<T> {
  warm(doc: ExportScene, regions: readonly ExportRegion[], report: RenderDiagnosticSink): Promise<void>;
  read(doc: ExportScene, regions: readonly ExportRegion[], report: RenderDiagnosticSink):
    T & (Extract<T, PromiseLike<unknown>> extends never ? unknown : never);
}
```

The one boundary every export reads the document at. `warm` loads what drawing the regions needs (fonts, paint kinds,
pictures); `read` reads everything the file is written from, synchronously, into values the document cannot change.
A `read` that answers a promise does not compile, and a thenable it answers anyway rejects the export with a
`TypeError` before anything is reported: what it read after the revision check could belong to another revision.
Every built-in format, `png`, `svg`, and `pdf`, goes through it, and a format of your own does too.

| Step | What happens |
|---|---|
| 1 | Takes `documentOf(scene)`. Fixed regions are copied now; a function is kept. |
| 2 | Notes the content revision, `scene.getContentVersion()`. |
| 3 | Reads the regions as of the document, each a frozen copy (`exportRegionsOf`), and awaits `warm`. |
| 4 | If no content changed meanwhile, runs `read` at once, in the same task, passes what this attempt heard to `report`, and resolves `read`'s value. |
| 5 | Otherwise starts again at step 2, the regions read again when they are a function. A `warm` that rejects is judged the same way: when content changed meanwhile its failure is discarded and the attempt starts again; when none did, the export rejects with its error. |
| 6 | After `EXPORT_CAPTURE_ATTEMPTS` (`3`) attempts, rejects with `ExportRevisionError`, whose `attempts` is the count. Nothing is written. |

- **What a gesture or an open edit shows is never read**, and a change of selection restarts nothing: only a content
  revision does.
- **Registrations are read late.** The painters, paint kinds, and fonts registered when `read` runs are the ones it
  draws with. The PNG export reports, from the plan it reads, what a registration made since warming has changed.
- **`report` defaults to a sink that drops everything.**

`regionsOfOne(region)` turns an `ExportRegionSource` into the `ExportRegions` `captureExport` takes.
`exportRegionsOf(regions, doc)` is step 3's read on its own: the list as of `doc`, each region a frozen copy of its
declared fields (`x`, `y`, `width`, `height`, `name`), so a `DOMRect`, whose fields are accessors, keeps them; the list
frozen.

## A region has no camera

A region is of the document. Every format draws each layer in it at its document pose: a parallax layer's camera
tracking is not applied, so what a page or a selection holds lands inside the region at any `scale`.
`regionRenderArgs` passes no `camera`, and `renderSceneToPixels` with none draws a region of the document.

Parallax belongs to a camera, and a region export has none. To capture what a camera shows, planes and all, render
with that camera: `renderSceneToPixels({ scene, sourceRect: viewportWorldRect(view, size), scale, camera: view })`
places each plane as `view` does, and its `scale` changes only the resolution
([§4.10](../04-drawing/10-rendering-off-screen.md#to-pixels)). Parallax itself is
[§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md#parallax).

## Who calls it

`apps/draw/src/exportPage.ts` registers `svg` and `pdf` beside `png` (`registerDrawExports`), then exports either
pages, through `exportPages(scene, pages, format.id, opts)`, or the selection, through
`exportRegions(scene, selectionRegionsSource(ids, { name: 'Selection', scale }), format.id, opts)`. It first checks
`selectionRegion(scene, ids)` and does nothing when that is `null`, and it passes `scale` to the selection's region only
when the format reads one, so a `{ px }` stroke is measured at the PNG's scale. Each call goes through
`pickExportOptions`, with `background` the document's color and `onDiagnostic` raising a warning.
`apps/chart/src/exportCommands.ts` exports through `@weasel-js/diagram-formats`, handing it `pageRegionSource(page)` and
`pageRegionsSource(pages)`.

## Read from

`packages/export/src/index.ts`, `exportTypes.ts`, `exportFormats.ts`, `exportPages.ts`, `exportDiagnostics.ts`,
`captureExport.ts`, `regionPng.ts`, `regionRenderArgs.ts`, `selectionRegion.ts`, `package.json`, and `README.md`;
the registration and options of `packages/svg/src/export/regionSvg.ts` and `packages/pdf/src/regionsPdf.ts`, with
`packages/pdf/src/export.ts` and both packages' `package.json`; from core, `canvas/headless/renderDiagnostics.ts`
(`RenderDiagnostic`), `core/viewport/viewportWorldRect.ts`, `core/pages/pages.ts` (`pageName`), and the `camera` and
`annotations` fields of `canvas/headless/renderSceneToPixelsTypes.ts`; `packages/headless/src/host.ts` (`NodeRenderArgs`); and,
for the callers, `apps/draw/src/exportPage.ts` and `apps/chart/src/exportCommands.ts` (2026-12-13).
