---
packages: [core, quantity]
---

# 3.8 What a container does for its children

A node with children can do five things for them, each only when it declares it: **clip** them to a path,
draw them again as **copies** under other transforms, give them a **unit scope** to be shown and measured
in, pick a **level of detail** by on-screen size, and **scroll** them. The first four are fields on the
node, saved with it. Scroll is view state, held outside the document. Every field here sits on `NodeBase`,
so a mark that holds children takes them as a group does.

| Names | Import from |
|---|---|
| `NodeClip`, `ClipFromPoseFn`, `CopiesFromPoseFn`, `CLIP_NOTHING`, `clipNothing`, `NodeLod`, `RungId`, `SceneDeclaredFieldSetters` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `ScrollOffset`, `ScrollOffsets`, `SceneScroll`, `ScrollSource`, `createScrollOffsets`, `scrolledFrames`, `viewPoseAdapter` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `ownClipOf`, `clipOutline`, `ClipBearing`, `copiesWithin`, `sceneContentBounds`, `ContentBoundsOptions`, `contentBoxes`, `ContentBoxes`, `PaintsOwn`, `carriedBounds` | `@weasel-js/core` |
| `sceneUnitScopes`, `sceneSharedUnitScopes`, `sceneDeclaredScopes`, `sceneMagnification`, `ScopedScene`, `undeclaredMagnifications`, `UndeclaredMagnification`, `createUnitFrameLookup`, `UnitScope` | `@weasel-js/core` |
| `containerScrollAction`, `scrollRange`, `scrollableAt`, `ScrollRange`, `ScrollableContainer` | `@weasel-js/core` |
| `magnificationOf` | `@weasel-js/quantity` |

Nothing on this page needs React.

