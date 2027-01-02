---
packages: [export, headless]
---

# 9.5 Raster

Raster output is a region of a scene drawn to pixels by the renderer the canvas draws with, then kept as raw RGBA or
encoded as PNG. There are three routes to it, and all of them end in core's `renderSceneToPixels` or a raster session
that shares its contract:

| Route | Answers | Runs in |
|---|---|---|
| `renderSceneToPixels`, `createRasterSession`, `renderTimelineFrames` (`@weasel-js/core`) | A `RasterImage`: straight RGBA | A browser or a worker with WebGL 2 |
| `rasterToPng` (`@weasel-js/core`) | A PNG `Blob` from a `RasterImage` | Anywhere with a 2D canvas |
| The `png` export format, `exportRegionPng` (`@weasel-js/export`) | A PNG `Blob` of one region of the document | A browser with WebGL 2 |
| `createNodeRasterHost` (`@weasel-js/headless`) | RGBA, or PNG bytes | Node, through a headless Chromium page |

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/core` | `renderSceneToPixels`, `createRasterSession`, `planPixelRender`, `warmRender`, `rasterToPng`, `renderTimelineFrames`, `timelineFrameTimes`, `checkPixelRenderRect`, `pixelRenderSize`, and the types `RasterImage`, `TimelineFrame`, `TimelineFrameProgress`, `TimelineFramesOptions`, `SteppedTimeline` | React, as core's root does ([§1.2](../01-orientation/02-packages.md)). |
| `@weasel-js/core/math` | `checkPixelRenderRect`, `pixelRenderSize` | No React: the module imports only `@weasel-js/registry`. |
| `@weasel-js/export` | `exportRegionPng`, `ExportRegionPngOptions`, `PngExportOptions`, `regionRenderArgs`, `RegionRenderArgs`, `RegionRenderArgsOptions` | `@weasel-js/core` as a required peer. |
| `@weasel-js/headless` | `createNodeRasterHost`, `NodeRasterHost`, `NodeRasterHostOptions`, `NodeRenderArgs`, `RasterImage`, `SerializableRenderArgs`, `MAX_RESULT_BYTES` | `playwright-core` and a Chromium for it to launch. |
| `@weasel-js/headless/page` | `serveHeadlessPage` | Bundled into the page script, not run in Node. |

`@weasel-js/export`'s own code uses no React; it imports `@weasel-js/core`'s root, which needs it. `@weasel-js/headless`
depends on `@weasel-js/core`, but its root entry imports only `@weasel-js/core/json` and `@weasel-js/core/math`, and it
declares its own `RasterImage` so a Node program does not take in core's React and DOM types. Its `/page` entry imports
core's root.

Rendering off screen in full, every argument of `renderSceneToPixels`, raster sessions, `warmRender`, and the Node host
included, is [§4.10](../04-drawing/10-rendering-off-screen.md); this page is the raster side of data out and links
there rather than repeating it. Device pixel ratio on screen is [§4.11](../04-drawing/11-devices.md#pixel-ratio).
Regions, the format registry, and diagnostics are [§9.2](02-export.md). SVG is [§9.3](03-svg.md), and PDF, whose
`rasterize` hook draws what PDF cannot through a raster session, is [§9.4](04-pdf.md). Dithering pixels to one bit and
printing them is [§9.6](06-print-and-one-bit-output.md).

## The pixels

```ts
interface RasterImage {
  width: number;
  height: number;
  data: Uint8ClampedArray; // top-down, straight (non-premultiplied) RGBA, 4 bytes per pixel
}
```

Every route answers this shape, which is structurally `ImageData`'s and carries no printer, DPI, or physical unit.
`@weasel-js/headless` declares the same three fields under the same name.

- **Readback.** The framebuffer is premultiplied and bottom-up. `readPixels` reads it as `RGBA`, `UNSIGNED_BYTE`; the
  rows are flipped, and each pixel whose alpha is neither 0 nor 255 has its color divided by its alpha. A translucent
  pixel's color therefore has the precision of an 8-bit premultiplied value, and a pixel with alpha 0 keeps the color
  the framebuffer held.
- **Color space.** No step names one. A session's own context opens with `CANVAS_CONTEXT_ATTRIBUTES`
  (`preserveDrawingBuffer` and `stencil`, nothing about color), and the 2D canvas `rasterToPng` encodes through is
  opened with no options, so both take the platform's defaults.
- **Size.** `max(1, round(sourceRect.width × |scale.x|))` by the same for height; `pixelRenderSize(sourceRect, scale)`
  answers it without rendering. A region and a scale are the only inputs: nothing reads `window.devicePixelRatio`.
- **`{ px }` lengths** are `pixelRatio` output pixels each, and `pixelRatio` defaults to 1. A hairline drawn at
  `{ px: 1 }` is one output pixel wide at any `scale` unless the caller raises `pixelRatio`
  ([§4.10](../04-drawing/10-rendering-off-screen.md#to-pixels)).
- **Determinism.** The same context and inputs give the same bytes; byte equality across drivers and machines is not
  promised.

### Limits

| Limit | Where it is checked | What happens |
|---|---|---|
| A side past 2^31 − 1 pixels, a nonpositive or non-finite rect size, a non-finite corner, or a zero or non-finite scale | `checkPixelRenderRect`, before planning; the Node host runs it in Node before a browser starts | Throws, naming the field. |
| An output larger than the WebGL context's drawing buffer (`RasterSession.bufferSize`, 8,192 pixels a side on many GPUs) | The render | `renderSceneToPixels` and a session's renders throw, saying to lower `scale` or render in tiles. `exportRegionPng` draws it in tiles. |
| No WebGL 2 context, or a lost one | The render | Throws. |
| No 2D canvas, or no 2D context | `rasterToPng` | Throws `rasterToPng: no canvas in this environment`, or `rasterToPng: no 2D context for a W × H image`. |
| A raster larger than the browser's 2D canvas (a side or an area each browser caps; iOS Safari's is about 16.7 million pixels in all) | `rasterToPng`, after the image is drawn, where the canvas refuses the size | Rejects with `rasterToPng: a W × H image is larger than this browser's 2D canvas can encode`. |
| A result past `MAX_RESULT_BYTES` (401,866,734 bytes) | The Node host: in Node for RGBA, from the rect and scale; in the page for PNG, on the encoded bytes | Rejects, saying to lower `scale` or render in tiles. |

