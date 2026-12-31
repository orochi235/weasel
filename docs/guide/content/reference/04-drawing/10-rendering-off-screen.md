---
packages: [core, headless]
---

# 4.10 Rendering off screen

A scene can be drawn with no `<SceneCanvas>` mounted: to raw pixels for export, thumbnails, print, and
pixel-diff tests; to a list of draw commands for a caller with its own renderer; into a canvas element the
caller owns; or from Node, through a headless browser. Every route walks the scene the way the on-screen
canvas does and draws through the same renderer, so the output is what the screen would show at that
resolution.

The functions that draw are exported from the root of `@weasel-js/core` and need no React. A WebGL 2 context
is required for pixels: in a browser, a worker with `OffscreenCanvas`, or a context the caller supplies.
`@weasel-js/headless` is the Node route; it depends on `playwright-core` and has a second entry,
`@weasel-js/headless/page`, for the script that runs inside its page.

Draw commands are [§4.1](01-draw-commands.md) and the renderer is
[§4.2](02-the-renderer.md). The per-node `drawOne` callback and painters are
[§4.6](06-painters.md). The view is [§4.7](07-the-view.md). A still of a canvas with its debug
overlay is `renderDebugSnapshot` ([§4.13](13-the-debug-overlay.md)). Export to files is
[§9.2](../09-data-in-and-out/02-export.md), and SVG is [§9.3](../09-data-in-and-out/03-svg.md). The guide teaches this in
[Chapter 40](../../40-export-and-rendering-off-screen.md).

## To pixels

```ts
function renderSceneToPixels<TData, TLayer extends string, TPose>(
  args: RenderSceneToPixelsArgs<TData, TLayer, TPose>,
): RasterImage;

interface RasterImage {
  width: number;
  height: number;
  data: Uint8ClampedArray; // top-down, straight RGBA, 4 bytes per pixel
}
```

Renders a rect of the scene at an explicit scale. The output's size follows from the rect and the scale, so a
higher scale is a real increase in resolution: curves are flattened and glyphs rasterized for the output.

| `RenderSceneToPixelsArgs` | Default | Meaning |
|---|---|---|
| `scene` | required | The scene to draw. |
| `sourceRect` | required | The rect to render, in scene units. |
| `scale` | required | Output pixels per scene unit, per axis. The axes may differ. A negative axis is flipped: the output is sized from its magnitude, and the rect's far edge on that axis lands on the output's top or left. |
| `pixelRatio` | 1 | Output pixels per CSS pixel. A `{ px }` length is this many output pixels, as on a canvas painting at this density. `scale` stays output pixels per scene unit. |
| `background` | transparent | A fill under the scene, any CSS color the renderer accepts. |
| `camera` | none | The view a parallax layer is placed from, for a capture of what that camera shows. With none, the render is a region of the document and every layer draws at its document pose. |
| `layers` | every layer | Which scene layers to draw: `'scene:<layerId>'` for one, `'scene'` for all. A name matching no layer throws. |
| `annotations` | `false` | Draw the scene's annotation layers. A raster is an export, which leaves them out; pass `true` to reproduce the canvas as it looked. |
| `overlay` | none | Commands drawn over the scene in output-pixel space, with the origin at the output's top-left. |
| `drawOne` | `defaultDrawOne` | The per-node draw callback. A custom one that wants `resolveImage` passes it on itself, with the rest of the context the walk supplies. |
| `paintBounds` | `defaultPaintBounds` with the default `drawOne`, else none | Where `drawOne`'s output for a node can reach. A node it places outside `sourceRect` is not painted. With none, every node is painted, then what cannot reach `sourceRect` is dropped. |
| `resolveImage` | none | A bitmap for an image node, so a caller reuses its own decode cache. `undefined` paints the placeholder outline. |
| `alphaFor` | `() => 1` | Per-id alpha multiplier, as on `<SceneCanvas>`. |
| `colorOverrides`, `trimOverrides` | none | Animated paint to lay over the nodes, typically an animator's, so an export shows the frame on screen. |
| `flattenTolerancePx` | 0.25 | Largest curve-flattening error, in output pixels, along each path's most stretched axis. |
| `screen` | output pixels | Screen space to output pixels, which `'screen'`-unit paint is measured in. A raster standing in for part of a larger surface names the whole here. |
| `gl` | none | A WebGL 2 context to render with. The caller owns it; it is never disposed. |
| `createCanvas` | `OffscreenCanvas`, else a detached DOM canvas | A canvas factory, `(widthPx, heightPx) => HeadlessCanvasLike`. The render owns the canvas it returns, and loses its context when done; pass `gl` to keep one. Cannot be given with `gl`. |

