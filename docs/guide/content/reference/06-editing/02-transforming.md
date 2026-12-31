---
packages: [editing, core, quantity]
---

# 6.2 Transforming

**Transforming** is how input changes where the selected nodes sit and how big and how turned they are. A drag on
a body moves the selection, an Alt-drag clones it, a drag on a resize handle resizes it, and a drag on the rotation
handle turns it; arrow keys nudge it, Shift+H and Shift+V flip it, and Mod+D repeats the last transform. Move,
clone, resize, and rotate are ongoing actions bound to a drag; nudge, flip, and transform again are immediate
actions bound to keys.

`@weasel-js/editing`'s root carries the actions (`moveAction`, `cloneAction`, `resizeAction`,
`createResizeAction`, `rotateAction`, `nudgeUpAction`, `nudgeDownAction`, `nudgeLeftAction`, `nudgeRightAction`,
`flipAction`, `duplicateAction`, `transformAgainAction`), the ambient bindings that run them
(`selectionMoveBindings`, `selectionResizeBindings`, `selectionRotateBindings`, `selectionTransformBindings`, and a
`create…Contribution` and an id for each), the resize policy (`useResizePolicyDepSource`, `resizePolicyOptions`),
the built-in behaviors (`clampMove`, `snapBackOrDelete`, `snapToContainer`, `swapOnDrop`, `clampMinSize`), and the
command helpers `duplicateSelection`, `transformSelection`, and `selectionTransformAnswer`.
`@weasel-js/editing/presets` carries the presets that install them. `@weasel-js/editing/engine` carries the subset
a host of another dimension needs: `moveAction`, `createSelectionMoveContribution`, and `ENGINE_STANDARD_ACTIONS`,
which registers move, clone, transform again, the four nudges, and duplicate, and neither resize, rotate, nor
flip. React is a required peer of editing (`>=18`); `useResizePolicyDepSource` and the `resize` preset's component need it, and the actions do not call it. The option and param
types (`MoveOptions`, `ResizeOptions`, `RotateOptions`, `MoveParams`, `RotateParams`, `NudgeParams`,
`ReparentOnDrop`, `SwapOnDrop`, `RunLifecycleOptions`), the memory transform again reads (`RepeatableTransform`,
`recordTransform`, `forgetTransform`, `lastTransform`), `moveNodesOps`, `TransformFollower`, and
`useTransformFollower` are core's.

