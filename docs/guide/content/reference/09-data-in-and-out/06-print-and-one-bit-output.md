---
packages: [dither, p-touch]
---

# 9.6 Print and one-bit output

One-bit output is a picture reduced to ink and no ink, one decision per dot of a printer or a one-bit panel. weasel
makes it in two places: `@weasel-js/dither` turns rendered pixels into an ink mask on the CPU, and shows the same
quantization live on the canvas as a renderer effect; `@weasel-js/p-touch` takes a region of a scene to a Brother
P-touch label, either printed from the browser or written as an `.lbx` file whose rects, lines, and text stay
editable in P-touch Editor.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/dither` | `ditherPixels`, `maskToRgba`, `protectMask`, `protectRects`, `dither`, `deviceGrid`, `createProtectTexture`, and the types `DitherMethod`, `DitherPixelsOptions`, `DitherOptions`, `DeviceGrid`, `ProtectTexture`, `Rgb`, `Rgba`, `RgbaImage` | `@weasel-js/geom` and `@weasel-js/renderer` as dependencies; no peers. The live effect needs WebGL 2 or WebGPU. |
| `@weasel-js/p-touch` | `renderLabel`, `labelRenderPlan`, `labelGrid`, `printableBand`, `printLabel`, `labelRaster`, `sliceAtCuts`, `TAPES`, `tapeForWidthMm`, `tapeNamed`, `sceneToLbx`, `writeLbx`, `lbxConfig`, `lbxObjectsCommand`, their types, and from obwat `createBrotherPrinter`, `NoGrantedDeviceError`, `Printers` | `@weasel-js/core` as a required peer, and a browser: WebGL 2 to render, WebUSB or Web Serial to print. |

Each package has one entry, its root. `@weasel-js/dither`'s code uses no React and imports nothing from core, so it
needs no React. `@weasel-js/p-touch`'s own code uses no React either, but it imports `@weasel-js/core`'s root, which
needs it ([§1.2](../01-orientation/02-packages.md)). p-touch also depends on `@weasel-js/dither`, `@weasel-js/paint`,
`@weasel-js/text`, and two libraries outside weasel: obwat, which drives the printer, and bil-lbx, which builds the
`.lbx` file.

Rendering a region to RGBA is [§4.10](../04-drawing/10-rendering-off-screen.md#to-pixels) and
[§9.5](05-raster.md). How a group or a layer group runs effects is
[§4.9](../04-drawing/09-images-shaders-and-effects-on-nodes.md#group-effects) and
[§4.5](../04-drawing/05-render-layers-and-slots.md#layer-groups-and-effects). The pixel ratio is
[§4.11](../04-drawing/11-devices.md#pixel-ratio). Keeping marks on whole dots in the document itself, through the
output grid and a `QuantizeRule`, is [§3.12](../03-the-scene/12-changing-a-scene.md#quantizing). Export formats are
[§9.2](02-export.md), and PDF, which shares the `rasterize` hook `.lbx` writing uses, is [§9.4](04-pdf.md). The
lbx-editor app is [§16.2](../16-apps/02-outside-it.md).

## Dithering pixels

```ts
function ditherPixels(image: RgbaImage, options?: DitherPixelsOptions): Uint8Array;

