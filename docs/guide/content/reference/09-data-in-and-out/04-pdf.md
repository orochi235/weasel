---
packages: [pdf]
---

# 9.4 PDF

`@weasel-js/pdf` writes PDF files from draw commands ([§4.1](../04-drawing/01-draw-commands.md)), the same lists the
renderer draws. `writePdf` takes pages of commands and answers the file's bytes and a list of what it left out. Paths,
strokes, gradients, images, and text are written natively: vector paths, PDF shadings, image objects, and text in
embedded TrueType faces that a reader can select and search. What PDF has no operator for is handed to a `rasterize`
hook the caller supplies and placed as an image. `exportRegionsPdf` writes regions of a scene through `writePdf`, one
page each, and `registerPdfExport` registers that as `@weasel-js/export`'s `pdf` format.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/pdf` | `writePdf`, `WritePdfOptions`, `PdfPage`, `PdfResult`, `PdfSkip`, `RasterPixels`, `registryFontSource`, `PdfFontSource` | Neither optional peer, and no React. |
| `@weasel-js/pdf/export` | `exportRegionsPdf`, `ExportRegionsPdfOptions`, `registerPdfExport`, `PDF_EXPORT`, `PdfExportOptions` | `@weasel-js/core` and `@weasel-js/export`, both optional peers of the package. |

The package's own code uses no React. The `/export` subpath imports `@weasel-js/core`'s root, which needs React
([§1.2](../01-orientation/02-packages.md)); the root entry does not import core at all. The package depends on
`@weasel-js/font`, `@weasel-js/geom`, `@weasel-js/paint`, `@weasel-js/registry`, `@weasel-js/renderer`,
`@weasel-js/stroke`, and `@weasel-js/text`. Writing needs `CompressionStream` unless `compress` is `false`, and reading
an image's pixels needs `OffscreenCanvas` unless the caller passes `readPixels`.

Draw commands and their coordinate spaces are [§4.1](../04-drawing/01-draw-commands.md). Regions, the format registry,
and diagnostics are [§9.2](02-export.md). Paints, gradients, and strokes are
[§2.2](../02-foundations/02-paint-and-stroke.md); faces and their outlines are [§7.3](../07-text/03-fonts.md). SVG is
[§9.3](03-svg.md), raster files [§9.5](05-raster.md), and print and one-bit output
[§9.6](06-print-and-one-bit-output.md).

## `writePdf`

```ts
function writePdf(pages: readonly PdfPage[], opts: WritePdfOptions): Promise<PdfResult>;

interface PdfPage {
  width: number;
  height: number;
  commands: readonly DrawCommand[];
  view?: GlMat3;
  label?: string;
}

interface PdfResult { bytes: Uint8Array; skipped: readonly PdfSkip[] }
```

One PDF page per entry of `pages`, in order.

- **Page units are points**, with the origin at the top left and y growing down: a page's commands are in the same
  frame a renderer's top-level list is in, with points for CSS pixels. Every content stream opens with the flip
  (`pageFlip`) that puts PDF's y-up space under it, and the media box is `[0, 0, width, height]`.
- **`view` is what `units: 'world'` paint resolves through**, as the renderer's `viewMatrix` is. Left out, world-unit
  paint falls back to the page's frame.
- **`label` is what a viewer shows in place of the page number.** When any page has one, the catalog gets a
  `/PageLabels` tree, and a page without one is labeled with its number. When none has one, no tree is written.
- **It rejects** on an empty `pages` (`pdf: a document needs at least one page`) and on a page whose width or height
  is not finite or is under 0.0001, the finest length a media box written to four decimals holds. Anything a command
  cannot be written with is reported in `skipped`, not thrown.
- **The file is PDF 1.7**, its info dictionary's `/Producer` is `weasel`, and its streams are FlateDecode-compressed
  unless `compress` is `false`.
- **Image bitmaps are held** (`holdImageBitmaps` from `@weasel-js/renderer`) for the whole write, so a bitmap the
  commands name is not freed across an `await`.
- **Numbers are written to four decimals**, never in exponent form, and more finely under a `cm` that scales down, so
  each coordinate lands within 1e-4 of a point.

### Options

