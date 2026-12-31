---
packages: [core, parallax, minimap]
---

# 4.8 Views within a canvas, and parallax

A canvas can show its scene through more than one camera. A **view** in this sense (as distinct from the
`View` value of [§4.7](07-the-view.md)) is a second camera over a rect of the same surface: it paints through
the canvas's one GL context, clipped to its rect, and input inside the rect resolves through its camera. A
**parallax plane** is the unbounded case: layers drawn through a view derived from the camera's, with no rect
and no clip, so a background moves less than the camera and a foreground more. A **minimap** is a view whose
camera fits the scene and whose input steers the main camera.

| Import path | What it holds | React |
|---|---|---|
| `@weasel-js/core` | `<CanvasView>`, `<ViewMarker>`, `createViewportLayer`, `createViewResolver`, aims, view markers, the parallax math (`deriveParallaxView`, `planeMap`, and the map functions), and `inPlane` | `<CanvasView>` and `<ViewMarker>` are components; the rest is plain functions |
| `@weasel-js/core/engine` | The parallax math and the aim functions again | No |
| `@weasel-js/parallax` | `createParallaxLayer`, `createParallaxPlane`, `createTiledLayer`, `tileRange`. Peer: `@weasel-js/core` | No |
| `@weasel-js/minimap` | `createMinimapContribution`, `<MinimapCanvas>`, the minimap actions and layers. Peers: `@weasel-js/core`, `@weasel-js/animator`, and `react` | `<MinimapCanvas>` only |

