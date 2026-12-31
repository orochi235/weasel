---
packages: [core, kernel3d, text]
---

# 3.5 Poses and frames

A **pose** is a node's placement: the `pose` field every node carries, typed by the scene's third type
parameter, `TPose`, which is `RectPose` by default. A scene stores each pose relative to the container above
the node and folds it up to world through its **composition**. This page covers the shipped pose shapes, which
reads and writes are local and which are world, `scene.composition` and the `PoseComposition` contract, which
containers are frames and which are envelopes, and the `rotation` and `transform` a box pose carries.

| Names | Import from |
|---|---|
| `pose`, `setPose`, `composition` | Members of a node and of a `Scene` |
| `RectPose`, `RotatedPose`, `PoseComposition`, `PoseClosure`, `PoseAdapter`, `ScrollOffset`, `RIGID_POSE_COMPOSITION`, `RECT_POSE_COMPOSITION`, `IDENTITY_POSE_COMPOSITION`, `composesFrames`, `composeRigidPose`, `decomposeRigidPose`, `scrollRigidPose`, `composeRectPose`, `decomposeRectPose`, `scrollRectPose`, `translateRectPose` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `composeWorldPose`, `composeChildFrame`, `childFrameAt`, `rebaseLocalPose`, `frameAtOrAbove`, `frameInverts`, `worldPoseLookup`, `scenePoseAdapter`, `sceneViewPoseAdapter`, `poseFrame`, `scenePoseFrame`, `sceneBoxFrames`, `worldPoseOf`, `worldPoses`, `PoseFrame`, `PoseReading` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `definesFrame`, `isEnvelope`, `heldInFrame`, `carriedDescendants`, `sceneCarrySource`, `localizeWorldPoses`, `worldPosesOf`, `localizeInScene` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `PoseLinear`, `poseFrameOf`, `poseLinearOf`, `poseFrameInverseOf`, `boxFrameOf`, `Path` | `@weasel-js/geom` |
| `TextPose` | `@weasel-js/text` |
| `Pose3`, `POSE3_COMPOSITION` | `@weasel-js/kernel3d` |

None of the types and functions here needs React. The one React piece is the `composition` prop of
`<SceneCanvas>`.

Reading a pose's box and rewriting it under a move or a resize is the pose descriptor's job
([§3.6](06-pose-descriptors.md)). Parents, children, and reparenting are [§3.3](03-the-tree.md). How an
envelope's pose is derived is [§3.7](07-derived-nodes.md); clipping, copies, units, and scroll
are [§3.8](08-what-a-container-does-for-its-children.md); layout is
[§3.9](09-layout.md). Ops are [§3.12](12-changing-a-scene.md), overrides are
[§3.15](15-overrides.md), and the adapter is [§3.18](18-the-adapter.md). Matrices, `FramedRect`, and `Path` as
geometry are [§2.1](../02-foundations/01-geometry.md). The guide teaches poses in
[Chapter 3](../../03-where-things-are.md) and frames in [Chapter 5](../../05-the-scene-tree.md).

## A pose