`MAX_RESULT_BYTES` is `floor((2^29 − 24 − 2^20) / 4) × 3`: a result crosses from the page as base64 inside one
protocol message, V8 caps a string at 2^29 − 24 characters, and 1 MiB is left for the message around it. An RGBA
render past it is about 10,000 by 10,000 pixels.

## Encoding PNG

```ts
function rasterToPng(image: RasterImage): Promise<Blob>;
```

A PNG `Blob` of `image`, for download, upload, or the clipboard. It copies `image.data` into an `ImageData` and leaves
the argument alone, puts it on a 2D canvas, and encodes: through `OffscreenCanvas.convertToBlob({ type: 'image/png' })`
where `OffscreenCanvas` exists, else a DOM canvas's `toBlob(…, 'image/png')`. With neither, it throws.

- **A translucent pixel's color can move by a step.** A 2D canvas stores premultiplied color, so the straight RGBA put
  on it is premultiplied again before encoding. The `RasterImage` is the exact output; the PNG is that image as the
  2D canvas holds it.
- **No metadata is written** by weasel: no physical size or DPI, and no color profile of its own. The encoder is the
  platform's.

The `png` export and the Node host's `renderPng` both encode through `rasterToPng`. labkit's `captureTarget` encodes
with a canvas's `toBlob` of its own ([below](#other-raster-output)).

## The `png` export

```ts
function exportRegionPng(scene: ExportScene, region: ExportRegionSource, opts: ExportRegionPngOptions): Promise<Blob>;

interface ExportRegionPngOptions extends Pick<ExportOptions, 'onDiagnostic' | 'strict'> {
  scale: number;
  background?: ExportBackground;
}
```