interface RgbaImage { width: number; height: number; data: Uint8ClampedArray | Uint8Array } // top-down, straight RGBA
```

`image` quantized to ink: a new `Uint8Array` of `width × height` bytes in the image's row order, 1 for ink and 0
for none. `image` is not changed. `RgbaImage` is the shape `renderSceneToPixels` returns and `ImageData` holds.

| `DitherPixelsOptions` | Default | Meaning |
|---|---|---|
| `method` | `'threshold'` | A `DitherMethod`, below. |
| `threshold` | 128 | Gray, 0–255, below which a pixel is ink. |
| `background` | `[255, 255, 255]` | The `Rgb` (0–255 per channel) transparency composites over before gray is taken. |
| `protect` | none | One byte per pixel, nonzero for protected. |

| `DitherMethod` | A pixel is ink when its gray is below | Error carried |
|---|---|---|
| `'threshold'` | `threshold` | None. |
| `'bayer'` | `(m + 0.5) × 16 + (threshold − 128)`, where `m` is the 4×4 Bayer matrix entry at `(x mod 4, y mod 4)` | None. The matrix, row-major: 0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5. |
| `'floyd-steinberg'` | `threshold`, after the error diffused into it | 7/16 right; 3/16 down-left, 5/16 down, 1/16 down-right. |
| `'atkinson'` | `threshold`, after the error diffused into it | 1/8 each to the two pixels right, down-left, down, down-right, and two down: 6/8 of the error, the rest dropped. |

- **Gray** is Rec. 601 luma, `0.299 r + 0.587 g + 0.114 b`, of each pixel composited over `background` by its
  straight alpha. It is held as a float, so diffused error is not rounded.
- **Error diffusion** walks rows top to bottom and each row left to right. A pixel's error is its gray less 0 when
  it is ink, less 255 when not. Error that would land past the left, right, or bottom edge is dropped.
- **A protected pixel** quantizes at plain `threshold`, against a gray nothing diffused into, and sends no error on.
  Under `'threshold'` that is what every pixel does, so `protect` changes nothing there.
- **Throws `RangeError`** for an unknown method, a width or height that is not a nonnegative safe integer, a `data`
  whose length is not `width × height × 4`, a `protect` whose length is not `width × height`, or a NaN `threshold`.
  An image with no pixels returns an empty array.

### Masks

| Function | Returns |
|---|---|
| `maskToRgba(mask, width, height, colors?)` | The mask as straight RGBA, a new `Uint8ClampedArray`: `colors.ink` (default `[0, 0, 0, 255]`) where the mask is set and `colors.blank` (default `[0, 0, 0, 0]`) elsewhere. Both are `Rgba`, 0–255, straight alpha. Throws `RangeError` when `mask` is not `width × height` long. |
| `protectRects(items, protectedRect, grid)` | `Rect[]` in dot space: one unit per dot of `grid`, measured from `grid.origin`, which is the pixel space of an image rendered at the grid's resolution from its origin. `protectedRect(item)` answers a rect in document units, which may be larger than the item (a barcode's quiet zone), or `false` or `null` to leave the item to the dither. |
| `protectMask(rects, width, height)` | A protect mask, `width × height` bytes, 1 inside any of `rects` (in pixel space). Each rect rounds outward to whole pixels and is clipped to the image; an infinite width or height runs to the image's edge. |

`grid` is an `OutputGrid` from `@weasel-js/geom`: `{ pitch, origin: { x, y } }`, one dot's size and the corner of
dot (0, 0), in document units. To protect what an id render covers instead of rects, `idMask` from
`@weasel-js/renderer` answers a mask in the same shape.

## Seeing the output grid live

```ts
function dither(options?: DitherOptions): Effect[];
```

One effect pass that quantizes what a group or a layer group drew, for its `effects`. It runs on the GPU, where only
the ordered methods can: error diffusion depends on every pixel before it.

| `DitherOptions` | Default | Meaning |
|---|---|---|
| `method` | `'threshold'` | `'threshold'` or `'bayer'`. `'floyd-steinberg'` and `'atkinson'` throw an `Error` naming `ditherPixels`; any other value throws `RangeError`. |
| `threshold` | 128 | As in `ditherPixels`. NaN throws `RangeError`. |
| `background` | white | As in `ditherPixels`. |
| `ink` | `[0, 0, 0, 255]` | The `Rgba` drawn where a dot is ink. |
| `blank` | `[0, 0, 0, 0]` | The `Rgba` drawn elsewhere. |
| `grid` | `'screen'` | `'screen'`, one dot per device pixel, or a `DeviceGrid` from `deviceGrid`. |
| `protect` | none | `{ texture, width, height }`, a mask in dot space, as `createProtectTexture` resolves. With the screen grid it throws: a mask in dots needs an output grid. |

```ts
function deviceGrid(grid: OutputGrid, view: View, dpr: number): DeviceGrid;

