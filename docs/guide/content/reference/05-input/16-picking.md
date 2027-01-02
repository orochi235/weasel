---
packages: [core, editing, renderer, kernel3d]
---

# 5.16 Picking

**Picking** answers which nodes lie under a world point or inside a region. A `<SceneCanvas>` picks for every
press, hover, and click, for the `nodeAtPoint` dep a move asks when it reparents on drop, and for the marquee and
lasso. A point pick tests the **ink** a node's painter lays down, not its pose box: an unfilled shape is grabbed by
its outline, and the empty middle passes through to whatever is beneath. A region select tests the same drawn
outline against the region.

`@weasel-js/core`'s root carries the `<SceneCanvas geometry>` and `selectTool` prop types (`SceneCanvasGeometry`,
`SceneCanvasSelectTool`), the shape tests (`shapeCoversPoint`, `findShapeInk`, `DEFAULT_INK`, `NodeInk`), the
walk (`pickWalk`, `passesPickGates`, `scenePickSource`, `adapterPickSource`, `createLayerPlaneLookup`, and the
`PickQuery`, `PickSource`, `PickBroad`, `PickCandidate`, and `ViewPickGates` types), `topmostOf`,
`indexedCandidates`, `scenePickIds`, the region tests `hitTestRect`, `hitTestLassoPolygon`, and
`regionPickOptions`, the routing trait (`createNodeRouting`, `routeKind`, and the shipped entries), `PickHud`, and
the types `PickingView`, `AreaSelectDep`, `LassoSelectDep`, and `NodeAtPointDep`, which `@weasel-js/core/engine`
carries too, beside `LassoHitMode`. React is a required peer of core (`>=18`); `<SceneCanvas>` and `PickHud` need it, and the
functions named here do not.

`@weasel-js/editing`'s root carries `areaSelectAction` (the marquee), `lassoSelectAction`, `selectFromLasso`, and
the select tool (`useSelectTool`, `usePickerSelectTool`, and their `create…` forms). React is a required peer of
editing; the two hooks need it. `@weasel-js/renderer` writes the id frames `picking: 'pixels'` reads, and carries
`MAX_PICK_ID`. `@weasel-js/kernel3d`'s root carries the ray pickers (`createPickNearest`,
`createNodeAtPoint3dDep`, `createAreaSelect3dDep`, `screenBoxOf`), none of them React.

