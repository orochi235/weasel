---
packages: [editing, geom, core, path-tools]
---

# 6.7 Booleans

A **boolean** makes new shapes from the areas the selected shapes cover. weasel offers it three ways. The
**Pathfinder** actions replace the selected nodes with what an operation makes of them, as one undo step. A **live
boolean group** keeps the operands as its children and draws the operation's result, recomputed whenever a child
changes, until it is released. The **Shape Builder** tool cuts the selection into the faces its outlines bound and
lets a drag unite or delete the faces it crosses.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/editing` | The Pathfinder actions and `PATHFINDER_STROKES`; `PATHFINDER_KEYMAP`, `PATHFINDER_KEYMAP_ID`, and `PATHFINDER_LEADER`; `makeBooleanGroupAction`, `booleanGroupOps`, and `makeBooleanGroup`; the pure core (`applyBooleanOp`, `previewBooleanOp`, `resolveBooleanOperands`, `commitBooleanPieces`) and its types; the adapter (`createSceneBooleansAdapter`, `createScenePiece`, `useBooleansAdapterDepSource`, `useSceneLeafReads`, `useBooleansAdapter`); and `useBooleans`. | A required peer (`>=18`). The `use…` hooks need it; the actions and the pure functions do not call it. |
| `@weasel-js/editing/presets` | `pathfinder` and `booleans`. `draw` includes `pathfinder`. | As above. |
| `@weasel-js/editing/groups` | `pathfinder`, the action group every action here sits in. | No. |
| `@weasel-js/geom/booleans` | The booleans on `Path` values the rest is built on. | No. It is the one geom entry that needs `polygon-clipping`, an optional peer of geom. |
| `@weasel-js/core` | `booleanGroupFields`, `booleanOfChildren`, `booleanOpOf`, `BOOLEAN_OF_CHILDREN`, `booleanOfPaths`, and `BooleanShapeOp`. | No. |
| `@weasel-js/path-tools` | `useShapeBuilderTool`, `planShapeBuilder`, `facesAlong`, and their types; `PATH_TOOLS_TOOLS` and `usePathToolsTools` hold the tool. | A required peer (`>=18`); `useShapeBuilderTool` needs it. |

Paths, flattening, and the table of every `geom/booleans` function, the path splitting ones
included, are [§2.1](../02-foundations/01-geometry.md#booleans-geombooleans). What a boolean group is as a node
(its fields, its operands, `consumesChildren`) is [§3.7](../03-the-scene/07-derived-nodes.md#boolean-groups); node
kinds, [§3.2](../03-the-scene/02-nodes.md); groups and entering them, [§3.3](../03-the-scene/03-the-tree.md) and
[§6.1](01-selecting.md#entering-groups); ops and batches, [§3.12](../03-the-scene/12-changing-a-scene.md).
Actions are [§5.3](../05-input/03-actions.md), deps [§5.4](../05-input/04-deps-dependencies.md), keymaps
[§5.11](../05-input/11-keymaps.md), tools [§5.12](../05-input/12-tools.md), and presets
[§5.14](../05-input/14-presets.md). Group and ungroup are [§6.3](03-arranging.md#group-and-ungroup), and the fill
and stroke a result wears are [§6.4](04-style.md). The pen, anchors, and path structure are
[§6.8](08-paths.md); path effects, [§6.9](09-path-effects-and-warps.md).

## Presets and keys

| Preset | Installs | Includes |
|---|---|---|
| `pathfinder` | The eight Pathfinder actions and `makeBooleanGroupAction` | `selection`, `booleans` |
| `booleans` | The `booleansAdapter` dep over the canvas's path leaves (the `BooleansDeps` component) | |

path-tools' `pathTools` preset includes `booleans` too, for the Shape Builder.

No action here has a `defaultBinding`. `PATHFINDER_KEYMAP` puts the operations on held keys behind the leader
`PATHFINDER_LEADER`, Alt+P (`code: 'KeyP'`, since Alt+P types `π` on a Mac); install it with
`<SceneCanvas ambient>`. Holding an operation's key previews it on the selection, releasing runs it, and Escape
while it is held cancels it (`holdPreview`). Alt is optional on each key, so they work with the leader held or
tapped. Each binding's id is its hold's action id, `holdPreviewId(action.id)` (`pathfinder.union.hold`), which is
what a host rebinds it by. The keymap carries only the holds; the actions come from the `pathfinder` preset.

## Pathfinder

| `BooleanOp` | Action | `id` | Label | Undo label | Key | What it makes | A piece stands in for |
|---|---|---|---|---|---|---|---|
| `'union'` | `pathfinderUnionAction` | `pathfinder.union` | Unite | `Union` | U | One path: what any operand covers. | The topmost operand. |
| `'intersect'` | `pathfinderIntersectAction` | `pathfinder.intersect` | Intersect | `Intersect` | I | One path: what every operand covers. | The topmost operand. |
| `'subtract'` | `pathfinderSubtractAction` | `pathfinder.subtract` | Minus Front | `Subtract` | M | One path: the backmost operand less the union of the rest. | The topmost operand. |
| `'exclude'` | `pathfinderExcludeAction` | `pathfinder.exclude` | Exclude | `Exclude` | X | One path: what an odd number of operands cover. | The topmost operand. |
| `'divide'` | `pathfinderDivideAction` | `pathfinder.divide` | Divide | `Divide` | D | One piece per set of operands covering some region (`pathDividePieces`); pieces with fewer sources first. | The topmost operand covering it. |
| `'crop'` | `pathfinderCropAction` | `pathfinder.crop` | Crop | `Crop` | C | Each operand below the topmost, clipped to it. The topmost is the mask and is deleted; an operand wholly outside it is dropped. | Its own operand. |
| `'trim'` | `pathfinderTrimAction` | `pathfinder.trim` | Trim | `Trim` | T | Each operand less what the operands in front of it cover; one wholly hidden is dropped. | Its own operand. |
| `'merge'` | `pathfinderMergeAction` | `pathfinder.merge` | Merge | `Merge` | R | Trim, then the pieces whose operands wear the same fill united into one path, of several contours where they do not touch. | The topmost operand in it. |

Every Pathfinder action has `group: 'pathfinder'`, `eligible: { capability: 'shape.create' }`, an immediate
invoker, a `preview`, and `requires: ['operands', 'scene', 'booleansAdapter', 'view', 'previewPaths', 'notices']`.
None takes params.

- **Operands run back to front**, ordered by the adapter's `compareZ`. That order is what makes subtract take the
  front from the back, and crop use the topmost as its mask.
- **Strokes count as `PATHFINDER_STROKES`, `'unfilled'`**: an unfilled stroked operand, a line say, gives the
  region its stroke covers ([Operands](#operands)). The view's scale goes with it, so a stroke sized in screen
  pixels is outlined at the width it shows.
- **Merge compares resolved fills**: two operands unite when `resolveFill` of their paint serializes alike. A
  bounds-relative fill also requires the same bounds and transform. An operand whose paint the adapter cannot read
  unites with nothing.
- **Empty pieces are dropped**, and an operation that leaves none makes nothing.
- **`enabled`** answers `SelectionRequired` with no adapter or fewer than two selected; `NotApplicable` when the
  preview makes nothing (no operands, too few, or an empty result); `Locked` when an operand it would delete is
  locked; else `true`. An operand whose outline cannot be built leaves it enabled, so the run can say why it
  stopped.
- **`run`** does nothing when an operand is locked. When an operand's outline cannot be built it commits nothing
  and posts a warning through the `notices` dep (`warnOutlines`, tag `'pathfinder'`).
- **`preview`** draws the pieces through the `previewPaths` dep, each in the paint it will wear: the piece's own
  when a stroke went into it, else its source's.

### The commit

`applyBooleanOp` commits one batch through the adapter's `applyOps`, else `applyOpsTo` (`dispatchApplyBatch`),
labeled with the undo label above:

1. **Every operand is deleted**, each delete capturing the whole node from `getNode` so undo restores every field.
   The deletes run from the highest sibling index down, so undo re-inserts each at the right index.
2. **Each piece is inserted**, minted by `createPathNode(path, producedBy, sourceId, paint?)` from the operand it
   stands in for.
3. **The pieces take their sources' slots.** Pieces are grouped by their source's parent, and each group lands as
   one block, in piece order, in the slot of the topmost source in that parent (`ops.moveToIndex`). A piece whose
   source its parent does not list stays where the insert put it.
4. **The selection becomes the pieces** (`ops.setSelection`), so undo restores the selection just before the
   commit.

## The adapter and the pure core

Everything above, the Shape Builder, and `useBooleans` work through a `BooleansAdapter`: the `booleansAdapter`
dep. The `booleans` preset publishes `createSceneBooleansAdapter` over the canvas's scene. A consumer replaces it
with `useBooleansAdapter(adapter)` from under the canvas: the newest registration wins, and a canvas child
registers after the presets' components. `useBooleansAdapter` does nothing outside a `<DepRegistryProvider>`.

| `BooleansAdapter` member | Meaning |
|---|---|
| `getSelection()` | The ids to act on. |
| `getWorldPath(id)` | The node's path in world, or `undefined` for none. |
| `getOutline?(id)` | The node's `NodeOutline`, for an id with no path: a text node's glyphs. |
| `getPaint?(id)` | The `PathPaint` the node wears. Any `strokes` mode but `'ignore'` needs it. |
| `getStrokeFrame?(id)` | The matrix taking the frame the node's stroke is drawn in to world, or null for one drawn straight. A counted world-width stroke is skewed and stretched with it; absent, every stroke is outlined in world. |
| `getLocalPath?(id)` | The node's path before that frame turns it. With it, a counted aligned stroke on a turned rect is outlined as the canvas draws it. |
| `compareZ(a, b)` | Paint order: negative when `a` is behind `b`. |
| `createPathNode(path, producedBy, sourceId, paint?)` | Mint a node for a result path; answers it, `{ id }` at least. Give it `sourceId`'s parent, or the reorder cannot find it. When `paint` is passed the source's stroke is part of `path` now, and the node wears `paint` as given; without it, the source's paint. Anything else to keep of the source, a name say, is the adapter's to copy: the kit never reads `data`. |
| `getNode(id)` | The full object, which a delete captures. |
| `getParent(id)`, `getChildren(parentId)`, `setChildOrder(parentId, ids)` | The tree. `defaultCommitAdapter` supplies these and `getNode`. |
| `applyOps(ops, label?)` | The commit. An adapter without it has the next row instead. |
| `setSelection`, `insertNode`, `removeNode` | Required when `applyOps` is absent: the ops are applied to the adapter itself (`applyOpsTo`), outside any history, and call these. The kit's own adapter has `applyOps` and none of them. |

The commit half is `NodeReplaceCommit`, which path-tools' `CreateOutlinesAdapter` shares; the rest is
`BooleansReads`, which is all `previewBooleanOp` and `resolveBooleanOperands` take.

### The scene's adapter

`createSceneBooleansAdapter(reads)` builds the kit's adapter over a `SceneLeafReads` (`scene()`, `operands()`,
`applier()`, `poseDescriptor()`, each read when used, so the adapter is made once). `useSceneLeafReads(scene,
operands, applier, poseDescriptor?)` answers those reads over the latest values handed it, and
`useBooleansAdapterDepSource(scene, operands, applier, poseDescriptor?)` publishes the adapter as the dep.

- **The selection is the `operands` dep less page structure** (`withoutPageStructure`), so a mode's own operands
  are what it acts on.
- **An operand is a free path leaf, or a leaf with an outline.** A `kind: 'mark'` node with `data.path` gives that
  path through its drawn pose; a mark with no `data.path` gives `sceneNodeOutline`. A path leaf that is not free
  (locked or derived), a leaf in a singular frame, and a group give nothing, and are left out.
- **`compareZ` is `renderOrderCompare`** over the scene.
- **A result is minted by `createScenePiece(reads, path, sourceId, options?)`**: a fresh id, `kind: 'mark'`, the
  source's layer and parent, a pose in the source's frame, and the source's data less what described its geometry
  or content (`pieceData`), with the path stored and the result's paint in place of the source's when the
  operation gives one. It throws when no leaf stands behind `sourceId`.

| `ScenePieceOptions` field | Default | Meaning |
|---|---|---|
| `paint` | the source's `fill` and `stroke` | The paint the piece wears. |
| `parent` | the source's | The parent it goes under. It is stored in the source's frame either way, so another parent must give its children no frame of its own. |
| `carry` | `true` | Whether it keeps the rest of its source's data; `false` leaves it its path and paint only. |

### Operands

`BooleanOpOptions`:

| Field | Default | Meaning |
|---|---|---|
| `strokes` | `'ignore'` | A `BooleanStrokes`: what a stroked operand gives. |
| `scale` | 1 | The view scale a `{ px }` stroke width resolves against: one number or a `Scale2`. |

| `BooleanStrokes` | A stroked operand gives |
|---|---|
| `'ignore'` | Its path, as though it had no stroke. |
| `'unfilled'` | The region its stroke covers when it has no fill; its path when it is filled. |
| `'include'` | What it paints: fill and stroke united, or the stroke alone when it has no fill. |

- **A stroke with no paint draws nothing** and counts as no stroke.
- **An operand that paints nothing**, with no fill and no stroke that covers anything, is no operand under
  `'include'`. Under `'unfilled'` it keeps its path, since only a stroke that inks something stands in for one.
- **A stroke that went into the geometry moves into the fill.** The piece wears `{ fill }`, the operand's fill or
  else its stroke's paint, so the stroke is not drawn a second time.
- **The defaults differ.** The pure functions and `useBooleans` default to `'ignore'`; the Pathfinder actions and
  the Shape Builder use `'unfilled'`.
- **A text operand** gives its outline: the whole of it under `'ignore'`, else the ink of each of its parts, united. An outline that
  inks nothing is no operand. One that cannot be built throws `NodeOutlineError` inside the resolve, which the
  functions below answer as `failed`.

### The functions

| Function | Answers |
|---|---|
| `applyBooleanOp(adapter, op, opts?)` | Runs `op` over `getSelection()` and commits ([The commit](#the-commit)): a `BooleanOpResult`. |
| `previewBooleanOp(adapter, op, opts?)` | What `applyBooleanOp` would make, minting and committing nothing: `{ kind: 'pieces', pieces }` of `BooleanPreviewPiece` (`path`, `sourceId`, `paint?`), or the `noop` or `failed` result. |
| `resolveBooleanOperands(adapter, opts?, ids?)` | The operands among `ids` (default the selection), back to front: `BooleanOperands` (`selection`, `options` it resolved with, `sources` of `BooleanSource`: `id`, `path` in world, `paint?`), or why there are fewer than two. |
| `commitBooleanPieces(adapter, operands, pieces, label)` | Replaces `operands`' sources with `pieces` (`BooleanCommitPiece`: `path`, `source` index, `producedBy`) as the Pathfinder commits, labeled `label`: `{ kind: 'applied', resultIds }`. An empty `pieces` deletes every source. Each source is resolved again first: when one is gone, no longer an operand, or gives another path or paint, nothing changes and it answers `operands-changed`. A rename or a restack still commits. |

`resolveBooleanOperands` and `commitBooleanPieces` are the seam for an operation of your own: resolve, cut the
sources' paths as you like, and commit. The Shape Builder is built on them.

| `BooleanOpResult` | When |
|---|---|
| `{ kind: 'applied', resultIds }` | It committed. |
| `{ kind: 'noop', reason: 'no-paths' }` | Fewer than two operands, or none. |
| `{ kind: 'noop', reason: 'too-few-for-subtract' }` | Subtract with one operand. |
| `{ kind: 'noop', reason: 'refused' }` | The adapter refused the batch. |
| `{ kind: 'noop', reason: 'empty-result' }` | The operation left no piece. |
| `{ kind: 'noop', reason: 'operands-changed' }` | `commitBooleanPieces` found a source changed since its operands were read. Nothing changed: the pieces were cut from the old geometry. |
| `{ kind: 'failed', reason: 'outlines', error }` | An operand's outline could not be built (`NodeOutlineError`). Nothing changed: dropping the operand would commit a different shape than asked. |

### `useBooleans` { .react }

`useBooleans(adapter, options?)` answers `UseBooleansReturn`, one method per `BooleanOp` (`union()`,
`intersect()`, `subtract()`, `exclude()`, `divide()`, `crop()`, `trim()`, `merge()`), each running
`applyBooleanOp` over the latest adapter and options. `UseBooleansOptions` is `BooleanOpOptions` plus
`enableActions`, which does nothing. A no-op is silent, except that in development subtract with too few operands
logs a `console.warn`.

## Live boolean groups

### Make

`makeBooleanGroupAction` (`id` `pathfinder.booleanGroup`, label "Make Boolean Group", `group: 'pathfinder'`,
`eligible: { capability: 'shape.create' }`, `requires: ['scene', 'operands', 'applyOps']`) puts the selection
under a new boolean group set to union, commits through `commitOps` as one undo entry labeled "Make Boolean
Group", and selects the group. It has no key, and is not in `PATHFINDER_KEYMAP`.

`booleanGroupOps(scene, ids, op = 'union', label = 'Make Boolean Group', group?)` answers `{ ops, group, locked }`
or null:

- **The operands are the outermost of `ids`** (`rootsAmong`), in paint order, so a selected node's selected
  descendant stays where it is.
- **The group takes the frontmost operand's place**: its layer, the slot above it (`slotAbove`) in the container
  `groupingSite` names, and its pose as a placeholder, since the group derives its pose from its children.
- **It wears the frontmost operand's `fill` and `stroke`**, copied into `data` beside `boolean: op`, where that
  operand's data holds them.
- **Nothing moves on screen.** Each operand is reparented under the group in paint order with its pose re-expressed
  in the group's parent's frame: the group is no frame. The exception is operands wholly off every page with the
  pasteboard off, which `groupingSite` shifts onto one; a node following an operand to another page goes where
  `followerMoves` says.
- **Null** when fewer than two operands are nodes, they span layers, an operand would land in a singular frame, or
  a follower cannot keep its place. **`locked`** when an operand, the container it lands in, or a follower it moves
  is locked.
- **`group`** is the new node's id, minted from the scene when not given.

`makeBooleanGroup(scene, ids, op = 'union')` commits those ops straight to `scene` with `defaultCommitAdapter` and
answers the group's id, or null when there is no plan, it is locked, or the scene refuses the batch.

`enabled` answers `SelectionRequired` with fewer than two selected nodes that are not page structure, or fewer
than two outermost; `NotApplicable` with no scene or no plan; `Locked` when the plan is locked.

### Edit

- **The operation is `data.boolean`**, one of `BooleanShapeOp`: `'union'`, `'intersect'`, `'subtract'`, or
  `'exclude'`. `booleanOpOf(data)` reads it, answering `'union'` for anything else. Divide, crop, trim, and merge
  make several pieces and are not group operations.
- **The property panel offers it.** `booleanGroupRouting` routes a node with `consumesChildren` as `'boolean'`, and
  `inferredNodeProperties` gives that kind a "Boolean" section: the enum "Operation" over `data.boolean`, a toggle
  of Unite, Intersect, Minus Front, and Exclude, absent meaning union. Writing `data.boolean` any other way changes
  the drawn path too.
- **The operands are edited by entering the group**, as a group is entered
  ([§6.1](01-selecting.md#entering-groups)). The group's own fill and stroke are its paint, not the operands'.
- **The path is `booleanOfChildren`**, recomputed when a child changes; its rules (a group among the children is
  one operand, a hidden child none, one operand painted in the group's colors) are
  [§3.7](../03-the-scene/07-derived-nodes.md#boolean-groups).

`booleanOfPaths(op, paths)` is the same operation over plain paths given back to front: subtract takes the
backmost less the union of the rest, and with fewer than two paths it answers their union. The Pathfinder's four
shape modes run through it too.

### Release

There is no release action of its own: `ungroupAction` dissolves a node that consumes its children as it does a
group ([§6.3](03-arranging.md#group-and-ungroup)). The operands are reparented up to the group's parent, keeping
their order and their place on screen, the group is removed, and they become the selection. Every node deriving
from the group drops it from its `dependsOn`, so the batch removes the group and nothing else.

## The Shape Builder tool

`useShapeBuilderTool(options?)` answers the Shape Builder `Tool` (`id` `shapeBuilder`, capability `path.edit`,
cursor `crosshair`, label "Shape Builder", palette group `'shape'`). With two or more operands, the **faces** their
outlines cut each other into are what it works on: a face is one connected region no outline crosses. It reads the
`booleansAdapter` dep and acts on the `operands` dep.

| `UseShapeBuilderToolOptions` field | Default | Meaning |
|---|---|---|
| `keybinding` | `{ key: 'M', shift: true }` | The tool's key; `null` omits it. |
| `strokes` | `'unfilled'` (`PATHFINDER_STROKES`) | What a stroked path gives the faces. |
| `mode` | `'merge'` | A `ShapeBuilderMode`: what a gesture without Alt does, unite the faces (`'merge'`) or delete them (`'delete'`). Alt does the other. Read on every gesture. |

| Binding id | Gesture | Modifiers | Action |
|---|---|---|---|
| `shapeBuilder.hover` | hover | any | `shapeBuilder.showFace`: outline the face under the pointer. |
| `shapeBuilder.leave` | hover leave | any | `shapeBuilder.leave`: clear it. |
| `shapeBuilder.click` | click | Alt optional | `shapeBuilder.takeFace`: take the face clicked. |
| `shapeBuilder.drag` | drag, `yields: true` | Alt optional | `shapeBuilder`: take every face the drag passes through. |
| `shapeBuilder.marquee` | drag | Shift optional | `areaSelect` |

- **With fewer than two operands a drag marquee-selects.** `shapeBuilder` and `shapeBuilder.takeFace` answer
  `SelectionRequired`, and a drag that finds no faces hands itself to the next binding.
- **Alt is read live**, so it can be pressed or let go mid-drag. The faces show through a path overlay
  (`'shape-builder-faces'`) in the role `'remove'` when the gesture would delete, else `'chrome'` on hover and
  `'picked'` during a drag; the drag's track shows as a polyline.
- **A drag samples its track every 2 screen pixels**, so a face narrower than that can be stepped over.
- **Each gesture is one undo step labeled "Shape Builder"**, and the faces are recomputed only when the operands,
  their stacking, their paths, their paint, or the options change.
- **A mode's own operands follow the edit.** When `operands` is not the selection, operands the edit removed give
  way to what it made.

### `planShapeBuilder`

`planShapeBuilder(adapter, opts?, ids?)` answers a `ShapeBuilderPlan` over the operands among `ids` (default the
selection), or a `noop` or `failed` result as `resolveBooleanOperands` does, or `empty-result` when there are no
faces. It reads the adapter and changes nothing.

| `ShapeBuilderPlan` member | Meaning |
|---|---|
| `kind` | `'faces'`. |
| `faces` | `ShapeBuilderFace[]` (`path`, `sourceId`, `paint?`), back to front by the sources they cover, faces of one source first. `sourceId` is the topmost source covering the face. |
| `faceAt(x, y)` | The index of the face holding the world point, or -1. |
| `commit(picked, mode)` | Replaces the operands with their faces. In `'merge'` the picked faces are united into one path standing in for the source of the first picked; in `'delete'` they are left out. Every other face becomes a path of its own. Indices naming no face are dropped; an empty pick commits nothing (`empty-result`). Answers a `BooleanOpResult`. |

`facesAlong(plan, run, step)` answers the faces a run of world points passes through, each once, in the order the
run enters them, sampling every `step` world units along each segment. A `step` that is not a positive finite
number throws a `RangeError`.

## The geometry underneath

Every operation above comes down to `@weasel-js/geom/booleans` ([§2.1](../02-foundations/01-geometry.md#booleans-geombooleans)
has the whole table):

| Function | Used by |
|---|---|
| `pathUnion(...paths)`, `pathIntersect(...paths)`, `pathExclude(...paths)`, `pathSubtract(a, b)` | `booleanOfPaths`, so union, intersect, subtract, and exclude, live or not. `pathSubtract` takes two paths. |
| `pathDividePieces(...paths)` | Divide. |
| `pathCropPieces(...paths)` | Crop. Fewer than two paths answer `[]`. |
| `pathTrim(...paths)` | Trim. |
| `pathMerge(paths, keyOf)` | Merge. Pieces come ordered by their topmost source. |
| `pathFacePieces(...paths)` | The Shape Builder's faces: `pathDividePieces` with each region split into its connected parts. |

A `BooleanPiece` is `{ path, sources }`: `sources` are the indices of the inputs in it, ascending, so the last is
the topmost of inputs given back to front.

- **Curves are kept.** Where an input has a curve, each curve in a result is a piece of an input curve, cut by de
  Casteljau subdivision. Inputs of straight lines only, inputs of more than 4096 segments together, and the
  tangencies the curve path declines are flattened and clipped by `polygon-clipping` instead, and that result has
  only `M`, `L`, and `Z`. Corners of an input the result still draws whole stay corners.
- **The flattening tolerance** is a ten-thousandth of the inputs' extent, and at most `DEFAULT_FLATTEN_TOLERANCE`
  (0.5). A contour too small to keep its shape at that is flattened finer. Coordinates are measured from the first
  input's origin, so a small shape far from 0 keeps its detail.
- **Outlines are one where rounding alone could part them.** Two outlines join where they lie within what storing
  their coordinates as float32, measured from each path's origin, can have moved them. Any wider gap stays open, and
  no contour is dropped for being small beside the others.
- **A clipper throw is retried snapped.** When `polygon-clipping` throws on two vertices a rounding error apart,
  the operation reruns with coordinates snapped to grids 2^-40, 2^-30, and 2^-24 of the inputs' size, skipping a
  grid coarser than 2^-10 of their extent; past those it throws.
- **Each input fills by its own `fillRule`**; an open contour is closed by a straight edge where a fill would close
  it and left out where not. Every result's `fillRule` is `'nonzero'`.
- **Divide and the faces are traced on a fine flattening.** `pathFaceArrangement(paths, { flattenTolerance })`
  defaults to a hundred-thousandth of the inputs' extent, finer for a small contour, and throws a `RangeError` for
  anything but a positive finite number, or one so fine a segment would need more than 1024 chords. Curves within
  that tolerance of each other may part into slivers.

## Read from

`packages/editing/src/actions/pathfinder/` (`action.tsx`, `booleanGroupAction.ts`, `keymap.ts`);
`packages/editing/src/booleans/` (`index.ts`, `booleans.ts`, `useBooleans.ts`, `useBooleansAdapter.ts`,
`operands.ts`, `pieces.ts`, `placement.ts`, `commit.ts`, `custom.ts`); `packages/editing/src/deps/booleans.ts`,
`sceneLeaves.ts`, and the booleans lines of `presetDeps.tsx`; `packages/editing/src/presets/pathfinder.ts`,
`booleans.ts`, and `composites.ts`; `packages/editing/src/presets.ts`, `groups.ts`, `actionGroups.ts`, `index.ts`,
and `package.json`; `packages/editing/src/actions/edit/group.ts` (ungroup's `dissolves`);
`packages/routing/src/interactions/actions/holdPreview.ts`; `packages/geom/src/booleans/` (`index.ts`, `ops.ts`,
`adapter.ts`, `clipper.ts`, `curveBoolean.ts`, `curveFaces.ts` for its limits, `arrangement.ts` for
`requireTolerance`) and `packages/geom/package.json`; `packages/core/src/core/scene/derived/booleanGroup.ts` and
`booleanOfChildren.ts`; `packages/core/src/core/geometry/booleanOfPaths.ts`; the boolean lines of
`packages/core/src/core/scene/nodeTypes.ts`, `canvas/shapeTrait/NodeShape.ts`, `canvas/SceneCanvas/props.ts`,
`canvas/SceneCanvas/defaultNodeRouting.ts`, and `canvas/SceneCanvas/defaultNodeProperties.ts`;
`packages/core/src/interactions/actions/defaults/requiresOperands.ts` and `notices.ts`; `packages/core/src/core/applyOps.ts`;
`packages/path-tools/src/shapeBuilder/` (`index.ts`, `shapeBuilder.ts`, `shapeBuilderActions.ts`,
`useShapeBuilderTool.ts`); `packages/path-tools/src/shared/handBackOperands.ts`; `packages/path-tools/src/toolSets.ts`,
`featurePresets.ts`, `index.ts`, and `package.json` (2026-12-13).

Not yet covered here, and still to be read from the source: `groupingSite`, `followerMoves`, and how a boolean group
picks and hit-tests; `strokeRegion`, which outlines a counted stroke; `sceneNodeOutline` and `NodeOutline`;
`pieceData` and `storePiece`, which decide what a result keeps of its source; the `previewPaths` dep; and how the
SVG writer and reader carry a boolean group (`data-weasel-boolean`).