interface DeviceGrid { pitch: readonly [number, number]; origin: readonly [number, number] } // device pixels
```

`grid` placed where `view` at `dpr` draws it, in device pixels of the drawing buffer from its top left: pitch
`grid.pitch × view.scale × dpr` and origin `(grid.origin − view) × view.scale × dpr`, per axis. A flipped axis gives a
negative pitch, so dot 0 stays at the grid's document origin. In a `LayerGroup`'s effects thunk, `dpr` is
`dims.dpr`; in a node's draw it is `ctx.pixelScale / max(|view.scale.x|, |view.scale.y|)`, since `pixelScale` is
unsigned and taken from the larger axis.

```ts
const layerGroup = {
  id: 'print',
  layers: ['scene'],
  effects: (view, dims) => dither({ method: 'bayer', grid: deviceGrid(grid, view, dims.dpr) }),
};
```

What the pass does per device pixel:

| Dot size on screen | Gray read | Bayer cell |
|---|---|---|
| At least one device pixel on both axes | The mean of the dot's footprint over `ceil(|pitch|)` taps per axis, at most 4×4; a tap past the buffer reads transparent. Every pixel of a dot gets the same answer. | The dot's index. |
| Under one device pixel on either axis | The pixel itself, quantized alone: such a dot cannot be shown. | The device pixel's own. |

- **The effect's fields.** `reach` is 0 on the screen grid and `ceil(max(|pitch.x|, |pitch.y|))` on an output grid.
  `screenAnchored` is set under Bayer or any output grid: the result depends on where each pixel lies in the
  buffer, so the group is drawn again on a pan rather than moved.
- **A far origin.** The shader works in 32-bit floats, so `dither` moves the grid's origin by whole Bayer cells (4
  dots) to within one cell of the buffer's top left and passes the dots it moved by apart, which keeps dot numbering
  and the protect mask's indices exact. The offset is clamped at 2^23 dots.
- **A protected dot** is the one at its grid index in the mask, red above one half; it quantizes at plain
  `threshold`. Dots outside the mask's `width × height` are not protected.
- **Two backends.** The program is registered once at import as `weasel:dither`, in GLSL for WebGL 2 and WGSL for
  WebGPU, both embedding the same Bayer matrix and luma weights as `ditherPixels`.

```ts
function createProtectTexture(mask: Uint8Array, width: number, height: number): Promise<ProtectTexture>;