The `View` value, converting points, fitting, and navigation are [§4.7](07-the-view.md). How a render layer
is built and ordered is [§4.5](05-render-layers-and-slots.md). The canvases themselves, `<SceneViewCanvas>`
included, are [§4.3](03-canvases.md). `parallax` as a field of a scene layer's record, and
`setLayerParallax`, are [§3.4](../03-the-scene/04-scene-layers.md#parallax-on-a-layer). Deps in general are
[§5.4](../05-input/04-deps-dependencies.md), bindings [§5.5](../05-input/05-bindings.md), the
dispatcher's ranking [§5.6](../05-input/06-the-dispatcher.md), and contributions
[§5.13](../05-input/13-contributions.md). Tiles for large scenes are
[§4.12](12-large-scenes.md).

## Viewport layers

`createViewportLayer(opts)` builds a render layer that draws other layers through an inner `View` inside a
rect of the outer canvas, then clips them to it. It paints and takes no input; `<CanvasView>` is built on it
and adds the input. The same source layers can be drawn through several viewport layers without copying
anything: a second viewport costs a draw pass, not a second scene.

| Option | Type | Meaning |
|---|---|---|
| `id`, `label` | `string` | As on any render layer. |
| `source` | `RenderLayer[]`, or a thunk of one | The layers drawn through `view`. A thunk is read on every draw. |
| `view` | `View`, or `(outer, dims) => View` | The inner camera. A thunk is read on every draw and every `resolvable` call, so paint and input agree mid-gesture. It is normalized. |
| `bounds` | `(outer, dims) => ViewRect` | Where the viewport paints, in CSS pixels from the canvas's top-left. Recomputed every frame. |
| `clip` | `(outer, dims) => ViewRect` | The part of the outer canvas the viewport shows through, in the same space as `bounds`. Absent: all of `bounds`. |
| `data` | `(outer) => TSource` | The `data` the source layers receive, derived from the outer canvas's. Absent: the outer canvas's own. |
| `background` | `string` | An opaque fill painted before the sources. |

- **Sources draw as if the inner view were the camera.** A world source gets the inner view's transform; the
  result is translated so the inner view's origin lands at `bounds.x, bounds.y`. A layer that reads the outer
  camera instead of the view it is handed draws wrong inside a viewport.
- **A screen-space source draws in the viewport's own CSS pixels,** measured from the rect's top-left and
  clipped to it.
- **The returned layer is `space: 'screen'`** and is a `ViewportLayer`: a `RenderLayer` with
  `resolvable(outer, dims)`, which answers a `ResolvableView` (`{ id, view, rect, clip? }`) for the frame
  drawn with that outer view and dims.

## Routing input to views

`createViewResolver(opts)` answers which view owns a client point. `<SceneCanvas>` builds one over its
views; build your own for a viewport the canvas does not route.

| Option | Type | Meaning |
|---|---|---|
| `views` | `() => readonly ResolvableView[]` | Candidates in paint order. The last one containing the point wins, so a nested view listed after its parent takes a point inside both. |
| `root` | `() => View` | The camera for a point no view claims. |
| `toLocal` | `(clientX, clientY) => { x, y }` | A client point in the canvas's own CSS pixels. A canvas under a CSS transform converts by its own rule here. |
| `occluded` | `(x, y, view) => boolean` | Whether something painted above `view`, the one that would win, claims the point. Such a point resolves to the root even inside a view. Optional. |

Every option is called afresh on every query, so views and the canvas may move between events.

| `ViewResolver` member | What it does |
|---|---|
| `begin(pointerId, clientX, clientY)` | Resolves the point and pins `pointerId` to the view it landed in. Call on pointerdown. |
| `at(pointerId, clientX, clientY)` | The view for a point. A pinned pointer gets its pinned view, looked up fresh so a moved rect is honored, or the root once that view is gone. Pass `null` for input with no pointer: wheel, hover, keys. |
| `end(pointerId)` | Releases the pin. Call on pointerup and pointercancel. |
| `clear()` | Releases every pin. |

Each answers a `ViewTarget`: `{ id, view, world }`, where `id` is `null` for the root and `world` is the point
in that view's world. A view's right and bottom edges are exclusive, so neighbors never both claim a pixel.

**Pinning is the point.** A drag that leaves its view's rect keeps reporting coordinates in the view it began
in, so a marquee crossing a panel edge never starts measuring against another camera. When the pinned view
goes away mid-gesture, the rest goes to the root, never to a view the gesture did not begin in.

## `<CanvasView>` { .react }

A declaration that renders nothing: a camera over a rect of the surrounding `<SceneCanvas>`'s surface. It
contributes a viewport layer and a dispatch record, and the surface routes input inside its rect to it.
Outside a surface it is inert. A view acts on its surface's editing session (selection, previews, scroll); a
view that must select apart is a canvas of its own.

The same view can be declared four ways, and these are its paint and hit order:

| Declared by | `order` default |
|---|---|
| `<SceneCanvas views={[…]}>` | Its index in the array |
| A contribution's `views` | `Infinity` |
| `SceneCanvasApi.addView(props)` | `Infinity` |
| A `<CanvasView>` child | `Infinity` |

`CanvasViewProps` is the common props and either a camera or an aim, never both: the types forbid `aim`
beside `view`, `defaultView`, `onViewChange`, or `viewBounds`.

| Common prop | Default | Meaning |
|---|---|---|
| `id` | required | Unique among the views on one canvas. A view reusing an id is skipped with an error; `mergeContributions` throws when two contributions add the same view id. |
| `bounds` | required | `ViewRect`, or `(outer, dims) => ViewRect`, recomputed every frame. |
| `parent` | | A view to nest in. `bounds` is measured from that view's rect, thunks receive its camera and size as `outer` and `dims`, and this view paints after it, cut to what it shows. It takes input there before its parent. While no view has that id, this one neither paints nor takes input. |
| `follows` | | `() => string | null`: a view whose layers this one paints, read at every paint and pick, then narrowed by this view's own layer props. Its rect and camera are not taken. |
| `layers` | all | `(surface) => layers`: which of the surface's layers this view paints. |
| `layerVisibility` | | Show or hide layers in this view only, after `layers`. A scene layer is keyed `scene:<layerId>`; one hidden here neither paints nor picks here. |
| `layerOrder` | | Draw order here, bottom first. A layer left out is neither painted nor picked. Include `view-marker:<id>` to show a marker targeting this view. |
| `background` | | Ground painted before the layers. |
| `order` | see above | Paint and hit order among views. |
| `label` | `id` | For debug overlays. |
| `interactive` | `true` | `false` paints only; input passes to the canvas beneath as if the view were not there. |
| `paint` | `true` | `false` leaves painting to a host that draws the view inside chrome of its own, through `addView`'s returned `draw`. |
| `cameraRef` | | Receives a `CanvasViewCamera`: `getView`, `setView`, and `subscribeView`. A derived camera reads fresh and notifies subscribers after a surface paint if it has changed. |
| `deps` | | Deps of this view's own, read in front of the surface's at each event, such as a 3D host's `camera3d` and `nodeAtPoint`. They cannot replace the view's camera, `hitAt`, dispatcher, or selection. |

| Camera-held prop | Meaning |
|---|---|
| `view` | Controlled camera. A thunk `(outer, dims) => View` is a derived camera read at every paint and event; it is controlled, so a pan inside the view reaches only `onViewChange`. |
| `defaultView` | Seed for an uncontrolled camera. |
| `onViewChange` | Fires on every camera change, controlled or not. |
| `viewBounds` | Pan limits, applied to every camera change as `<Canvas>` applies its own. |

| Aim-held prop | Meaning |
|---|---|
| `aim` | An `AimRect`, or `(outer, dims) => AimRect`. The camera is `viewForAim(aim, frame, 'contain')`: the rect fitted uniformly and centered. |
| `onAimChange` | A pan or zoom inside the view, or `setAim` on it, reported as the held rect moved by that camera change. The rect keeps its shape. |

Layers a view paints receive the surface's `data` with the view's own helpers over it and `viewId` set to
the view's id. A layer that should draw in one view only tests `data.viewId`, as the minimap's indicator does.

### The surface's view members

| `SceneCanvasApi` member | What it does |
|---|---|
| `addView(props)` | Adds a view from code outside React. Adding an id already present replaces it. Returns a `CanvasViewHandle`: `id`, `draw(data, outer, dims)` for a view added with `paint: false`, and `remove()`. Pass thunks for `bounds` and `view` rather than re-adding to move it. |
| `viewAt(at, opts?)` | The innermost view painted under `at` (canvas CSS pixels), interactive or not, as a `ViewAt` (`{ id, view, rect }`). The canvas itself has `id: null`. `opts.except` passes over a view and those nested in it. |
| `aimOf(id)` | What view `id` shows (`null`: the canvas's own camera), or `null` while no such view is mounted. |
| `setAim(id, aim)` | Points a view at `aim`. See [Aims](#aims). |

## The `view` and `rootView` deps

Inside a view, the `view` dep answers that view's camera, which is what lets every other action run there
unchanged: a selection drag measures in the view's world, and `viewport.dragPan` pans whichever view the drag
landed in. `rootView` is the surface's own camera and does not change inside a view. An action bound in a
view that must move the main camera, such as a minimap's pan, reads `rootView`.

| Dep | Inside a `<CanvasView>` | On the root |
|---|---|---|
| `view` | The view's own `ViewApi` over its camera, with its own animation and decay. `contentBounds` is the surface's; `recenter` is not carried over. | The canvas's camera. |
| `rootView` | The surface's camera. | The same, plus `viewFor(id)`: the `view` dep of view `id`, or the root's for `null`. |
| `ingestion` | The surface's, with `viewportWorldRect` and `worldPerPx` answered by this view's camera, so a paste lands in the view it was routed to. | The surface's. |

A host with a dispatcher of its own can answer the same pair: its camera as `view`, the camera it steers as
`rootView`. `<MinimapCanvas>` does, so its actions run unchanged in either host.

## Bindings scoped to a view

`BindingOptions.views` (`readonly (string | null)[]`, where `null` is the surface's own camera) lists the views
a binding is live in. Omitted, it is live in every view.

- **A binding is not live in a view its `views` omits.**
- **A binding that names the view an input landed in outranks every binding that does not, whatever their
  scope tiers.** Naming a view is the most specific thing a binding can say; without this, a drag bound inside
  a minimap would lose to the active tool's marquee.
- The routed view reaches the invoker as `InvocationCtx.viewId` and rules as `RuleCtx.viewId`. A dispatcher
  that routes no views reads every input as the root's.

Action eligibility inside a view is evaluated against that view, so a rule hiding an action in one panel does
not decline a gesture in another.

## Aims

A view's **aim** is what it shows, read in its own world. It is an interface, so a 3D view can answer one too.

| Type | Shape |
|---|---|
| `ViewAim<TExtent>` | `viewId` (`null` for the root), `kind`, `extent` in its owner's terms, `outlineIn(space)` (an `AimOutline` or `null`), and `pannedIn(space, from, to)` (the aim moved so the point under frame pixel `from` lands under `to`, or `null`). |
| `RectAim` | Core's aim: `kind: 'rect'`, `extent` an `AimRect`. |
| `AimRect` | A world rect of positive size, plus `flip?: { x?, y? }` for the axes its camera runs flipped on. |
| `AimSpace` | The frame an aim is drawn into: `viewId`, `kind` (`'2d'` for core), `size`, `project(p)`, and `unproject(px)`. Each answers `null` where there is no answer. |
| `AimPoint` | `{ x, y, z? }`. A 2D world is the plane z = 0. |
| `AimOutline` | A closed outline of at least three points, in frame CSS pixels. |

| Function | Answers |
|---|---|
| `rectAim(viewId, rect)` | A `RectAim`. |
| `aimRectOf(view, size)` | What `view` shows in a frame of `size`, with its flips. |
| `viewForAim(rect, size, fit)` | The camera that shows `rect`: `'exact'` per axis (the inverse of `aimRectOf`), or `'contain'` uniform and centered. Not clamped to a zoom range, finite for an empty rect or frame, and normalized. |
| `aimSpace2d(viewId, view, size)` | A 2D view's frame as an `AimSpace`. |
| `isRectAim(aim)` | Whether `aim` is core's rect aim. |

`setAim(id, aim)` on the surface writes any view's aim. A camera-held view takes the camera that shows the
aim exactly, per axis, so a rect of another shape stretches it; use `fitViewToBounds` or `animateView` for a
uniform fit. An aim-held view reports the aim through `onAimChange`. The root writes through the canvas's
own input path, so the write clamps to `viewBounds`, reaches `onViewChange`, and ends an `animateView` glide.
It returns `false` when there is no such view, the aim is not one the view can read, or the write goes
nowhere (no camera writer, or a controlled view with no handler).

## View markers

A **view marker** outlines one view's aim inside another's frame, after that frame's layers: a minimap's
indicator, a picture-in-picture's footprint on the main view. Declare one as `<ViewMarker>` (renders nothing,
inert outside a surface; either view may mount after it) or in a contribution's `markers`.

| `ViewMarkerProps` | Default | Meaning |
|---|---|---|
| `id` | required | Unique among markers on one surface. Two contributions declaring one id throw; a second `<ViewMarker>` with a live id logs an error and is skipped, and the first keeps painting. |
| `source` | required | Whose aim: a view id, `null` for the root, or an `AimSource`. |
| `target` | required | The view whose frame it is drawn in, or `null` for the root. A marker whose source is its target draws nothing. |
| `style` | `VIEW_MARKER_DEFAULT_STYLE` | `ViewMarkerStyle`: `stroke` the theme's `canvas-view-marker`, `width` 1, `dash` `[2, 3]`, in screen pixels. |
| `interactive` | `true` | Whether dragging it pans its source. |

An `AimSource` is an aim handed in by value, from another surface or a 3D pane: `aim()`, an optional
`setAim(aim)`, and an optional `subscribe(listener)` that repaints the marker when the aim changes. Without
`subscribe` the marker repaints only when something else asks for a frame. A source with no `setAim` is never
draggable.

**Dragging.** A press inside the outline or within `VIEW_MARKER_HIT_SLOP_PX` (4) of it grabs the marker. A
marker covering more than three quarters of its frame grabs only that band about its rim, so the frame keeps
its presses. The drag is the action `VIEW_MARKER_DRAG` (`'view-marker.drag'`), bound by
`createViewMarkerContribution()`, an always-on entry with id `'view-marker'`. `<SceneCanvas>` installs it,
beside a `tools` takeover too, unless `actions={null}`; then the marker still paints, presses fall through to
the view's own bindings, and passing the contribution in `ambient` turns dragging back on.

| Lower-level function | What it does |
|---|---|
| `createViewMarkerLayer(props, host)` | The marker's screen-space layer, id `view-marker:<id>`. `host` is a `ViewMarkerHost` (`aimOf`, `setAim`). |
| `grabViewMarker(props, host, space, at)` | The `ViewMarkerGrab` for a press at frame pixel `at`, or `null`. A canvas with no views, such as a detached minimap, calls it to route a press to its marker. |
| `viewMarkerAffordance(grab)` | The affordance that routes a press holding `grab` to the marker drag, for the `affordanceAt` of a canvas with no views. |
| `isViewMarkerHit(hit)` | Whether an affordance hit is on a marker, for a binding that leaves markers their presses. |
| `createViewMarkerDragAction()` | The ongoing action behind `VIEW_MARKER_DRAG`. A cancel ends where a release does. |

## Parallax

### The math

```ts
interface ParallaxOptions { pan: ScalarOrXY; zoom?: ScalarOrXY; anchor?: { x: number; y: number } }
type ScalarOrXY = number | { x: number; y: number };
```

`deriveParallaxView(outer, opts)` is the plane's view, derived from the camera `outer`. Each option takes a
scalar or a per-axis pair, so a plane can parallax on one axis only.

| Option | Default | Meaning |
|---|---|---|
| `pan` | required | The fraction of the camera's translation the plane follows: 1 moves with the scene, 0 holds at `anchor`, more than 1 leads. |
| `zoom` | 1 | An exponent on the camera's zoom: 1 tracks it, 0 holds the plane at scale 1, and 2 gives a camera at 2 a plane at 4. A flipped camera axis stays flipped. |
| `anchor` | `{ x: 0, y: 0 }` | The camera position (`view.x`, `view.y`) at which every plane lines up. |

**Identity holds:** `pan: 1, zoom: 1` returns a view equal to `outer`, so a plane at defaults draws exactly as
no parallax at all.

A **`PlaneMap`** (`{ scale, offset }`, per axis: `plane = world * scale + offset`) carries points between the
camera's world and a plane's, pairing points that land under the same pixel. It is how a pointer, a marquee,
or a selection box crosses into a plane. It changes whenever the camera does.

| Function | Answers |
|---|---|
| `planeMap(outer, opts)` | The map from `outer`'s world into the plane `deriveParallaxView(outer, opts)` draws. |
| `toPlane(m, p)`, `fromPlane(m, p)` | A point carried into the plane, or back to the camera's world. |
| `rectToPlane(m, r)`, `rectFromPlane(m, r)` | A rect carried either way; other fields of `r` are kept, and a flipped axis comes back with a positive size. |
| `planeToPlane(from, to)` | The map from one world into another, where `null` is the camera's own. `null` when the two are the same world. |
| `planeMatrix(m)` | The map as an affine `[a, b, c, d, e, f]` for `transformPath`. |

### Two kinds of plane

| | Paint plane | Scene-layer plane |
|---|---|---|
| Declared by | `createParallaxLayer({ source, parallax })` | `parallax` on a scene layer's record |
| Draws | Any render layers | The layer's nodes, through `<SceneCanvas>`'s scene walk |
| Clickable | No: pointer events target the camera's view | Yes: picking, marquee, lasso, and selection chrome go through the plane |
| Changed live by | A `ParallaxSource` passed as `parallax` | `scene.setLayerParallax`, inside `scene.untracked` when animating |

**Scene-layer planes.** The scene walk derives each parallax layer's view from the camera, so its painters
and its cull see the plane's view, and its group carries the transform back to the camera's world. A clip or a
copy a container makes is carried into the plane of each child it reaches. `<SceneViewCanvas camera>` names
the camera planes are placed from; `null` draws every layer at its world pose, which is how `<MinimapCanvas>`
draws.

**Editing on a plane.** `inPlane(action, layerOf)` wraps an action so its input is carried into the plane of
the layer it edits, and the chrome it publishes comes back out in the camera's world. `layerOf` is an
`EditedLayerOf`: `selectionLayer` (the grabbed node's layer, else the first operand's), `insertLayer` (the
`insert` dep's target layer), or `editingLayer` (the path in anchor edit). A selection spanning planes is
measured in one node's plane and the rest are carried into it. The map is read on every call, so a camera
panning under a held drag moves the node with the pointer. An action in a scene with no parallax layer runs
as it would unwrapped. The kit's move, resize, rotate, clone, and insert actions are wrapped.

### Paint planes

`createParallaxLayer(opts)` draws its sources through `deriveParallaxView`. The layer is `space: 'screen'`
because its sources already carry the transform they need.

| Option | Meaning |
|---|---|
| `id`, `label` | As on any render layer. |
| `source` | `RenderLayer[]` drawn through the plane's view. A screen-space source ignores the view and so does not parallax. |
| `parallax` | `ParallaxOptions`, copied and frozen when the layer is built, or a `ParallaxSource` read on every draw. |
| `getOuterView` | Where the camera comes from. Default: the view the canvas hands the layer. A consumer driving the camera through refs, with the `view` prop pinned to identity, passes this or the plane never moves. |

A plane so deep, or zoomed so far, that its view has no finite transform draws none of its world sources.

`createParallaxPlane(initial)` is a writable `ParallaxPlane`: `get()` answers a frozen copy, `subscribe`
repaints whatever draws through it, and `set(patch)` merges the patch and notifies unless nothing changed. A
`pan` of `undefined` in the patch keeps the current pan; an `undefined` `zoom` or `anchor` clears it to its
default. An animator tweening a plane writes it in `onTick`.

### Tiled layers

`createTiledLayer(opts)` repeats its sources across a lattice: content authored once in the cell
`[0, period)` is drawn at every copy the view can see. Each copy draws the source through the view shifted by
`-k * period`, so a source that culls against its view culls per copy, and the copy's commands are then
translated by `+k * period`. The layer is `space: 'world'`, so it can be a source of `createParallaxLayer`
and ride the plane.

| Option | Default | Meaning |
|---|---|---|
| `source` | required | Layers drawn once per visible copy, each in order in every copy. A source's `effects` run once over all its copies. |
| `period` | required | `TilePeriod`: a number wraps `x` only; `{ x?, y? }` wraps the axes it names. A function `(view, dims) => TilePeriod` is read per draw. In world units. |
| `bleed` | 0 | `TileBleed`: how far content reaches outside its cell, a number for both axes or `{ x?, y? }`. Content overhanging more than it declares pops in at the view's edge. |

- **Past 4096 copies in one draw, the lattice draws none.** A cell is then a pixel or two across.
- **A screen-space source is drawn once, untiled,** in its place among the sources.
- A source that throws paints nothing and is reported by its own id; the rest of the lattice still draws.

`tileRange(visStart, visEnd, period, bleed = 0)` answers the copies a visible range touches as
`{ from, to }`, both inclusive; `to < from` means none. A non-positive or non-finite `period` answers copy 0
alone.

## The minimap

Two forms share one set of actions.

| Form | Where it paints | Install |
|---|---|---|
| `createMinimapContribution(opts)` | A view on the main canvas's own surface | One `ambient` entry, built once (`useMemo` or module scope): each instance holds live state |
| `<MinimapCanvas>` | A `<SceneViewCanvas>` of its own, with its own dispatcher, actions, and deps | A component beside the main canvas |

| `MinimapContributionOptions` | Default | Meaning |
|---|---|---|
| `id` | `'minimap'` | The view's id and the entry's. |
| `rect` | required | `ViewRect`, or `(outer, dims) => ViewRect`, re-read every frame. |
| `fit` | `'scene'` | What the minimap frames; see `MinimapFit` below. |
| `layers` | all | Which surface layers the minimap paints. |
| `background` | `'#18181c'` | Ground under the minimap's layers. |
| `indicatorStyle` | | `IndicatorStyle`: `stroke` (default: the theme's accent), `width` 1, `dash` `[2, 3]`, in CSS pixels. |
| `markers` | none | Other views to outline: `MinimapMarker`s, which are `ViewMarkerProps` less `target`. A press on one drags its view; a press off them all is the minimap's. |
| `zoom` | `true` | Bind wheel, trackpad pinch, and touch pinch to zoom the main camera. `ZoomClampOptions` clamps to the main view's limits; `false` binds none. |

The contribution adds the view, the actions, bindings scoped with `views: [id]`, an overlay holding the
visible-rect indicator (painted in the minimap only) and the linked crosshair, and an `attach` that reads the
`scene` and `pointer` deps. The fit is recomputed only when what it reads changes.

`<MinimapCanvas>` takes `scene`, `mainView`, `mainViewDims`, and `onMainViewChange` (all required), and
optionally `drawOne`, `fit`, `poseDescriptor`, `alphaFor`, `layerVisibility`, `layerOrder`, `animator`,
`indicatorStyle`, `zoom`, `markers` (each `source` an `AimSource`), `className`, `canvasRef`, `id` (default `'minimap'`, the view id it publishes its
pointer under), and the size props. Pass the main canvas's `alphaFor`, layer maps, and `animator` to keep both
in step. Its bindings are unscoped, since its dispatcher routes no views. Its `view` dep answers the fit
camera and drops writes; its `rootView` answers `mainView` and writes through `onMainViewChange`.

| `MinimapFit` | Frames |
|---|---|
| `'scene'` | The document poses of the shown marks and of the groups that paint a box, and every copy a group draws. An override moves what is painted but not the frame. |
| `'live'` | The same over shown poses, overrides and scroll offsets included, refit on each. |
| `{ kind: 'world', rect }` | A fixed world rect. |
| `(scene, dims) => View` | Your own camera. |

`computeFitView(scene, dims, fit, descriptor, opts?)` computes it, with `opts.padding` (default 8 CSS pixels)
and `opts.layers`; an empty scene gives a copy of `FALLBACK_FIT_VIEW`.

| Action | Id | Input | Does |
|---|---|---|---|
| `createMinimapCenterAction()` | `minimap.center` | `pointerDown` | Centers `rootView` on the pressed world point, keeping its scale. |
| `createMinimapPanAction()` | `minimap.pan` | `drag` | Keeps it centered on the pointer; a release recenters on its own point, a cancel leaves the last move. |
| `createMinimapZoomAction(clamp?)` | `minimap.zoom` | `wheel`, ctrl+`wheel`, `pinch` | Zooms `rootView` about the world point under the cursor. |
| `createMinimapTouchZoomAction(clamp?)` | `minimap.touchZoom` | two-finger `multiTouch` | Zooms about the point between the fingers, read through `view`. |

Every action here moves `rootView`; a marker's view is moved by `view-marker.drag`. `centerRootOn(root, x, y)` is the centering they share, and does nothing while
the host is unmeasured. A `MinimapZoomClamp` is `ZoomClampOptions` or a getter read on each sample; absent,
the kit's default zoom limits.

**Linked crosshair.** `createLinkedCursorContribution(opts?)` paints the pointer's world position whenever the
pointer is over another view, including another surface under the same `<PointerContextProvider>`. Its
options are `id` (default `'linked-cursor'`) and `views` (default `[null]`). A surface carrying the minimap
contribution already has one in both views; give the main canvas this one beside a `<MinimapCanvas>`.

| Layer helper | What it is |
|---|---|
| `createIndicatorLayer(opts)` | The main camera's visible rect, painted only in view `viewId`. |
| `computeIndicatorCommand(mainView, mainViewDims, style?, minimapView?, themeStroke?)` | That rect as a world-space path command, its stroke in `{ px }` when `minimapView` is passed. |
| `createLinkedCursorLayer(opts)` | The crosshair, a fixed screen size in each view the pointer is not over. |
| `crosshairRects(x, y, unitsPerPx)` | The crosshair as four halo rects and four bars, for a painter with no weasel renderer. `CROSSHAIR_HALO` is the halo color. |

## Read from

`packages/core/src/domains/viewports/` (`README.md`, `index.ts`, `viewportLayer.ts`, `viewResolver.ts`,
`aim.ts`, `viewMarker.ts`, `viewMarkerDrag.ts`), `packages/core/src/barrel/viewport.ts`;
`packages/core/src/canvas/` (`CanvasView.tsx`, `canvasViewProps.ts`, `useViewOwnDeps.ts`, `useViewAim.ts`,
`viewMarkers.ts`, `ViewMarker.tsx`, `surfaceContribution.ts`, `canvasExtension.ts`, `buildSceneTree.ts`,
`SceneCanvas/SurfaceDeclarations.tsx`, `SceneCanvas/useSceneCanvasHandle.ts`,
`SceneCanvas/useSceneStandardActions.ts`); `packages/core/src/interactions/actions/depTypes/engineDeps.ts` and
`planeInput.ts`; `packages/core/src/core/viewport/parallax.ts`; `packages/routing/src/interactions/actions/bindingOpts.ts`,
`packages/routing/src/interactions/dispatcher/routes/ranking.ts`, and `dispatcherApi.ts`; `packages/parallax/` (`README.md`, `src/`);
`packages/minimap/` (`README.md`, `src/`) (2026-12-12).

Not yet covered here, and still to be read from the source: how `viewRegistry.tsx` nests views and gates
marker presses, view picking (`useViewPicking.ts`), `useViewNesting.ts`, the surface's routing wiring
(`useSurfaceRouting.ts`), the scene walk's plane clips (`planeClips.ts`), and `useFitView`.