The start, frame, and commit lifecycle these drags run on is [§5.7](../05-input/07-ongoing-actions.md); the
behaviors a binding folds into them, [§5.8](../05-input/08-behaviors.md); snapping during them,
[§5.18](../05-input/18-snapping.md); the handles themselves, [§5.15](../05-input/15-affordances-and-chrome.md);
modifier keys, [§5.9](../05-input/09-keys.md). Poses, frames, and singular frames are
[§3.5](../03-the-scene/05-poses-and-frames.md); ops, batches, and quantizing,
[§3.12](../03-the-scene/12-changing-a-scene.md); preview overrides, [§3.15](../03-the-scene/15-overrides.md).
Layout drops are [§3.9](../03-the-scene/09-layout.md#drops), page drops and the pasteboard
[§3.10](../03-the-scene/10-pages.md#followers-and-the-pasteboard), and locked nodes
[§3.2](../03-the-scene/02-nodes.md#flags). Selecting is [§6.1](01-selecting.md); align, distribute, and reorder are
[§6.3](03-arranging.md); duplicate and delete as commands,
[§6.5](05-clipboard-duplicate-and-delete.md); the last-operation panel,
[§6.16](16-the-last-operation.md).

## Presets and bindings

| Preset | From | Includes | Installs |
|---|---|---|---|
| `move` | `presets/transform.ts` | `selection` | `moveAction`, `cloneAction`, and the ambient entry `selection.move` |
| `resize` | `presets/transform.ts` | `selectionChrome` | `resizeAction`, the component `ResizePolicyDeps`, the entry `selection.resize`, and `PRESET_CHROME.resize`. Refines `move`. |
| `rotate` | `presets/transform.ts` | `selectionChrome` | `rotateAction`, the entry `selection.rotate`, and `PRESET_CHROME.rotate`. Refines `move`. |
| `transform` | `presets/composites.ts` | `resize`, `rotate` | |
| `outline` | `presets/transform.ts` | `selectionChrome` | `PRESET_CHROME.outline` only |
| `nudge` | `presets/edit.ts` | `selection` | the four nudge actions |
| `flip` | `presets/arrange.ts` | `selection` | `flipAction` |
| `duplicate` | `presets/edit.ts` | `selection` | `duplicateAction` and `transformAgainAction` |

`resize` and `rotate` refine `move` because their handles sit over the selected body, where `move`'s binding
matches a drag too ([§5.14](../05-input/14-presets.md)). The ambient entries are always live, so the drags run
under any tool that leaves the gesture unclaimed.

| Binding id | Gesture | Target | Modifiers | Action |
|---|---|---|---|---|
| `selection.move.clone` | `drag` | `'selected-body'` | Alt required; Ctrl and Shift optional | `clone` |
| `selection.move.cloneUnselected` | `drag` | `'unselected-body'` | the same | `clone` |
| `selection.move.body` | `drag` | a selected body, not a path-edit part (`isPathEditPart`) | Ctrl and Shift optional (`SNAP_ROLE_MODS`) | `move` |
| `selection.move.unselectedBody` | `drag` | `'unselected-body'` | the same | `move` |
| `selection.resize.handle` | `drag` | `isResizeHandle` (`handle:*`) | the same | `resize` |
| `selection.rotate.handle` | `drag` | `isRotateHandle` (`rotate-handle`) | the same | `rotate` |
| `nudge.<dir>.small` | `key`, an arrow | | none | `nudge.<dir>`, `magnitude: 'small'` |
| `nudge.<dir>.big` | `key`, an arrow | | Shift | `nudge.<dir>`, `magnitude: 'big'` |
| `flip.x`, `flip.y` | `key`, H or V | | Shift | `flip`, `axis: 'x'` or `'y'` |
| `transformAgain.key` | `key`, D | | Mod | `transformAgain` |
| `duplicate.key` | `key`, D | | Mod and Shift | `duplicate` |

- **The key bindings are the actions' `defaultBinding`s**, each with `phase: BETWEEN_GESTURES`: an arrow mid-drag
  would land a nudge the drag's preview hides.
- **`moveAction` also declares a `defaultBinding`**, `move.drag`: a drag on `'selected-body'`. `clone`, `resize`,
  and `rotate` declare none, because a bare drag binding would claim every drag no tool took.
- **`SNAP_ROLE_MODS`** lets the snap roles' keys be held from the press: Ctrl suspends snapping and Shift
  constrains ([§5.18](../05-input/18-snapping.md#modifier-roles)).
- **Options reach the bindings from `<SceneCanvas selectTool>`** (`SceneCanvasSelectTool`): `move` and `rotate`
  become the `move` and `rotate` entries' binding options, and `resize` the `resizePolicy` dep. `rotate: false`
  hides the rotation handle and binds it to nothing; the action stays.
- **`createSelectionTransformContribution`** (`SELECTION_TRANSFORM_ID`, `'selection.transform'`) carries the
  resize and rotate bindings in one entry, for a canvas assembling its own ambient list.

## What the drags share

Move, resize, and rotate read the same lifecycle (`RunLifecycleOptions`): move and rotate from their binding's
params, resize from the `resizePolicy` dep.

| Field | Default | Meaning |
|---|---|---|
| `label` | the first op's label, else `'Move'`, `'Resize'`, or `'Rotate'` | History label for the committed batch. |
| `transient` | true when any behavior sets `defaultTransient` | Commit through `scene.untracked`: no undo entry, and the `applyOps` hook is bypassed. |
| `onRunStart(ids)` | none | Fired once the gesture starts changing poses. A move fires it on its first move, a resize or rotate at the press. |
| `onRunEnd(committed)` | none | Fired once per `onRunStart`: `true` when the document changed. |

- **Nothing reaches the document until release.** Each frame's poses are held in the scene's overrides, so a
  node deriving its geometry from a dragged one follows the drag. Release commits one batch, so one undo entry;
  cancel drops the overrides.
- **A release runs a last frame** at the release point, the pointer still or not, so the commit lands where the
  pointer let go and answers to the scene and constraints as they are then. A release with no point of its own runs it
  at the last move; a frame just refused is not tried again at the same point.
- **A nonfinite frame is refused** (`finiteFrame`): the last finite one stands.
- **`enabled` is always true.** The dispatcher treats any other answer as "try the next match", so a disabled
  drag would lose to a lower-ranked binding such as a shape tool's insert.
- **The batch is finished by the `transformFollowers` dep.** Each `TransformFollower` (`begin?`, `preview`,
  `finish`) adds the ops of other nodes that change with a whole-node transform, or answers `null` to refuse it.
  Move, resize, rotate, nudge, flip, and transform again all run them; `useTransformFollower(() => follower)` adds
  one for a component's life.
- **A node locked during the drag refuses the commit.** When the finished batch would write one, a held child, a
  follower's node, or a sibling a layout moves included, the release changes nothing and `onRunEnd` hears `false`.
- **Data-held geometry follows the pose.** With the `geometryProjection` dep, each written node gets a
  `geometryData` op mapping its data by the affine its pose underwent.
- **A node in a singular frame**, where no stored pose expresses the result, is left as it is
  ([§3.5](../03-the-scene/05-poses-and-frames.md#singular-frames)).
- **The scene's quantize rule** puts every preview on the output grid as it will be stored
  ([§3.12](../03-the-scene/12-changing-a-scene.md#quantizing)).
- **Each records itself for transform again** when what landed was its own transform ([below](#transform-again)).

## Move

| Field | Value |
|---|---|
| `id`, label | `move`, `Move` |
| `eligible` | capability `selection.transform` |
| `activeCursor` | `'move'`; no hover cursor |
| `modifierRoles` | `SNAP_ROLES` |
| Handle | `kind: 'move'`, `autoPan: true`, previews, `previewOpaqueIds`, overlays, a cursor from the behaviors |

### Options and params

`MoveOptions<TPose>` (`selectTool.move`) becomes the move bindings' options: `behaviors` their `opts.behaviors`,
`dragThresholdPx` their threshold, and the rest their `opts.params`.

| `MoveOptions` field | Default | Meaning |
|---|---|---|
| `behaviors` | none | `MoveBehavior`s ([§5.8](../05-input/08-behaviors.md#move)). Each one's `clone` part runs on the clone bindings. |
| `dragThresholdPx` | the `gestures.dragPx` kit setting | CSS pixels before the drag moves anything, on the move and clone bindings. A smaller value than the kit setting has no effect. |
| `label`, `transient`, `onRunStart`, `onRunEnd` | as above | |
| `expandIds` | the selection | `(ids) => ids`: the ids the drag moves, called once at the press. What it returns is what behaviors see as `draggedIds`. `[]` declines the drag. |

`MoveParams` adds three params a binding can carry that `MoveOptions` does not. Each is read on every frame and at
release, so a thunked param can change mid-drag.

| `MoveParams` field | Default | Meaning |
|---|---|---|
| `reparentOnDrop` | `'off'` | `ReparentOnDrop`. `'top'` lands the moved nodes at the top of the container under the release; `'above'` lands them just above the sibling hit, or at the top when the hit is itself a container or shares no parent with the moved node. Needs the `nodeAtPoint` dep. `SelectionMoveOptions.reparentOnDrop` sets it. |
| `layoutDropTarget` | `'innermost'` | `LayoutDropTargetMode`: which layout container takes the drop when several contain the point, for the preview and the commit alike ([§3.9](../03-the-scene/09-layout.md#which-container-takes-it)). |
| `swapOnDrop` | `'off'` | `SwapOnDrop`. `'dwell'` runs `swapOnDrop()` with its defaults: one dragged node held still over a node it may trade places with (`swappable`) arms a swap, and a release while armed trades them. |

### The press

1. **An unselected body is selected first**, as a plain click would (`selectPressedBody`), so a drag moves the
   node pressed under any tool. A press on an affordance selects nothing. If the move then declines, the
   selection is put back.
2. **The move declines** (an empty handle, so the drag goes to the next candidate) with no `operands` or `scene`
   dep, on a path-edit part (an anchor, segment, or poise grip, `isPathEditPart`), or when nothing is left to move.
3. **What moves.** The selection through `expandIds`, then `moveSources`: a node whose pose derives from an id
   list cannot be written, so the nodes it derives from stand in for it. Every descendant is previewed with its
   root. A node stored in a moving frame rides it and is not translated itself.
4. **A node still gliding** from an earlier layout reflow is caught where it is shown, and the drag starts there.

### A frame

The pointer's delta goes through the snap session first (`snap.at`, `constrain: 'axis'`, the press as the
reference point; [§5.18](../05-input/18-snapping.md)), then through each behavior's `onMove` in order, each seeing
the `GroupTransform` the one before left. With no `snap` dep the delta is the pointer's, and Shift constrains
nothing. The delta is world, and each node takes it in the frame it is stored in, so a node under a turned group
moves the way the pointer did on screen. A node on a layer drawn in another plane takes the delta as that plane
measures it.

### The release

The behaviors decide the commit in order, and the first whose `onEnd` answers other than `undefined` owns it:
`Op[]` commits those ops, `null` aborts. The action appends its own after the binding's:

| Order | Behavior | Runs when | Does |
|---|---|---|---|
| 1 | the binding's `behaviors` | always | whatever they answer |
| 2 | swap | `swapOnDrop` is `'dwell'` | trades the armed pair |
| 3 | layout drop | the `layout` dep is present | the container's `commitDrop`, or, outside every container, what the source layouts' `releaseDrop` and the exits decide, with the rest of the drag landing as rows 4 and 5 put it |
| 4 | page drop | the scene is paged | keeps content on pages: a page's child released on another page moves into it; off every page it goes to the top of the tree with the pasteboard on, or stays in its page, shifted so part of it is on it, with the pasteboard off. The other dragged roots land as row 5 puts them |
| 5 | reparent-on-drop | `reparentOnDrop` is not `'off'` | reparents the dragged roots under the node released over, less those the page rule keeps on another page than the pointer's |

With no answer, the default commit translates every root and uncarried descendant by the final delta, one
transform op each; a zero delta commits nothing. Whatever commits is followed by:

- **Riders.** What is under a node the batch writes keeps its place on it as the drag showed it, seen through each
  node's own layer's plane, in whatever frame and on whatever layer it ends up (`riderOps`). One stored in a frame
  that moves rides that frame and is written only where that would leave it elsewhere, as when it was caught gliding.
  When no stored pose would show a rider in place, under a container scaled to nothing, the drop changes nothing.
- **Geometry data** for every node the batch moves and writes no geometry for. A batch that writes a node's data and
  leaves its geometry as it was keeps that edit, and the geometry follows the pose.
- **Followers.** A reparent that moves nodes onto another page moves the nodes that follow them
  (`followerMoves`, [§3.7](../03-the-scene/07-derived-nodes.md#followers)), or refuses whole when one cannot
  keep its place. Then the `transformFollowers` dep finishes the batch.

Rules that bite:

- **A press that never moved cancels its behaviors** rather than asking them to commit.
- **A connector stays in its parent.** A dragged mark that derives its path and not its pose (`derivePath` with no
  `derivePose`) has no place of its own to land, so a drop leaves it where it is in the tree, takes in the rest of
  the drag, and asks `canDropInto` about the rest alone. When the drop moves what it follows to another page, it
  moves there too, at the place it has, selected or not.
- **A refusing container is drawn.** Over a container or page whose `canDropInto` refuses with a reason, the move
  draws its outline (role `'refused'`) and the reason at the pointer, and a release there moves nothing. A page, and
  a container on one, is asked only about the roots that would land in it.
- **A drop that changes nothing commits nothing**, and a container that refuses what it was sent leaves the
  scene as it was.
- **Transform again repeats only a translate.** A swap, a delete, or a slot or page placement moved nothing by the
  delta, so it clears what transform again would repeat.

## Clone

An Alt-drag clones: each selected root is copied, with its subtree, to where the drag leaves it, and the copies
become the selection, as one undo entry labeled `'Clone'`.

| Field | Value |
|---|---|
| `id`, label | `clone`, `Clone` |
| `eligible` | capabilities `scene.edit` and `node.select` |
| `cursor`, `activeCursor` | `'copy'` |
| Handle | `kind: 'clone'`, `autoPan: true`, `previewHidesSource: false` |

- **The action reads no modifier.** The binding carries the Alt requirement; the hover cursor shows only while
  Alt is held because of it.
- **The press selects an unselected body** as a move's does, and declines with no selection.
- **The source stays visible**, and stays a snap target: the copy can line up with what it was copied from.
- **A press that never moves makes no copy**, and cancels its behaviors. A drag that moved and came back to a
  zero delta still asks its behaviors for the commit, so a container can take a copy at its source's position;
  with no behavior placing one, it makes no copy.
- **Behaviors are `CloneBehavior`s**, the `clone` parts of the move options' behaviors. One that claims the
  commit uses `end.copyOps({ parentId, poses })` to drop the copies into a container
  ([§5.8](../05-input/08-behaviors.md#clone)). The clone's commit is never transient.
- **A copy that would land in a singular frame** refuses the whole clone, as does a locked layer or parent where the
  copies would go.
- **Geometry in `data` moves with the pose** through the `geometryProjection` dep, in the preview and the copy.
- **Transform again repeats it as a duplicate** at the copies' offset, when every copy moved by one offset.

## Resize

`resizeAction` is `createResizeAction()`. `createResizeAction({ commit? })` builds the same action with
`ResizeActionOptions.commit(poses, deps)` run in place of the scene commit, handed each resized node's pose at
release, for a host that keeps geometry as data. With it the scene is left as it was, no undo entry is made, the
constraints' `onEnd` runs with `answered: true` and its answer is ignored, and transform again forgets.

| Field | Value |
|---|---|
| `id`, label | `resize`, `Resize` |
| `eligible` | capability `selection.transform` |
| `modifierRoles` | `SNAP_ROLES` |
| Handle | `kind: 'resize'`, `autoPan: true`, previews |

### The resize policy

Resize takes its options through the `resizePolicy` dep (`ResizePolicy`), not its binding.
`useResizePolicyDepSource(options)` publishes it; `resizePolicyOptions(o)` turns `selectTool.resize`
(`ResizeOptions`) into those options, and the `resize` preset's `ResizePolicyDeps` does that when
`selectTool.resize` is given, then adds the presets' `resizeBehaviors` to the constraints. A source a child of the
canvas publishes covers both. With no dep there are no constraints and no expansion.

| `ResizeOptions` field | Policy field | Default | Meaning |
|---|---|---|---|
| `behaviors` | `constraints` | none | `BoundsConstraint`s, read and written as `{ x, y, width, height }`; typed `never` for a non-rect pose. |
| `resizeLabel` | `label` | `'Resize'` | History label. |
| `transient`, `onRunStart`, `onRunEnd` | the same | as above | |
| `expandIds` | `expandIds` | `ids => ids` | Called once at the press. A lone id expanded to a different set is a group resize: the leaves are resized inside their union box. `[]` declines. |
| `resizable` | | every node | `(id) => boolean`. Read by `<SceneCanvas>`: the handles hide while any selected node answers false. |
| `edgeHandles` | | `true` | A handle at each edge's midpoint as well as each corner. Read by `<SceneCanvas>`; a side too short on screen for one (`EDGE_HANDLE_MIN_RADII` handle radii) shows none. |

### The box

The pressed handle's `affordance.anchor` (`ResizeAnchor`, `{ x, y }` each `'min'`, `'max'`, or `'free'`) says
which edges stay put; a press without one declines.

| | A lone target | A shared box |
|---|---|---|
| When | one selected node that the policy does not expand | several selected nodes, a group the policy expands, or a group whose pose derives from its children |
| The box | the node's own bounds, in its own frame | the axis-aligned union of what the members draw |
| The drag | taken into the node's frame first; the corner opposite the handle is pinned in world | moves the box's edges in world |
| Each written node | remapped to the new box | remapped inside the new box; a turned member keeps its own frame (`remapRotatedLeaf`) |

- **Shift holds the aspect** (the `snap.constrain` role). A corner's pointer is put on the box's diagonal; an
  edge scales the free axis to match, centered.
- **The stroke does not scale.** The handles sit on the box grown by its ink extents, the constraints see that
  box, and the dragged ink edge, not the pose edge, lands at the pointer.
- **The snap session** snaps the dragged corner or edge (`gesture: 'resize'`, `constrain: 'aspect'`), with the
  selection and what is written excluded as targets. With no `snap` dep, a bare session still holds the handle
  to its axis and Shift to the aspect.
- **Order in a frame:** with Shift, a corner's pointer is put on the diagonal; then the snap, an edge's aspect,
  the constraints in order, the minimum, and the output grid, which holds the anchored side.
- **A box collapsed flat reopens.** A lone target with zero extent on an axis is posed afresh at the new box,
  keeping its rotation, so a handle can open it again.
- **A written frame's contents stay where they draw.** A node stored in a resized frame and not written itself is
  re-expressed in the frame's new pose.
- **A locked node stops it.** A resize that would rewrite a locked node, written or held, does not start.

### Minimum sizes

A node's `data.minSize` (`MinSize`, `{ width, height }` in world units, read by `minSizeOf`; a side that is not a
positive number holds nothing) is a floor under every constraint: it applies after them. A lone target is held by its own. A shared box
is held at the size where the first member reaches its own minimum. A member turned by θ has its own width scaled by
`hypot(sx cos θ, sy sin θ)` and its height by `hypot(sx sin θ, sy cos θ)` when the box scales by `(sx, sy)`, so it holds
the box by that exact condition: an edge drag stops at its one limit, a free corner where the line from the starting
box toward the asked one first breaks it. Rounding to the output grid can take a size under the
minimum, so the box is asked again past the shortfall. `clampMinSize({ minWidth, minHeight })` is the same rule
as a constraint for the whole box ([§5.8](../05-input/08-behaviors.md#clampminsize)).

## Rotate

| Field | Value |
|---|---|
| `id`, label | `rotate`, `Rotate` |
| `eligible` | capability `selection.transform` |
| `modifierRoles` | `SNAP_ROLES` |
| Handle | `kind: 'rotate'`; its cursor is the rotate glyph turned from the pivot toward the pointer |

| `RotateOptions` field | Default | Meaning |
|---|---|---|
| `behaviors` | none | `RotateBehavior`s; typed `never` for a pose without a numeric `rotation`. `onMove` sees the first rotated node's turned pose after the snap; a pose or rotation it returns sets the rotation for the whole selection. |
| `rotateLabel` | `'Rotate'` | History label; the binding's `label` param. |
| `transient`, `onRunStart`, `onRunEnd` | as above | |
| `pivot` | `'union'` | `'union'`: every node orbits the center of what the selection draws while it turns. `'each'`: every node turns about its own center. No effect on one node. |

- **What turns.** The selection less page structure, through `shapeSources`: a group whose pose derives from its
  children turns by turning them. A pose whose descriptor has no `withRotation`, or answers `supportsRotation`
  false, is left out; with none left the rotate declines. A locked one stops it.
- **The pointer orbits** the center of the selection's drawn box, or a derived node's own box, which then turns
  as one item about it. The swept angle is unwrapped across the ±π seam, so a drag past half a turn never jumps.
- **Under `'each'`**, a member a selected group stands in for orbits that group's box center, and a shape whose
  ink reaches past its box unevenly turns about the box it is drawn with.
- **Snapping** takes the first rotated node's angle (`snap.angle`): quarter turns and other nodes' angles, and
  `SNAP_ANGLE_STEP` (15 degrees) while Shift is held. With no `snap` dep a bare session still steps on Shift. The
  rest of the selection turns by the same amount.
- **A zero turn commits nothing.**

## Nudge

`nudgeUpAction`, `nudgeDownAction`, `nudgeLeftAction`, and `nudgeRightAction` (ids `nudge.up` and so on, labels
`Nudge Up` and so on) are immediate. `NudgeParams` is `{ magnitude: 'small' | 'big' }`.

| | Small | Big |
|---|---|---|
| Key | the arrow | Shift and the arrow |
| Step | 1 world unit | `COARSE_STEPS` (10) world units |

- **Screen axes:** Down is positive `dy` (`nudgeDelta`, through `arrowMove`).
- **The move is a drag's**: `moveNodesOps(scene, ids, delta, deps, 'Nudge')` moves each id that is not derived,
  and every descendant no moving frame carries, each in the frame it is stored in. One undo entry labeled
  `'Nudge'`, finished by the transform followers.
- **`enabled`** answers true only while some selected node would move: a step that rounding absorbs is not
  applicable, and one that would rewrite a locked node answers `Locked`.

## Flip

`flipAction` (id `flip`) mirrors the selection as one undo entry labeled `'Flip'`. Its `variants` are `x` ("Flip
Horizontal") and `y` ("Flip Vertical").

| `FlipParams` field | Default | Meaning |
|---|---|---|
| `axis` | `'x'` | `FlipAxis`. `'x'` mirrors left to right, `'y'` top to bottom. |
| `pivot` | `'each'` | `FlipPivot`. `'each'`: each node mirrors in place about its own box. `'union'`: every node mirrors about the selection's drawn union box, so nodes swap sides as well. A `SpatialReference` (`'pointer'`, a world point or rect, or `{ node }`): about the center of what it names; one that resolves to nothing flips nothing. A `{ node }` key stays as it is, and so does any node whose flip would carry it (`movesKey`). |
| `world` | the `pointer` dep | The point a `'pointer'` pivot resolves to. |

- **A rotation is negated**, and a `transform` mirrored, since a mirror reverses the sense of a turn.
- **Data-held geometry** is mirrored about the same pivot, conjugated by the node's frame, so an asymmetric shape
  in a turned group reflects across the right line. For a bare box pose this data op is the only change.
- **A group whose pose derives from its children** flips by flipping them, about the group's own box under
  `'each'`. Under `'union'`, a derived node's own box is the pivot. A node selected with a group or derived node that
  moves it is part of that item, whichever was selected first (`independentItems`).
- **A mirror image past the double range** cancels the flip.
- **`enabled`** answers not applicable when nothing would change, and `Locked` when the finished batch would
  rewrite a locked node.
- **Flip records nothing** for transform again, and leaves what it holds.

## Duplicate and transform again

`duplicateAction` (Mod+Shift+D) copies the selection by `DUPLICATE_OFFSET` (12) world units on each axis, its
`dx` and `dy` params, selects the copies, and records the copy as a duplicate. Its command form is §6.5's.

### Transform again

`transformAgainAction` (id `transformAgain`, label `Transform Again`, Mod+D) repeats the last transform on the
current selection as one undo entry labeled `'Transform Again'`, finished by the transform followers. With nothing
recorded it duplicates by `DUPLICATE_OFFSET`.

What it repeats is kept per scene as a `RepeatableTransform`, relative so it applies to whatever is selected next:

| `kind` | Fields | Recorded by | Repeated as |
|---|---|---|---|
| `translate` | `dx`, `dy`, world, `lead?` | a move that translated, a nudge | `moveNodesOps` |
| `rotate` | `angle` (radians), `pivot: 'union' | 'each'` | a rotate that committed its own turn | `rotateSelectionOps`, as the drag turns |
| `scale` | `to`, `anchor`, `aspect?` | a resize that committed its box | `resizeSelectionOps` |
| `duplicate` | `dx`, `dy`, world, `lead?` | duplicate, a clone whose copies moved alike | `duplicateSelection` |

- **`scale.to` is in units of the starting box**: `{ x: 0, y: 0, width: 1, height: 1 }` is no change. A repeat
  applies the policy's expansion, the output grid, and the minimum (both axes together when `aspect` is set), and
  not the constraints or snapping, which shape a pointer.
- **A translate of exactly the copies a duplicate just made folds into it** (`recordTransform`): duplicate, drag
  the copy, and each repeat steps one more copy along by the combined offset. Passing the deps to `recordTransform`
  folds the leads as well, through their `poseDescriptor`.
- **`lead`** is the world pose change of the first node, before and after. A repeat moves its own first node by that
  change, and the rest with it, so in a 3D host it steps by the same world displacement whatever the camera does
  between. A descriptor for which `(dx, dy)` is one translation for every pose ignores it.
- **What forgets** (`forgetTransform`): a move whose commit was a swap, delete, or placement; a resize or rotate
  whose commit was a behavior's ops; a resize that reopens a flat box; a resize through
  `createResizeAction({ commit })`.
- **Page structure is left out** of a repeated move, rotate, or resize.
- **`enabled`** answers not applicable with no selection, when a duplicate's mode would not let Duplicate run,
  or when the batch the followers finish changes nothing; `Locked` when it would rewrite a locked node, or when
  Duplicate would be `Locked`.

`transformSelection(deps, t, label)` applies a `SelectionTransform` (a `RepeatableTransform` other than a
duplicate) to the selection the same way, records it, and returns whether anything changed. An action calling it
requires what transform again requires for that kind: `scene`, `operands`, `applyOps`, `poseDescriptor`, and
`transformFollowers`, with `geometryProjection` for a translate, or `view`, `boundsIncludeStroke`, and
`drawnBoxes` for a rotate or a scale. `selectionTransformAnswer(deps, t, label)` is the matching `enabled` answer.

## Read from

`packages/editing/src/actions/move/` (`action.ts`, `index.ts`, `session.ts`, `frame.ts`, `translate.ts`,
`delta.ts`, `dragSnap.ts`, `refusal.ts`, `selectPressedBody.ts`, `riders.ts`, `capture.ts`,
`commit/index.ts`, and the doc comments of `behaviors/`, `commit/`, and `layout/`);
`packages/editing/src/actions/clone/` (`action.ts`, `behaviors.ts`); `packages/editing/src/actions/resize/`
(`action.ts`, `index.ts`, `session.ts`, `capture.ts`, `frame.ts`, `aspect.ts`, `minimum.ts`, `boxFrame.ts`,
`held.ts`, `commit.ts`, `replay.ts`, `behaviors/index.ts`); `packages/editing/src/actions/rotate/` (`action.ts`,
`session.ts`, `frame.ts`, `commit.ts`, `replay.ts`); `packages/editing/src/actions/edit/nudge.ts` and
`duplicate.ts`; `packages/editing/src/actions/flip/` (`action.ts`, `helpers.ts`);
`packages/editing/src/actions/transformAgain/` (`action.ts`, `transformSelection.ts`);
`packages/editing/src/actions/lockedWrites.ts`; `packages/editing/src/actionParamSchema.ts`;
`packages/editing/src/tools/select/selectionContributions.ts`; `packages/editing/src/presets/transform.ts`,
`selectionChrome.ts`, `composites.ts`, `edit.ts`, and `arrange.ts`; `packages/editing/src/deps/resizePolicy.ts`
and `presetDeps.tsx`; `packages/editing/src/index.ts`, `engine.ts`, `engineStandardActions.ts`, and `presets.ts`;
`packages/core/src/interactions/actions/` (`actionParamSchema.ts`, `runLifecycle.ts`, `moveOptions.ts`,
`resizeOptions.ts`, `rotateOptions.ts`, `transformFinish.ts`, `transform-again/memory.ts`, `moveNodes.ts`,
`selectionSubtree.ts`, `canSwap.ts`, `duplicateOffset.ts`, `defaults/nudgeSteps.ts`, `engineDeps.ts`,
`spatialReference.ts`); `packages/core/src/core/scene/posing/minSize.ts`; `packages/core/src/domains/snap/roles.ts`;
`packages/core/src/canvas/SceneCanvas/SceneCanvas/selectToolProps.ts` and `features.ts`;
`packages/core/src/canvas/deps/transformFollowers.ts`; `packages/quantity/src/spin.ts` (`arrowMove`);
`packages/routing/src/vocabulary.ts` and `interactions/dispatcher/routes/predicates.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: the layout drop pass member by member
(`layout/dropPass.ts`, `exits.ts`, `glide.ts`) and how a drag hands siblings to the reflow transition; the page
drop's landing rule in full (`commit/pageDrop.ts`); how `swappable` and the `canSwap` dep decide a swap; and
`createTransformPreview`, which publishes a transform's previews and the followers' preview poses.
