# 40. Export, print, and rendering off screen

Until now a Stoat document left the app one way: as Chapter 11's JSON file, which only Stoat reads. This chapter
writes it out for every other program: a page as an SVG drawing or a PNG image, and every page as one PDF. All
three go through one registry of formats in `@weasel-js/export`, and all three draw the document the way the
canvas does, with no canvas involved. The chapter then covers what the exports are built on, which Stoat does not
call itself: rendering a scene to pixels, doing it from Node, and reducing pixels to a printer's dots.

```weasel-embed
chapter: 40
width: 832
height: 756
```

Choose File, then Export, then Page as PNG. The browser downloads `stoat - Page 1.png`: the page in view at twice
its size on screen at 100%, on white paper, with no grid, rulers, or selection. Page as SVG writes the same page as
a drawing, its labels and the lane's title as live text. Pages as PDF writes
both pages into one file; its toast says the labels' family is drawn as an image, since a PDF has no font file for
the family Stoat sets them in. Go to Page 2 and export again: the file is named for that page.

## Regions

What an export writes is a **region**: a rectangle of the document in world units, `{ x, y, width, height }`, with
an optional `name` that a format uses as a title or a page label.

| Region | Made by |
|---|---|
| A page | `pageRegion(page)`, the `PlacedPage`'s rect, named for the page: its own name, else "Page" and its place |
| A selection | `selectionRegion(scene, ids)`, the box the nodes draw in, strokes included, or `null` when they draw nothing |
| What a view shows | `viewportWorldRect(view, size)`, the world rect a camera shows in a host `size` pixels across |
| Anything else | An object literal |

A region may also be a function of the document. `pageRegionsSource(pages)` keeps only the pages' ids and places
them again each time the export reads the document, so the bounds belong to the revision being drawn, and a page
deleted meanwhile fails the export. `selectionRegionsSource(ids)` does the same for a selection.

