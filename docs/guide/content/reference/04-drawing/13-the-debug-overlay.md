---
packages: [core, routing]
---

# 4.13 The debug overlay

The debug overlay draws what the engine computed on top of what it drew: the regions a pick tested, the
handles and bounds of each node, snap candidates, the layer stack, and what a paint cost. It has two halves. A
**sink** collects records as hit-testers, painters, and snap strategies run; a screen-space render layer
paints the sink's snapshot at the top of the canvas's stack.

The overlay is exported from the root of `@weasel-js/core`. The sink, the layer, and the flag parser need
no React; a canvas turns them on through its `debug` prop. The types `DebugSink`, `HitShape`, `HandleKind`, and
`ViewportMoveKind`, and the [console tracing](#console-tracing) functions, come from `@weasel-js/routing`.

Render layers are [§4.5](05-render-layers-and-slots.md), and the view the overlay projects
through is [§4.7](07-the-view.md). Rasterizing a canvas with no canvas element is
[§4.10](10-rendering-off-screen.md). The devtools panels, which switch these flags from
outside a canvas, are [§14.1](../14-tooling/01-devtools.md). The guide teaches the overlay in
[Chapter 50](../../50-devtools-debugging-and-tests.md).

## Turning it on

| `<Canvas debug>` | Effect |
|---|---|
| absent | Read `?debug=…` from the page's URL. Off when the URL names no feature. |
| `false` | Off, whatever the URL says. |
| a `DebugFlags` object | On with that config, whatever the URL says. |

When it is on, the canvas builds a sink, appends the overlay layer, and records each paint into the sink. The
sink is built once when debugging turns on and kept while it stays on: a change of flags, highlight, theme, or
strokes reaches it in place, so a gesture holding it, and the records a feature keeps, survive the change.
`<SceneCanvas debug>` takes the same value plus `slops: true`, which draws a translucent halo at every
affordance hit zone; `SceneCanvas` reads that flag itself and passes the rest to `<Canvas>`.

```ts
function parseDebugFlags(search: string): DebugFlags | null;
```

`search` is a query string, with or without its leading `?`. The `debug` parameter is a comma-separated list
of feature names, or `all` for every feature. Unknown names are dropped. A string with no `debug` parameter,
an empty one, or only unknown names answers `null`.

`DEBUG_FEATURES` is the list of feature names, in the order a list of them shows, and `DebugFeature` is the
union of its members.

## Flags

| `DebugFlags` | Draws |
|---|---|
| `hitboxes` | Each hit region tested this frame, as the shape that was tested. |
| `handles` | Each handle drawn this frame. |
| `bounds` | Each tracked node's bounds. |
| `origins` | Each node's transform origin, as a filled dot. |
| `snap` | Snap candidates considered in the current gesture: an accepted one as a filled dot, a rejected one stroked. |
| `layers` | A panel in the top-right corner listing the render layers that drew, one line each; below the frame panel when the two would meet. |
| `ids` | Each tracked node's id at the top-left of its bounds. It reads the records `bounds` reads, so nothing more has to record. |
| `fps` | A panel in the top-left corner: repaint rate and interval, the CPU cost and GL draw-call count of the last paint, and both again per render layer. |
| `viewport` | The last viewport change a pan or zoom made: the viewport it started from, outlined in the current view, and the world point it held fixed. |
| `highlight` | Ids of nodes to outline. Their bounds are recorded whether or not `bounds` is on. Not a URL feature. |
| `theme` | `Partial<DebugTheme>`: color overrides over `DEFAULT_DEBUG_THEME`. |
| `strokes` | `Partial<DebugStrokes>`: line-width and dash overrides over `DEFAULT_DEBUG_STROKES`. |

Every flag is optional and off when absent.

- **The rate is the canvas's repaint rate.** The frame panel counts the paints the sink saw open
  (`beginFrame`) in the last second, at most 60 of them, and always the latest two, so a canvas repainting
  slower than once a second still shows its rate. An id read that replays a frame is no paint and is not counted. A
  canvas that is not repainting shows its last numbers, not zero.
- **Paint cost is one paint behind.** The overlay draws before the paint it belongs to is dispatched, so the
  panel shows the previous paint's `FrameStats`. `paintMs` is CPU time for building and dispatching commands;
  GPU time is not in it.
- **A batched run counts toward the layer that closed it.** A layer's `drawCalls` are the GL draw calls issued
  while its commands were dispatched.

## The sink

```ts
function createDebugSink(config: DebugFlags): CanvasDebugSink;
```

Recording is push-based: callers record whether or not anything is watching, and a `record…` call does
nothing when its flag in `config` is off. Nothing a sink does affects behavior.

A paint runs from `beginFrame` to `endFrame`. What is recorded inside one is shown by it and dropped by the
next `beginFrame`. What is recorded between paints, as an action reports its hit math through the `debug` dep
on input, is held and shown by the next paint, then dropped. The held set keeps the latest record per id, kind, and
region, so pointer moves with no repaint cannot grow it.

| `DebugSink` | Records | Kept when |
|---|---|---|
| `recordHitbox(id, kind, shape, region?)` | A hit region tested. `kind` is `'body'`, `'handle'`, `'rotation'`, or `'anchor'`; `shape` is a `HitShape`. | `hitboxes` |
| `recordHandle(id, position, kind, region?)` | A handle drawn, at a world point. `kind` is a `HandleKind`: `'corner'`, `'rotation'`, or `'anchor'`. | `handles` |
| `recordBounds(id, bounds)` | A node's bounds as computed this frame. | `bounds`, `ids`, or `id` is in `highlight` |
| `recordOrigin(id, point)` | A node's transform origin. | `origins` |
| `recordSnapCandidate(point, accepted)` | A snap candidate, and whether it won. | `snap` |
| `recordLayer(id, label, space, index)` | A render layer that drew, with its place in the stack. | `layers` |
| `recordViewport(kind, from, to, anchor?, gesture?)` | A viewport change a gesture made. `kind` is a `ViewportMoveKind`: `'pan'` or `'zoom'`. Record before applying the view. Pass the same gesture object for successive samples of one gesture to preserve its first recorded canvas size while `from` stays unchanged. A call without a gesture object uses the current recorded canvas size. | `viewport` |
| `beginFrame()` | Opens a paint: drops the hitboxes, handles, bounds, origins, and layers the previous paint showed, keeping those recorded since. The canvas calls it at the start of each paint. | |
| `clearSnap()` | Clears the snap candidates. Called when a gesture ends. | |

`CanvasDebugSink` is the sink a canvas creates. It adds the canvas's own half:

| `CanvasDebugSink` adds | Meaning |
|---|---|
| `recordFrame(stats)` | What a paint cost, as a `FrameStats`. Kept when `fps` is on. |
| `beginFrame(size?)` | `DebugSink.beginFrame`, given the canvas's size in CSS pixels for viewport records to carry. |
| `endFrame()` | Optional. Closes the paint `beginFrame` opened, on every return of the paint. A sink without one keeps a paint open from one `beginFrame` to the next. |
| `snapshot()` | Everything collected, as a `DebugSnapshot`. Its optional `paints` are the `performance.now()` stamps of the recent paints opened while `fps` is on, oldest first. |

- **What outlives a frame.** Snap candidates last until `clearSnap`. The viewport record and the frame stats
  last until the next one replaces them. A feature’s held records and history are discarded when the canvas commits a configuration that disables it. The sink also checks its live flags at `beginFrame`.
- **`snapshot()` answers live arrays, not a copy.** Read it and draw; do not hold it across a frame.
- **`highlight` is read on every call**, so an owner may replace `config.highlight` or change its entries in place.

A `HitShape` is the geometry a region tests against, so the overlay draws the real shape and not its box:

| `kind` | Fields |
|---|---|
| `'rect'` | `x`, `y`, `width`, `height`, and an optional `rotation` about the rect's center. |
| `'circle'` | `cx`, `cy`, `r`. |
| `'polygon'` | `points`, in world space. For a region that is a turned square on screen, which under non-uniform zoom is no rotated rect in world. |
| `'path'` | `path`, a world-space `Path`. |

### Reaching a canvas's sink

| From | How |
|---|---|
| An action | The `debug` dep ([§5.4](../05-input/04-deps-dependencies.md)). It resolves at invocation to the sink of the canvas the action ran on, and is absent when debugging is off. |
| A render layer | `getDebug()` on the helpers a layer's `draw` receives. |
| Outside the canvas | `getDebug()` on the canvas's ref handle: the sink of the last committed render, or `null`. |

## The layer

```ts
function createDebugOverlayLayer(opts: CreateDebugOverlayLayerOptions): RenderLayer<unknown>;

interface CreateDebugOverlayLayerOptions {
  sink: { snapshot(): DebugSnapshot };
  config: DebugFlags;
}
```

The layer's id is `'debug-overlay'`, its space is `'screen'`, and it is `alwaysOn`. The snapshot holds world
coordinates; the layer projects them through the view it is drawn with. A canvas makes this layer itself, so
calling the function is for a host that composes its own stack. Overlay text is set in a monospace face (`ui-monospace, Menlo, monospace`),
which the canvas font registry counts holds on: a canvas holds it while debugging is on, the layer while a
stack is subscribed to it, and a still while it is drawn. It leaves the registry with the last hold, unless the
app registered it itself. Building commands holds the face only while measuring if needed. The frame panel’s rate comes from the
snapshot's `paints`; a snapshot without them has the layer count its own draws.

```ts
function buildDebugOverlayCommands(
  snapshot: DebugSnapshot,
  config: DebugFlags,
  view: View,
  dims: Dims,
  frameTimes?: readonly number[],
): DrawCommand[];
```

The overlay's draw commands for one snapshot, in the CSS pixels of a `dims`-sized canvas looking through
`view`. `frameTimes` are `performance.now()` stamps of recent paints, oldest first; the frame panel derives
its rate from them and shows none without two. Features are emitted in a fixed order, later over earlier: the
viewport record's outline, hitboxes, bounds, highlights, handles, origins, snap candidates, ids, and then the
text panels.

The text panels use the debug font’s measured widths to fit within `dims`. The frame panel starts at the top
left, and the layer list moves below it when the two would meet. The viewport readout sits at the bottom left
and wraps when there is room. Narrow rows shorten names and can omit the draw-count column and units. Whole
numbers stay visible whenever their rows fit. The frame panel gives priority to repaint rate and interval,
and overflow rows count hidden entries when there is room.

Records from a `CanvasView` use that view’s camera, size, and clip. A node shown in several views has
an independent record in each pane.

### A still of the canvas and its overlay

```ts
function renderDebugSnapshot<TData, TLayer extends string, TPose>(
  args: RenderDebugSnapshotArgs<TData, TLayer, TPose>,
): RasterImage;
```

Rasterizes the scene through a view and paints the overlay over it, for attaching to a bug report. It is built
on `renderSceneToPixels` and takes that function's arguments, with these in place of its source rect, scale,
camera, and overlay:

| `RenderDebugSnapshotArgs` | Default | Meaning |
|---|---|---|
| `view` | required | The camera the canvas was looking through. |
| `size` | required | The canvas's size in CSS pixels. |
| `pixelRatio` | 1 | Output pixels per CSS pixel. |
| `debug` | required | What the overlay draws: a canvas's `getDebug()?.snapshot()`. |
| `config` | required | The features to draw, as on `<Canvas debug>`. |
| `annotations` | `true` | Draw the scene's annotation layers. |

It is synchronous, so first `await warmRender({ render: debugSnapshotArgs(args) })`; `debugSnapshotArgs`
returns the raster arguments and holds the overlay's face until the next `renderDebugSnapshot`
finishes. Keep the returned arguments and call their `release()` method if warming fails or the
snapshot is canceled. The frame panel in a still shows the recorded paint cost and no rate.

## Theming

`DebugTheme` holds the colors, and `DebugStrokes` the line widths and dashes of the features that stroke. An
override replaces single entries; an entry set to `undefined` counts as absent.

| `DebugTheme` | `DEFAULT_DEBUG_THEME` | Used for |
|---|---|---|
| `hitboxFill` | `rgba(255, 0, 255, 0.25)` | Hit region fill. |
| `hitboxStroke` | `#ff00ff` | Hit region outline. |
| `handle` | `#00e5ff` | Handles. |
| `bounds` | `#ffeb3b` | Bounds boxes. |
| `origin` | `#69f0ae` | Origin dots. |
| `snap` | `#ffa726` | Snap candidates. |
| `layerText`, `layerTextBg` | `#e0e0e0` on `rgba(0, 0, 0, 0.6)` | The layers panel. |
| `idText` | `#ffeb3b` | Id labels. |
| `fpsText`, `fpsTextBg` | `#e0e0e0` on `rgba(0, 0, 0, 0.6)` | The frame panel. |
| `viewport` | `#b388ff` | The previous-viewport outline, the anchor's trail, and the readout. |
| `highlight` | `#ff4081` | The outline of each highlighted node. |

| `DebugStrokes` | `DEFAULT_DEBUG_STROKES` |
|---|---|
| `hitbox` | width 1, dash `[2, 2]` |
| `bounds` | width 1 |
| `handle` | width 1 |
| `snap` | width 1; rejected candidates only |
| `viewport` | width 1, dash `[6, 4]` |
| `highlight` | width 2 |

A `DebugStroke` is `{ width, dash? }`; an empty or absent `dash` is a solid line. The dash on hit regions is
what tells one from the solid bounds box at the same rect.

## Console tracing

Separate from the overlay, and exported from `@weasel-js/routing`: namespaced console output that is off until a
`localStorage` key turns it on.

| Function | Meaning |
|---|---|
| `dlog(namespace, ...args)` | `console.debug`, prefixed `[namespace]`, when the namespace is on. |
| `dwarn(namespace, ...args)` | The same at `console.warn`. |
| `isDebugEnabled(namespace?)` | Whether `namespace` is on; with no argument, whether any is. |

The key is `weasel.debug`: `*`, `1`, or `true` for every namespace, a list separated by commas or spaces for
some, and `0`, `false`, `off`, or `no` for none. It is read once and cached for the page, so a change takes a
reload. The one definition is `@weasel-js/routing`'s, so every package reads one cache.

## Read from

`packages/core/src/debug/` (`index.ts`, `types.ts`, `features.ts`, `parseDebugFlags.ts`, `createDebugSink.ts`,
`createDebugOverlayLayer.ts`, `defaultTheme.ts`, `useDebugSink.ts`),
`packages/core/src/canvas/headless/renderDebugSnapshot.ts`, `packages/core/src/canvas/surface/canvasProps.ts` and
`packages/core/src/canvas/SceneCanvas/devProps.ts` (the `debug` props),
`packages/core/src/canvas/deps/debug.ts`, `packages/routing/src/vocabulary.ts` (`DebugSink`, `HitShape`), and
`packages/routing/src/dlog.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: the kit's known `dlog` namespaces, the dev HUDs
beside `debug` on `<SceneCanvas>` (`cursorCoordsHud`, `pickHud`, `modalityHud`), and the `inspection` dep's
`setDebugOverride`, which lays an inspector's flags over a canvas's own (§14.1).