- **Size.** Output width is `max(1, round(sourceRect.width × |scale.x|))`, and height the same. Where rounding
  lands below the exact product, the last sub-pixel band of content is cropped; where it rounds up, that band
  is `background` or transparent. `pixelRenderSize(sourceRect, scale)` answers the size without rendering.
- **Only what reaches the rect is drawn.** The scene is culled to `sourceRect` as a canvas's is to its view, by
  everything a node can paint: a stroke, shadow, effect, or overflowing text that reaches in from outside is drawn.
- **What throws.** `checkPixelRenderRect(sourceRect, scale)` is the check the render makes: a positive finite
  width and height, a finite corner, a nonzero finite scale on each axis, and an output no larger than a
  canvas can be. A `pixelRatio` that is not positive and finite throws a `RangeError`. A missing or lost
  WebGL 2 context throws, since a silent no-op would answer all-zero bytes. A render that does not fit the
  context's drawing buffer throws and says to lower `scale` or render in tiles.
- **Density comes only from `scale` and `pixelRatio`.** The function never reads `window.devicePixelRatio`.
- **A caller's `gl`** must have a drawing buffer at least as large as the output. The render targets its
  bottom-left region.
- **Straight alpha.** The framebuffer is premultiplied and bottom-up; the readback flips it and
  unpremultiplies.

### Loading first

`renderSceneToPixels` is synchronous, so nothing can arrive during it. A paint kind loaded on demand that has
not loaded draws nothing, and so does text set in a font atlas still fetching.

```ts
function warmRender<TData, TLayer extends string, TPose>(opts?: WarmRenderOptions<TData, TLayer, TPose>): Promise<void>;
```

| `WarmRenderOptions` | Meaning |
|---|---|
| `render` | The render about to happen, as `renderSceneToPixels` or a session's `render` will take it. Its commands are built, and only the fonts, paint kinds, and pictures they draw with load. |
| `commands` | Commands about to be drawn, read the same way. Both may be given. |
| `families` | Fonts to load in place of the ones derived: family names or single variants. |
| `paintKinds` | Paint kinds to load in place of the ones derived. |
| `report` | A diagnostic sink. With `render` or `commands`, it hears what will be drawn without: a font or paint kind that failed to load, a kind nothing registered, a picture that did not load, a shader program with no source, a marker nothing registered. Given it, a failed load is reported and does not reject. |

- With `render` or `commands` and no `report`, a rejection means something this render needs failed to load.
  A picture that fails never rejects: the image painter draws it as failed.
- With neither, an omitted list loads everything registered: every font family and every paint kind that has
  a loader. That fetches what nothing draws, and fails when any one of them does.
- An SVG picture is waited for at the size the render draws it.

### Many renders

```ts
function createRasterSession(options?: RasterSessionOptions): RasterSession;
```

One renderer and its GPU caches, kept across any number of renders, for thumbnails or pages in bulk. Programs
compile once, and a bitmap or a recurring mesh uploads once. `renderSceneToPixels` is a session opened for one
render and disposed. `RasterSessionOptions` is `gl` or `createCanvas`, as above; giving both throws. Opening a
session creates nothing: the renderer is made on the first render.

| `RasterSession` | Meaning |
|---|---|
| `render(args)` | The contract of `renderSceneToPixels`, without `gl` and `createCanvas` (`RasterRenderArgs`). |
| `renderIds(args, { minAlpha? })` | The same render's ids in place of its pixels: for each output pixel, the pick id of what painted it last, which `scenePickIds(scene).idOfPickId` names. A fragment claims its pixel at `minAlpha` or more, 1/255 by default. |
| `renderPlan(plan, { screen?, flattenTolerancePx? })` | Draw a plan `planPixelRender` made, for a caller that read the scene at one moment and draws later. |
| `renderCommands(commands, { width, height }, { screen?, view?, flattenTolerancePx?, window? })` | Draw commands with no scene, into a raster they are already placed in. With `window` (`RasterWindow`) the raster is that part of a larger frame, and the commands are in the frame's CSS pixels. `view` is where `'world'`-unit paint is measured; without it that paint is measured in screen space. |
| `bufferSize(width, height)` | The largest render the session's context can draw, asked for a `width × height` frame: the drawing buffer the context gives at that size, smaller on a side it caps, or a `gl`'s buffer as it is. A render past either side throws; draw such a frame in parts no larger than this through `renderCommands`' `window`, as `exportRegionPng` does. |
| `dispose()` | Free every GL resource the session made and drop its own canvas, one from `createCanvas` included, losing its context. A context passed as `gl` stays open. Idempotent. |