**A region is of the document, never of a camera.** Every layer is drawn at its document pose, so a parallax plane
(Chapter 37) lands where the document puts it, not where a view shows it; capturing a view is a render with that
view as its camera, under Pixels below. An export also draws the document rather than what an open gesture shows
(Chapter 14), writes nothing to the scene, and leaves annotation layers out (Chapters 5 and 19). Stoat exports
pages, as WeaselChart does; a selection is one more region source.
[Regions](reference/09-data-in-and-out/02-export.md#regions) has how its box is measured.

## The format registry

A **format** is one way of writing regions to a file, registered under an id. `exportRegions(scene, regions,
formatId, opts)` writes `regions` in that format and resolves a `Blob` typed with its MIME type, and
`exportPages(scene, pages, formatId, opts)` is the same over `pageRegionsSource(pages)`. A format that cannot hold
several regions in one file takes exactly one.

`@weasel-js/export` builds in PNG and depends on no other writer, so an app that writes only PNG installs no SVG or
PDF code. The packages that write the others register them:

| Format | Registered by | Several regions | Its own options |
|---|---|---|---|
| `png` | Built in, on the registry's first use | No | `scale`: output pixels per world unit, default 1 |
| `svg` | `registerSvgExport()` from `@weasel-js/svg` | No | `title`, `pretty`, `text`, `painters` |
| `pdf` | `registerPdfExport()` from `@weasel-js/pdf/export` | Yes | `title`, `lang`, `compress` |

Each registrar registers a fallback, which an app's own format under the same id replaces without a warning, and
returns a disposer. `exportFormats()` lists what is registered, PNG first, for a menu that offers whatever is there;
Stoat names its three, and registers SVG and PDF while it is mounted:

```ts
--8<-- "stoat/src/steps/40-export/exporting.ts:stoat-format"
```

```tsx
--8<-- "stoat/src/steps/40-export/Stoat.tsx:register-exports"
```

Every format reads three shared options: `background`, the color painted under each region, `onDiagnostic`, and
`strict`. The rest go to the format, and in development a format warns of any it does not read, which is why
`OWN_OPTIONS` hands each format only its own. Every failure rejects the promise, and nothing throws out of the call.

What a file is written without is a **diagnostic**, `{ kind, subject, message }`, whose `kind` is `image`, `font`,
`paint-kind`, `shader`, `marker`, or, for anything else the format cannot hold, `unsupported`. Export is best effort
by default: the file is written without what was reported, each diagnostic reaches `onDiagnostic` once, and nothing
goes to the console, so a caller that passes no `onDiagnostic` never hears of a loss. With `strict: true` nothing is
written when anything is reported, and the promise rejects with an `ExportIncompleteError` listing them. Every
export reads one revision of the document: if the content changes while it loads fonts and pictures, it reads again,
three attempts in all, then rejects. Stoat passes each `message` on to a toast, below.
[Diagnostics](reference/09-data-in-and-out/02-export.md#diagnostics) has the rest.

## SVG

The `svg` format writes one region as an SVG document whose `viewBox` is the region, holding the nodes on visible
content layers whose drawn box meets it. Each is written the way the canvas draws it:

- **A node the kit draws from its data**, a text node, a picture, a derived path, or a group's background and border,
  is written from that data: a label as live `<text>` in the lines the canvas lays it out in, a link as a path with
  its arrowhead as a `<marker>`.
- **A node an app's painter draws**, one whose painter's id does not start `kit:`, is written as the draw commands
  that painter returns: a `path` command as a path with its fill and stroke, a `group` command as a `<g>`, a `text`
  command as live `<text>`, and an `image` command as an `<image>`. A `shader` command is left out, with a
  diagnostic.

So a Stoat box is its rounded rect and stroke, with a gradient fill as a `<linearGradient>`. The lane's title is a
text command from Stoat's own painter, written as `<text>` in its box as a label is.

The `text` option writes text live, the default, naming the family for the reader's copy to draw; as each glyph's
outline; or live with the font file embedded. The last two need the face's outlines, which Stoat's Arial, drawn by
Chapter 26's canvas tier, does not have, so a reader without Arial draws the labels in a family of its own.

**Out and back in.** Chapter 27 showed SVG read in with `parseSvg`, `svgNodesToKitDrafts`, and `addSvgDrafts`.
`exportDocumentSvg(scene, opts)` is the other half: it writes the whole document, pages included, keeping what SVG
has no word for in `wzs:` attributes, so those three functions reopen it as the scene it was. That holds for the
kit's own kinds. A box is written as its painter's paths and none of its data, so no SVG reopens as Stoat, and Save
stays Chapter 11's JSON. [Fidelity](reference/09-data-in-and-out/03-svg.md#fidelity) lists how each paint, stroke,
and text feature is written.

## PDF

The `pdf` format writes each region as a page of one file, `region × 0.75` points in size (72 points to the inch
over 96 world units), labeled with the region's name: a Stoat page of 600 by 300 units is 450 by 225 points. Each
page's commands are planned as the PNG's are, and `writePdf` writes them natively: vector paths, solid strokes and
dashes as PDF strokes, gradients as shadings, pictures as image objects, and text as glyphs in an embedded TrueType
face, subset to what is drawn, which a reader can select and search. What PDF has no operator for, a group's effects,
a shader, a paint kind of the renderer's own, or a composite other than source-over, is drawn through a raster
session and placed as an image. A path with per-vertex colors is drawn in its single paint, which is reported; a
`{ px }` stroke under a view that scales x and y differently takes the mean scale, which is not.

Text is where Stoat loses most. A face embeds only when its font file is registered, and a glyph whose face cannot
embed is drawn from its outline. Stoat's labels and lane title are set in a canvas-tier family, which has neither, so
they are drawn through the raster session as images, and the family is reported once as a `font` diagnostic. A family
registered from a TrueType file with `registerFontOutlines` (Chapter 26) would embed. Stoat keeps Chapter 26's
browser faces, so its PDF shows its words but a reader cannot select or search them.
[Text](reference/09-data-in-and-out/04-pdf.md#text) has when a face embeds and when it falls back to outlines.

## Pixels

Every route to pixels ends in core's `renderSceneToPixels(args)`, which needs no `<SceneCanvas>` and no element on
the page, only a WebGL 2 context it opens on an `OffscreenCanvas`. It walks the scene as the canvas does, draws
through the same renderer, and answers a `RasterImage`: `width`, `height`, and straight RGBA bytes, top row first.

| Argument | Meaning |
|---|---|
| `scene`, `sourceRect` | What to draw, and the rect of it in world units. |
| `scale` | Output pixels per world unit, on each axis. The output is `sourceRect × scale`, so a higher scale is more resolution, not a stretched image. |
| `background` | A color under the scene; transparent without one. |
| `camera` | The view a parallax layer is placed from. Without one, the render is a region of the document. |
| `pixelRatio` | Output pixels per CSS pixel, which sizes a `{ px }` stroke. Default 1. |

The call is synchronous, so a font or paint kind still loading draws nothing: `await warmRender({ render: args })`
loads what that render needs first. `rasterToPng(image)` encodes the result, and `createRasterSession()` keeps one
renderer and its GPU caches across many renders, for thumbnails or pages in bulk. A capture of what a view shows,
planes and all, passes it as the camera: `renderSceneToPixels({ scene, sourceRect: viewportWorldRect(view, size),
scale, camera: view })`. The same context and inputs give the same bytes, though two machines may not. The `png`
format is built on it: `regionRenderArgs(scene, region, { scale })` turns a region into `scene`, `sourceRect`,
`scale`, and `background`, a raster session draws that, and `rasterToPng` encodes it. Stoat reaches pixels only
through the format.

**Painters must be registered by the caller.** A render draws each node with the painters `nodeShapesOf(scene)`
resolves: the scene's own registry first, then the defaults, the kit's built-ins and whatever `registerNodeShape`
added for every scene. A canvas installs its presets' painters in the scene's registry only while it runs them
(Chapter 17), so an export with no canvas mounted, in a test or a worker, would draw a box with whichever built-in
claims it. Stoat's export registers its painters there for the length of each export, the text preset's included:

```ts
--8<-- "stoat/src/steps/40-export/exporting.ts:export-boxes"
```

With the canvas mounted they are registered twice, which costs nothing: a painter registered twice stays until both
registrations are released. `STOAT_PAINTERS` is the list Stoat's preset installs, now named in `drawBox.ts`.
It calls `exportRegions` over `pageRegionsSource` itself, rather than `exportPages`, to keep the regions the export
last read: they come from the revision it drew, so a page renamed while the export loads names the file as it names
the drawing.
[Rendering off screen](reference/04-drawing/10-rendering-off-screen.md) has every argument and raster sessions.

## From Node

`@weasel-js/headless` renders from Node. `createNodeRasterHost()` starts a headless Chromium through Playwright on
its first render and keeps the page and its WebGL 2 context for every render after: `host.render(args)` answers
RGBA, `host.renderPng(args)` PNG bytes, and `host.dispose()` closes it. A request crosses to the page as JSON, so
`args` is the part of `renderSceneToPixels`'s arguments that survives that, with the scene or its `toJSON()`
snapshot. `regionRenderArgs` answers that shape, so a page renders from Node as it exports in the browser.
Everything that is code has to be in the page: you bundle a page script that registers the painters, fonts, and
paint kinds your scenes use, then calls `serveHeadlessPage` from `@weasel-js/headless/page`. Stoat leaves Node off;
it has no server or build step that renders its documents.
[From Node](reference/04-drawing/10-rendering-off-screen.md#from-node-headless) has the host's options and limits.

## One-bit output

A label printer puts down ink or none at each dot of a fixed grid. `@weasel-js/dither` makes that decision:
`ditherPixels(image, { method, threshold })` takes a `RasterImage` and answers a byte per pixel, 1 for ink, by plain
threshold, a 4 by 4 Bayer pattern, or Floyd–Steinberg or Atkinson error diffusion, and `maskToRgba` turns the mask
back into pixels. To preview it live, `dither(options)` does the same quantizing as an effect on a layer group, on
the GPU, the kind of effect Chapter 39 ran. `deviceGrid(grid, view, dpr)` places the printer's grid, an `OutputGrid`
of a dot pitch and an origin in world units, on the screen's device pixels, so a dot wider than a device pixel shows
as one block. Only the threshold and Bayer methods run live, since error diffusion needs every pixel before it. The
`protect` option keeps chosen items, a barcode, out of the dither, and `@weasel-js/p-touch` writes and prints
Brother P-touch labels. The site's `DitherDemo` shows a page at 180 and 300 dpi. Stoat leaves this off: it prints to
no device with a dot grid, and on paper its PDF is what prints. See [Print and one-bit
output](reference/09-data-in-and-out/06-print-and-one-bit-output.md).

## The example

File gains an Export submenu, a run of its own between Save and Preferences:

```ts
--8<-- "stoat/src/steps/40-export/menus.ts:file-menu"
```

Each command is a `useCommand` (Chapter 28). SVG and PNG write `pages.shown` from Chapter 32, the page in view, and
refuse while the view is off every page. An export writes what the canvas draws, so a page hidden in Paint order,
whose paper and contents the canvas leaves out, is never written as blank paper: SVG and PNG refuse while the page in
view is hidden, and PDF writes the pages that are shown, refusing in a document with no pages or none shown:

```ts
--8<-- "stoat/src/steps/40-export/commands.ts:download"
```

Writing a file and saving it are separate. `exportBoxes` answers the file and its name and saves nothing, so a test
can read what it wrote. `downloadExport(write, options)` from `@weasel-js/editor` is the frame's half: it hands
`write` a `warn` to collect diagnostics with, offers the file through Chapter 11's `downloadBlob`, and passes what
was collected to Chapter 32's `reportFileWarnings`, which raises one toast in Chapter 30's region, titled "Exported
with" and the count, quoting the first three messages. A `write` that rejects downloads nothing and raises a
toast titled with `failure`. Every export reports under one toast id, so the next replaces it.

The white under each page on the canvas is no part of the scene: it is the frame's paper layer (Chapter 32). An
export draws only the scene, so Stoat's paper color moves to `document.ts`, where the canvas's paper and every
export's `background` read it.

| Format | A box | A label | The lane's title | A link | A group's border |
|---|---|---|---|---|---|
| SVG | Paths from Stoat's painter | Live text in Arial | Live text in Arial | A path with a marker | A dashed outline |
| PNG | As on screen, at 2 pixels a unit | As on screen | As on screen | As on screen | As on screen |
| PDF | Vector paths, the gradient a shading | An image, reported | An image, reported | Vector path and head | Vector, dashed |

**The large document.** A page of Chapter 36's large document is 4,816 by 1,816 world units (`LARGE_PAGE_SIZE`), so
its PNG at 2 pixels a unit is 9,632 by 3,632 pixels, about 35 million, or 140 MB of RGBA before encoding. That is
wider than the 8,192-pixel drawing buffer many GPUs give a WebGL context, so the PNG export draws it in tiles as large
as the buffer, all from the one plan, and stitches them before encoding. The 2D canvas that encodes it has caps of its
own: a desktop browser's hold this page, and one that does not, as iOS Safari's of about 16.7 million pixels, rejects
naming the image's size. The PNG and
PDF exports cull as a canvas does: `planPixelRender` builds a region's commands culled to the region, so the PNG of
one page, and each page of the PDF, holds commands for that page's 5,000 boxes and not the document's 50,000. What
reaches onto the page from outside it, a shadow or a stroke, is kept. The SVG writer measures every node and writes
those that meet the page: its 5,000 boxes and 50 groups. `tests/perf/scene/region-render.bench.ts` times both
exports' planning and the PDF.

| File | Change |
|---|---|
| `exporting.ts` | New: the formats Stoat registers, the painters an export registers, and `exportBoxes`. |
| `commands.ts`, `menus.ts` | The three export commands, under File, then Export. |
| `Stoat.tsx` | Registers SVG and PDF while mounted; the paper's color comes from `document.ts`. |
| `document.ts` | `PAPER`; the session's keys carry this chapter's number. |
| `drawBox.ts`, `preset.ts` | `STOAT_PAINTERS`, the list the preset installs and an export registers. |

## Testing the step

```tsx
--8<-- "stoat/src/steps/40-export/Stoat.browser.test.tsx"
```

Each test builds Stoat's first document with `createFirstScene`, mounts no app, and calls `exportBoxes` as the
command does, collecting its warnings. The SVG test parses the file and finds the page's rect as its view box, an
element in each box's fill, and the lane's title as text. The PNG test decodes the image, checks it is twice the
page's size, and reads a box's fill inside the box and the paper's color between the page's corner and the nearest
thing on it, every point worked out from the poses. The PDF test reads the header, counts a page dictionary for each
page of the document, an image in the file, and the labels' family among the warnings, drawn as an image. They run in a browser because PNG and PDF
draw through WebGL 2, which jsdom does not have.
