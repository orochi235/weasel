---
packages: [core]
react: true
---

# 4.3 Canvases

A **canvas** is the React component that puts a scene, or a list of draw commands, on screen through the
[renderer](02-the-renderer.md). Core has three, each painting into a `<canvas>` element of its own, plus a
declaration for a second camera on an existing one:

| Component | What it is |
|---|---|
| `<SceneCanvas>` | The canvas an app mounts: a scene, its layers, its behavior, and its view. Interactive. |
| `<SceneViewCanvas>` | A read-only render of a scene at a given view, on a surface of its own whose context API follows `backend`. It runs no gestures; `input` is for a host that takes the pointer through `canvasRef`. |
| `<DrawCanvas>` | Paints a draw-command list. No scene, tools, or dispatcher. |
| `<CanvasView>` | Not a canvas: a second camera over a rect of a `<SceneCanvas>`'s surface. |

Everything here comes from `@weasel-js/core` and needs React. `WeaselProvider` is also exported from
`@weasel-js/core/engine`, the half of core that loads none of the 2D stack; nothing else on this page is.
Core's feature presets come from `@weasel-js/core/presets` (`corePresets.view`, `corePresets.viewTools`), and
the editing presets from `@weasel-js/editing/presets`.

Backends and `CanvasBackendProvider` are [§4.2](02-the-renderer.md#a-canvass-backend). When a frame paints,
and the redraw members of the ref, are [§4.4](04-the-paint-loop.md). Slots and `RenderLayer`
are [§4.5](05-render-layers-and-slots.md). The view, its props, and the `viewport` prop are
[§4.7](07-the-view.md). `<CanvasView>` in full is [§4.8](08-views-within-a-canvas-and-parallax.md).
Rendering without a canvas is [§4.10](10-rendering-off-screen.md); DPR and the device profile are
[§4.11](11-devices.md); the debug overlay is [§4.13](13-the-debug-overlay.md). The scene a canvas draws is
[Part 3](../03-the-scene/01-a-scene.md).

## `<SceneCanvas>`

```tsx
<SceneCanvas scene={scene} features={[corePresets.view, presets.select]} ref={canvasRef} />
```

`SceneCanvas` is generic over the scene's `TData`, `TLayer`, and `TPose`, and its ref receives a
[`SceneCanvasApi`](#the-ref-handle). The scene is the one required prop.

- **A bare canvas only renders.** With no `features` it renders its scene and keeps a selection that no input
  sets: no tools, no standard actions or their keys, no clipboard, no drop or paste, no selection chrome. The
  gesture dispatcher is still mounted, so bindings a consumer adds work. Behavior comes from `features`
  ([§5.14](../05-input/14-presets.md)); undo and redo are always on. A preset the app does not import is
  not in its bundle.
- **It provides its own scope.** Each canvas mounts its own input scope, device profile, and view registry,
  and `children` render inside them. Use [`WeaselProvider`](#weaselprovider) only when something outside the
  canvas has to share kit state.
- **Some props are read once.** A serialized `scene` and its `composition` are baked on first render; pass a
  `key` to start over from new JSON. `defaultView`, `defaultPathEdit`, and `backend` are read once too.
- **Some props must be stable.** `routing` is memoized on identity, and a fresh array each render rebuilds the
  routing registry and the adapter, which churns gesture state. Pass stable objects for `tune`,
  `bindingOverrides`, `ingestion.handlers`, and `ingestion.clipboard.reviver`. `layers` is compared by content,
  so an inline object is fine.
- **Overridden props warn.** In development the canvas warns once when a `ToolsApi` in `tools` makes it ignore
  `defaultTools`, `defaultActiveTool`, or `selectTool.pickBest`, and when `geometry.pickEvery` makes it ignore
  `geometry.picking`.
- **`device` is taken by the wrapper**, which provides the profile everything under the canvas reads; it never
  reaches the surface.

`SceneCanvasProps` is `<Canvas>`'s props, less the ones the canvas wires itself, plus the groups below. Each
group's own type is exported beside it (`SceneCanvasGeometry`, `SceneCanvasToolProps`, and so on).

### The scene

From `SceneCanvasSceneProps` and the main props.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `scene` | `Scene`, `EditingSession`, or `SerializedScene` | required | A live scene, a session over one (whose selection, previews, and scroll the canvas acts on; [§3.17](../03-the-scene/17-editing-sessions.md)), or saved JSON baked once ([§3.19](../03-the-scene/19-saving-and-loading.md)). The JSON type is relaxed to `version: number` so an imported `.json` fits without a cast. |
| `composition` | `PoseComposition` | | The composition a serialized `scene` is baked with. Read once; a live scene keeps its own. |
| `poseDescriptor` | `PoseDescriptor<TPose>` | `AUTO_POSE_DESCRIPTOR` | How actions, chrome, and picking read poses ([§3.6](../03-the-scene/06-pose-descriptors.md)). |
| `routing` | `readonly NodeRoutingEntry[]` | `inferredNodeRouting` | Classifies each hit's `kind`, which tool routing matches. A list replaces the default; spread it to add. |
| `describeKind` | `(node) => string | undefined` | the routing kind | A label per node, published into a surrounding `SelectionContextProvider`. |
| `geometryProjection` | `GeometryProjection` | | Lets move, resize, nudge, and flip rewrite geometry held in `data`. Absent, only the pose op is emitted. |

### The camera

The camera props are [§4.7](07-the-view.md#a-canvass-view)'s, with one addition: `viewBounds` can follow
the content.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `view`, `onViewChange` | `View`, `(next) => void` | | A controlled view. |
| `defaultView` | `View` | `HOME_VIEW` | The uncontrolled starting view. Read once. |
| `viewBounds` | `Bounds | 'content' | { content: ContentViewBounds }` | free | A world rect fixes the bounds. `'content'` bounds the view to every root the scene draws, plus whatever a gesture in flight proposes, grown by `margin` screen pixels (default `DEFAULT_CONTENT_MARGIN`, 200). `include` adds world rects that count as content, such as an empty page. A view never moves outward to obey them. An empty scene is unbounded. |
| `viewport` | `SceneCanvasViewport` | | Configures the navigation `corePresets.view` turns on, and turns nothing on itself. |

### The surface

Passed through to the surface `<Canvas>` (`CanvasProps`).

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `width`, `height` | `number` | fill | CSS pixels. See [Sizing](#sizing). |
| `onResize` | `(size: CanvasSize) => void` | | Every size the surface takes, at mount and on each change. |
| `dpr` | `number` | `devicePixelRatio`, read per paint | Drawing-buffer density. |
| `backend` | `CanvasBackend` | provider's, else `'webgl2'` | Read once, at the first renderer ([§4.2](02-the-renderer.md#a-canvass-backend)). |
| `flattenTolerance` | `FlattenTolerance` | half a device pixel | Curve flatness, to the renderer. |
| `imageMinification` | `ImageMinification` | `'auto'` | To the renderer. Changing it re-uploads every image. |
| `shaders` | `ShaderProgramHandle[]` | | Programs compiled ahead of the frame that first draws them. Read at each paint. |
| `retain` | `false | CanvasRetainOptions` | on | Which unchanged layers are kept as pixels: `minCommands`, `minCommandsWithEffects`, `budget` (bytes), and `whole` (default `true`: round the translation to device pixels while the view moves, so a retained layer is moved rather than redrawn). `false` retains nothing. |
| `syncPaint` | `boolean` | `false` | Paint inside the React commit, not on the next frame. Live. [§4.4](04-the-paint-loop.md). |
| `redrawOn` | `readonly RedrawSource[]` | | Outside state the paint reads; each notification repaints. |
| `backgroundFill` | `Paint` | | Fills the canvas beneath every layer, in screen space. |
| `decorationLayer` | `RenderLayer` | | A mode's decoration, above every slot and custom layer, beneath a tool's `'top'` overlays. |
| `layerGroups` | `readonly LayerGroup[]` | | Runs of layers composited as one, such as a blurred world under sharp chrome. |
| `clientToWorld` | `(canvas, cx, cy) => [x, y]` | the element's rect and the view | Pointer-to-world override, for a canvas under a CSS transform. Requires `worldToClient`. `null` says the point maps nowhere. |
| `worldToClient` | `(canvas, x, y) => [cx, cy]` | the view and the element's rect | Exact inverse of `clientToWorld`, used to place menus and gesture reasons. Return `null` where no client position exists. |
| `paintInto` | `{ canvas, x, y }` | | Paint at a rect of a caller-owned canvas, so several canvases share one context and buffer. Needs `width`, `height`, and `inputElement`; nothing renders without the latter. |
| `inputElement` | `HTMLElement | null` | | Where input, focus, and the cursor live under `paintInto`. Read only alongside it. While the canvas holds it, it carries `data-wzl-input` and so `touch-action: none` at zero specificity, as a rendered canvas does; a touch-action of your own still wins. |
| `className`, `style`, `tabIndex`, `aria-label` | | `tabIndex` 0 | On the `<canvas>`. Not applied under `paintInto`, where only the tool's cursor is written to the input element. |
| `onFocus`, `onBlur` | `(event: FocusEvent) => void` | | Focus on the input element. |
| `autoFocusOnPointerDown` | `boolean` | `true` | Focus the canvas on press, so keys reach it without a click first. |
| `helpersRef`, `debugSinkRef` | mutable refs | | Overlay-aware pose and bounds lookups for custom layers; the debug sink, for tests. |

### Layers and views

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `layers` | `SceneCanvasLayers` | a scene slot and a selection overlay | The slot map ([§4.5](05-render-layers-and-slots.md)). A partial scene or overlay config spreads over that slot's defaults; `null` removes a slot. |
| `layerVisibility` | `Record<string, boolean>` | | Hides render layers in this view only. Scene layers are keyed `scene:<layerId>`. A hidden layer neither paints nor picks here; it cannot show a layer the scene hides. |
| `layerOrder` | `string[]` | arrival order | Draw order, bottom first. A listed order is the whole list: a layer left out is neither painted nor picked. |
| `tiles` | `Partial<Record<TLayer, TileOptions>>` | | Scene layers kept as tile pyramids ([§4.12](12-large-scenes.md)). Not saved. |
| `alphaFor` | `(id) => number` | | Per-node alpha on the scene slot; 1 adds no group. |
| `sampleLayers` | `readonly RenderLayer[]` | the scene's layers | What the `colorAt` dep redraws to say what color is at a point. |
| `views` | `readonly CanvasViewProps[]` | | Extra cameras on this surface, in paint and hit order; `<CanvasView>` children land after them. See [`<CanvasView>`](#canvasview). |
| `children` | `ReactNode` | | Rendered beside the canvas, inside its input scope. |

### Behavior

Features are [§5.14](../05-input/14-presets.md), tools [§5.12](../05-input/12-tools.md), contributions
[§5.13](../05-input/13-contributions.md), and the dispatcher [§5.6](../05-input/06-the-dispatcher.md).

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `features` | `readonly FeaturePreset[]` | none | The behavior presets to turn on, in any combination. |
| `tools` | `ToolsApi | Record<string, Tool | true | false>` | | A patch over the built-in registry (`true` pulls in a built-in, a `Tool` adds or replaces, `false` omits), or a `ToolsApi` that takes the registry over. |
| `defaultTools` | `readonly ToolEntry[]` | none | Built-in tools to register on top of the presets' (core's is `'hand'`; `VIEW_TOOLS` is its set). |
| `defaultActiveTool` | `string` | `'select'` when registered | The initial active tool. |
| `toolOptions` | `SceneCanvasToolOptions` | | Options per offered tool; packages add keys by declaration merging. |
| `toolOptionValues` | `ToolOptionValues` | an in-memory store | Where tools' option values live, published as the `toolOptionValues` dep. |
| `onToolsCreated` | `(tools: ToolsApi, presetEntries: readonly Contribution[]) => void` | | Called whenever the tools' identity changes, or what the presets' entries beside them bind does. |
| `ambient` | `readonly SurfaceContribution[]` | | Always-on contributions, installed and removed with the list. |
| `versionCheck` | `'warn' | 'strict' | 'off'` | `'warn'` | What an entry's unmet `requires` does. |
| `actions` | `ActionsProp` | | Replace, add, or mute whole action descriptors; `null` mutes the kit's defaults. |
| `tune` | `ActionTunings` | | Per action: starting `params`, and `bindings` added beside its own. |
| `bindingOverrides` | `BindingOverrides` | | Replace or remove bindings by id; `null` unbinds. |
| `enableKeybindings` | `boolean` | `true` | `false` routes no keyboard input; pointer, wheel, and context menu are unaffected. |
| `claimKeys` | `boolean` | `false` | Take the keyboard on mount. Otherwise keys go to the canvas last pressed or scrolled in, and to none before that ([§5.9](../05-input/09-keys.md)). |
| `enableGestureDispatcher` | `boolean` | `true` | `false` mounts no dispatcher, for code that drives actions another way. |
| `yoke` | `Yoke` | its own | Canvases on one yoke share the active tool and the gesture in flight, and history when they show one scene ([§5.10](../05-input/10-input-scopes.md)). |
| `modes` | `ReadonlyModeRegistry` | the normal mode | Gates chrome, tool activation, and dispatch on the active mode ([§5.19](../05-input/19-modes-and-capabilities.md)). |

### Selection, picking, and pointer

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `selection` | `SelectionApi | SelectionOptions` | the canvas's own | An API is drawn and written through; options configure the one the presets build ([§3.16](../03-the-scene/16-selection.md)). |
| `selectable` | `boolean` | `true` | `false` stops the canvas writing the selection. A consumer's `SelectionApi` still writes, and undo still restores. |
| `selectTool` | `SceneCanvasSelectTool` | | `move`, `resize`, and `rotate` options (`rotate: false` hides the handle), `handleHitRadius`, and `pickBest`, which chooses among the hits under the pointer. |
| `geometry` | `SceneCanvasGeometry` | | Hit-test and bounds overrides; [below](#geometry). |
| `isPointerInteractive` | `(id) => boolean` | | An id it rejects is left out of hit tests. |
| `enteredGroup` | `EnteredGroupApi` | the scene's own | The group a press resolves inside of. |
| `onClick`, `onDoubleClick` | `(hit: SceneCanvasHit | null) => void` | | Notifications for a hit in the receiving view, with `{ id, kind, world, viewId? }`, or `null` on empty canvas. A secondary view supplies `viewId` and its own world coordinates. |
| `onHover` | `(id | null) => void` | | The topmost pickable node under the pointer changed. |
| `chromeVisibility` | `VisibilityRules` | | Per chrome id, merged over the defaults; `never` also makes it unhittable ([§5.15](../05-input/15-affordances-and-chrome.md)). |
| `getFocused` | `() => boolean` | `true` | The `focused` atom visibility rules read. |
| `longPress` | `SceneCanvasLongPress` | | `duration` (the `gestures.longPressMs` setting, else 500 ms), `haptics` (default `true`), `feedback` (a filling ring, `false`, or a contribution). |
| `snap` | `SceneCanvasSnap` | | What gestures snap to ([§5.18](../05-input/18-snapping.md)). |
| `insertNodeFactories` | `InsertNodeFactories` | | Node factories for the `insert` action, by tool kind; `null` rejects an insert. |
| `ingestion` | `SceneCanvasIngestion` | | Drop, paste, and the file picker: `handlers`, `kitHandlers`, `resolveSrc`, `svg`, `clipboard` ([§5.20](../05-input/20-content-arriving.md)). |
| `pathEdit`, `defaultPathEdit` | `PathEditHost`, `PathEditOpening` | | Which path is anchor-edited, reported to the host, and one to open on mount (read once) ([§6.8](../06-editing/08-paths.md)). |

#### `geometry`

| Field | Default | Meaning |
|---|---|---|
| `pickEvery(world, view?)` | | Hit-test override: the topmost id, the back-to-front stack, or `null`. Owns the test, so `picking` is ignored. |
| `boundsOf(id)` | | A node's box in its own layer's world. |
| `picking` | `'shape'` | `'pose'`: the pose rect. `'shape'`: the pose rect as a pre-filter, then the ink the painter lays down. `'pixels'`: the canvas's last id frame, so shaders and transparent texture pick as they look; it falls back to `'shape'` before the first paint, on WebGPU, and for another view's pick. |
| `pickTolerancePx` | the `targets.pickTolerancePx` setting, else 4 | Slop around an outline, in screen pixels. |
| `boundsIncludeStroke` | `true` | Whether a shape's box includes its drawn stroke. The chrome, resize, rotate, flip, align, and distribute measure it. |

Picking in full is [§5.16](../05-input/16-picking.md).

### Motion

| Prop | Type | Meaning |
|---|---|---|
| `animator` | `Animator` | Redraws on every active frame and paints its color and trim overrides ([§8.5](../08-motion/05-animating-a-scene.md)). |
| `poseTransition` | `PoseTransitionSeat | null` | Glides what is shown when the scene writes a pose, and sees removed nodes off. Absent, writes snap. |
| `reflowTransition` | `ReflowTransition | null` | Carries siblings a layout reflow displaces to their slots over time ([§3.9](../03-the-scene/09-layout.md)). |

### Painting from a worker

`SceneCanvasPaintedBy` is `PagePaintedScene | WorkerPaintedScene`. Each side names the props the other
forbids, so a prop worker mode cannot honor is a type error.

| Prop | Default | Meaning |
|---|---|---|
| `worker` | | `() => Worker`, whose module calls `serveSceneRender` from `@weasel-js/core/render-worker`. The scene layers paint there into canvases handed over with `transferControlToOffscreen`; the layers above and below paint on the page. A page layer between two scene layers splits the scene, and each part gets its own worker. |
| `workerTimeout` | 10 000 ms | How long a frame, snapshot, or id read waits before it settles as missing. A worker silent for twice this fails as `unresponsive`. `Infinity` waits. |
| `clock` | | A page clock the worker's animator follows. |

Under `worker`, `animator`, `paintInto`, `inputElement`, and `backend` are not allowed, the scene slot takes
data only (`WorkerSceneSlot`: `cull` and `ghostAlpha`), the page and worker canvases paint with WebGL 2,
`readIdsSync` answers `null`, and `ref.worker` reaches the worker's animator, `status`, and `restart()`. The
render worker in full is [§4.12](12-large-scenes.md).

### Device and development

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `device` | `Partial<DeviceProfile>` | detected | Merged over what `matchMedia` reports ([§4.11](11-devices.md)). |
| `debug` | `DebugFlags & { slops? } | false` | from `?debug=` | The debug overlay; `slops` adds halos at affordance hit zones ([§4.13](13-the-debug-overlay.md)). |
| `cursorCoordsHud`, `pickHud` | `boolean` | | Fixed-position HUDs: the cursor in client and world coordinates, and the ids `pickEvery` returns under it. |
| `modalityHud` | `boolean | { modeId? }` | | A HUD with the active mode, tool, and hotkey stack. |
| `testHook` | `boolean` | `true` | Whether the canvas may answer `window.__weaselTest` under `?test=1`. |

`DEFAULT_HANDLE_SIZE` (8) is the selection handle's size and hit radius in CSS pixels at a `targetScale` of 1,
unscaled.

## The ref handle

`SceneCanvasApi` extends `CanvasExtensionApi`, the handle every canvas surface shares. Read the view from it
rather than from props: `getView()` is the value the next paint uses.

| Member | Does |
|---|---|
| `element` | Where input, focus, and the cursor live: the `<canvas>`, or `inputElement` under `paintInto`. `null` until mounted. |
| `surface` | The canvas pixels land on; under `paintInto`, the shared one. |
| `getSurfaceRect()` | The rect of `surface` this canvas paints into, in its CSS pixels. Read live. |
| `clientToWorld(clientX, clientY)` | A client point in world coordinates, as the canvas converts for hover and hit tests. Unchanged before mount, and `null` while a transform flattens the canvas. |
| `getView()`, `setView(next)`, `subscribeView(fn)` | The view; [§4.7](07-the-view.md#a-canvass-view). `setView` on a controlled canvas goes out through `onViewChange` only, and warns once per mount. |
| `resolveAll(input, options?)` | Lists matching bindings in dispatch order using the root surface’s live context. Pass `{ evaluateShadowed: true }` to evaluate candidates after the winner. |
| `requestRedraw()` | Marks the canvas dirty ([§4.4](04-the-paint-loop.md)). |
| `subscribeFrame(fn)`, `subscribeBeforePaint(fn)`, `subscribeResume(fn)` | After every paint, before every paint, and when the frame loop resumes. Each returns an unsubscribe; a subscriber that throws is logged and skipped. [§4.4](04-the-paint-loop.md). |
| `getPaintedVersion()` | The `contentVersion` the current pixels came from: on `<SceneCanvas>`, the scene version. 0 before the first paint. [§4.4](04-the-paint-loop.md). |
| `paintedCursor`, `cursorSink` | The painted cursor tier, and where the cursor is written ([§5.17](../05-input/17-cursors.md)). |
| `getDebug()` | The debug overlay's sink, or `null` while it is off. |
| `pickAt(x, y, options?)` | `Promise<number | null>`: the `pickId` last painted at a point, in CSS pixels from the top-left of the rectangle this canvas paints. On a shared surface, subtract the x and y from `getSurfaceRect()` first. 0 where nothing carrying one painted; `null` with no frame to read. |
| `readIds(rect, options?)`, `readIdsSync(rect, options?)` | The same for an area, as an `IdBuffer`. `readIdsSync` is `null` on WebGPU and in worker mode. `CanvasIdReadOptions` is `{ minAlpha?, exclude? }`. |
| `worker` | The render worker's handle, or `null` when the page paints everything. |
| `registerLayer(layer)` | Adds an outside `RenderLayer` to the stack; registering again moves it to the top. Returns a release. |
| `hitTestExtras(worldX, worldY, frame?)` | Hit-tests the registered layers, topmost first. Such a hit reaches actions as an affordance hit of the hit's `kind`, else `layer:<id>`. |
| `ingest(input, point?)` | Feeds `File[]` or `IngestItem[]` to the ingestion pipeline. `false` when there were no items or the canvas lacks the `ingest` preset. |
| `animateView(to, opts?)`, `stopViewAnimation()`, `isViewAnimating()`, `viewAnimationTarget()` | Glide the camera; any other view write cancels the glide. |
| `camera` | `{ target, animator }`: the camera as an animation target and the canvas's own animator for it, apart from the `animator` prop. |
| `addView(props)` | Adds a view from outside React and returns a `CanvasViewHandle` (`{ id, draw, remove }`). Re-adding an id replaces it. |
| `viewAt(at, opts?)` | The innermost view painted under a canvas point: `ViewAt`, `{ id, view, rect }`, with `id: null` for the canvas. `except` skips a view and those nested in it. |
| `aimOf(id)`, `setAim(id, aim)` | What a view shows, and pointing it elsewhere ([§4.8](08-views-within-a-canvas-and-parallax.md)). |
| `setPathEdit(opening)` | Opens a path in anchor edit while it is selected; `null` closes it. |

## `<Canvas>`

`<Canvas>` is the surface under `<SceneCanvas>`, and it is `@internal`: the component is not exported, though
`CanvasProps` and `CanvasRetainOptions` are, because `SceneCanvasProps` is built from them. It owns the GL
surface, the view state, layer composition, and hover delivery to the layers that ask for it. It holds no
scene-shaped state and routes no gestures: `<SceneCanvas>` mounts the gesture dispatcher on the same element.

## `<SceneViewCanvas>`

A read-only render of a scene at a given view. It attaches no event listeners; attach your own through
`canvasRef`, a plain prop because `forwardRef` would erase the generics. `@weasel-js/minimap`'s
`<MinimapCanvas>` is built on it.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `scene` | `Scene` | required | Subscribed; a change repaints, as do override writes, scroll, and the animator's ticks. |
| `view` | `View` | required | The camera, normalized. |
| `width`, `height`, `onResize` | | fill | As on `<SceneCanvas>`. |
| `alphaFor`, `redrawOn` | | `() => 1` | Pass the main canvas's to keep a dimming treatment in step. |
| `extraCommands` | `ReadonlyArray<DrawCommand>` | | Drawn after the scene inside the same view transform. |
| `layerVisibility`, `layerOrder` | | | As on `<SceneCanvas>`, keyed `scene:<layerId>`. |
| `cull` | `boolean` | `false` | Skip what cannot reach the view. |
| `dpr` | `number` | `devicePixelRatio`, read per paint | |
| `className`, `canvasRef` | | | On the `<canvas>`. A class rule that sizes it stretches the `width` × `height` buffer. |
| `input` | `boolean` | `false` | Whether you take pointer input on it, which keeps touch from panning the page. |
| `drawOne`, `paintBounds` | | `defaultDrawOne`, `defaultPaintBounds` | What paints a node and where its output can reach. |
| `animator` | `Animator` | | Repaint on its ticks and paint its overrides. |
| `backend` | `CanvasBackend` | provider's, else `'webgl2'` | Read once. |
| `camera` | `View | null` | `view` | The camera parallax layers are placed from; `null` draws every layer at its world pose. |
| `worker`, `workerRef`, `workerTimeout`, `clock` | | | Paint from a render worker instead (`WorkerPaintedView`); then `drawOne`, `paintBounds`, `animator`, `backend`, and `camera` are not allowed. |

The first paint happens inside the mount commit, so the first frame shown is the scene.

## `<DrawCanvas>`

Paints draw commands onto a canvas of its own, for a surface that only draws: a demo, a swatch, a preview.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `draw` | `DrawCanvasDraw` | required | A command list, or `(size) => commands`, called on every paint with the CSS size. A new array repaints next frame. |
| `view` | `View` | `IDENTITY_VIEW` | Camera over `draw`; without one, commands are in CSS pixels. |
| `background` | `Paint` | transparent | Fills the surface beneath `draw`, in screen space. |
| `redrawOn` | `readonly RedrawSource[]` | | Outside state a `draw` function reads. |
| `width`, `height`, `onResize`, `dpr`, `className`, `canvasRef`, `backend` | | | As on `<SceneViewCanvas>`. |

## `<CanvasView>`

A declaration, not a canvas: a camera over a rect of the surrounding `<SceneCanvas>`'s surface, drawn through
the same GL context, with input inside its rect routed through its camera. It renders nothing, and outside a
surface it is inert. Declaring it in the canvas's `views` prop is the same thing. `CanvasViewProps` takes `id`
and `bounds`, then either a camera (`view`, `defaultView`, `onViewChange`, `viewBounds`) or an `aim`. Its
`cameraRef` receives a `CanvasViewCamera`: `getView`, `setView`, and `subscribeView`. The rest is
[§4.8](08-views-within-a-canvas-and-parallax.md).

## `WeaselProvider`

Mounts the kit-wide providers: deps, actions, the active tool, selection, pointer, and the canvas's tools,
each only when one is not already in scope. `<SceneCanvas>` does this for itself; mount the provider when
state has to be shared outside a canvas, such as a toolbar, a property panel, or two canvases that agree on the
selection. Mount it above any `useTools(...)` call, or the dispatcher sees a stale active tool.

| Prop | Default | Meaning |
|---|---|---|
| `isolate` | `false` | Mount every provider whether or not one is in scope. An actions registry holds one dispatcher, so a second canvas joining a scope takes input from the first; wrap each in an isolated provider, and they share nothing. |
| `icons`, `iconVariants` | | Icon tables and variants, each mounting a registry of its own. `isolate` does not affect it. |

## Sizing

Every canvas surface takes `SurfaceSizeProps`:

- **`width` and `height` are CSS pixels.** The renderer sizes only the drawing buffer, `width × dpr` by
  `height × dpr`.
- **An axis left out fills the parent** and is measured. The parent needs a size of its own, since the canvas
  gives none back. Nothing paints until the measurement lands, and a filling axis is not reported to
  `onResize` until then.
- **A resize paints in the same commit**, since writing the element's new size clears its buffer.
- **Density.** With no `dpr` prop, a surface reads `devicePixelRatio` at each paint and repaints when it
  changes. With one, that value is used.
- **Off screen and hidden.** The frame loop stops while the tab is hidden or the canvas is outside the viewport,
  and a requested redraw waits for it to resume ([§4.4](04-the-paint-loop.md)).
- **Touch.** A canvas that takes input sets `touch-action: none`, so the browser does not pan or zoom the page
  under a drag or pinch.

`useCanvasSize(containerRef, options?)` tracks any element's content size with a `ResizeObserver` and returns
a `CanvasSizeSnapshot`, `{ width, height, dpr }`. Its `dpr` comes from the device profile rather than from a
read inside the resize callback, so moving a window to a screen of another density updates it without a
resize.

## Read from

`packages/core/src/canvas/` (`SceneCanvas.tsx`, `Canvas.tsx`, `canvasProps.ts`, `canvasExtension.ts`,
`SceneViewCanvas.tsx`, `DrawCanvas.tsx`, `CanvasView.tsx`, `canvasViewProps.ts`, `SurfaceCanvas.tsx`,
`useSurfaceSize.ts`, `useCanvasSurface.ts`, `useFrameLoop.ts`, `useCanvasRenderer.ts`, `useCanvasView.ts`),
`packages/core/src/canvas/SceneCanvas/` (`props.ts`, `sceneProps.ts`, `sceneViewBounds.ts`, `geometryProps.ts`,
`pointerProps.ts`, `toolProps.ts`, `actionProps.ts`, `selectToolProps.ts`, `longPressProps.ts`,
`ingestionProps.ts`, `sampleProps.ts`, `devProps.ts`, `workerProps.ts`, `builtinToolSets.ts`,
`canvasPassThrough.ts`, `useIgnoredProps.ts`, `useSceneCanvasHandle.ts`), `packages/core/src/WeaselProvider.tsx`,
`packages/core/src/core/viewport/useCanvasSize.ts`, `packages/core/src/core/device/targets.ts`,
`packages/core/src/barrel/canvas.ts`, `packages/core/src/barrel/viewport.ts`,
`packages/core/src/import-shims/engine.ts`, and `packages/core/src/import-shims/presets.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: the `FeaturePreset` roles and how a change to
`features` after mount applies (§5.14), `CanvasHelpers` behind `helpersRef`, the `SceneCanvasViewport` fields
beyond §4.7's table, `WorkerCanvasHandle`'s members, and the `CanvasViewProps` fields past the ones named here
(`parent`, `follows`, `layers`, `interactive`, `paint`, `deps`, and the rest, §4.8).