A scene is generic over its pose and never requires a particular shape. Two objects read a pose's fields on
the kit's behalf: the scene's composition, which folds it through the frames above it
([Composition](#composition)), and the pose descriptor, which answers its box
([§3.6](06-pose-descriptors.md)).

- **The scene keeps a pose by reference.** A pose handed to `add` or `setPose` is the scene's from then on,
  and it changes only by being replaced through another edit. A development build freezes its plain objects
  and arrays, so a write into one throws. Typed arrays and class instances are not frozen, which covers the
  `commands` and `coords` of a polygon `Path`, and they are held to the same rule unchecked
  ([§3.1](01-a-scene.md#scenetdata-tlayer-tpose)).
- **`scene.setPose(id, pose)` is one undo step.** It throws `SceneMembershipError` for an id the scene does
  not hold, and throws on a locked node. A pose equal by value to the one the node holds records nothing.
- **`setPose` on a node with a `derivePose` still writes the stored pose.** Nothing reads it while the
  derivation answers ([§3.7](07-derived-nodes.md)).

### Shipped shapes

| Shape | Fields | From | What it is |
|---|---|---|---|
| `RectPose` | `x`, `y`, `width`, `height`, and optional `rotation` and `transform` | `@weasel-js/core` | An axis-aligned box, with the turn and the skew or stretch it is drawn in. The default `TPose`. |
| `RotatedPose` | geom's `FramedRect` with `rotation` required | `@weasel-js/core` | The same box where a caller needs the angle present. |
| `Path` | `{ kind: 'rect', x, y, width, height }`, or `{ kind: 'polygon', commands, coords, fillRule, … }` | `@weasel-js/geom` | The node's outline as its pose ([§2.1](../02-foundations/01-geometry.md#paths)). It has no `rotation` and no `transform`. |
| `TextPose` | `x`, `y`, `width`, `height`, `text`, and optional `runs`, `style`, `fill`, `stroke`, `verticalAlign`, `fit` | `@weasel-js/text` | A text node's box with the text and its style ([§7.2](../07-text/02-layout-and-paint.md)). |
| `Pose3` | `position: Vec3`, `rotation: Quat`, `scale: Vec3` | `@weasel-js/kernel3d` | A 3D node's placement ([§10.1](../10-other-spaces/01-3d.md)). |

- **geom's `FramedRect` has `RectPose`'s fields.** It is the type the descriptor answers a box in.
- **Which shapes the default composition folds.** `RIGID_POSE_COMPOSITION` reads `x`, `y`, `width`, `height`,
  `rotation`, and `transform`, and carries every other field of the child through, so `RectPose`,
  `RotatedPose`, and `TextPose` nest under it. A pose that is not a rect does not: see
  [`scene.composition`](#scenecomposition).

## Local and world

A stored pose is **local**: it is expressed in the frame of the nearest container above the node that defines
one ([Frames and envelopes](#frames-and-envelopes)), and in world for a node with no such container. A
**world** pose is the stored pose folded through every frame above it. Under `IDENTITY_POSE_COMPOSITION` the
two are the same value.

| Read or write | Frame | What it answers or takes |
|---|---|---|
| `scene.get(id).pose` | Local | The stored pose. |
| `scene.setPose(id, pose)`, and `pose` in an `add` spec | Local | The pose to store. |
| `ops.setPose({ id, from, to })` | Local | Both poses ([§3.12](12-changing-a-scene.md)). |
| Adapter `getPose(id)`, `setPose(id, pose)` | Local | Over a scene, `getPose` answers the effective pose ([§3.18](18-the-adapter.md#the-adapter-over-a-scene)). |
| Adapter `getWorldPose(id)` | World | The effective pose with every frame above folded in. Equal to `getPose` when the composition composes nothing. |
| Adapter `worldOfStored(id, stored)` | World | Where `id` would be drawn if it stored `stored`. |
| `worldPoseOf(scene, id, reading?)` | World | The world pose, or `undefined` for a node not in the scene. |
| `worldPoses(scene, reading?)` | World | A lookup `(id) => TPose`, to build once per pass and ask per node. |

- **Read world, write local.** The geometry an action reasons about is world, and every pose it writes back
  is local. An action that reads world and writes world looks right for one gesture and drifts on the next,
  because the stored pose is then read in the container's frame again.
- **An override or a derivation stands in for the stored pose before the fold.** `effectivePose(scene, node)`
  answers the override's pose, else the pose the node derives, else the stored one, all local, and the world
  reads above fold that ([§3.15](15-overrides.md#reading-the-document-under-overrides)).
- **`PoseReading`** is `'shown'` or `'document'`, and `'shown'` is the default. Shown is as the view has it: a
  gesture's in-flight pose, and a scrolled container's content moved by its offset. Document is as the
  document holds it, with no override and no scroll.
- **`scene.move` keeps the stored pose,** so under a composing composition the node jumps by the difference
  between the two frames. `rebaseLocalPose` answers the pose that keeps it in place
  ([§3.3](03-the-tree.md#parent-and-children)).
- **`onPoseWrite` reports each write's `from` and `to` in the node's stored frame**
  ([§3.14](14-the-change-feed.md#onposewritelistener)).

### `PoseFrame`

A `PoseFrame` pairs world reads with local writes over one composition. `scenePoseFrame(scene, changed?)`
builds the one a scene-backed action works in: it reads effective poses, folds them through the frames as
the view scrolls them, and reads a pose from `changed`, a map by id, in place of the scene's where the map
has one. `poseFrame(adapter, pc)` builds one over any `PoseAdapter`.

| Member | Answers |
|---|---|
| `pc` | The `PoseComposition` in force. |
| `world(id)` | `id`'s world pose. |
| `frame(id)` | The node whose frame `id` is stored in, or `null` for the root frame. |
| `parentWorld(id)` | The world pose of that frame, or `null` for the root frame. |
| `childFrame(id, world)` | The frame `id` gives its children when its own pose folds to `world`. |
| `local(id, worldPose)` | `worldPose` in the frame `id` is stored in: what `setPose` stores. `null` in a singular frame. |
| `localUnder(parentId, worldPose)` | `worldPose` under `parentId`'s frame, for a node about to be reparented. `null` as `local` is. |

`sceneBoxFrames(scene)` answers `(id) => Affine | null`: `boxFrameOf` the node's world pose, or `null` for a
node missing from the scene or a pose that is not a box.

### Folding by hand

These fold over a `PoseAdapter<TPose>`, the smallest object that can be folded:

```ts
interface PoseAdapter<TPose> {
  getPose(id: string): TPose;
  getParent(id: string): string | null;
  definesFrame?(id: string): boolean;
  childFrame?(id: string, world: TPose): TPose;
}
```

`definesFrame` absent means every node is a frame. `childFrame` absent means a container hands its children
its own world pose, and a view that scrolls a container answers the scrolled frame there.

| Function | Answers |
|---|---|
| `composeWorldPose(adapter, id, compose)` | `id`'s world pose: its chain of frames folded from the root down. |
| `composeChildFrame(adapter, id, compose)` | The world pose of the frame `id`'s children are expressed in: its own when `id` is a frame, and that of the nearest frame above when it is an envelope. |
| `childFrameAt(adapter, id, world)` | The frame `id` gives its children when its own pose folds to `world`. |
| `rebaseLocalPose(adapter, worldPose, newParentId, compose, decompose)` | The local pose that shows `worldPose` under `newParentId`. `null` in a singular frame. |
| `frameAtOrAbove(adapter, id)` | The nearest node at or above `id` whose pose is a frame, or `null` for the root frame. |
| `frameInverts(adapter, id, composition)` | Whether a pose stored under `id` can keep any world place. `true` for the root frame. |
| `worldPoseLookup(adapter, compose)` | `(id) => TPose | null`, for a render layer. `null` when the adapter throws, as for an id removed between a selection change and the next paint. |
| `scenePoseAdapter(scene)` | A `PoseAdapter` over the scene's document poses. Its `getPose` throws `SceneMembershipError` for an id the scene does not hold. |
| `sceneViewPoseAdapter(scene)` | The same adapter read as the view shows it, each scrolled container's children moved by its offset. |

- **Argument order.** `compose(parent, child)` and `decompose(parent, world)`: the frame comes first.
- **`rebaseLocalPose` takes the parent, not the frame.** It finds the frame at or above `newParentId` itself.
  With `null`, or a parent under no frame, it returns `worldPose` unchanged.
- **The walks are cycle-safe.** A parent cycle ends the walk.
- **`composeChildFrame` on an envelope under no frame** answers the envelope's own pose, which is not a
  frame: its children are in the root frame, and the root frame has no pose. Ask `frameAtOrAbove` first where
  that can happen.

### Lists of specs

| Function | Answers |
|---|---|
| `localizeWorldPoses(specs, composition)` | `specs`, whose every pose is world, with each pose made local to the frame it is stored in. A spec under a singular frame keeps the pose it has. |
| `worldPosesOf(specs, composition)` | A `Map` from id to where each spec draws: the inverse, for a list that is not in a scene yet. |
| `localizeInScene(scene, specs)` | `specs`, whose every pose is world, as they are stored once added to `scene`, whether the frame each lands in is among `specs` or already in the scene. |

Each reads a spec's `id`, `parent`, `pose`, `dependsOn`, and `derivePose`. `localizeWorldPoses` is also how a
save from before poses composed is read ([§3.19](19-saving-and-loading.md)).

## Composition

### `scene.composition`

`scene.composition` is the `PoseComposition` the scene folds with. It is read-only, and it is the
`composition` option the scene was made with ([§3.1](01-a-scene.md#options)).

- **The default is `RIGID_POSE_COMPOSITION`.** `UseSceneOptions` makes the option required when `TPose` does
  not extend `RectPose`.
- **`<SceneCanvas composition>`** is the composition a serialized `scene` prop is loaded with, as
  `loadScene(json, { composition })` takes it. It is read once, with the JSON. A live `Scene` keeps the one it
  was made with.
- **`loadScene` without a composition throws on a nested pose that is not a rect,** naming the node and saying
  to pass the composition. The check is on a node stored in a frame and on that frame's own pose. A pose that
  is not a rect loads at the top of the tree, and under an envelope with no frame above it.
- **`scene.loadState` reads a save under the scene's own composition,** whatever its options carry, and
  refuses the same nested pose on a scene made without one. The scene is left as it was.

### `PoseComposition<TPose>`

```ts
type PoseClosure = 'identity' | 'translation' | 'rigid';

interface PoseComposition<TPose> {
  compose(parent: TPose, child: TPose): TPose;
  decompose(parent: TPose, world: TPose): TPose | null;
  closure: PoseClosure;
  scroll?(frame: TPose, offset: ScrollOffset): TPose;
}
```

| Member | Required | What it answers |
|---|---|---|
| `compose(parent, child)` | Yes | `child`, which is expressed in `parent`'s frame, as the equivalent pose in the frame `parent` is in. |
| `decompose(parent, world)` | Yes | The local pose `child` for which `compose(parent, child)` equals `world`, or `null` when `parent` is a frame with no such inverse. |
| `closure` | Yes | What a container's pose does to its children: nothing (`'identity'`), an offset (`'translation'`), or a whole frame (`'rigid'`). |
| `scroll(frame, offset)` | No | `frame` with its content scrolled by `offset`. Absent, a container's content cannot be scrolled under this composition ([§3.8](08-what-a-container-does-for-its-children.md)). |

- **The engine calls `compose` and `decompose` detached,** so neither may read `this`.
- **`compose` must answer from its two arguments alone.** The scene's adapter memoizes it by the identity of
  the two pose objects, so that an unchanged child under an unchanged frame keeps the same composed object
  from one walk to the next.
- **A singular frame is a valid pose.** A container scaled to nothing along an axis may be stored, and
  `compose` folds its children flat and does not throw. `decompose` answers `null` for it, and for a frame too
  ill-conditioned for the local pose to compose back to `world`.
- **`composesFrames(composition)`** is `false` only for a `closure` of `'identity'`. It is the test for
  whether a stored pose is local to a container at all.
- **`ScrollOffset`** is `{ x, y, z? }` in the container's own axes: children are shown at their stored poses
  moved by minus the offset. A 2D composition ignores `z`.

### Shipped compositions

| Composition | Pose | `closure` | What reaches the children | `scroll` | From |
|---|---|---|---|---|---|
| `RIGID_POSE_COMPOSITION` | `RectPose` | `'rigid'` | The container's offset, rotation, and `transform`. | `scrollRigidPose` | `@weasel-js/core` |
| `RECT_POSE_COMPOSITION` | `RectPose` | `'translation'` | The container's `x` and `y`. Turning it turns nothing. | `scrollRectPose` | `@weasel-js/core` |
| `IDENTITY_POSE_COMPOSITION` | Any | `'identity'` | Nothing. Every node stores its world pose, and moving a container moves nothing else. | None | `@weasel-js/core` |
| `POSE3_COMPOSITION` | `Pose3` | `'rigid'` | The container's position, rotation, and scale. | None | `@weasel-js/kernel3d` |

The functions the two rect compositions are made of are exported on their own:

| Function | Answers |
|---|---|
| `composeRectPose(parent, child)` | `child` with `parent.x` and `parent.y` added. Every other field is the child's. |
| `decomposeRectPose(parent, world)` | `world` with them subtracted. Never `null`. |
| `scrollRectPose(frame, offset)` | `frame` moved by minus `offset`. |
| `composeRigidPose(parent, child)` | `child` carried through `parent`'s frame ([Transforms on a pose](#transforms-on-a-pose)). |
| `decomposeRigidPose(parent, world)` | Its inverse, or `null` under a `parent` whose `transform` has no inverse. |
| `scrollRigidPose(frame, offset)` | `frame` moved by minus `offset` taken through its own rotation and `transform`, so content scrolls along the container's axes however it is turned. |
| `translateRectPose(pose, dx, dy)` | `pose` moved by `(dx, dy)`, other fields kept. |

- **`POSE3_COMPOSITION` is exact when the container's scale is uniform.** Under a scale that differs by axis,
  a turned child would come out sheared, which no `Pose3` holds: the child keeps its own axes and takes the
  container's scale axis by axis. `decompose` still undoes `compose`. It answers `null` under a container
  scaled to zero on an axis, under a scale too ill-conditioned to invert, and when the local pose would not
  be finite.
- **A host's own composition** is any object of this shape, passed as the `composition` option.

## Frames and envelopes

A **frame** is a node whose pose its children are expressed in. Under a composition that composes, every
node with children is one, a mark as much as a group, with one exception.

An **envelope** is a node whose pose derives from its children: it has `dependsOn: 'children'` and a
`derivePose`. It cannot be a frame, because moving the frame to cover the children would move the children.
Its children are stored in the frame the envelope itself is stored in, the nearest frame above it or the
root, and every fold passes over it.

| Function | Answers |
|---|---|
| `isEnvelope(node)` | Whether the node has `dependsOn: 'children'` and a `derivePose`. |
| `definesFrame(node)` | The opposite: whether the node's pose is a frame for its children. |
| `heldInFrame(scene, id)` | The ids of the nodes whose stored pose is in `id`'s frame: its children, and through a child that is an envelope, that child's own. |
| `carriedDescendants(source, root, translate, moving?)` | A `Map` of the stored poses that bring `root`'s descendants along when something writes `root`'s pose and not theirs. |
| `sceneCarrySource(scene)` | The `source` for `carriedDescendants` over a scene's document poses. |

- **Both tests read the node alone.** Neither asks the composition, so under `IDENTITY_POSE_COMPOSITION`
  `definesFrame` still answers `true` for a plain group. Ask `composesFrames` for whether frames carry
  anything.
- **Moving a frame writes one pose.** An envelope carries nothing: its members are stored beside it, in the
  frame above, so a move writes each of them, and the envelope's pose follows from theirs.
- **The shipped envelopes** are a container given `dependsOn: 'children'` and `derivePose: unionOfChildren`,
  and the boolean group, whose fields `booleanGroupFields()` answers
  ([§3.7](07-derived-nodes.md)).
- **`carriedDescendants` leaves out what a frame already carries.** A descendant stored in the frame of
  `root`, or of a node under `root`, rides that frame. It writes the rest: those stored above `root` through
  an envelope, and every descendant when the composition composes nothing. `translate(world, id)` answers
  each one's new world pose, or `null` to leave it. A descendant `moving(id)` names is skipped with
  everything under it. One stored in a singular frame is left out.
- **A derivation reads each dependency in the deriving node's frame.** Where the scene composes, a
  dependency stored in another container is handed to `derivePose` rebased into the frame the deriving node
  is stored in ([§3.7](07-derived-nodes.md)).

## Transforms on a pose

A box pose carries two optional fields beyond its box.

| Field | Type | Meaning | Absent |
|---|---|---|---|
| `rotation` | `number` | A turn in radians about the center of the unrotated box, `(x + width / 2, y + height / 2)`. A positive angle turns the x axis toward the y axis. | 0 |
| `transform` | `PoseLinear` | A skew, or a scale that differs by axis, which the box and the rotation cannot hold. | The identity |

`PoseLinear` is `readonly [a, b, c, d]` in affine order: `x' = a·x + c·y` and `y' = b·x + d·y`. It is
applied about the box center to what the node draws in its unrotated box, before the rotation. Painting,
culling, and picking read both fields through geom:

| Function | Answers |
|---|---|
| `poseFrameOf(pose)` | The matrix from the pose's unrotated box to where the node draws: `rotate(rotation) · transform`, about the box center. `null` when the pose has neither, or is not a box. |
| `poseLinearOf(pose)` | `transform` when it changes anything. `null` when it is absent, is the identity, or is not an array of four. |
| `poseFrameInverseOf(pose)` | The inverse of `poseFrameOf`. `null` when there is no frame to undo, or the `transform` is singular. |
| `boxFrameOf(pose)` | The matrix from the box's own coordinates, with their origin on its corner and their axes along its own, to where the node draws. It is what a frame's children are laid out in. `null` when the pose is not a box. |

### What a frame does to its contents

Under `RIGID_POSE_COMPOSITION`, `composeRigidPose(parent, child)` offsets the child by `parent.x` and
`parent.y`, the corner of the parent's unrotated box, and then carries it through `poseFrameOf(parent)`.

- **Rotations add.** The child's world `rotation` is its own plus the parent's.
- **The child keeps its size.** `width` and `height` are never changed by a fold.
- **A parent's `transform` reaches the child too.** Whatever of the result the child's box and rotation
  cannot hold lands in the child's own `transform`, which is dropped when nothing is left over.
- **An upright parent with no `transform` adds its corner and nothing else,** exactly. A pose that named no
  `rotation` keeps none while the sum is zero.

So a write to a frame's pose does this to what it holds:

| Field written | Contents on screen |
|---|---|
| `x`, `y` | Move by the same amount. |
| `rotation` | Turn about the frame's center. |
| `transform` | Skew or stretch about the frame's center. |
| `width`, `height` | Never scale. Under an upright frame with no `transform` they stay where they are. Under a turned or transformed frame they shift, because the pivot, the box center, moves. |

- **`scene.setPose` on a frame writes that one pose.** No child is rewritten, apart from what a `layout` on
  the container arranges in the same undo step ([§3.9](09-layout.md)). A layout on a turned
  container arranges its children along the container's own axes.
- **The resize action holds a frame's contents in place.** A resize changes the box, not where the contents
  draw: each node held in a resized frame and not resized itself is stored again in the frame's new pose, in
  the same undo step. A child selected beside its frame scales with it as a member of the box
  ([§6.2](../06-editing/02-transforming.md)).
- **Under `RECT_POSE_COMPOSITION` only the `x` and `y` row applies,** and under `IDENTITY_POSE_COMPOSITION`
  none does.
- **A rotated leaf inside a group resize** goes through `remapRotatedLeaf` ([§3.6](06-pose-descriptors.md)).

### Singular frames

A frame is **singular** when its `transform` has no inverse: an axis scaled to zero, or two parallel columns.
One too ill-conditioned for geom's `invert` counts as singular too. A rotation alone always inverts.

- **Storing one is valid, and its children draw flat.**
- **Nothing stored under it can keep a world place.** `decomposeRigidPose` answers `null` under it.
  `rebaseLocalPose` and `PoseFrame.local` answer `null` for it and for any frame nested under it, and
  `frameInverts` answers `false` for both.
- **A writer that promises to keep a node where it is shown refuses its whole edit on that `null`.** A
  parent whose frame is singular takes no drop ([§3.3](03-the-tree.md#dropping-into-a-parent)).
- **A load cannot refuse,** so `localizeWorldPoses` leaves a spec under a singular frame with the pose it
  has.

## Read from

`packages/core/src/core/scene/`: `composeFrame.ts`, `composePose.ts`, `effectivePose.ts` (`definesFrame`,
`isEnvelope`, and the file header), `rigidFoldable.ts`, `worldSave.ts`, `carryDescendants.ts`,
`scenePoseAdapter.ts`, `depFrame.ts` (its header and `depFrameRebase`'s doc comment), `scrollOffsets.ts` (its
header), `poseWrites.ts`, `fieldEdits.ts` (`setPose`), `types.ts`, `nodeTypes.ts`, `useSceneOptions.ts`,
`serialization.ts` (`SpecsFromSerializedOptions`), `scene.ts` (the `composition` default and `loadState`),
`booleanGroup.ts`, `kitRegistry.ts` (`unionOfChildren`), and the tests `composeRigid.test.ts`,
`composeRigid.transform.test.ts`, `composeSingular.test.ts`, `composePose.test.ts`,
`layoutPass.frame.test.ts`, and `loadScene.composition.test.ts`; `packages/core/src/core/geometry/rectPose.ts`
and `poseDescriptor.ts` (`RotatedPose`); `packages/core/src/core/ops/setPose.ts`;
`packages/core/src/interactions/actions/transforms/poseFrame.ts`; `packages/core/src/canvas/sceneAdapter/sceneAdapter.ts`
(`scenePoseReads` and the `SceneCanvasAdapter` type) and `SceneCanvas/sceneProps.ts`;
`packages/core/src/core/adapters/types.ts` (the pose-semantics comment); `packages/geom/src/poseFrame.ts`,
`poseRotation.ts`, and `path.ts`; `packages/routing/src/vocabulary.ts` (`Bounds`); `packages/text/src/pose.ts`;
`packages/kernel3d/src/projection/pose3.ts` and `composePose3.ts`; `packages/editing/src/actions/resize/held.ts` and
`resize.contents.test.ts`; and `packages/core/src/barrel/scene.ts`, `barrel/interactions.ts`,
`barrel/editingSeams.ts`, `barrel/routing.ts`, and `import-shims/engine.ts` for the import paths
(2026-12-12).

Not yet covered here, and still to be read from the source: the frame selection chrome reads a target in
(`targetTransformOf`, `localToWorld`, `worldToLocal`, `worldDeltaToLocal`, `angleOf`, `targetCorners`); folding
over a hand-written adapter that composes (`ComposingAdapter`, the adapter's `composePose` and `childFrame`);
the scrolled fold (`scrolledFrames`, `viewPoseAdapter`); how a gesture's previews are resolved to world
(`resolvePreviews`); how the move and rotate actions treat frames and envelopes; `unionOfChildrenVia` for an
envelope over poses that are not rects; and kernel3d's pose helpers (`pose3`, `poseMatrix`, `aabbOfPose`).
