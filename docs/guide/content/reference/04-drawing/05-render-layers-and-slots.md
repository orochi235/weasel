---
packages: [core]
---

# 4.5 Render layers and slots

A **render layer** (`RenderLayer`) is one named draw function in a canvas's stack: it turns the frame's data and
view into draw commands, in world or screen space, and may also cache them, hit-test, and hear hover. A canvas
paints an ordered list of them. **Slots** name the fixed places in that list: the `layers` prop of
`<SceneCanvas>` maps slot names to layers, and custom entries anchor themselves before or after a slot.

`RenderLayer`, the layer helpers (`gateLayer`, `drawLayers`, `paintedLayers`, `LayerGroup`, and the rest), and
the slot types all come from `@weasel-js/core` and need no React; `@weasel-js/core/engine` carries only the `Dims`
and `LayerDims` types. Slots, `layerGroups`, `backgroundFill`, and the preview and overlay layers are props and
internals of `<SceneCanvas>`, which needs React. `registerLayer` and `hitTestExtras` are members of its ref.

What a layer's `draw` returns, including a group's `effects` and `retain` as command fields, is
[§4.1](01-draw-commands.md). Effect registration and the memory retained pixels take are
[§4.2](02-the-renderer.md). The canvas components and their other props are [§4.3](03-canvases.md). When a frame
paints, and `RenderLayer.subscribe`, are [§4.4](04-the-paint-loop.md). What the scene slot draws for each node
is [§4.6](06-painters.md); the view a layer draws through is [§4.7](07-the-view.md); tiled layers
and caching beyond `deps` are [§4.12](12-large-scenes.md); the debug overlay layer is
[§4.13](13-the-debug-overlay.md). Affordance hits are [§5.15](../05-input/15-affordances-and-chrome.md), and
the previews ongoing actions publish are [§5.7](../05-input/07-ongoing-actions.md).

## `RenderLayer`

```ts
interface RenderLayer<TData> {
  id: string;
  label: string;
  draw: (data: TData, view: View, dims: LayerDims) => DrawCommand[];
  // optional fields below
}
```