Every method but `dispose` throws once the session is disposed. A session's own canvas grows when a later
render needs more room. It shrinks, to the size of the render at hand, only when the device cannot allocate the
widest and tallest renders so far as one buffer. Once its context is lost, dispose the session and open another.

```ts
function planPixelRender<TData, TLayer extends string, TPose>(args): PixelRenderPlan;
// { width, height, view, commands, screen? }
```

The planning half of a render, with no GL in it: the output's size, the view that maps the source rect onto
it, and the command list, background and overlay included, without what cannot reach the source rect. It takes the render's arguments without `gl`,
`createCanvas`, and `flattenTolerancePx`.

### Encoding

```ts
function rasterToPng(image: RasterImage): Promise<Blob>;
```

A PNG `Blob` for download, upload, or the clipboard. It needs a 2D canvas: `OffscreenCanvas` where there is
one, else the DOM's, and it throws where there is neither.

## To draw commands

```ts
function buildSceneViewCommands<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  view: View,
  drawOne: SceneViewDrawOne<TData, TLayer, TPose>,
  extraCommands?: ReadonlyArray<DrawCommand>,
  alphaFor?: (id: string) => number,
  layers?: SceneViewLayers,
  overrides?: PaintOverrides,
  cull?: SceneViewCull<TData, TLayer, TPose>,
  dpr?: number,
  camera?: View | null,
  lod?: { options?: LodOptions; state?: LodState },
): DrawCommand[];
```

The command list for one frame of a scene, in screen space, with no GL and no DOM. It runs the walk
`<SceneCanvas>` uses, so hidden layers stay unpainted and container clips apply. The output is one group per
visible layer, in scene-layer order or `layers.layerOrder`, each holding one group per node on that layer.

| Argument | Default | Meaning |
|---|---|---|
| `layers` | the scene's own | `SceneViewLayers`: `layerVisibility`, keyed `scene:<layerId>`, where `false` hides a layer in this view and nothing shows one the scene hides; and `layerOrder`, bottom first, where a layer left out is not painted. |
| `overrides` | none | `PaintOverrides`: `colorOverrides` and `trimOverrides`. |
| `cull` | paint every node | `SceneViewCull`: the view's `width` and `height` in CSS pixels, its `dpr`, and an optional `paintBounds`. |
| `dpr` | `cull.dpr`, else `window.devicePixelRatio` | Device pixels per CSS pixel the commands will be painted at, which sizes resolution-dependent paint. |
| `camera` | `view` | The view parallax layers are placed from. `null` draws every layer at its world pose. |
| `lod` | none | Level-of-detail options, and the record of what this view drew last frame. |

- **Rotation is applied for you.** Each node's commands are wrapped in its pose's rotation and then the
  `alphaFor` multiplier. A `drawOne` that rotates its own output rotates twice; emit unrotated geometry.
- **No record, no hysteresis.** Without `lod.state` each node takes the level-of-detail rung its size
  reaches, so the same inputs give the same commands. Level of detail is
  [§4.12](12-large-scenes.md).

## Into a canvas the caller owns

```ts
function renderSceneToCanvas<TData, TLayer extends string, TPose>(args: RenderSceneToCanvasArgs<TData, TLayer, TPose>): void;
function releaseCanvasRenderer(canvas: HTMLCanvasElement): void;
```

One frame of `scene` at `view` into a DOM canvas, for a detached view such as a thumbnail that stays on
screen. The first call on a canvas creates its renderer and later calls reuse it, until
`releaseCanvasRenderer(canvas)`. Where there is no WebGL 2 context the call paints nothing.

| `RenderSceneToCanvasArgs` | Default | Meaning |
|---|---|---|
| `canvas`, `scene`, `view`, `drawOne` | required | |
| `width`, `height` | required | CSS-pixel size. The drawing buffer is set to each times `dpr`; the element's CSS size is the caller's to set. |
| `dpr` | `window.devicePixelRatio`, else 1 | Device pixel ratio. |
| `extraCommands` | none | Commands after the scene's, under the same view transform. Never culled. |
| `alphaFor` | `() => 1` | Per-id alpha multiplier. |
| `layerVisibility`, `layerOrder` | the scene's own | As `SceneViewLayers`. |
| `cull` | `false` | Skip nodes and commands that cannot reach the view. |
| `paintBounds` | `defaultPaintBounds`, when `drawOne` is `defaultDrawOne` | Where a node's output can reach, for `cull`. |
| `colorOverrides`, `trimOverrides` | none | Animated paint. |