| Option | Type | Default | Meaning |
|---|---|---|---|
| `fonts` | `PdfFontSource` | required | Where faces to embed and glyph outlines come from. `registryFontSource` reads `@weasel-js/font`'s registry. |
| `subsetFonts` | `boolean` | `true` | Each face carries only the glyphs the document draws. `false` embeds each face whole. |
| `title` | `string` | none | The info dictionary's `/Title`. |
| `lang` | `string` | the language every run of text shares | The document's language, a BCP 47 tag, written as the catalog's `/Lang`. When the runs do not share one, the document has none. |
| `compress` | `boolean` | `true` | Deflate every stream. `false` leaves them readable. |
| `readPixels` | `(image: ImageBitmap | HTMLImageElement) => RasterPixels` | an `OffscreenCanvas` 2D read | How an image's pixels are read. |
| `rasterize` | `(commands, rect, scale, view) => Promise<RasterPixels>` | none | Draws what PDF cannot express (below). Without it, those commands are skipped. |

```ts
interface RasterPixels { width: number; height: number; data: Uint8ClampedArray } // straight RGBA, top-down
```

### The `rasterize` hook

```ts
rasterize?: (commands: readonly DrawCommand[], rect: Rect, scale: number, view: GlMat3 | undefined) => Promise<RasterPixels>;
```

The hook draws `commands`, which are in the page's frame, in order onto a clear raster of `rect` (in points) at
`scale` pixels per point. `view` is the page's `view`. The writer always asks for `scale` 2. It folds the returned
pixels through the color matrix in force, draws them at the alpha in force, and places them over `rect` as an image.
A hook that throws, or returns a pixel count that is not `width × height × 4`, leaves that raster out and reports it.

