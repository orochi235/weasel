# @weasel-js/pdf

PDF documents from weasel draw commands: vector paths, shadings, images, and
embedded fonts with selectable text, and regions of a `@weasel-js/core` scene
written through it.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/pdf).

## Install

```sh
npm install @weasel-js/pdf
```

## Usage

```ts
import { registryFontSource, writePdf } from '@weasel-js/pdf';

const { bytes, skipped } = await writePdf(
  [{ width: 612, height: 792, commands }],
  { fonts: registryFontSource, title: 'Chart' },
);
```

Page units are points, with the origin at the top left and y growing downward.
`registryFontSource` reads the faces registered with `@weasel-js/font`, whose
outlines must be registered for text to embed. `writePdf` rejects an empty
page list.

Each page may carry a `label`, which a viewer shows in place of its number;
the pages without one are numbered.

## Exporting a scene

`exportRegionsPdf(scene, regions, opts)`, from the `@weasel-js/pdf/export` entry, writes each world-space region of a
core scene as a page of one PDF, in order, at 0.75 points per unit (96 units
to the inch), labeled with its region's `name`. It answers the `Blob`; what it
left out, each `skipped` entry and each picture or face that failed to load,
goes to `onDiagnostic`, and `strict: true` writes nothing then, rejecting with
`ExportIncompleteError`. `compress: false` leaves its streams readable.
It draws the document through core's renderer, so the painters and fonts are
the caller's to register, and needs WebGL2 and `OffscreenCanvas`; annotation
layers are left out. That entry is the only one that reads core and `@weasel-js/export`, both
optional peers: `writePdf` and the main entry need neither, nor React. `background` is painted under each page (default none),
and `title` and `lang` are passed to `writePdf`.

`registerPdfExport()` registers this as `@weasel-js/export`'s `pdf` format, which
takes several regions: `exportPages(scene, placedPagesOf(scene), 'pdf', opts)`
answers the `Blob`. It returns the disposer.

## What is drawn

Written natively, as vectors: paths, solid fills, gradient shadings (with soft
masks for transparency), strokes (native, or outlined where PDF cannot express
them) with their markers, images, sprites, tiling patterns, text as Type0 fonts
with a ToUnicode map, color matrices, and isolated groups. A color matrix applies to an isolated group's finished
surface and to an image as sampled, so where it clips, reads alpha, or changes alpha other than by fading an
isolated group, that group goes to the hook below. So does an image, sprite, or texture fill drawn larger than
a raster's pixels and smoothed, under a matrix that reads or changes alpha or maps one of its texels' channels
outside 0 to 1; one whose texels the matrix keeps inside 0 to 1, or drawn with `nearest` sampling, stays an image.

Handed to the `rasterize` hook: effects groups, shader commands, fills in a
registered paint kind, glyphs only the renderer can draw (a color glyph, or one whose face has neither a font file
nor outlines), what a color matrix cannot be drawn on natively (above: an isolated group, and an
enlarged smoothed image, sprite, or texture fill whose texels it clamps), and groups
with a Porter-Duff `composite` other than `source-over`, which PDF has no operator for. Without a hook the first four are
skipped, a color matrix is approximated, and a composite is drawn source-over.

```ts
rasterize(commands, rect, scale, view) => Promise<{ width, height, data }>
```

`rect` is the region in page points, `scale` the pixels per point, and `view`
the page's `view`, which `world`-unit paint in `commands` resolves through.
`data` is straight RGBA, top-down. The hook draws `commands` in order onto a
clear raster, and the pixels are placed as they come: `commands` hold what is drawn inside a group
carrying the transform, alpha, and color matrix of every group around it.

For glyphs, the text command is the whole of its text with `inkCells` naming the cells to draw. A hook that
draws text itself, rather than through `commandRasterizer`, lays all of it out and puts ink down for those
alone. The image reaches over all of their ink, past their slots included.

For a composite group, `commands` are the page up to and including that group,
so the raster is the group composited onto what it was drawn over. It is placed
on white paper over the group's bounds, or over the whole page for an operator
that clears what the group leaves empty (`source-in`, `source-out`,
`destination-in`, `destination-atop`, `copy`). An isolated group holding a
composite is rasterized whole.

Each TrueType face is embedded as a subset of the glyphs the document draws;
`subsetFonts: false` embeds it whole. A face registered from a WOFF file embeds
as the TrueType face it wraps. A face that is CFF-only, restricted (`fsType` 0x0002), bitmap-only (`fsType`
0x0200), or unreadable is drawn as glyph outlines instead, so its text is not selectable.

## `skipped`

Each entry is `{ kind: 'glyph' | 'command' | 'font', detail }`. It reports:

- an effects group, shader command or registered-paint fill with no `rasterize` hook, a composite group with none (drawn source-over), or a raster whose hook threw or returned the wrong number of pixels;
- an image that could not be read, and a texture that cannot be drawn;
- a glyph nothing can draw: a slot the layout left empty, or, with no `rasterize` hook, a color glyph or one with no font file and no outline;
- a face whose text is drawn as an image through the hook, once per face, as kind `font`;
- a face that could not be read for embedding or is not well-formed TrueType, once per face; its text is drawn as outlines;
- a command holding NaN or an infinity, which is left out whole;
- the approximations below, except the stroke width.

## Known approximations

- A `{ px }` stroke width under an anisotropic view uses the mean scale.
- A `vertexColors` stroke uses a single paint, and a `vertexColors` fill its solid fill, gradient, or texture; a
  fill in a registered paint kind is rasterized with its vertex colors.
- With no `rasterize` hook, a color matrix an isolated group cannot carry applies to its children one by one, and
  one that clamps an enlarged image's, sprite's, or texture fill's texels applies to them before they are smoothed,
  so a band between a clamped texel and its neighbor shows a color the renderer does not. A bitmap drawn
  smaller than its pixels has them put through its matrix first, hook or none.