## From Node (`headless`)

```ts
import { createNodeRasterHost } from '@weasel-js/headless';

function createNodeRasterHost(options?: NodeRasterHostOptions): NodeRasterHost;
```

A host that renders scenes to pixels from Node, by running `renderSceneToPixels` in a headless Chromium page.
Nothing launches until the first render; every render after it reuses the page, its WebGL 2 context, and its
GPU caches.

| `NodeRasterHostOptions` | Default | Meaning |
|---|---|---|
| `browser` | the host launches Playwright's Chromium | A browser to render in. The host leaves a caller's browser open on `dispose`, and closes one it launched. |
| `launch` | none | Launch options for the Chromium the host starts. Ignored with `browser`. |
| `pageScript` | the package's `dist/page.global.js` | The page script's source: one classic script that calls `serveHeadlessPage`, at once or within 30 seconds. |

| `NodeRasterHost` | Meaning |
|---|---|
| `render(args)` | Straight RGBA, top-down, as `renderSceneToPixels` answers it. |
| `renderPng(args)` | The render encoded as PNG: `{ width, height, png }`. The page encodes through a 2D canvas, which stores premultiplied color, so a translucent pixel's color can move by a step; `render` answers the exact bytes. |
| `dispose()` | Close the page, and the browser when the host launched it. Idempotent. |

`NodeRenderArgs` is `renderSceneToPixels`'s arguments that survive JSON (`SerializableRenderArgs`:
`sourceRect`, `scale`, `background`, `flattenTolerancePx`, `overlay`, `annotations`, `camera`, `layers`,
`pixelRatio`), plus `screen` as nine numbers and the scene. There is no `drawOne`, `resolveImage`, `alphaFor`,
`colorOverrides`, or `trimOverrides`: a request crosses as JSON.

- **`scene`** is a live `Scene` or its `toJSON()` snapshot, raw or encoded. A raw snapshot holding no typed
  array reads as encoded, so pass the scene itself, or encode the snapshot, when its data holds plain numbers
  under `coords` or `commands`. Saving is [§3.19](../03-the-scene/19-saving-and-loading.md).
- **A render rejects** once the host is disposed, when the result is larger than `MAX_RESULT_BYTES` (an RGBA
  render of about 10,000 by 10,000 pixels; render a larger one in tiles), and when the page has not finished
  in two minutes, in which case the host closes that page.
- **The host's `RasterImage` is declared in `headless`,** not imported from core, so a Node program does not
  take in core's React and DOM types.

### The page script

Everything that is code has to be in the page: fonts, paint kinds, node shapes, and what a scene is read back
with. The default script registers nothing and reads only a scene of the kit's own functions under the rigid
composition. For anything else, bundle a script that registers what the scenes use and then calls:

```ts
import { serveHeadlessPage } from '@weasel-js/headless/page';

function serveHeadlessPage(options?: HeadlessPageOptions): void;
```

`HeadlessPageOptions.scene` is a `PageSceneOptions`: the options each request's scene is loaded with, which
are the host's scenes' `registry`, `composition`, `layoutFrame`, and `quantize`. A snapshot carries none of
these. A scene that names a registry function the page lacks is refused. The page draws through the 2D raster
path, so its scenes' poses are `RectPose`s.

## Determinism

The same context and the same inputs give the same bytes. Byte equality across drivers or machines is not
guaranteed, so a golden-image test cannot compare against committed bytes. Nothing in these routes keeps state
between calls unless the caller passes it: there is no level-of-detail record, and the painters, fonts, and
paint kinds are the ones registered where the render runs.

## Read from

`packages/core/src/canvas/headless/renderSceneToPixels.ts`, `renderSceneToPixelsTypes.ts`, `warmRender.ts`,
`rasterToPng.ts`, `pixelRenderRect.ts`, `sceneViewRender.ts`, and `paintOverrides.ts`;
`packages/core/src/barrel/input.ts` (the exports); and `packages/headless/src/host.ts`, `page.ts`,
`pageLoad.ts`, `protocol.ts`, and `index.ts`, with the package's `package.json` (2026-12-12).

Not yet covered here, and still to be read from the source: sampling a layer stack at a point
(`createLayerSampler`, `planLayerSample`, `planCommandSample`), `commandRasterizer`, `renderNeeds`, and `scenePickIds`
and the `IdBuffer` a session's `renderIds` answers. Rendering a timeline's frames (`renderTimelineFrames`,
`timelineFrameTimes`) is [§9.5](../09-data-in-and-out/05-raster.md#frames-of-a-timeline).