| Field | Type | Default | Meaning |
|---|---|---|---|
| `id` | `string` | required | Names the layer in `layerVisibility`, `layerOrder`, `layerGroups`, and the command cache. Under a cache it must name the same logical layer on every frame. |
| `label` | `string` | required | Human-readable name for UI toggles. |
| `draw` | `(data, view, dims) => DrawCommand[]` | required | The layer's commands, in the coordinates `space` names. A world-space layer must not apply the view itself. |
| `space` | `'world' | 'screen'` | `'world'` | `'world'`: the output is wrapped in a group whose transform is `viewToMat3(view)`. `'screen'`: CSS-pixel commands, passed through. |
| `deps` | `(data, view, dims) => readonly unknown[]` | | Cache key; see [Command caching](#command-caching). Without it the layer draws every frame. |
| `defaultVisible` | `boolean` | `true` | Shown when `layerVisibility` has no entry for the id. |
| `alwaysOn` | `boolean` | `false` | Drawn whatever `layerVisibility` says. |
| `subscribe` | `RedrawSource['subscribe']` | | State `draw` reads outside the scene and the props; each notification repaints ([§4.4](04-the-paint-loop.md#redraw-sources)). |
| `effects` | `readonly Effect[]` or `(view, dims) => readonly Effect[]` | | Full-screen passes over this layer's own pixels before it joins the frame. A function is read every frame, outside `deps`; one that throws is reported under the layer's id, and the layer draws without effects. |
| `retain` | `boolean` | policy | `true` keeps the layer's pixels whatever its size, `false` never; absent, the canvas's [retain policy](#retained-layers) decides. |
| `tiles` | `TileOptions` | | Keep this world-space layer as a tile pyramid ([§4.12](12-large-scenes.md)). A screen-space layer draws live, with a warning; a layer with `effects` or commands that blend against its backdrop draws live. |
| `hitTest` | `(worldX, worldY, data, view, dims, isVisible?) => LayerHit | null` | | Claim a point; see [Hit-testing a layer](#hit-testing-a-layer). |
| `onUncapturedMove` | `(worldX, worldY, evt, view, dims) => void` | | Called on every pointer move while no gesture is captured. World coordinates; the layer throttles itself. |
| `onUncapturedLeave` | `() => void` | | Called when the pointer leaves the canvas element. |

**`data` is the drawing view's envelope.** On a canvas, every `draw` receives the drawing view's `CanvasHelpers`
as `data`. A layer that answers from a construction closure instead answers for the canvas's own view in every
view, such as a `<CanvasView>` or a minimap. A layer drawn by plain code may get plain data.

**`dims`** is a `LayerDims`: the surface's `width` and `height` in CSS pixels, its `dpr`, and `bake: true` when the
call draws a tile rather than a view, in which case nothing belonging to a view should be read or written.
`hitTest` and the hover callbacks get a plain `Dims`.

**A layer that throws** paints nothing that frame. The error goes to `console.error` naming the layer, the rest
of the frame paints, and the layer's cache entry is dropped so the next frame tries again.

## Slots { .react }

`<SceneCanvas layers>` is a `SceneCanvasLayers` map from slot name to what fills it. Each slot takes a config the
canvas builds its layer from, a pre-built `{ layer }`, or `null` to leave it empty.

| Slot | Omitted | Accepts |
|---|---|---|
| `grid` | empty | `{ layer }` or `null`. |
| `cellHighlight` | empty | `{ layer }` or `null`. Drawn immediately after the grid. |
| `scene` | the default config: `defaultDrawOne`, with `defaultPaintBounds` | A partial `SceneSlotConfig`, `{ layer }`, or `null`. |
| `selectionOverlay` | the default config, its handles sized from the device profile | A `SelectionOverlaySlotConfig`, `{ layer }`, or `null`. |
| `pathEditingOverlay` | built with the kit's style | A `PathEditingOverlaySlotConfig` (`style`), `{ layer }`, or `null`. |
| `dispatcherOverlay` | built with the kit's style | A `DispatcherOverlaySlotConfig` (`style`), `{ layer }`, or `null`. |
| any other key | | A `CustomLayerEntry`, or `null`. |

- **The first four are standard slots**, with fixed places in the stack. `pathEditingOverlay`
  and `dispatcherOverlay` are `<SceneCanvas>`'s own: it builds each as a custom entry anchored to a neighbor. A
  pre-built `{ layer }` given for one of those two is an ordinary custom entry, placed by its own `after` or
  `before`, or at the top without either.
- **A partial config spreads over the slot's defaults.** A field given as `undefined` counts as left out, and a
  partial `handles` spreads over the default handles. A scene config that gives `drawOne` without `paintBounds`
  loses the default `paintBounds`, since a painter's box says nothing about another `drawOne`.
- **The selection overlay is drawn by a preset.** Its layer comes from the enabled presets' `selectionChrome`;
  with no preset providing one, a config in that slot paints nothing. A pre-built `{ layer }` paints regardless.
- **Presets add slots beneath yours.** A preset's `layers` fill slots the caller leaves out; a slot the caller
  names, `null` included, is the caller's, and one given as `undefined` stays the preset's.
- **A pre-built scene layer gets no ghost** of a node in flight, because the preview ghost draws through the
  slot's `drawOne`.

### The scene slot

The scene slot paints as one render layer per scene layer, keyed `scene:<layerId>` and labeled
`Scene: <layerId>`, so custom layers can sit between scene layers (`before: 'scene:plantings'`). It is one layer
keyed `scene` when the config sets `objects` or the adapter declares no layers, and when the slot holds a
pre-built layer. `after: 'scene'` and `before: 'scene'` bracket the whole run. `layerVisibility` and
`layerOrder` name these ids, so `{ 'scene:guides': false }` hides one scene layer in this view and stops it
being picked here; it cannot show a layer the scene itself hides.
The `scene:` prefix is reserved for generated anchors and can be used in `before` and `after`.

`SceneSlotConfig`, at table depth (per-node drawing is [§4.6](06-painters.md)):

| Field | Default | Meaning |
|---|---|---|
| `drawOne(obj, pose, view, ctx?)` | `defaultDrawOne` | One node's commands. |
| `objects` | | Paint these, in order, instead of the adapter's tree: one flat run with no scene layers, clips, or pose composition. |
| `toPose(obj)` | `adapter.getPose(obj.id)` | The pose a node is painted at. |
| `drawnPose(obj, pose)` | | Where a node is drawn, from its world pose. Painting and its cull read it; picking keeps the pose. |
| `derivedPathOf(obj, pose)` | resolved off the adapter | The path a container derives, for the clip it imposes. |
| `shapes` | `defaultNodeShapes` | The painters a container's `clip: 'outline'` is read through; `<SceneCanvas>` fills in the scene's. |
| `ghostAlpha` | `0.85` | Alpha of the [preview ghost](#preview-and-overlay-layers). |
| `alphaFor(id)` | | Per-node alpha; a value other than 1 wraps the node in a group. |
| `postProcess(cmds, view, dims)` | | Replaces each scene layer's world-space output. The preview ghost is not post-processed. |
| `cull` | off | Skip nodes `paintBounds` places outside the view, then cull the remaining commands. Makes the output depend on the view. |
| `paintBounds` | `defaultPaintBounds` while `drawOne` is the default | Where a node's paint can reach, read only under `cull`. |
| `lod` | | Level of detail for groups. |
| `tiles` | | Scene layers kept as tile pyramids, by id. A parallax layer draws live. |
| `cache` | off | Give each scene layer `deps`, so a layer whose nodes did not change is not walked again and can be retained. Only for a slot whose paint reads nothing but the scene. In a scene with a parallax layer, a pan walks every layer again. |

### Slot order

Standard slots draw in the order of the table above. With no caller customs and no active tool, a `<SceneCanvas>`
stack reads bottom to top:

| Layer id | Key in the map | Placed |
|---|---|---|
| `scene-background-fill` | | Beneath everything, when `backgroundFill` is set. |
| the grid's | `grid` | Standard slot. |
| the cell highlight's | `cellHighlight` | Standard slot. |
| `scene`, or `scene:<layerId>` each | `scene` | Standard slot. |
| departing nodes | `departureGhost` | `after: 'scene'`. Nodes `poseTransition` is seeing off. |
| `preview-ghost` | `previewGhost` | `after: 'departureGhost'`. |
| a path effect's sources | `effectSources` | `after: 'previewGhost'`. |
| `dispatcher-overlay` | `dispatcherOverlay` | `after: 'effectSources'`. |
| the entered group's frame | `enteredGroupFrame` | `before: 'selectionOverlay'`. |
| the selection chrome | `selectionOverlay` | Standard slot. |
| the anchor overlay | `pathEditingOverlay` | `after: 'selectionOverlay'`. |
| the snap readout | `snapReadout` | When the snap readout is on: after the anchor overlay, or after the selection overlay when that slot is `null`. |
| the slop halos | `slopsDebug` | Above the snap readout, under `debug.slops`. |
| the decoration | `decorationLayer` | The `decorationLayer` prop, above every slot and custom entry. |

Above that list the canvas paints the root view markers and registered views
([§4.8](08-views-within-a-canvas-and-parallax.md)), layers added with `registerLayer` in registration order,
the debug overlay ([§4.13](13-the-debug-overlay.md)), and last the painted cursor.

### Custom entries

```ts
interface CustomLayerEntry {
  layer: RenderLayer<unknown>;
  after?: StandardSlotName | (string & {});
  before?: StandardSlotName | (string & {});
}
```

Any key that is not a standard slot holds a custom entry. The presence of `layer` is what tells an entry from a
slot config.

- **`after` and `before` name a standard slot or another custom key**, and chains may mix the two. An entry
  moves with its anchor. `cellHighlight` is left out of `StandardSlotName`, so anchor to `grid` or `scene`.
- **Entries anchored to the same key go in the map's key order**, bottom first. The caller's keys come before
  the ones `<SceneCanvas>` adds, so a caller's `after: 'scene'` sits below the ghosts.
- **No anchor puts an entry above every standard slot**, in key order.
- **A dangling anchor or a cycle** sends the entry to the top with a `console.warn`. Entries anchored to it go
  with it, in their order.
- **Both `after` and `before` throws**, as does a value under a non-standard key that is neither `{ layer }`,
  `null`, nor `undefined`. An empty string names no anchor. The grid, cell highlight, scene, and selection
  overlay slots have fixed positions and reject anchors.

### Tool overlays

An active tool's `overlay` layers are placed after the stack is composed, by `overlayPosition`:
`'before-selection'` just beneath the selection overlay, `'after-selection'` just above it, and `'top'` (the
default) at the end of the slot stack, above the decoration. With no selection overlay layer, the anchored ones
fall to the end, in order. An overlay paints but is never hit-tested.

## Visibility and order

Which layers reach the screen, and which chrome inside them:

| Prop | Type | Rule |
|---|---|---|
| `layerVisibility` | `Record<string, boolean>` | By layer id. `alwaysOn` wins, then an entry here, then `defaultVisible`, then shown. |
| `layerOrder` | `string[]` | Draw order by layer id, bottom first. **A listed order is the whole list:** a layer missing from it is not drawn, and `alwaysOn` does not bring it back. An id named twice draws once, at its first place; an id naming no layer is warned about. |
| `chromeVisibility` | | Gates chrome elements within a layer by chrome id, for paint and hit-test alike. `<SceneCanvas>` hands it to layers as the `isVisible` predicate. |

A layer that does not reach the screen takes no input either: it is not hit-tested and gets no hover.

| Function | Answers |
|---|---|
| `isLayerVisible(layer, visibility)` | Whether `visibility` shows the layer, by the rule above. |
| `isLayerPainted(layer, visibility, order)` | Whether it reaches the screen, `order` included. Hit-testing asks this one. |
| `paintedLayers(layers, visibility, order)` | The layers that reach the screen, in draw order. |

### `gateLayer`

```ts
function gateLayer<TData>(opts: GateLayerOptions<TData>): RenderLayer<TData>;
```

| Option | Type | Meaning |
|---|---|---|
| `layer` | `RenderLayer<TData>` | The wrapped layer. |
| `visible` | `() => boolean` | Read on every frame and every hit-test. |

A closed gate removes the layer from painting and hit-testing, even if it is marked `alwaysOn`. A hidden
layer contributes no compositing pass, and hover leave still clears any previous hover. Nested gates must
all be open. `RenderLayer.visible` declares a live visibility gate for the layer walk.
A rule `chromeVisibility` can express belongs there instead.

### Background fill

`backgroundFill`, a `Paint` prop, adds a screen-space layer with id `scene-background-fill` beneath every other
layer, the grid and anything anchored before it included. It fills the whole surface whatever the camera, with
`'bounds'` units resolved against the surface rect, and draws nothing while the paint cannot be drawn yet.

## Command caching

A canvas keeps one command cache (`LayerCommandCache`) for its lifetime, keyed by layer id; an entry for a layer
no longer in the stack is dropped on the next frame, and the cache is cleared on unmount.

- **A layer with `deps` is drawn again only when they change.** Each frame calls `deps(data, view, dims)` and
  compares the list with the last one entry by entry under `Object.is` (`depsUnchanged`). Equal lists reuse the
  previous commands. A layer without `deps` draws on every frame.
- **Returned commands are immutable.** A cached tree is handed to the renderer again later, so mutating one
  corrupts the cache silently.
- **World-space layers are safe from a stale view.** The cache holds the layer's raw output and wraps it in the
  current view's transform each frame, so a world-space layer whose content ignores the camera may leave `view`
  out of `deps`.
- **Screen-space layers are not.** A screen-space layer whose `draw` reads `view` or `dims` must put them in its
  `deps`, or it shows the first view's output after the camera moves.
- **A view-dependent world layer** is the same case: the scene slot's `cull` makes its output depend on the view,
  and anything that draws it once and shows it under another view shows the first view's cull.

## Hit-testing a layer

`hitTest(worldX, worldY, data, view, dims, isVisible?)` claims a point in world coordinates. A non-null
`LayerHit` claims it; `null` passes it to the next layer. Where `isVisible` is given, the layer must not return a
hit from a chrome element whose id it reports `false` for.

**Order.** The canvas asks its painted slot layers and its registered layers, topmost first: registered layers,
newest registration first, then the `layers` map's, from the top down. The first claim wins, ahead of the kit's
own selection chrome. Tool overlays, views, the debug overlay, and the cursor are never asked.

**On the ref.** `registerLayer(layer)` adds a layer above the slots and returns its release; registering one
again moves it to the top, and it stays until every registration is released. A contribution's `layers` are
hit-tested with them. `hitTestExtras(worldX, worldY, frame?)` runs the hit-test and returns
`{ layerId, hit }` or `null`; `frame` names the view and dims the point is expressed against, defaulting to the
canvas's own.

**How a hit reaches actions.** `<SceneCanvas>` turns a claim into an affordance hit with `layerAffordance`:

| `AffordanceHit` field | From |
|---|---|
| `kind` | `hit.kind`, else `` `layer:${layerId}` ``. A layer's owner binds a `kindOf` predicate on it to claim the gesture. |
| `owner` | The layer id. |
| `strength` | `hit.strength`, default `'shared'`. |
| `claimedKinds`, `floats`, `cursor` | Copied from the hit where set. |
| `payload` | `hit.initialScratch`; reaches the action as `InvocationCtx.drag.affordance`. |

`LayerHit<TScratch>`:

| Field | Type | Meaning |
|---|---|---|
| `kind` | `string` | The kind the hit is routed as. Default `` `layer:${layerId}` ``. Name one when the bindings that claim it match a kind of their own wherever it is hit from, as kernel3d's axis handles do. |
| `initialScratch` | `TScratch` | What the layer already knows about the point, handed to the action. |
| `cursor` | `CursorSpec` | Cursor while the pointer is over the hit. |
| `strength` | `'exclusive' | 'shared'` | `'exclusive'` bars every binding whose target does not consult the affordance. Default `'shared'`. |
| `claimedKinds` | `readonly ClaimableGesture[]` | Which gestures an exclusive claim bars. Default all. |
| `floats` | `boolean` | UI floating over the canvas: a binding targeting `THROUGH_CHROME` does not reach through it. |

## Layer groups and effects

A layer's own `effects` run over that layer alone. A pass that reads neighboring pixels, such as a blur, needs
the layers composited first: blurring A over B is not blurring A over blurring B. A `LayerGroup` in the canvas's
`layerGroups` prop draws a run of consecutive layers into one buffer, runs one chain over it, and composites the
result once. It is a render-stack bracket, not a scene `GroupNode`.

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | Names the group in warnings and in debug spans. Never drawn. |
| `layers` | `readonly string[]` | Member layer ids; order here is ignored. A name claims that layer and every layer under it in the `:` namespace, so `'scene'` covers every `scene:<layerId>`, but not `scenery`. |
| `effects` | `readonly Effect[]` or `(view, dims) => readonly Effect[]` | Passes over the combined pixels, in order. A thunk is read every frame, so an animated radius costs no React render. |
| `alpha` | `number` | Opacity of the composited result, not of each member. |
| `colorMatrix` | `number[]` | A 4×5 row-major matrix applied to the result. |
| `composite` | `CompositeOp | BlendFactors` | How the result joins the layers under it. Default `source-over`. |

- **Only consecutive members share a buffer.** Members split by another layer in the draw order become one bracket
  per run, with a warning. A visible empty member participates when the composite changes uncovered pixels.
- **A layer belongs to one group.** The first group to claim it keeps it, with a warning; a name that matches no
  layer is warned about.
- **A group adds no transform**, since each member carries its own space wrap. Members that read the backdrop blend inside the group's
  shared buffer. An ordinary group whose members only paint can draw directly into the stack.
- **An `effects` thunk that throws** is reported under the group's id, and the run composites without effects.

The effect values core re-exports are `blur` and `vignette`; `registerEffect` adds others ([§4.2](02-the-renderer.md#effects)).

## Retained layers

A **retained** layer is one whose pixels the renderer keeps between frames and composites as one quad instead of
drawing its commands again ([§4.1](01-draw-commands.md#retained-groups)). Only a layer with `deps`, drawn through
the canvas's cache, can be retained. With `retain` unset on the layer, it is retained on a frame when:

1. its `deps` held since the last frame, so its commands came from the cache;
2. for a world-space layer, the zoom held since the frame before (a pan is fine: the renderer moves the kept
   surface where it can); and
3. it holds at least `minCommands` drawing commands, groups not counted, or `minCommandsWithEffects` when it or a
   group inside it runs effects.

`LayerRetainPolicy` holds those two thresholds; `DEFAULT_LAYER_RETAIN` is `{ minCommands: 250,
minCommandsWithEffects: 10 }`, measured as the point where compositing an unchanged layer beats submitting it.
A layer that changes every frame is never retained. The canvas's `retain` prop (`CanvasRetainOptions`: the two
thresholds, `budget`, and `whole`) overrides the policy, and `retain={false}` retains nothing whatever a layer
asks ([§4.3](03-canvases.md)).

## Preview and overlay layers { .react }

`<SceneCanvas>` builds both from its dispatcher and re-renders on every dispatcher pump, so each frame of a
gesture repaints them. What they paint comes from the drawing view's own envelope, so a view shows its own
gesture.

**The preview ghost** (`preview-ghost`, world space) paints the poses an ongoing action previews
([§5.7](../05-input/07-ongoing-actions.md)) through the scene slot's `drawOne`, honoring scene-layer
visibility, parallax planes, clips, and inherited paint. The scene layers leave out the committed paint of every
id being ghosted, so the original does not show through. A preview marked opaque paints at full alpha; the rest
paint at the slot's `ghostAlpha`. It paints nothing when the scene slot is `null` or a pre-built layer.

**The dispatcher overlay** (`dispatcher-overlay`, screen space) paints the gesture overlays that are not moved
nodes: a `marquee` rect, a `lasso` polygon closed back to its first vertex, a `polyline`, a `brush`, and an
`insertPreview`. Each overlay whose visibility id `getIsVisible` reports hidden is skipped. `DispatcherOverlayStyle`:

| Field | Default | Meaning |
|---|---|---|
| `fill` | `'rgba(164, 139, 212, 0.18)'` | Marquee and lasso fill. |
| `stroke` | `'#a48bd4'` | Chrome stroke color. |
| `dash` | `[3, 3]` | Chrome stroke dash. |
| `lineWidth` | `1` | Chrome stroke width. |
| `roles` | | A `CommandStroke` per polyline role, merged over the kit's. A role neither names paints as plain chrome. |

## Headless helpers

These are what the canvas runs; code that paints layers without a canvas calls them directly.

| Function | Does |
|---|---|
| `drawLayers(layers, data, visibility, order, view, dims, cache?, onLayerError?, groups?, spans?, retain?, tiles?)` | Draws the painted layers in order into one command list, ready for the renderer. Caches, groups, retains (default `DEFAULT_LAYER_RETAIN`; `false` keeps none), and draws tiled layers from `tiles`. |
| `drawOneLayer(layer, data, view, dims, cache?, onLayerError?)` | One layer, wrapped for its space. Never retains, and ignores groups. |
| `depsUnchanged(a, b)` | The `deps` comparison. |
| `createChildrenLayer(opts)` | A layer drawing an `OrderedAdapter`'s children bottom to top with `drawChild(id, data, view)`. Options: `adapter`, `parentId` (value or thunk, default `null`), `id` (default `'children'`), `label` (default `'Children'`), `defaultVisible`, `alwaysOn`. |

`onLayerError` receives a `LayerDrawFailure` (`layerId`, `error`) and defaults to the `console.error` report.
`spans` receives one `LayerDrawSpan` (`id`, `start`, `end`, `buildMs`) per layer drawn, a group's run as one span
under the group's id. The tile files in `core/layers/` (`tiles.ts`, `tileHost.ts`, `tileSplit.ts`,
`tileQuads.ts`) are [§4.12](12-large-scenes.md).

## Read from

`packages/core/src/core/layers/` (`render.ts`, `gateLayer.ts`, `layerGroup.ts`, `layerVisibility.ts`,
`backgroundFill.ts`, `retain.ts`, `redrawSource.ts`, `dims.ts`, `children.ts`, `unknownOrderIds.ts`),
`packages/core/src/canvas/` (`Canvas.tsx`, `canvasProps.ts`, `layerSlots.ts`, `layerOrder.ts`,
`useLayerStack.ts`, `useExtraLayers.ts`, `layerHover.ts`, `useCanvasPaint.ts`, `buildSceneLayer.ts`,
`drawEnvelope.ts`, `selectionChrome.ts`, `affordanceAt.ts`, `canvasExtension.ts`, `defaultDrawOne.ts`,
`sceneLayerPaint.ts`, `SceneCanvas.tsx`), `packages/core/src/canvas/SceneCanvas/` (`mergeLayers.ts`,
`useSceneCanvasLayers.ts`, `useSceneSlotLayers.ts`, `usePreviewGhostLayer.ts`, `useDispatcherOverlayLayer.ts`,
`useSelectionOverlayLayer.ts`, `props.ts`, `features.ts`, `canvasPassThrough.ts`),
`packages/core/src/affordances/types.ts`, `packages/core/src/barrel/` (`canvas.ts`, `chrome.ts`, `renderer.ts`,
`viewport.ts`), `packages/core/src/import-shims/engine.ts`, and `packages/routing/src/tools/routeTypes.ts`
(2026-12-12).

Not yet covered here, and still to be read from the source: the selection overlay's options in full
(`SelectionOverlayLayerOptions`, §5.15), `PathEditingOverlayStyle`, the departure ghost and effect-sources layers,
how a render worker splits the stack (`useCanvasWorker`), and how a `<CanvasView>` narrows a surface's stack.