| Handed to the hook | `commands` | `rect` |
|---|---|---|
| A group with `effects` | The group, moved into the page's frame, without its alpha, color matrix, or composite | The group's drawn bounds |
| A `shader` command | The command | Its `bounds`, grown to whole points and clamped to the page |
| A path filled in a registered paint kind | The fill alone, vertex colors and all | The fill's bounds |
| A group with a `composite` other than source-over | The page up to and including that group, less what was dropped | The group's bounds, or the whole page for an operator that clears what the group leaves empty |
| An isolated group whose children hold such a composite | The group, as for `effects` | The group's bounds |
| A `text` command with glyphs only the renderer draws ([below](#when-text-falls-back-to-outlines)) | The command, without its decorations, in a group carrying the page's frame and, when the rest of it is written as text, a rect clip around those glyphs' slots on their line | The group's drawn bounds |

For a composite group the raster is the group composited onto what was drawn before it, so it is placed over white
paper and replaces what is under it. The operators that take the whole page are those whose destination factor is
neither `one` nor `one-minus-source-alpha`: `source-in`, `source-out`, `destination-in`, `destination-atop`, and
`copy` among the named ones.

`@weasel-js/core`'s `commandRasterizer(session)` builds a hook that draws through a raster session; that is the hook
`exportRegionsPdf` passes.

## Paths and strokes

**Fills.** A rect is written with `re`; any other path through its construction operators, corners resolved first and
each quadratic raised to a cubic. A polygon with `fillRule: 'evenodd'` fills with `f*`, anything else with `f`. Open
subpaths are closed where the path's fill covers them (`fillsOpenSubpaths`) and left out where it does not. A path
whose fill covers nothing writes no fill. A solid fill sets its color with `rg` and its alpha through an `ExtGState`.

**Strokes are native where PDF strokes as the renderer does**, and otherwise filled as an outline:

| Written | When |
|---|---|
| Natively, with `S` | Solid paint, `align` absent or `'center'`, and no `vertexWidths`, `nib`, or `vertexColors` |
| As a filled outline (`strokeToPath`) | Any other stroke: a gradient or texture paint, an inside or outside `align`, a nib, per-vertex widths, or vertex colors |

A native stroke takes the renderer's rules for the numbers PDF would read differently:

- **Width.** `{ px }` lengths are resolved at the exact scale in force. A width too fine to write is written as the
  finest one that is not zero, since PDF draws `0 w` as a device-pixel hairline. A stroke whose width is not positive
  draws nothing.
- **Caps and joins** map to PDF's: `butt`, `round`, `square`; `miter`, `round`, `bevel`. The miter limit defaults to 4
  and is written as at least 1, since PDF refuses less.
- **Dashes.** An all-zero or negative dash, or one too fine for the path's length, strokes solid, as in the renderer;
  a non-finite dash draws no line, though its heads are still drawn. The dash phase is wrapped into one cycle.
- **Trim.** The trimmed window is cut from the path, and each piece is stroked as its own run.
- **Markers.** Heads are written as their own commands after the line. Under an outline, which already holds every
  head part in the line's paint, only the parts in their own paint follow. A stroke with no paint still draws its
  heads.

## Groups

| Group field | How it is written |
|---|---|
| `transform` | A `cm` inside `q … Q`. |
| `clip` | The region a fill of the clip path covers, with `W` or `W*`, as the renderer clips through the fill mesh. |
| `alpha` | Multiplied into the alpha of everything inside, unless the group is isolated. |
| `colorMatrix` | Composed with the enclosing ones and folded into every color and image pixel written inside; nothing in the file carries the matrix itself. |
| `isolate` | A transparency group form XObject (`/S /Transparency`, isolated), drawn at the group's alpha, so the alpha lands on the finished surface. A color matrix's alpha offset (entry 19) is not drawn, and is reported. |
| `effects` | Rasterized whole through the hook. |
| `composite` | Source-over is ordinary drawing. Any other operator is rasterized through the hook; with no hook, the group is drawn source-over and reported. |

Groups nested more than 512 deep (`NESTING_LIMIT`) are not drawn below that depth, and the cut is reported.

## Shadings and color

The color space is `DeviceRGB` throughout. Every color written passes through one function that applies the color
matrix in force and the paint's `opacity`, so a paint's alpha, its opacity, and the group alpha multiply.

| Paint | Written as |
|---|---|
| `linear-gradient` | An axial shading (type 2), extended at both ends. A zero-length segment paints the ramp's start everywhere, as the renderer does. |
| `radial-gradient` | A radial shading (type 3) from radius 0 to the gradient's radius about its center, extended at both ends. |
| `conic-gradient` | A triangle mesh shading (type 4) of 360 wedges about the center. A wedge strays at most half a slice from the angle the renderer takes. |
| `texture` | A tiling pattern (type 1) over the registered texture's image. Nothing is drawn, and the skip is reported, when the texture is not registered or its placement has no inverse. |
| A registered paint kind | Rasterized through the hook. |

A gradient fill clips to the path and paints the shading under it, drawn through a radial or conic gradient's `transform`. The ramp is written as linear pieces, flat past the
end stops.

- **Interpolation.** A ramp with `interpolate` other than `'rgb'`, or a span with an `ease`, is cut into as many pieces as
  keep PDF's own RGB blend within about two 8-bit levels of it: 24 over the whole ramp to begin with, and more wherever
  it bends, up to a limit an `ease` that turns many times or overshoots far can run past. A `steps` easing stays hard.
- **Alpha.** When every stop shares one alpha, it becomes the fill's constant alpha. Otherwise the alpha goes in a soft
  mask: a luminosity group painting a `DeviceGray` copy of the shading. A span between two different nonzero alphas is
  sampled into at least 16 pieces, since the renderer blends premultiplied. A transparent stop lends no color: each side of it
  takes its neighbor's.
- **Units.** `local` paint is in the path's own frame; `world` paint resolves through the page's `view`; anything
  else is in the page's frame. A paint space with no inverse paints nothing.

## Images

`image` and `sprites` commands are written as image XObjects: 8-bit `DeviceRGB` samples, with the alpha as an 8-bit
`DeviceGray` soft mask when any pixel is translucent. Both are deflated with the rest of the file's streams; nothing is
passed through in its source format. The source is an `ImageBitmap` or an `HTMLImageElement`, read to straight RGBA by
`readPixels`.

- **One object per image** across the whole document, for each sampling and color matrix it is drawn with.
- **`sampling: 'nearest'`** turns the image's `/Interpolate` off; anything else leaves it on.
- **A sprite** is one placement of the shared image, clipped to its destination rect, at its own opacity times the
  alpha in force. A negative source width or height flips it on that axis. A source rect reaching past the bitmap is
  drawn as the renderer's clamp to edge draws it, the part past each edge filled with that edge's texels.
- **An image whose pixels cannot be read**, or whose read returns the wrong number of pixels, is left out and
  reported.

## Text

A `text` command is laid out exactly as `drawText` lays it out (`cachedLayoutRuns`, then `verticalAlignOffset`), and
each glyph is written at its laid-out position. A `text-layer` command writes each of its texts the same way.

**Faces embed as Type0 fonts.** Each face is a `CIDFontType2` descendant with `Identity-H` encoding, its program in
`/FontFile2`, its advances in `/W`, and a `/ToUnicode` map so that text copies and searches as the code points it was
drawn for. A subset carries only the glyphs the document draws, plus `.notdef` and the components those glyphs are
built from, and its name takes a six-capital tag unique in the document. A face whose OS/2 `fsType` forbids subsetting
(bit 8, 0x0100) is embedded whole.

**One text object holds one segment**: a run of glyphs on one line in one run, face, size, and baseline. Where the
layout's step differs from the face's advance, the gap is written as a `TJ` adjustment.

| Feature | Written as |
|---|---|
| Synthetic italic | A shear in the text matrix. |
| Synthetic bold | Fill and stroke text mode with the fill color, when the fill is solid and opaque and the run has no stroke; otherwise the glyphs are painted from their outlines over invisible text. |
| Solid fill and a native stroke | One text object in fill-and-stroke mode. |
| A gradient or texture fill | The text as a clip (mode 7), with the paint filled over the glyphs' ink box. |
| A stroke that is not native, or a trimmed stroke | The fill as text and the stroke painted from the glyphs' outlines; with no fill, invisible text under outline strokes. |
| A turned glyph | A text object of its own, turned about its pen. |
| A shaped cluster | Its glyphs, with the cluster's text on its widest glyph; a left-to-right cluster of several glyphs is marked with `/ActualText`. |
| Underlines and other decorations | Rect paths in the decoration's fill. |
| A run with a `lang` other than `opts.lang` | Its text inside a `/Span` marked with that `/Lang`. |

**Space separators are written as glyphs** where the face has one, so a reader finds word breaks; they never ink. Other
whitespace and default-ignorable code points are left out without a report, as is a glyph at size 0 or in a run with
neither fill nor stroke ink.

### When text falls back to outlines

A glyph is drawn from its outline, as a path, and is not selectable, when its face cannot embed:

- the font source has no embedding for it (`registryFontSource` has none until the face's outlines are registered and
  loaded);
- its outlines are CFF rather than TrueType;
- its `fsType` makes it not embeddable: bitmap-only (0x0200), or Restricted (0x0002) with no looser permission beside
  it;
- the source threw reading it, or the face is not well-formed TrueType; these two are reported once per face as a
  `font` skip;
- or the face has no glyph for the code point.

The outline comes from `fonts.outline(family, weight, style, cp)`, em-space SVG path data, or from the shaped cluster's
own path, placed and faked bold or oblique as the renderer's outline tier places it. A glyph with no outline either,
such as one in a canvas-tier face (set by name, with no file), is drawn through the `rasterize` hook and placed as an
image: the whole command when none of it is written otherwise, else the command cut to those glyphs' slots on their
line, so ink reaching past the line box is cut there too. It is reported once per face as a `font` skip saying its text
is drawn as an image. Without the hook, or when the outline source threw, the glyph is reported and left out, and the
glyphs after it keep their positions. A color glyph, and a slot the layout left empty, are reported and left out
whatever the face.

### `PdfFontSource`

```ts
interface PdfFontSource {
  embedding(family: string, weight: number, style: FontStyle): Promise<FaceEmbedding | null>;
  outline(family: string, weight: number, style: FontStyle, cp: number): string | null;
}
```

`registryFontSource` is `{ embedding: fontEmbedding, outline: glyphOutline }` from `@weasel-js/font`. A face registered
from a WOFF file embeds as the TrueType face it wraps. A source of your own answers `null` from `embedding` to have a
face drawn as outlines without a report.

## `exportRegionsPdf` and the `pdf` format

```ts
function exportRegionsPdf(scene: ExportScene, regions: ExportRegions, opts?: ExportRegionsPdfOptions): Promise<Blob>;
function registerPdfExport(): () => void;
```

Each region of `scene` becomes a page of one PDF, in the order given, `region × 0.75` points in size (72 points to the
inch over 96 world units to the inch), labeled with the region's `name`. Regions, `ExportScene`, and how a region is
read from one revision of the document are [§9.2](02-export.md#regions).

| Option | Default | Meaning |
|---|---|---|
| `background` | none | The color painted under each page, or a function reading it from the document drawn. Painted as a rect over the whole page. |
| `title` | none | Passed to `writePdf`. |
| `lang` | the language every text shares | Passed to `writePdf`. |
| `compress` | `true` | Passed to `writePdf`. |
| `onDiagnostic` | none | Hears each thing left out, once ([§9.2](02-export.md#diagnostics)). |
| `strict` | `false` | Reject with `ExportIncompleteError` when anything was reported. |

- **A page is drawn as the renderer would draw the region** at 0.75 pixels per unit: its commands come from core's
  `planPixelRender`, after `warmRender` has loaded what the region needs. The painters and fonts are the caller's to
  register, each font's outlines included. Annotation layers are left out.
- **Text embeds through `registryFontSource`**, and what PDF cannot draw is rasterized through `commandRasterizer` on a
  raster session, which needs WebGL2 and `OffscreenCanvas`.
- **Each `skipped` entry becomes a diagnostic** with `subject: 'pdf'`: a `glyph` or `font` skip as `kind: 'font'`,
  a `command` skip as `kind: 'unsupported'`. A strict export builds the file and then rejects.
- **It answers a `Blob`** of type `application/pdf`.

`PDF_EXPORT` is the format: id `pdf`, label "PDF Document", `application/pdf`, extension `pdf`, `multiRegion: true`,
reading `title`, `lang`, and `compress` beyond the shared options. `PdfExportOptions` is `ExportOptions` with those
three. `registerPdfExport()` registers it as a fallback and returns the disposer
([§9.2](02-export.md#the-format-registry)).

## `skipped` and known approximations

```ts
interface PdfSkip { kind: 'glyph' | 'command' | 'font'; detail: string }
```

`skipped` lists, in the order met, what the writer left out or drew differently. `detail` is a sentence for a person.

| `kind` | Reported for |
|---|---|
| `command` | An effects group, a shader command, or a registered-paint fill, with no `rasterize` hook. |
| `command` | A composite group with no hook, drawn source-over. |
| `command` | A raster whose hook threw or returned the wrong number of pixels. |
| `command` | An image that could not be read, or whose pixels did not fit its size; a texture that cannot be drawn. |
| `command` | A command holding NaN or an infinity, left out whole. |
| `command` | Groups nested past 512 deep. |
| `command` | Vertex colors approximated, and an isolated group's color matrix alpha offset (below). |
| `glyph` | A glyph nothing can draw: a color glyph, a slot the layout left empty, or one with no outline where outlines are the fallback. |
| `font` | A face that could not be read for embedding or is not well-formed TrueType, once per face; its text is drawn as outlines. |

A command with a non-finite number is rolled back whole: what it had written to the stream and the objects it had
allocated are dropped, and a raster of the page made later leaves it out too.

**Approximations:**

- A `{ px }` stroke width under a view that scales x and y differently uses the mean scale. This one is not reported.
- A `vertexColors` stroke is drawn in its single paint; a `vertexColors` fill in its solid fill, gradient, or texture.
  A fill in a registered paint kind is rasterized with its vertex colors.
- An isolated group's color matrix alpha offset is not drawn.
- A conic gradient is 360 wedges, and a ramp interpolated in a space other than RGB, or with an `ease`, is
  sampled into stops blended in RGB.
- A `tile` command is not written: a baked tile lives in one renderer's textures, so an export draws its layer live
  instead. This is not reported.

## Who calls it

`apps/draw/src/exportPage.ts` registers `pdf` beside `svg` in `registerDrawExports`, then writes pages with
`exportPages(scene, pages, format.id, opts)` from `@weasel-js/export`. `@weasel-js/diagram-formats`'
`exportPagesPdf(scene, pages, opts)` (`packages/diagram/diagram-formats/src/pageSvg.ts`) calls
`exportRegionsPdf(scene, regions, { ...opts, background: pageBackground(opts.background) })`, painting the diagram
theme's page color unless told otherwise.

## Read from

`packages/pdf/src/index.ts`, `export.ts`, `writePdf.ts`, `regionsPdf.ts`, `drawCommands.ts`, `pathOps.ts`,
`strokeOps.ts`, `groupOps.ts`, `shading.ts`, `color.ts`, `images.ts`, `deflate.ts`, `num.ts`, `content.ts`,
`objects.ts`, `textOps.ts`, `textSegment.ts`, `textOutlines.ts`, `latin1.ts`, `fonts/fontSource.ts`,
`fonts/embedFont.ts`, `fonts/subset.ts`, and `fonts/toUnicode.ts`, with the package's `package.json`, `tsup.config.ts`,
and `README.md`; `packages/font/src/outline/parsing/OutlineFace.ts` and `fontEmbedding.ts`;
`packages/renderer/src/effects/compositeOp.ts`; `packages/core/src/canvas/headless/commandRasterizer.ts`;
`packages/export/src/exportTypes.ts`; and, for the callers, `apps/draw/src/exportPage.ts` and
`packages/diagram/diagram-formats/src/pageSvg.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: the subsetter's table handling and checks
(`checkTrueType`, `subsetTrueType`), the precision rules of the content stream (`affinePlaces`), and the text
writer's handling of right-to-left marks for extractors (`textObject` in `textSegment.ts`).