How a child's pose folds under its container is [§3.5](05-poses-and-frames.md); every field a node can
carry is listed in [§3.2](02-nodes.md#declarations-a-node-can-carry). Groups that hug their children are
envelopes, in [§3.7](07-derived-nodes.md). Arranging children is layout,
[§3.9](09-layout.md), and a page's clip to its sheet is [§3.10](10-pages.md).
What a unit system, a scope, and a band are is [§2.5](../02-foundations/05-numbers-with-units.md). The
painter's ladders of rungs, hysteresis, and `collapseBelowPx` are [§4.12](../04-drawing/12-large-scenes.md).
Symmetry groups are built on copies, in [§6.13](../06-editing/13-symmetry.md). The guide covers
containers in [Chapter 23](../../23-containers-layout-and-pages.md).

## The fields

| Field | Type | Set by | Saved as | Covers |
|---|---|---|---|---|
| `clipFromPose` | `ClipFromPoseFn<TPose>` | `add` only | A registry key, `clipFromPoseKey` | The children |
| `clip` | `NodeClip`, which is `'outline'` | `add`, `setClip` | The value | The children |
| `copiesFromPose` | `CopiesFromPoseFn<TPose, TData, TLayer>` | `add` only | A registry key, `copiesFromPoseKey` | The children |
| `units` | `UnitScope` | `add`, `setUnits` | The value | The children, not the node |
| `lod` | `NodeLod` | `add`, `setLod` | The value | The node, and its children when a rung skips them |
| Scroll offset | `ScrollOffset` | `scene.scroll.set` | Never saved | The children |

- **`setClip`, `setUnits`, and `setLod` are one undo step each** (`SceneDeclaredFieldSetters`). `null`
  clears the field, and a value equal to the one held records nothing. Each throws on a locked node, and on
  an id the scene does not hold.
- **The two function fields have no setter.** A node takes them at `add`. `reconcileSpecs` updates
  `clipFromPose` and `copiesFromPose` when their identities change, preserving the node and its connections.
- **A function field saves by its registry key.** `toJSON` throws on a `clipFromPose` or `copiesFromPose`
  that no entry of the scene's `registry` holds. Loading a key the registry lacks throws `SnapshotKeyError`
  unless the load passes `unknownKeys: 'skip'`. An op replayed with an unknown key warns and restores the
  node without its clip or copies. Saving is [§3.19](19-saving-and-loading.md).
- **Every scene's registry carries two clips:** `clipNothing` under `CLIP_NOTHING` (`'kit:clipNothing'`),
  and `pageClip` under `PAGE_CLIP` ([§3.10](10-pages.md)).
- **A loaded value is checked.** `units` must be a `{ system: { base, units }, scale?, drawnAt? }` of finite
  numbers, `clip` must be `'outline'`, and `lod` a list of `{ as, fromPx }` with no `NaN` threshold.
  Anything else throws `SnapshotShapeError`.

## Clipping

A container clips its children only when it declares a clip. Absent both fields, nothing is clipped.

```ts
type NodeClip = 'outline';
type ClipFromPoseFn<TPose> = (pose: TPose) => Path | null;
```

| Declared | What the children are clipped to |
|---|---|
| `clipFromPose` | The path it returns. `null` is no clip for now; an empty or zero-area path clips everything out, so the children draw nowhere. |
| `clip: 'outline'` on a mark | The silhouette of the painter that claims the node, the rect fallback's box included. |
| `clip: 'outline'` on a group | The silhouette of its `data.path` when a painter claims it, else the group's box. |
| Both | `clipFromPose` wins. `clipNothing`, which returns `null`, turns an `'outline'` clip off. |

- **The clip is called with the pose the container is painted at,** in world, and answers a path in world
  coordinates. It runs again on every render, so it follows every edit to the container's pose.
- **A container's clip covers its children, never its own paint.** The node's paint, under its children or
  over them, takes only the clips of the containers above it.
- **Clips nest.** A node is drawn where every clip above it covers. In a parallax scene each clip is carried
  from its container's plane into the plane of the node it clips.
- **A `{ px }` text outline is clipped at the view's scale.** `clipOutline` and `ownClipOf` take a `scale`
  for it; absent, it is 1.
- **A group operand of a boolean group is cut to its own clip** before the boolean runs
  ([§3.7](07-derived-nodes.md#boolean-groups)).

| Function | What it answers |
|---|---|
| `ownClipOf(node, pose, derived?, shapes?, scale?)` | The clip `node` imposes on its children: its `clipFromPose(pose)`, else its `clipOutline` when it declares `'outline'`, else `null`. `node` is a `ClipBearing`, `{ clipFromPose?, clip? }`. |
| `clipOutline(node, pose, derived?, shapes?, scale?)` | The world path `clip: 'outline'` clips to, or `null`. `derived` supplies the node's derived path, `shapes` the painters (default the kit's). |

Who honors a clip:

| Reader | What it does |
|---|---|
| Rendering | Wraps each child's paint in its containers' clips. |
| Picking | A node is hit only where every ancestor clip admits the query. A point query tests the point against the clip; an area query tests the clip against the node as well, and with `intersectClips` against the clips' common part. Each container's clip path is resolved once per query. |
| `sceneContentBounds` | Counts what a clip leaves, given `ownBoxOf`: each child's box is cut to the clip's box, so a clip that is not a rectangle can leave a box larger than what is drawn and never a smaller one. A container that clips and paints nothing itself adds nothing but its children. One that does not clip keeps its own box. |
| Zoom to fit, `viewBounds: 'content'`, a selection's export, a minimap's fit | As `sceneContentBounds`. A canvas given a `geometry.boundsOf` counts a clipping container's box whole, since that answers the container and what it holds as one box. |
| The selection box | Ignores clips: it sits on what the node is, not on what shows of it. |
| SVG export (`@weasel-js/svg`) | Writes the children inside a clip from `clipFromPose`, else from `clip: 'outline'` through `clipOutline`. |

## Copies

```ts
type CopiesFromPoseFn<TPose, TData, TLayer extends string> =
  (pose: TPose, node: Node<TData, TLayer, TPose>) => readonly Affine[] | null;
```

`copiesFromPose` draws the container's children again under each affine it returns, on top of the
original, which still draws once as authored. Each affine is in world coordinates and carries the children,
as drawn, to one copy. `null` or `[]` draws no copies.

- **Copies are paint, not nodes.** Nothing stores them, so they follow every edit to the children, and a
  pick that lands on a copy answers with the child it copies.
- **A copy carries the children, never the container's own paint.**
- **A copy is a copy of the clipped content.** The container's own clip goes inside each copy's transform;
  every clip above the container stays outside it.
- **Copies nest outermost first.** A copy at an outer container carries everything inside it, inner copies
  included, so two containers drawing one copy each draw the content four times.
- **It is called with the pose the container is painted at,** on every render.
- **Copies are 2D affines,** so they place content in the scene's plane.
- **A copy is never culled.** The cull cannot judge a pose that is not where it paints, and the visibility
  index walks copies whole.

| Function | What it answers |
|---|---|
| `copiesWithin(scene, container, poseOf)` | Every transform content placed in `container` is drawn under besides as authored: the copies of `container` and of each container above it, composed outermost first, the identity left out. Empty for `null`, for an id the scene does not hold, and where nothing draws copies. `poseOf` answers the pose a container is painted at. |
| `sceneContentBounds(scene, boxOf, poseOf?, opts?)` | The world box everything the scene draws covers, each shown container's children carried through every copy it draws, or `null` when nothing is drawn. What zoom-to-fit and a minimap frame. What a container's clip cuts away is left out (see [Clipping](#clipping)). `boxOf` answers a node's box with everything under it and no copies or clips. `poseOf` defaults to the stored pose. |
| `contentBoxes(scene, poseOf, { descriptor?, scale?, paints? })` | The `boxOf`, `childrenBoxOf` and `ownBoxOf` of a scene's nodes as drawn, as `ContentBoxes`, over a `DrawnBoundsScene`; `poseOf(id)` is a node's world pose. `boxOf` and `childrenBoxOf` together cost one measurement of a container. `paints` (a `PaintsOwn`) says whether a node at a pose paints anything itself; by default a mark does, and a group does that has a `background`, a `border` or a `label`. Pass it where another `drawOne` paints the groups. Make one for each read, and a new one after an edit. |
| `carriedBounds(b, m)` | The axis-aligned box `b` covers once carried through `m`: where a copy drawn under `m` lands. |

| `ContentBoundsOptions` field | Default | Meaning |
|---|---|---|
| `of` | the roots | Box only what these nodes draw, in their own copies and in every copy the containers above them draw. A hidden node, and an operand of a node that consumes it, draws nothing. What a selection's export frames. |
| `layerDraws(layer)` | the layers the scene shows | Which layers count. A node on one that does not counts for its children alone. `boxOf` must leave the same layers out of a container's box. |
| `childrenBoxOf(id)` | the union of `boxOf` over the children | What a container's children cover, with nothing of its own and no clip. `contentBoxes` answers it. |
| `ownBoxOf(id, clips)` | `boxOf` whole | A container's box apart from what its children cover, or `null` for nothing. `clips` is true for one that clips its children, whose box counts only where it paints something. Asked only where a clip is. Without it nothing can be told apart, so what a clip cuts away still counts. `contentBoxes` answers it. |
| `scale` | `1` | View scale, which a clip outlining `{ px }` text is laid out at. |
| `planeOf(layer)` | no layer is a plane | The parallax plane a layer is drawn through, where `boxOf` answers in the camera's world. Clips and copies are carried there from the layer's. |

Nested containers multiply their copies. Past 4,096 composed copies `sceneContentBounds` carries the box through one
container at a time, and copies under a clip are cut as one box rather than child by child. Either can answer a larger box
and never a smaller one.

Who honors copies: rendering; picking, through a query's `inCopy(m)`, which carries the query into a copy's
source frame (a query without it cannot reach copies); `sceneContentBounds`; and SVG export, which writes
each copy as a transformed group of the children, those of a container on a hidden layer included. A node that consumes its children
([§3.7](07-derived-nodes.md#boolean-groups)) draws no copies of them.

## Units

`units` declares the unit scope a container's children are shown, typed, and snapped in. Poses stay in the
root's base units: a scope changes how a length reads, not what is stored. It covers the children and not
the node itself, and nests: a scope inside another is read against it.

| `UnitScope` field | Default | Meaning |
|---|---|---|
| `system` | | The `UnitSystem` values inside are read against. |
| `scale` | `1` | What one of this scope's base units is worth in the enclosing scope's. |
| `drawnAt` | `1` | How large the scope's frame is drawn in the enclosing one. |

The full contract is [Scopes](../02-foundations/05-numbers-with-units.md#scopes) in §2.5.

| Function | What it answers |
|---|---|
| `sceneUnitScopes(scene, id, root, opts?)` | The scopes enclosing `id`, outermost first, under `root`: what `resolveScoped` and `formatScoped` take for a value that positions it, and `resolveScopedLength` for one that sizes it. `{ inclusive: true }` counts `id`'s own scope, for a value written inside it. |
| `sceneSharedUnitScopes(scene, ids, root, opts?)` | The run of scope chains every node of `ids` agrees on, where two containers declaring equal scopes agree. `[root]` for no ids. |
| `sceneDeclaredScopes(scene, id, opts?)` | The scopes the scene's own nodes declare around `id`, with no root: empty where none does. |
| `sceneMagnification(scene, ids, opts?)` | Every `drawnAt` in the chain `ids` share, multiplied (`magnificationOf`). 1 outside any scope. |

`scene` is a `ScopedScene`: anything with a `get(id)` answering `kind`, `parent`, and `units`. A `Scene`
is one.

### `drawnAt` and true lengths

`drawnAt` declares a magnification that something else draws, normally a scale `transform` on the container
([§3.5](05-poses-and-frames.md#transforms-on-a-pose)). It scales nothing itself. A plan inset drawn at 0.4
says `drawnAt: 0.4`, and a length measured in world between nodes in it, divided by `sceneMagnification`,
is the length they were modeled at. The distance readouts and spacing hints in `@weasel-js/guides` divide
by it.

| Function | What it answers |
|---|---|
| `undeclaredMagnifications(scene, tolerance?)` | Every container under a declared scope whose children are drawn, by a transform on it or above it, at a size other than its chain's `drawnAt`: an `UndeclaredMagnification` `{ id, drawn: { x, y }, declared }` each. Reads only containers with children under some scope. `tolerance` defaults to `1e-6`, relative. |
| `createUnitFrameLookup(scene)` | A function from a world point to the topmost shown node declaring `units` whose drawn box holds it, edges included, or `null`. Built once over the scene as it stands. |

## Level of detail

```ts
type RungId = string;
type NodeLod = readonly { readonly as: RungId; readonly fromPx: number }[];
```

`lod` is one node's own thresholds: each entry names a rung and the device-pixel size it is shown from. A
rung is one the node's painter's `ladder` declares, or a built-in.

| Built-in rung | Draws | Children |
|---|---|---|
| `'full'` | The painter's own paint | Walked |
| `'box'` | The node's pose box, filled | Not visited; the rung draws in their place |
| `'none'` | Nothing | Not visited |

- **A node's `lod` wins over its painter's ladder.** Absent, the ladder decides, and with no ladder the node
  draws in full.
- **Entries are sorted by `fromPx`, and the first is shown from 0** whatever it says.
- **A name neither the ladder nor the built-ins know draws `'full'`.**
- **An infinite `fromPx` is a rung never reached;** it loads and is kept.
- **The size measured is the ladder's `sizeOf`,** else the longest side of the pose box, and the hysteresis
  is the ladder's. Both are [§4.12](../04-drawing/12-large-scenes.md).
- **What is drawn is what is hit.** Picking passes over a node drawn as `'none'`, and a node drawn as a rung
  that skips its children answers for them.
- **`lod` covers any node,** not only a container. It is here because a rung that skips children stands in
  for the whole subtree.

## Scroll

A container's content can be scrolled: its children are shown at their stored poses moved by minus an
offset, in the container's own axes. The document never moves. Scroll is editing-session state, like the
selection: the scene's own session holds one store as `scene.scroll`, and each
[editing session](17-editing-sessions.md) holds its own.

```ts
interface ScrollOffset { readonly x: number; readonly y: number; readonly z?: number }
```

`z` is for a pose with a third axis; a 2D composition ignores it.

| `ScrollOffsets` member | What it does |
|---|---|
| `get(id)` | The offset `id`'s content is scrolled by, or `undefined`. |
| `set(id, offset)` | Scrolls `id`'s content. `null`, or zero on every axis, unscrolls it. Throws `RangeError` on an axis that is not finite. Setting the offset already held does nothing. |
| `ids()` | The scrolled containers. |
| `clearAll()` | Unscrolls everything. |
| `subscribe(listener)` | Hears every change. |
| `getGeneration()` | A counter every change bumps, for a cache keyed on what the view shows. |

- **Scroll is never recorded, saved, or counted as an edit.** It does not bump the scene's version, `toJSON`
  leaves it out, and `loadState` clears it.
- **A container leaving the scene takes its offset with it,** by removal or by an undo, so a node added
  later under the same id starts unscrolled.
- **Only a container that defines a frame scrolls its children.** An envelope's children share its parent's
  frame ([§3.5](05-poses-and-frames.md#frames-and-envelopes)).
- **The composition must scroll.** `RECT_POSE_COMPOSITION` and `RIGID_POSE_COMPOSITION` do, through
  `scrollRectPose` and `scrollRigidPose`, the second along the container's turn and transform. A composition
  with no `scroll` member, `IDENTITY_POSE_COMPOSITION` among them, cannot scroll content
  ([§3.5](05-poses-and-frames.md#posecompositiontpose)).
- **Only the view-side fold reads an offset:** painting, picking, selection chrome, previews, and gestures.
  The layout pass and every writer that stores a pose fold through the unscrolled frame, and a pose written
  back through the view's fold is stored as the content position. A `documentOf` view reads unscrolled.

| Function | What it answers |
|---|---|
| `createScrollOffsets()` | An empty `ScrollOffsets`. |
| `scrolledFrames(scene)` | The view-side fold's `childFrame`, `(id, world) => frame`, moving each scrolled container's frame by its offset. `undefined` when the scene has no scroll store, its composition cannot scroll, or it is a `documentOf` view. |
| `viewPoseAdapter(scene, adapter)` | A view of the unscrolled adapter that applies offsets to its child frames. When nothing can scroll, returns the original adapter. |

### Wheel scrolling

`containerScrollAction` (id `'container.scroll'`) scrolls a container whose layout reports a
`contentExtent` running past its bounds, such as `tileGrid({ overflow: 'scroll' })`. Its default bindings
are the wheel, and Shift+wheel to scroll across. The offset is clamped to the range; a container already at
the end of its range hands the wheel to the scrollable container holding it, and past the outermost the
action passes, so the wheel pans the view. A node painted over a container takes the wheel from it.

| Function | What it answers |
|---|---|
| `scrollRange(scene, id, descriptor)` | A `ScrollRange`, `{ x: [min, max], y: [min, max] }` in the container's own units, zero included. `null` for a node whose layout reports no extent, a pose that is not a frame or is singular, and a composition that cannot scroll. |
| `scrollableAt(scene, at, descriptor, top?)` | The innermost shown container under the world point `at` whose content can scroll, as a `ScrollableContainer` `{ id, range }`, or `null`. `top`, the node painted topmost at `at`, leaves out every container it is painted over rather than inside. A container's clip hides what it holds from the point wherever it leaves the point out. |

## Read from

`packages/core/src/core/scene/nodeTypes.ts`, `nodeFnTypes.ts`, `statedFields.ts`, `declaredFieldSetters.ts`,
`clipNothing.ts`, `unitScopes.ts`, `nodeLod.ts`, `scrollOffsets.ts`, `composeFrame.ts`, `composePose.ts`,
`nodeFnFields.ts`, `serialization.ts`, `snapshotShape.ts`, `reconcileSpecs.ts`, and `editingSession.ts`;
`packages/core/src/canvas/nodeDraw/ownClip.ts`, `copiesAbove.ts`, `contentBounds.ts`, `lod/ladder.ts`,
`lod/lodWalk.ts`, and the doc comments of `pickWalk.ts`, `buildSceneTree.ts`, and `buildSceneLayer.ts`;
`packages/core/src/interactions/actions/transforms/magnification.ts` and
`packages/core/src/interactions/actions/defaults/containerScroll.ts`; `packages/quantity/src/scope.ts`;
`packages/svg/src/export/fromKit.ts` for export; the tests `scene.units.test.ts`, `scrollOffsets.test.ts`,
`clipNothing.test.ts`, and `buildSceneTree.copies.test.ts`; and `packages/core/src/barrel/*.ts` and
`packages/core/src/import-shims/engine.ts` for the exports (2026-12-12).

Not yet covered here, and still to be read from the source: the `kit:setUnits`, `kit:setClip`, and
`kit:setLod` op payloads (`DECLARED_FIELD_KINDS`), and how the render worker carries level-of-detail
state.