Chrome is tested before nodes, and a handle under the pointer wins over the body beneath it: affordances, chrome
hits, and claims are [§5.15](15-affordances-and-chrome.md). How the dispatcher ranks the hit a pick produces is
[§5.6](06-the-dispatcher.md); cursors are [§5.17](17-cursors.md). Painters and their `ink` are
[§4.6](../04-drawing/06-painters.md); the reach tree under the pick index, and level of detail, are
[§4.12](../04-drawing/12-large-scenes.md); id frames are [§4.2](../04-drawing/02-the-renderer.md#reading-ids);
clips and copies a container makes are [§3.8](../03-the-scene/08-what-a-container-does-for-its-children.md);
stroke geometry is [§2.2](../02-foundations/02-paint-and-stroke.md); selection as state is
[§3.16](../03-the-scene/16-selection.md). The select and lasso actions as tools are
[§6.1](../06-editing/01-selecting.md), and 3D is [§10.1](../10-other-spaces/01-3d.md). The
guide teaches this in [Chapter 18](../../18-picking-affordances-and-cursors.md).

## `SceneCanvasGeometry`

`<SceneCanvas geometry>`: the hit-test and bounds overrides. The canvas picks, hovers, clicks, draws chrome, and
runs actions through them, under its own select tool or a consumer's `tools`.

| Field | Shape | Default | Role |
|---|---|---|---|
| `picking` | `'pose' | 'shape' | 'pixels'` | `'shape'` | What "the pointer is on this node" means. Ignored when `pickEvery` is given. |
| `pickTolerancePx` | `number`, screen px | the `targets.pickTolerancePx` kit setting, else 4 | Grab slop around a shape's outline. `0` is exact geometry. |
| `pickEvery` | `(world, view?: PickingView) => string | string[] | null` | the canvas's walk | Replaces the hit test. See [Custom picking](#custom-picking). |
| `boundsOf` | `(id) => FramedRect | null` | the drawn box | A node's box in its own layer's world, for chrome. It does not change what a pick hits. |
| `boundsIncludeStroke` | `boolean` | `true` | Whether that box includes the stroke as drawn, align, joins, and markers counted. |

| `picking` | A node is hit where |
|---|---|
| `'pose'` | Its pose rect, rotation and `transform` honored, or within `pickTolerancePx` of the rect's edge. |
| `'shape'` | The pose rect grown by the ink's reach and the slop admits the point, and then the painter's ink covers it (see [What counts](#what-counts)). A painter with no silhouette keeps the rect answer. |
| `'pixels'` | The canvas last painted it within `pickTolerancePx` of the point along each axis, read from id frames (see [The id pass](#the-id-pass)). |

The kit setting `targets.pickTolerancePx` ("Shape pick slop") ranges 0 to 24 in steps of 0.5. The slop is a
screen distance on each axis, so the grab zone keeps its apparent thickness at any zoom, under non-uniform zoom
too.

## What counts

A point pick under `'shape'` runs two tests per node.

1. **The box pre-filter.** The point must lie in the pose box, taken back through the pose's rotation and
   `transform`, grown by the ink's `outset` in world units and then by `pickTolerancePx` plus the ink's
   `outsetPx` on screen. A derived node, whose pose is a placeholder, is tested against its derived path
   instead. The pre-filter is at least as generous as the refinement, so it never rejects a point the ink would
   take.
   A silhouette may run out of the box, as overflowing text's lines or a raised block's lid do: the point goes on
   to the ink where it is in the silhouette's own box, or in the one the painter's `overflowBounds` answers.
2. **The ink.** `shapeCoversPoint` asks the painter's silhouette and `ink`.

`NodeInk` is how a painter inks its silhouette; a painter that declares no `ink` is read as `DEFAULT_INK`,
`{ filled: true, outset: 0, inset: 0 }`. Reach is per side because a stroke's `align` decides which side its
ribbon lands on.

| Field | Shape | Meaning |
|---|---|---|
| `filled` | `boolean` | The interior is painted, and so grabbable. |
| `outset` | `number`, world | How far the ink reaches outside the outline. Never a value that changes with the view: the pick index boxes a node once for every zoom. |
| `inset` | `number`, world | How far it reaches inside. |
| `outsetPx` | `number`, screen px | Reach past `outset` measured on screen: a `{ px }` stroke's. |
| `insetPx` | `number`, screen px | Reach past `inset`, likewise. |
| `stroke` | `Stroke` | The stroke drawn along the silhouette, resolved: its trim limits where it is grabbable, and a stroke with no paint draws only its heads. |

A dashed stroke is grabbable along its whole length, its gaps included: a click in a gap takes the line rather
than falling through to what is behind it, so the pick ignores the dash pattern on purpose (trim, which removes
part of the line, still limits it).

`findShapeInk(node, pose, ctx?)` returns the painter's `NodeInk`, or `null` where no painter matches or it
declares none. `NodeInkCtx.scale` carries the view scale (the mean of the two axes), for a `{ px }` length.

```ts
function shapeCoversPoint(node, pose, x: number, y: number, opts?: ShapeCoversPointOptions): boolean
```

| `ShapeCoversPointOptions` | Default | Meaning |
|---|---|---|
| `tolerance` | `0` | Grab slop: world units as a number, or `{ px, scale }` measured on screen. At 0 a hairline cannot be hit. |
| `scale` | 1 | View scale, handed to `ink`, and what a screen reach is read at under a world `tolerance`. |
| `derivedPath` | none | The node's derived path. Without it a derived node reports no silhouette, and this answers `true`. |
| `inherited` | none | What an `'inherit'` fill or stroke takes from its containers. Without it, `'inherit'` reads as none. |
| `shapes` | `defaultNodeShapes` | The painters to ask: the scene's, `nodeShapesOf(scene)`. |

It decides, in order:

- **A group answers `true`.** It paints nothing, so its interior is its box, which the pre-filter tested.
- **No silhouette answers `true`.** A painter with no `silhouette`, or one returning `null`, has no opinion; keep
  a box test in front of it.
- **Filled and inside is a hit.**
- **A stroke with no paint** is grabbable only at its marker heads, within the heads' reach plus the slop; a
  filled shape's edge is still grabbable by the slop alone.
- **Otherwise the outline takes the point within reach,** where reach is `inset` plus `insetPx` on the inside and
  `outset` plus `outsetPx` outside, plus the slop.
- **A trimmed stroke reaches only along its trimmed span.** A filled shape's edge stays grabbable by the slop all
  the way round.

## The walk

Every pick over a scene or an adapter goes through one walk, `pickWalk(src, query)`, which returns every id the
query hits, **back to front, as they are painted: the topmost is last**. A `PickSource` says what a view shows; a `PickQuery` says what
region is asked and what covers it. The walk applies, in order:

1. Groups are skipped when the query excludes them, unless level of detail drew the group as one rung that skips its children.
2. `passesPickGates`: the node is not `pickable: false` unless the query takes such nodes, not hidden, on a layer the view paints (an annotation
   layer never is), painted at alpha above zero, and not locked unless the query takes locked nodes.
3. The query's own `hits`, in the node's plane and through each copy an ancestor paints. A container drawn as one
   rung that skips its children is painted in each of its own copies too, so it is hit there.
4. Every ancestor clip admits the query, and for a query with an extent so does their common part.
5. A node drawn at the rung `'none'` is skipped, and so is one inside a subtree drawn as one collapsed rung; the
   collapsed group answers for it.

**The order is paint order,** which the document's order is except in three places:

- **In a view with a `layerOrder` of its own.** Its layers rank as that view paints them.
- **Under a container that draws copies.** Its copies are painted after all its children, so where child A's copy
  covers child B, A ranks above B. A node the query lands on in several copies ranks where the last was painted.
- **Where a container paints over its children** (`overChildren`, which a group's `data.label` uses). A query that
  lands on any of that paint ranks the container above them; elsewhere in its box, and between two marks, it ranks
  beneath. Each fill, stroke, and image is tested by its own shape, and text by its box. The paint is a hit by itself,
  so a label reaching past its group's box picks the group. This needs a source that can say what was painted there,
  which a `<SceneCanvas>`'s can. `topmostOf` still prefers the child.

The rung, the hide, layer, and alpha gates, and the clips all say the renderer did not put this on screen; a pick
that skips one answers for a node the user cannot see. A locked node is the other case: on screen, and out of
reach.

| `PickQuery` field | Default | Meaning |
|---|---|---|
| `hits(node, pose, derived?, inherited?, shapes?)` | required | Does this node, drawn at `pose`, cover the query? |
| `clipAdmits(clip, node, pose, derived?)` | required | Does an ancestor's clip leave anything of `node` for this query? A point query asks point-in-clip; an area query asks about the node as well. |
| `includeGroups` | `true` | The region walks pass `false`, so a marquee does not return a group and its members both. |
| `includeLocked` | `false` | Every selecting or editing query passes over locked nodes. |
| `includeUnpickable` | `false` | A query for what is painted at the region, such as the text to edit there, is asked about `pickable: false` nodes too. |
| `intersectClips` | `false` | Asks `clipAdmits` once more of the common part of every clip met. A query with an extent sets it. |
| `wholeNode` | `false` | The query judges a node as a whole, as an enclosing lasso does, so paint over a container's children is no hit by itself. |
| `ofPaint()` | none | The same question asked of a region of paint, whose pose is the world path itself. A query that reads poses through its own descriptor answers it. |
| `broad` | none | `PickBroad`, `{ box, pxPerWorld? }`: the world box the query cannot hit outside of, for the index. Without it the walk visits every node. |
| `scale` | 1 | The view's scale, at which a container's `{ px }` text outline is clipped. |
| `inPlane(map)` | none | The query carried into a parallax plane's world. Without it, nodes on a plane cannot be reached. |
| `inCopy(m)` | none | The query carried into the source frame of a copy a container draws. Without it, copies cannot be reached; `undefined` skips one copy. |

| `PickSource` member | Meaning |
|---|---|
| `order()` | Candidates in paint order, back to front, containers included. |
| `poseOf(node)` | The pose the renderer draws, overrides included; never `node.pose` read directly. |
| `parentsOf(node)` | Ancestors, innermost first. |
| `alphaOf?(id)` | Painted alpha for the asking view. |
| `layerIsPainted?(layer)` | Whether the layer reaches the screen in the asking view. |
| `layerRanks?()` | Where the asking view paints each layer, higher being nearer the top, or `null` for the document's order. |
| `isLocked?(node)`, `isHidden?(node)` | The lock and hide gates. |
| `derivedPathOf?(node, pose?)` | A derived node's path, or `null`. |
| `shapes?` | The painters every shape test asks. |
| `planeOf?(layer)` | How the view's world maps into a parallax layer's, or `null`. |
| `candidates?(broadFor)` | The index's subset of `order()` for these broad boxes, or `null` to walk `order()`. |
| `lod?` | What the view drew each node as last frame (`rungOf`, `skips`, `collapsedAbove`, `paintedOver`, `overPaints`). |
| `overOf?(node, broad?)` | The world regions `node` paints over its children, or `null`. Landing on one hits the node. Given `broad`, it may answer `null` for paint outside that box. |

`scenePickSource(scene, opts?)` builds a source over a scene; `ScenePickSourceOptions` takes `getPose`,
`alphaOf`, `layerIsPainted` (consulted after the scene's own `visible` flag, never instead of it), `layerRanks`, `camera`
(with it, a `parallax` layer is picked through its plane), `index: { descriptor }` (box nodes once per change so a
`broad` query visits only what it can hit), and `lod`. `adapterPickSource(adapter, gates?)` builds one over a bare
adapter; a node on a layer that is not `visible` is not picked, and one on a `locked` layer is out of reach.
`createLayerPlaneLookup(layers, camera)` returns the per-layer plane map, or `null` when no layer is a plane.

**One id from many.** `topmostOf(ids, tree)` drops any id that is an ancestor of another in the list, so a child
beats its own container whatever z the two report, then takes the highest by `tree.compareZ`, else
`tree.getZIndex`, else the last id. The canvas's single-best pick, its `getNodeAtPoint`, and the select tool's
default all go through it with the tree alone, no z signal: their hit lists already come in the view's paint order,
layer ranks included, so the last id left decides.

## The pick index

A point query carries a `broad` box: the point grown by `pickTolerancePx` over the least-scaled axis. A scene
source given an `index` hands that box to the scene's **pick index**, a reach tree over each node's broad box, and
walks only the candidates it returns, in render order. `indexedCandidates(scene, descriptor, broadFor)` is that
lookup; it answers `null`, and the walk visits every node, while the index is unbuilt, when a layer has no box,
or when the candidates pass half the scene. How the boxes are built and when the index rebuilds is
[§4.12](../04-drawing/12-large-scenes.md#the-pick-index).

## The id pass

Under `picking: 'pixels'`, a pick reads what the canvas last painted rather than walking outlines, so a custom
shader, an effect, or a texture's transparent parts pick as they look.

- **Every node's paint carries a number.** `scenePickIds(scene)` gives each node a `pickId` on first ask
  (`pickIdOf(id)`) and answers the reverse (`idOfPickId(n)`, `null` for 0 or a number it never gave). Numbers
  run to `MAX_PICK_ID`, `0xffffff`; once they run out, numbers of nodes no longer in the scene are reused, lowest
  first.
- **Every program writes the id beside its color.** The renderer rewrites each fragment shader at compile time,
  a consumer's custom shader and effect included: the shader's own `main` is renamed and called from a new one,
  which writes the group's id where the color's alpha is above zero and at least the frame's `minAlpha`. Inside an
  isolated group, that alpha is the one the group's own alpha and color matrix will leave it. A
  `discard` discards both. A shader with more than one `main`, more than one output, or an output that is not one
  `vec4` writes no ids.
- **The read.** The pick converts the world point to screen through the surface's camera and reads a square of
  half-side `pickTolerancePx` there with `readIdsSync`. Each pass leaves out every node found so far, up to 64
  passes, until one finds nothing new, so nodes covered by others are found too and an action that excludes the
  nodes it drags still sees beneath them. The hits are sorted into paint order and passed through the walk's
  gates (`pickable`, hidden, layer, alpha, lock, annotation layer), which an id frame cannot know.
- **It costs a frame per pass.** Each pick draws the frame again, culled to a few pixels, once per layer of the
  stack under the point, and hover picks on every pointer move.
- **It falls back to `'shape'`** before the first paint, where `readIdsSync` cannot answer at once (WebGPU, or a
  render worker painting part of the canvas), and for a pick asked for a view other than the surface's own.

`CanvasExtensionApi.pickAt`, `readIds`, and `readIdsSync`, with `CanvasIdReadOptions` (`minAlpha`, default
`1 / 255`; `exclude`, a set of `pickId`s left out), are the canvas's reads. kernel3d draws with its consumer's
renderer, so an id frame sees none of a 3D scene; it picks by ray.

## Custom picking

**`geometry.pickEvery`** replaces the canvas's hit test, `picking` and `pickTolerancePx` with it. It returns the
topmost id, the whole stack back to front, or `null` for empty space. The stack form lets a consumer with its own
overlap order feed `topmostOf` the true order. Its second argument, `PickingView`, names the asking view:

| `PickingView` field | Meaning |
|---|---|
| `viewId` | A `<CanvasView>`'s id, or `null` for the surface. Passed only when the pick is not for the surface, so a 3D host casts the ray from that view's camera. |
| `layerIsPainted(layer)` | The asking view's layer gate, passed whenever it hides anything. |
| `layerRanks()` | Where the asking view paints each layer, higher being nearer the top, or `null` for the document's order. A stack returned should follow it. |
| `get()` | The camera, on region picks. |

The canvas applies its alpha gate to the ids returned, since the override is not handed it, and then drops every
id `isPointerInteractive` rejects; the same predicate, with the entered group, also bounds what region selects
take.

**`selectTool.pickBest(world, alt, selection, viewId?)`** chooses which id a click acts on, for alt-cycling
through a stack, say. It chooses only among the ids the hit test found: a press the dispatcher classifies as empty
never reaches it, so for a bigger target widen the hit test.

**The `nodeAtPoint` dep**, `(point, exclude?) => NodeId | null`, is the topmost id not in `exclude`, read from
`pickEvery` back to front. A move passes the nodes it carries so they do not hit themselves.

**On a bare adapter,** editing's `useSelectTool(adapter, options)` walks the adapter with `adapterPickSource`.
`usePickerSelectTool` is the same tool over a `pickEvery` the host supplies, with no 2D default: what a host that
is not a 2D canvas builds on.

| `UseSelectToolOptions` | Default | Meaning |
|---|---|---|
| `pickEvery` | the adapter walk | `(world, viewId?) => string[]`, bottom first. Required by `usePickerSelectTool`. |
| `pickBest` | the last hit once ancestors of other hits are dropped | As `selectTool.pickBest`. `pickEvery`'s order decides; the adapter's `compareZ`/`getZIndex` is not asked. |
| `leafPicking` | `'aabb'` | `'aabb'` tests a leaf's pose rect; `'silhouette'` the pose rect and then the painter's ink. Containers always test their silhouette, which is how their clip is derived. |
| `pickTolerance` | 0 | Slop in **world** units, unlike the canvas's screen pixels: this hook has no view. Read under `'silhouette'`, and under `'aabb'` around a derived node's path box. |
| `poseDescriptor` | `AUTO_POSE_DESCRIPTOR` | How the default walk reads poses. |
| `alphaOf`, `layerIsPainted`, `layerRanks`, `getView` | none | The view's gates, layer order, and camera, for the default walk and `between`. |
| `between` | centers in the box the two ends span | What a range click covers. |
| `extendClickLocked` | none | While it returns true, a toggle or range click leaves the node selection alone. |

**In 3D** a pick is a ray from the asking view's camera, tested against each node's world box as shown in
kernel3d's pick index, a reach tree of dimension 3. Every query passes the walk's gates (`passesPickGates`).

| kernel3d | Signature | Answers |
|---|---|---|
| `createPickNearest(world)` | `(point, view?: PickingView) => NodeId[]` | `<SceneCanvas geometry={{ pickEvery }}>` over a 3D world: every node the ray enters, back to front: the nearest last, and of a tie on distance, the first in render order last. |
| `createNodeAtPoint3dDep(world, viewId?)` | `NodeAtPointDep` | The nearest node the ray enters, less `exclude`. |
| `createAreaSelect3dDep(world, selection, viewId?, opts?)` | `AreaSelectDep` | Marquee: the nodes whose projected box touches the screen rect, in render order. Given `opts.entered`, it reaches only what a press can and takes each hit at the depth a press selects. |
| `screenBoxOf(world, id, viewport)` | `ScreenRect | null` | The screen box a node covers, or `null` when it projects to nothing visible. |

The ray spans the near plane to the far plane, `t` 0 to 1.

## Region selects

The marquee (`areaSelectAction`, the drag on empty canvas under the select tool) and the lasso
(`lassoSelectAction`) both take the drawn outline, not the pose box, through one walk.

| `LassoHitMode` | A node is taken when |
|---|---|
| `'intersect'` | Its outline, or the stroke painted along it, meets the region anywhere, its interior included unless its ink is unfilled. |
| `'enclosed'` | Its whole outline lies inside the region, with the edge a fill closes an open subpath with, unless unfilled. |
| `'centers'` | The center of its box lies inside the region. |

- **The box only rejects.** A node whose box, grown by its stroke's reach under `'intersect'`, misses the region's box is never taken, and one without finite
  bounds never is. A box swallowed whole by a marquee is taken without reading its outline. Otherwise the outline
  decides: the painter's silhouette, else a derived path, else the pose rect through its frame.
- **The stroke counts under `'intersect'` alone.** A region wholly inside a wide stroke takes the node, as a click there
  does; `'enclosed'` reads the outline and `'centers'` the box, whatever the stroke's width.
- **An unfilled outline is a line.** With `filled` false, `'intersect'` asks only whether the region meets the
  stroke, and a polygon's open subpaths enclose nothing.
- **Clips and planes.** The walk is the point walk's, with `intersectClips` set and groups excluded, but for one
  drawn as a single box, which is taken as one item (see [below](#level-of-detail-and-picking)); the region
  is carried into each parallax plane and each copy a container paints.
- **The marquee is always `'intersect'`.** The lasso's mode is the binding's `params.mode`, default `'intersect'`.

```ts
hitTestRect(scene, bounds: Rect, opts?: ScenePickSourceOptions, descriptor?, query?: RegionQueryOptions): NodeId[]
hitTestLassoPolygon(scene, polygon: { x, y }[], mode: LassoHitMode, opts?, descriptor?, query?): NodeId[]
```

`RegionQueryOptions` is `{ includeGroups?: boolean; scale?: number }`: `includeGroups` defaults to `false`, and
`scale` is read off `opts.camera` when unset. `regionPickOptions(view, alphaOf, lod?)` turns a `PickingView`, an
alpha, and what the view draws each node as into the walk's options. The polygon's closing edge is implicit, and either winding works.

**The actions.** Each asks its dep (`areaSelect`, `lassoSelect`), takes each hit at the depth a click selects
(`targetOf`: the outermost group above it that is not entered), and writes the selection with no undo entry. Shift
held at the press extends the selection. A marquee with no extent, or a lasso with fewer than two vertices, is a
click: it clears the selection, or with shift changes nothing. A marquee flat on one axis still takes what lies
along it. The marquee declines a press on an anchor or control-handle affordance and while a path is in
anchor-edit mode.

| Lasso option | Default | Meaning |
|---|---|---|
| `mode` | `'intersect'` | The hit mode of the action's own commit. |
| `minVertexSpacing` | 2 | Screen px; a move closer than this to the last vertex adds none. 0 records every sample. |
| `behaviors` | `[]` | `LassoSelectBehavior`s; the first whose `onEnd` answers other than `undefined` replaces the default commit, and `null` aborts. |

`selectFromLasso({ mode? })` is the shipped behavior, the default commit in its own mode. A dep with no
`hitTestLasso` is asked `hitTestArea` over the polygon's bounding box, whatever the mode.

## Routing traits

A node's **routing kind** is the string a binding's `target: 'kind:<name>'` matches and a hit reports as its
`kind`: what kind of target the node is, separate from which painter draws it.

| `NodeRoutingEntry` field | Shape | Meaning |
|---|---|---|
| `name` | `string` | The kind. Unique in a registry; otherwise unconstrained. |
| `matches` | `(data: unknown, node?: RoutedNode) => boolean` | Whether the node is this kind. `RoutedNode` is `{ kind?, consumesChildren? }`, for a kind its data cannot show. |

`createNodeRouting()` returns a `NodeRouting`:

| Member | Meaning |
|---|---|
| `register(entry)` | Adds a kind. Throws on a duplicate name. Order matters. |
| `classify(data, node?)` | The first registered kind whose `matches` returns true, else `'unknown'`. |
| `get(name)`, `list()` | One entry, or all in registration order. |
| `reflection` | The kinds by name. |

`routeKind(entries, data, node?)` is `classify` over a plain list.

| Shipped entries | Matches |
|---|---|
| `groupNodeRouting` | `'group'`: a node whose structural kind is `'group'`, whatever its data. |
| `booleanGroupRouting` | `'boolean'`: a node with `consumesChildren` set. |
| `defaultNodeRouting` | One entry per kit shape kind, each matching `data.kind === name`. |
| `inferredNodeRouting` | `groupNodeRouting`, `booleanGroupRouting`, `'path'` for data with a `path`, and `'image'` for data with an `image`. |

`<SceneCanvas routing>` sets the canvas's list; unset, it is `inferredNodeRouting`. The presets' entries
classify ahead of it: with `routing` given, a name it lists keeps the consumer's entry, and unset, a preset's
entry replaces the default of its name. Two presets giving one name with different predicates throw. An explicit
empty list opts out: every hit is `kind: 'unknown'`, and no `kind:` target can match.

## Level of detail and picking

A pick reads the `LodState` of the view it is made in, the canvas's own or a `<CanvasView>`'s, so a click lands on what was drawn: a node drawn at rung
`'none'` cannot be hit, and a group drawn as one rung that skips its children is **one item**, answering for every
node inside it, even to a query that leaves groups out. The marquee and the lasso read the same answer, so they take
such a group as a click does. A pick or region select through a view the canvas does not draw reads no level of detail and
tests every node in full, as `hitTestRect` and `hitTestLassoPolygon` do when their options carry no `lod`.

Under `<SceneCanvas worker>` the record is the worker's. It tells the page which nodes it drew at a rung that skips
their children, so a pick agrees with it there; the page works the other rungs out from the camera, the density, and the
slot's `lod`, and all of them before the worker's first frame. What a container paints over its children is then taken to be the kit's own label. Rungs and `LodState` are
[§4.12](../04-drawing/12-large-scenes.md#level-of-detail).

## `PickHud` { .react }

A debug overlay listing every id `pickEvery` returns under the pointer, topmost first, with the id `pickBest`
names in bold. It pins to the canvas's top-right corner, below `CursorCoordsHud`.

| Prop | Default | Meaning |
|---|---|---|
| `canvasRef`, `viewRef` | required | The canvas and its camera. |
| `pickEvery` | required | `(world) => readonly string[]`. |
| `pickBest` | none | The id a bare click selects, shown bold. |
| `toWorld` | the canvas's rect and `viewRef` | Client to world, for a canvas that routes some other way. |
| `version` | none | Read each frame; a new answer re-picks under a still pointer. Pass the scene's `getVersion`. |
| `anchorRef` | the canvas's parent | The element the HUD pins to. |
| `offset` | `{ top: 76, right: 8 }` | Inset from the corner. |

## Read from

`packages/core/src/canvas/SceneCanvas/`: `geometryProps.ts`, `selectToolProps.ts`, `scenePointQuery.ts`,
`useScenePickers.ts`, `usePointPick.ts`, `poseGeometry.ts`, `useNodeKinds.ts`, `defaultNodeRouting.ts`,
`presetTraits.ts`, `useScenePicking.ts`, and `pointerProps.ts`; `packages/core/src/canvas/`: `pickWalk.ts`,
`scenePickSource.ts`, `adapterPickSource.ts`, `topmostOf.ts`, `NodeShape.ts`, `nodeShapeTypes.ts`,
`nodeShapes/pickOutline.ts`, `pixelPick.ts`, `scenePickIds.ts`, `canvasExtension.ts`, `bestHitPicker.ts`,
`useViewPicking.ts`, `PickHud.tsx`, `sceneAdapter.ts`, `deps/nodeAtPoint.ts`, `deps/hitTestArea.ts`,
`pickReach.ts`, `paintPlace.ts`, `lod/lodState.ts`, `lod/rungsNow.ts`, and `pickIndex/` (`scenePickIndex.ts`, `nodeBroadBox.ts`);
`packages/core/src/core/scene/nodeState/NodeRouting.ts`; `packages/core/src/core/geometry/regionHit.ts`;
`packages/core/src/core/viewport/screenSlop.ts`; `packages/core/src/core/adapters/types.ts`;
`packages/core/src/interactions/actions/depTypes/regionSelectDeps.ts`; `packages/core/src/kitSettingsSchema.ts`;
`packages/core/src/barrel/canvas.ts`, `editingSeams.ts`, `routing.ts`, and `input.ts`;
`packages/core/src/import-shims/engine.ts`; `packages/core/src/index.ts`;
`packages/renderer/src/shaders/idOutput.ts`, `rendererTypes.ts`, `WeaselRenderer.ts` (`renderIds`), and
`DrawCommand.ts` (`pickId`); `packages/editing/src/actions/select/areaSelect.ts`;
`packages/editing/src/actions/lassoSelect/` (`action.ts`, `options.ts`, `behaviors/selectFromLasso.ts`);
`packages/editing/src/deps/areaSelect.ts` and `lassoSelect.ts`; `packages/editing/src/tools/select/`
(`usePickerSelectTool.ts`, `useSelectTool.ts`, `adapterPointQuery.ts`); `packages/editing/src/index.ts`;
`packages/kernel3d/src/picking/pickIndex.ts`, `deps.ts`, and `index.ts` (2026-12-16).

Not yet covered here, and still to be read from the source: `ownClipOf` and how a container's clip is resolved for a pick; the
`selectRange` dep and `centersBetween`; the select tool's press classification (`select.pick`, `select.deep`,
deferred clicks); and `classifyTarget`, which turns a pick into the dispatcher's body hit.