interface ProtectTexture { texture: TextureHandle; width: number; height: number; dispose(): void }
```

Uploads a dot-space protect mask, `protectMask(protectRects(…), width, height)`, as a registered texture, one texel
per dot. `dispose()` unregisters it and closes its bitmap; the caller disposes it when the mask changes or the view
goes. It throws `RangeError` when `mask` is not `width × height` long, and needs `createImageBitmap` and `ImageData`.

## Labels

A label is a region of a scene in points. It runs along x for its `length` and down y across the tape, from its
`origin`.

```ts
interface LabelGeometry {
  length: number;                 // points along the tape
  tape: Tape;
  media: MediaSpec;               // the printer's geometry for this tape
  origin?: { x: number; y: number }; // the label's top-left corner in the scene; default (0, 0)
}
```

### Tapes and media

```ts
interface Tape { name: string; widthMm: number; widthPt: number; format: number }
```

`TAPES` lists every tape width an `.lbx` file carries, narrowest first:

| `name` | `widthMm` | `widthPt` | `format` |
|---|---:|---:|---:|
| `'3.5mm'` | 3.5 | 10.0 | 257 |
| `'6mm'` | 6 | 17.0 | 258 |
| `'9mm'` | 9 | 25.5 | 264 |
| `'12mm'` | 12 | 33.6 | 259 |
| `'18mm'` | 18 | 51.0 | 260 |
| `'24mm'` | 24 | 68.0 | 261 |
| `'36mm'` | 36 | 102.0 | 262 |

`widthMm` comes from the name, not from `widthPt`. `tapeForWidthMm(mm)` answers the tape of that width, else the
one whose width rounds up to it (a printer's status names the 3.5mm cassette 4), else `undefined`.
`tapeNamed(name)` answers by name, or `undefined`.

`MediaSpec` (obwat) is `{ dpi, printheadDots, printableDots, tapeWidthMm }`. Get it from the printer with
`queryMedia()`, or from the model's profile, `Printers.ptP710bt.media(tapeWidthMm)`: 180 dpi, a 128-dot printhead,
and the printable dots for each width.

| Tape (mm) | 3.5 | 6 | 9 | 12 | 18 | 24 | Other |
|---|---:|---:|---:|---:|---:|---:|---|
| `printableDots` | 24 | 32 | 50 | 70 | 112 | 128 | `min(128, round(mm / 25.4 × 180))` |

### Geometry

| Function | Answers |
|---|---|
| `printableBand(tape, media)` | `{ y, height }` in points from the tape's top edge: the strip the printhead reaches, `printableDots × 72 / dpi` tall and centered across `tape.widthPt`. Content outside it does not print. Throws a `RangeError` when `media.tapeWidthMm` is neither `tape.widthMm` nor its whole-millimeter ceiling, and so do the functions built on it. |
| `labelRenderPlan(geometry)` | `{ sourceRect, scale }` for `renderSceneToPixels`: the printable band of the label, at `dpi / 72` pixels per point on both axes, so the image is `printableDots` tall and one pixel per dot long. |
| `labelGrid({ tape, media, origin? })` | The printer's `OutputGrid` in scene units: pitch `72 / dpi`, origin at the label's x and the top of the printable band. Hand it to `protectRects`. |

### Rendering

```ts
function renderLabel<TData, TLayer extends string, TPose>(args: RenderLabelArgs<TData, TLayer, TPose>): Promise<RasterImage>;
type RenderLabelArgs<TData, TLayer, TPose> = LabelGeometry & Omit<RenderSceneToPixelsArgs<TData, TLayer, TPose>, 'sourceRect' | 'scale'>;
```

The label as straight RGBA at the printer's resolution, through `labelRenderPlan`. Everything else is
`renderSceneToPixels`'s ([§4.10](../04-drawing/10-rendering-off-screen.md#to-pixels)): `scene`, `drawOne`, `layers`,
and the rest pass through. `background` defaults to `'#ffffff'`, not transparent. It awaits `warmRender` first, so
the fonts and paint kinds the scene draws with are loaded.

### Printing

```ts
function printLabel(opts: PrintLabelOptions): Promise<PrinterStatus>;
```

| `PrintLabelOptions` | Default | Meaning |
|---|---|---|
| `printer` | required | A `BrotherPrinter` from `createBrotherPrinter`. |
| `image` | required | The label at one pixel per dot, `media.printableDots` tall: what `renderLabel` returns. |
| `media` | required | The `MediaSpec` it was rendered for. |
| `autoCut` | `true` | Cut after each page and at the end. |
| `cuts` | `[]` | Where to cut, in points along the label from its leading edge. |
| `dither` | a plain threshold | `DitherPixelsOptions` for turning gray into dots; a `protect` mask's rects are placed with `labelGrid`. |
| `requestDevice` | `false` | When no printer has been granted, show the browser's device picker and print to what is chosen, rather than rejecting with `NoGrantedDeviceError`. |

It sends one job with no margin. It resolves with the printer's status reply, which reports what the printer found
as the job started (a missing tape, an open cover), not that the job finished.

| Step | Function | What it does |
|---|---|---|
| Dots | `labelRaster(image, media, dither?)` | `ditherPixels`, then the mask as opaque black on opaque white, packed by obwat's `rgbaToRaster` into a `Raster1bpp`, one raster line per image column. obwat throws when the image's height is not `media.printableDots`. |
| Pages | `sliceAtCuts(raster, cutsPt, dpi)` | Splits the raster at each cut, rounded to the nearest dot. Cuts at or past either end, and cuts on the same dot, are dropped; with none left the raster is one page. |
| Send | `printer.print(pages, job)` | One job, the cutter firing between pages when `autoCut` is on. |

**Browser permission.** The printer is reached over WebUSB (`navigator.usb`, filtered to Brother's vendor id) or Web
Serial (`navigator.serial`). A page may print only to a device the user has granted it; granting means the
browser's picker, which opens only inside a user gesture. `printLabel` with `requestDevice: true`, or
`printer.requestDevice()`, must therefore run from a click or a key press.

### The printer session

`createBrotherPrinter(options?)` (obwat, re-exported) answers a `BrotherPrinter` with no open or close of its own:
each operation acquires the device, works, and releases it, one at a time.

| `BrotherPrinterOptions` | Default | Meaning |
|---|---|---|
| `keepaliveMs` | 60,000 | Status poll interval while the printer is reachable, which also keeps it awake; 0 turns off all polling. |
| `absentPollMs` | `min(3000, keepaliveMs)` | Poll interval while no device is listed. |
| `usb` | `navigator.usb` where present | The WebUSB source, or `null` for none. |
| `serial` | `navigator.serial` where present | The Web Serial source, or `null` for none. |

| `BrotherPrinter` | Does |
|---|---|
| `print(raster, opts)` | Prints through an already granted device; rejects with `NoGrantedDeviceError` and never shows a picker. |
| `requestDevice()` | Shows the picker. Call inside a user gesture. |
| `queryStatus()` | One status poll; `null` when the device is absent or asleep. |
| `queryMedia()` | The `MediaSpec` for the loaded tape; `null` when the device is absent or the reply carries no tape width. |
| `onStatus(cb)` | Called after every print, keepalive tick, and `queryStatus`; returns the unsubscribe. |
| `dispose()` | Stops polling and drops the listeners; the session's operations throw after it. |

## `.lbx` files

```ts
function sceneToLbx<TData, TLayer extends string, TPose>(args: SceneToLbxArgs<TData, TLayer, TPose>): Promise<LbxResult>;