`region` of the scene's document as a PNG `Blob`, `region × scale` pixels, cut to the region's edges.
`ExportScene` is a scene of world-space `RectPose`s; `region` is a rect, optionally named, or a function reading one
from the document ([§9.2](02-export.md#regions)).

| Option | Default | Meaning |
|---|---|---|
| `scale` | required | Output pixels per world unit, on both axes. `2` makes an image twice the region's size. |
| `background` | none: transparent where nothing is drawn | A CSS color, `null` for none, or `(doc) => string | null` reading it from the document drawn. |
| `onDiagnostic` | none | Hears each thing the image is drawn without, once ([§9.2](02-export.md#diagnostics)). |
| `strict` | `false` | Write nothing when anything is diagnosed, and reject with `ExportIncompleteError`. |

The render it makes is fixed apart from those options:

| `renderSceneToPixels` argument | In a `png` export |
|---|---|
| `scene` | The scene's document (`documentOf`), not what an open gesture or edit is showing. |
| `sourceRect` | The region, its `name` dropped. |
| `scale` | `{ x: scale, y: scale }`. |
| `background` | Present only when it resolves to a color. |
| `pixelRatio` | 1. |
| `annotations` | Left out: annotation layers are not drawn. |
| `camera` | None: every layer draws at its document pose, so parallax planes are not offset. |
| `flattenTolerancePx` | 0.25 output pixels. |
| `drawOne`, `resolveImage`, `alphaFor`, overrides | None: nodes draw through the painters registered for them. |

What it does, in order:

1. **Holds image bitmaps** (`holdImageBitmaps` from `@weasel-js/renderer`) for the whole call, so a picture the plan
   draws is not freed before the image is drawn.
2. **Reads one revision of the document** through `captureExport`: `warmRender` loads the fonts, paint kinds, and
   pictures the region draws with, then `planPixelRender` builds the command list. If the document changed while it
   loaded, it starts over, up to `EXPORT_CAPTURE_ATTEMPTS` (3) times, then rejects with `ExportRevisionError`.
3. **Reports** what the plan draws without, including what a registration made since warming has changed
   (`reportCommandLosses`), then settles the reporter: a `strict` export rejects here, before rasterizing.
4. **Rasterizes** the plan in a raster session of its own (`createRasterSession`), disposes the session, and encodes
   the pixels with `rasterToPng`. A plan the session's drawing buffer holds (`bufferSize`) is drawn in one
   `renderPlan`. A larger one is drawn in tiles as large as that buffer, each through `renderCommands` with a `window`
   placing it in the whole frame, all from the one plan, and copied into one `RasterImage`; text, paint, dashes, and
   group effects draw across the seams as they do in one render.

- **The caller registers what the scene paints with** before the call: its painters (in the scene's own registry, `nodeShapesOf(scene).register`, or for every scene with `registerNodeShape`) and its
  fonts. Paint kinds and faces that load on demand are waited for.
- **It needs WebGL 2** and a 2D canvas; their absence rejects.
- **A `{ px }` length is one output pixel** at any `scale`, since `pixelRatio` stays 1. To widen it with the image,
  render through `renderSceneToPixels` with `regionRenderArgs` and a `pixelRatio`.

### The format

`PNG_EXPORT` is the registry's built-in format (not exported by name): id `png`, label "PNG Image", MIME type
`image/png`, extension `png`, `multiRegion: false`, reading `scale` beyond the shared options. Through
`exportRegions` or `exportPages`, `scale` defaults to 1, more than one region rejects, and regions given as a function
take the first region the function answers. It is registered on first use of the registry, and `registerExportFormat`
can override it ([§9.2](02-export.md#the-format-registry)).

### `regionRenderArgs`

```ts
function regionRenderArgs(scene: ExportScene, region: ExportRegion, opts: RegionRenderArgsOptions): RegionRenderArgs;
type RegionRenderArgs = Pick<RenderSceneToPixelsArgs<unknown, string, RectPose>, 'scene' | 'sourceRect' | 'scale' | 'background'>;
```

The first four rows of the table above, as an object: the part of `renderSceneToPixels`'s arguments a region decides.
`opts` is `{ scale, background? }`. Spread it into `renderSceneToPixels` or a session's `render` to add what the
export fixes (`pixelRatio`, `camera`, `annotations`), or hand it to the Node host, whose `NodeRenderArgs` it satisfies
as it is. It reads the region as given; a function-valued region is the caller's to resolve against `documentOf(scene)`.

## Frames of a timeline

```ts
function renderTimelineFrames<TData, TLayer extends string, TPose>(
  opts: TimelineFramesOptions<TData, TLayer, TPose>,
): AsyncGenerator<TimelineFrame, void, undefined>;

interface TimelineFrame { index: number; time: number; image: RasterImage } // time in ms
```

A span of a timeline rendered frame by frame: the timeline is paused, then for each frame `seek`s to its playhead and
renders through one raster session, and each frame is yielded as it is made. Each render reads the scene as `seek`
leaves it. Timelines are [§8.4](../08-motion/04-timelines-and-clips.md).

| `TimelineFramesOptions` | Default | Meaning |
|---|---|---|
| `timeline` | required | A `SteppedTimeline`: a `TimelineHandle`'s `seek`, `time`, `duration`, `pause`, `resume`, and `isPaused`, and optionally `loop` and `setLoop`. |
| `fps` | required | Frames per second. |
| `from` | 0 | The span's start, in ms. |
| `to` | `timeline.duration()` | The span's end, in ms. |
| `includeEnd` | `false` | Add a frame on `to` itself. Without it the frames cover `[from, to)`, each lasting `1 / fps`, as a video of the span plays them. |
| `render` | required | `RasterRenderArgs` for every frame, or `({ index, time }) => RasterRenderArgs` for a render that changes with the frame. |
| `session` | one opened for the run and disposed after it | A raster session to render through; a given one stays open. |
| `sessionOptions` | none | `createRasterSession`'s options, for the session opened when `session` is not given. |
| `signal` | none | Aborting it stops the run before its next frame, which throws the signal's reason. An already aborted signal throws before anything renders. |
| `onProgress` | none | Called after each frame renders with `{ index, count, time }`. |

```ts
function timelineFrameTimes(from: number, to: number, fps: number, includeEnd?: boolean): number[];
```

The playheads, in ms, in render order: `from + i × 1000 / fps` for `i` below `max(1, ceil((to − from) × fps / 1000))`,
with a small slack so a span of whole frames stays whole, and `to` appended under `includeEnd` when the last frame
falls short of it. An empty span renders its one pose. It throws a `RangeError` for an `fps` that is not positive and
finite, and for a non-finite `from` or `to` or a `to` before `from`.

- **The timeline is put back** when the run ends, is aborted, throws, or the caller stops iterating: its playhead, its
  paused or playing state, and, when it has `loop` and `setLoop`, the laps it had left.
- **It does not call `warmRender`.** Warm the render first, or a font or paint kind still loading draws nothing
  ([§4.10](../04-drawing/10-rendering-off-screen.md#loading-first)).
- **Encoding is the caller's**: `rasterToPng(frame.image)` per frame gives a PNG sequence.

## From Node

A PNG file from Node takes `@weasel-js/headless`, a Chromium for `playwright-core` to launch, and the host's
`renderPng`. The package's README installs the browser with `npx playwright-core install chromium`: the package
brings `playwright-core`, not the browser.

```ts
import { writeFile } from 'node:fs/promises';
import { createNodeRasterHost } from '@weasel-js/headless';

await using host = createNodeRasterHost();
const { png } = await host.renderPng({ scene, sourceRect, scale: { x: 2, y: 2 }, background: '#ffffff' });
await writeFile('page.png', png);
```

| `NodeRasterHost` | Answers |
|---|---|
| `render(args)` | `RasterImage`, the bytes `renderSceneToPixels` answers in the page. |
| `renderPng(args)` | `{ width, height, png: Uint8Array }`, encoded in the page by `rasterToPng`, so the premultiplied-step caveat above applies; `render` answers the exact bytes. |
| `dispose()`, `[Symbol.asyncDispose]()` | Close the page, and the browser when the host launched it. |

- **The host's Chromium runs at `deviceScaleFactor: 1`**, and density still comes only from `scale` and `pixelRatio`.
- **The page warms each render** (`warmRender`) before drawing it, so on-demand fonts and paint kinds load first.
- **Only JSON crosses.** `NodeRenderArgs` is `SerializableRenderArgs` (`sourceRect`, `scale`, `background`,
  `flattenTolerancePx`, `overlay`, `annotations`, `camera`, `layers`, `pixelRatio`), plus `screen` as nine numbers and
  the scene. Fonts, painters, and paint kinds are the page script's to register.
- **A region export's render** is `regionRenderArgs(scene, region, { scale, background })`, which satisfies
  `NodeRenderArgs` as it is.

The host's options, the page script, `serveHeadlessPage`, timeouts, and how a scene crosses are
[§4.10](../04-drawing/10-rendering-off-screen.md#from-node-headless).

## Other raster output

Each of these makes pixels or a PNG outside the routes above:

| Name | Package | What it makes |
|---|---|---|
| `renderDebugSnapshot` | `@weasel-js/core` | A `RasterImage` of a scene with its debug overlay drawn over it, through `renderSceneToPixels` ([§4.13](../04-drawing/13-the-debug-overlay.md)). |
| `renderIds` on a raster session | `@weasel-js/core` | The same render as pick ids in place of colors ([§4.10](../04-drawing/10-rendering-off-screen.md#many-renders)). |
| `WorkerCanvasHandle.snapshot()` | `@weasel-js/core` | An `ImageBitmap` of what a worker-painted canvas shows, since `toBlob` on a canvas handed to a worker throws ([§4.12](../04-drawing/12-large-scenes.md)). |
| `exportPagePng` | `@weasel-js/diagram-formats` | `exportRegionPng` of a page, on the diagram theme's page color unless `background` says otherwise (`null` is transparent). |
| `captureTarget` | `@weasel-js/labkit` | A lab's capture as PNG (by default, at `scale` 2) or SVG. Over a raster base, or none, it draws the marks with `renderSceneToPixels`, stacks them on the base on a 2D canvas, and encodes with `toBlob`; over an SVG base it rasterizes one composed SVG document. |
| `exportedHref` (internal) | `@weasel-js/svg` | An image or image pattern whose `bitmapSrc` names a bitmap made at runtime, written into an SVG as a `data:image/png` URL through a 2D canvas's `toDataURL`, so another document can load it. Where no 2D canvas can draw it, the name is kept and a warning says so ([§9.3](03-svg.md)). |
| `ditherPixels` | `@weasel-js/dither` | A `RasterImage`-shaped image (`RgbaImage`) quantized to ink, one byte per pixel with 1 for ink ([§9.6](06-print-and-one-bit-output.md)). |

`image/png` is also one of the clipboard's well-known MIME types, written without Chromium's `web ` prefix
([§6.5](../06-editing/05-clipboard-duplicate-and-delete.md)).

## Who calls it

`apps/draw/src/exportPage.ts` exports PNG through the registry, never by name: `exportPagesFile` calls
`exportPages(scene, pages, format.id, opts)` and `exportSelectionFile` calls `exportRegions` with
`selectionRegionsSource`, each handing a format that reads `scale` draw's `PNG_SCALE`, 2 output pixels per world unit
(192 to the inch), with `background` the document's color. `@weasel-js/diagram-formats`' `exportPagePng` calls
`exportRegionPng(scene, sourceOf(page), { ...opts, background: pageBackground(opts.background) })`. The Node host's
page script calls `rasterToPng` for `renderPng`.

## Read from

`packages/export/src/regionPng.ts`, `regionRenderArgs.ts`, `exportTypes.ts` (`ExportBackground`, `ExportRegion`,
`ExportScene`), `captureExport.ts` (`EXPORT_CAPTURE_ATTEMPTS`, `ExportRevisionError`), `index.ts`, and `package.json`;
from core, `packages/core/src/canvas/headless/renderSceneToPixels.ts` (its header, `planPixelRender`, and the context and
readback), `renderSceneToPixelsTypes.ts` (`RasterImage`), `rasterReadback.ts`, `contextAttributes.ts`,
`pixelRenderRect.ts`, `rasterToPng.ts`, `timelineFrames.ts`, `renderDebugSnapshot.ts` (its signature),
`renderWorker/stack/WorkerSceneView.tsx` (`WorkerCanvasHandle`), `import-shims/math.ts`, and `barrel/input.ts`;
`packages/headless/src/index.ts`, `host.ts`, `protocol.ts`, `page.ts`, `package.json`, and `README.md`;
`packages/diagram/diagram-formats/src/pageSvg.ts`; `packages/labkit/src/annotations/export/capture.ts`;
`packages/svg/src/paint/bitmapHref.ts`; `packages/dither/src/ditherPixels.ts` (its signature); `packages/editing/src/clipboard/osClipboard.ts`; and, for the caller,
`apps/draw/src/exportPage.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: labkit's `downloadCapture` and `copyCapture`
(`saveCapture.ts`), and the worker's `snapshot` path in `renderWorker/worker/serveSceneRender.ts`.