interface LbxResult { bytes: Uint8Array; config: LabelConfig; skipped: readonly LbxSkip[] }
interface LbxSkip { kind: DrawCommand['kind']; detail: string }
```

Writes the label at `origin` as an `.lbx` file, drawn as the canvas draws it, `drawOne` included. It plans the
label's commands at one unit per point (`planPixelRender`, after `warmRender`), then hands them to `writeLbx` with a
`commandRasterizer` over a raster session of its own, which it disposes. Image bitmaps are held for the whole write.
`bytes` is the file, `config` the bil-lbx `LabelConfig` it was built from, and `skipped` what was left out.

| `SceneToLbxArgs` | Default | Meaning |
|---|---|---|
| `length` | required | Points along the tape. |
| `tape` | required | A `Tape`; the label is `tape.widthPt` tall. No `media`: the file covers the whole tape, not the printable band. |
| `origin` | `(0, 0)` | The label's top-left corner in the scene. |
| `autoLength` | `false` | As in `LbxPage`, below. |
| `cuts` | none | As in `LbxPage`. |
| `rasterDpi` | 180 | As in `WriteLbxOptions`. |
| The rest | as `renderSceneToPixels` | Every other argument of `renderSceneToPixels` (`scene`, `drawOne`, `layers`, `screen`, `flattenTolerancePx`, …) except `sourceRect`, `scale`, `background`, `gl`, and `createCanvas`. |

### From draw commands

```ts
function writeLbx(page: LbxPage, opts?: WriteLbxOptions): Promise<LbxResult>;
function lbxConfig(page: LbxPage, opts?: WriteLbxOptions): Promise<{ config: LabelConfig; skipped: LbxSkip[] }>;
```

`writeLbx` writes a file from draw commands with no scene; `lbxConfig` does the same work and stops before building
the bytes.

| `LbxPage` | Meaning |
|---|---|
| `length` | Points along the tape. Must be positive and finite, else `RangeError`. |
| `tape` | The `Tape`; its `widthPt` and `format` are written to the file's paper. |
| `commands` | Draw commands in points, origin at the label's top left. |
| `view` | The `GlMat3` a `world`-unit paint in `commands` resolves through. |
| `autoLength` | Let P-touch size the label to what is on it. `length` is still written as the fitted length and must be at most `AUTO_LENGTH_MAX_PT` (2834.4 pt, 1000 mm), else `RangeError`. |
| `cuts` | Cut positions in points along the label. Those outside `(0, length)` are dropped; the rest are deduplicated, sorted, and written as free cuts. |

| `WriteLbxOptions` | Default | Meaning |
|---|---|---|
| `rasterize` | none | A `CommandRasterizer` that draws what an object cannot state; `commandRasterizer(session)` from `@weasel-js/core` is one ([§9.4](04-pdf.md#the-rasterize-hook)). Without it those commands are skipped. |
| `rasterDpi` | 180 | Pixels per inch for rasterized content. Must be positive and finite, else `RangeError`. |

### What becomes an object

Each mapping holds only under a transform with no rotation, skew, or mirror (a positive scale on each axis and an
offset), and with every color fully opaque after the alpha in force: an `.lbx` object has no opacity.

| Draw command | `.lbx` object | Also required |
|---|---|---|
| A `rect` path, solid fill or none, solid stroke or none | `draw:rect`, `RECTANGLE` | No vertex colors. A stroke has nothing past paint, width, cap, join, miter limit, and align, a mitered join with a miter limit of at least √2, and a uniform scale. The frame grows to the stroke's outer edge, since P-touch draws the pen inside it. With neither fill nor stroke nothing is written. |
| A polygon path of one move and its lines, two points or more, solid stroke, no fill | `draw:poly` | No vertex colors or rounded corners; stroke aligned to center; cap `butt` or `round` (written as end style `SQUARE` or `ROUND`); every interior corner mitered within the miter limit; a uniform scale. |
| A `text` command | `text:text` in a fixed frame | A box of known size (`width` or `maxWidth`, and `height`; a finite `maxWidth` equal to the width). Every run in one family, size, weight, style, underline, and strikethrough, and one solid color; no run stroke, overline, size map, rotation, letter spacing, baseline shift, font features, `lang`, or strut other than the font size. Default line height wherever spacing shows, default tab size where there is a tab, no right-to-left paragraph, and no character XML cannot carry. Wraps (`autoLF`) when `maxWidth` is finite. |

P-touch sets text again in its own copy of the face, so lines can break where the canvas broke them differently.

### What is rasterized

Everything else goes to `rasterize`: curves, closed polygons, gradients and other paints, images, translucency, and
shaders. A group with effects, `isolate`, a color matrix, or a composite other than source-over goes whole, and so
does any clipped subtree with no `lbxObjectsCommand` in it. An object whose numbers would not be finite goes too, and
under `autoLength` so does one reaching outside `[0, length]` along the tape.

Each run of consecutive such commands becomes one image: drawn in the label's frame at `rasterDpi`, cropped to the
pixels with any alpha, and written as a 32-bit BMP. A run that draws nothing writes no image. Images and objects
keep the commands' paint order.

A group whose composite reads what is under it (an eraser's `destination-out`, a blend) composites onto what its
image holds. So with `rasterize`, the objects written since the last `lbxObjectsCommand` are drawn into its run
instead, and stop being editable; a carried object has no paint to draw, so it and what precedes it stay objects.
At alpha 0 paint is left out, and so is a group that cannot clear what is under it.

### Objects a node states itself

```ts
function lbxObjectsCommand(objects: readonly LabelObject[]): DrawCommand;
```

A command that draws nothing and puts bil-lbx `LabelObject`s (`text`, `image`, `rect`, `line`, or `barcode`) in the
file where it stands. Return it from the `drawOne` passed to `sceneToLbx` for a node whose object its paint cannot
say, such as a barcode drawn as bars; the canvas keeps its own `drawOne`. Positions, and a line's points, are in the
frame the command is drawn in and are carried through the transforms above it; sizes inside an object, such as a
font size or a bar width, are written as given. At alpha 0 the objects are left out without a skip. The command is a
group, and its own transform, alpha, clip and composite count as a wrapping group's would. Each object goes in or is
skipped on its own.

### What is dropped

`skipped` lists what the file does not hold, one entry per command, `detail` saying why:

| `detail` | When |
|---|---|
| `no rasterize hook for what .lbx cannot draw` | A command that needed rasterizing, with no `rasterize`. |
| `group composite over .lbx objects drawn before it, which an image cannot composite onto` | A rasterized group whose composite reads the backdrop, after objects its run cannot hold: carried objects and what precedes them, or with no `rasterize` any object. It is still drawn, and also reported. |
| `lbxObjectsCommand under partial opacity` | Carried objects under an alpha between 0 and 1. |
| `lbxObjectsCommand under a rotation, skew or mirror` | Carried objects under such a transform. |
| `lbxObjectsCommand placed at a position no number can say` | Carried objects whose placed numbers are not finite. |
| `lbxObjectsCommand reaching past the end of an auto-length label` | Under `autoLength`, carried objects outside `[0, length]`. |
| `lbxObjectsCommand not wholly inside an axis-aligned rect clip` | Carried objects under a clip that is not an axis-aligned rect, or that they cross. |
| `lbxObjectsCommand under a group effect, isolate, color matrix or blend` | Carried objects inside a group rasterized whole. |

A command under a clip collapsed to nothing, and carried objects under a transform collapsed to a line, are left out
without a skip: nothing of them would show.

## Who calls them

The site's dither demo (`apps/site/demos/DitherDemo.tsx`) runs `dither` on two layer groups through `deviceGrid`,
with a protect texture from `createProtectTexture`, and its export (`apps/site/demos/ditherDemoExport.ts`) runs
`ditherPixels` with a `protect` mask from `protectMask(protectRects(…))`, or dithers the art and thresholds the marks
and ORs the masks. The p-touch label demo (`apps/site/demos/PTouchLabelDemo.tsx`) calls `renderLabel`,
`printLabel` with `requestDevice: true`, and `sceneToLbx`.

## Read from

`packages/dither/src/` (`index.ts`, `types.ts`, `ditherPixels.ts`, `diffuse.ts`, `gray.ts`, `shared.ts`,
`protectMask.ts`, `protectRects.ts`, `maskToRgba.ts`, and `gpu/dither.ts`, `gpu/deviceGrid.ts`,
`gpu/createProtectTexture.ts`, `gpu/frag.ts`), `packages/dither/package.json` and `README.md`;
`packages/p-touch/src/` (`index.ts`, `tape.ts`, `render.ts`, `print.ts`, and `lbx/sceneLbx.ts`, `lbx/writeLbx.ts`,
`lbx/shapes.ts`, `lbx/style.ts`, `lbx/carried.ts`), `packages/p-touch/package.json` and `README.md`;
`packages/geom/src/outputGrid.ts`; `packages/renderer/src/effects/types.ts` and `draw/idRender.ts` (`idMask`);
`packages/core/src/core/layers/layerGroup.ts` and `dims.ts`; `packages/core/src/canvas/headless/commandRasterizer.ts`; obwat
0.3.1's `printer.d.ts`, `types.d.ts`, `profiles.js`, and `rasterCore.js`, and bil-lbx's `TAPE` and
`AUTO_LENGTH_MAX_PT`; and the three demos above (2026-12-13).

Not yet covered here, and still to be read from the source: bil-lbx's `LabelObject` fields in full, including the
`barcode` object's protocols, and obwat's own dither (`ditherRgba`, `ditherToMask`), which p-touch bypasses by
handing it pure black and white.
