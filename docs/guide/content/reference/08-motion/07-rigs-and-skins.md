---
packages: [animator, core, rig]
---

# 8.7 Rigs and skins

A **skeleton** is a list of named joints, each placed relative to its parent. A **rig** is a skeleton bound to
scene nodes: a node **bound** to a joint rides it whole, and a **skinned** node's path bends, each point following
the joints its **skin** weighs it to. The rig's pose is one animator [target](03-targets-and-holds.md),
`rig.target`, so tweens, springs, holds, clips, and an IK solve all move a rig the same way, and the rig shows each
frame through the scene's [overrides](../03-the-scene/15-overrides.md), writing nothing to the document until it
is baked. The skeleton is 2D: a joint's transform is a translation, a rotation, and a scale, resolved as a `GlMat3`.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/animator` | The skeleton: `Joint`, `JointTransform`, `Skeleton`, `SkeletonPose`, `IDENTITY_JOINT`, `resolveSkeleton`, `skeletonAxes`, `jointAxes`, `mirrorPose`, `solveIk` and its types (`SolveIkOptions`, `IkPoint`, `IkLimit`, `IkResult`). Skins: `Skin`, `skinPath`, `motionsFromRest`, `toSkinPolygon`, `autoSkin`, `AutoSkinOptions`. Edits: `addJoint`, `moveJoint`, `removeJoint`, `jointAt`, `jointPositions`, `dropSkinJoints`, `brushWeights`, `jointShares`, `setJointWeights`. | No React. |
| `@weasel-js/core` | The rig on a scene: `bindRig`, `rigidRigApply`, `useRig`, `useRigNode`, `rigFromNode`, `rigMembersOf`, `placeSkeleton`, `unplaceSkeleton`, `dataRestPath`, `remapSkin`; the types `BindRigOptions`, `Rig`, `RigApply`, `RigApplyContext`, `RigScene`, `SkinScene`, `RestPath`, `StorePath`, `RigNodeData`, `RigNodeParts`, `RigNodeSource`, `PaintedSkins`, and `UseRigNodeOptions`. | React as a peer, as all of core. |

None of it is on a subpath. `useRig` and `useRigNode` are hooks and need React; everything else runs without a
component, and the animator half runs without a scene. `@weasel-js/rig` holds only the authoring tools.

Neighbors: the bone and weight tools that edit `data.skeleton` and `data.skin` are
[§6.14](../06-editing/14-rigging.md), and the weight brush's size, [§6.15](../06-editing/15-brushes-and-tool-options.md).
Path edit, which carries a skin through an anchor edit, is [§6.8](../06-editing/08-paths.md). The animator is
[§8.2](02-the-animator.md); targets, holds, and axes, [§8.3](03-targets-and-holds.md); clips and the `rig:<name>`
clip target, [§8.4](04-timelines-and-clips.md); pose targets on single nodes, [§8.5](05-animating-a-scene.md).
Node data is [§3.2](../03-the-scene/02-nodes.md). The guide teaches this in
[Chapter 43](../../43-clips-rigs-and-skins.md).

## A skeleton

| Type | Shape |
|---|---|
| `JointTransform` | `{ x, y, rotation, scaleX, scaleY }`, `rotation` in radians. Not the scene's `TPose`, which may have no rotation to compose through. |
| `Joint` | `{ name, parent, bind }`: `parent` is a joint name or `null` for a root; `bind` is the local transform at rest. |
| `Skeleton` | `{ joints: Joint[], frame?: GlMat3 }`, the joints in topological order: every joint after its parent. `frame` is the frame the roots are in, resolved ahead of each. |
| `SkeletonPose` | `Record<string, Partial<JointTransform>>`: deltas from the bind pose, by joint name. A joint or field left out is no change. |
| `IDENTITY_JOINT` | `{ x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 }`. |

A pose composes onto the bind field by field: `x`, `y`, and `rotation` add, and `scaleX` and `scaleY` multiply.
A joint's local matrix is translate × rotate × scale.

| Function | Answers |
|---|---|
| `resolveSkeleton(skeleton, pose)` | `Map<string, GlMat3>`: each joint's world transform, in skeleton order, each composed onto its parent's. |
| `skeletonAxes(skeleton)` | `TargetAxes<SkeletonPose>`: five axes per joint in skeleton order (`x`, `y`, `rotation`, `scaleX`, `scaleY`), every rotation an angle. |
| `jointAxes(skeleton, joints)` | `number[]`: the indexes of those joints' axes in `skeletonAxes(skeleton)`. |
| `mirrorPose(skeleton, pose)` | `SkeletonPose`: `pose` reflected across the rig's y axis, as deltas against the same skeleton. |
| `jointPositions(skeleton)` | `Map<string, { x, y }>`: where each joint rests, in the skeleton's space. |
| `jointAt(skeleton, x, y, reach)` | The name of the joint resting nearest `(x, y)` and within `reach`, or `null`. |

Rules that bite:

- **Order is checked.** `resolveSkeleton` throws an `Error` for a joint whose parent has not been resolved before
  it, rather than resolving it against the identity.
- **Axes are named `<joint>.<field>`,** and a joint's name is one path step, dots and all. `axes: ['knee']` on a
  hold reaches the joint's five axes and `['knee.rotation']` one of them. A pose read back through the axes names
  every joint in full; a joint or field the pose left out reads as `IDENTITY_JOINT`'s. Rotations blend the short
  way round.
- **`jointAxes`** is for a caller with a skeleton and no target. It throws an `Error` for a name no joint has. A hold
  or track on `rig.target` can take the joints' names instead.
- **A mirrored pose is an ordinary pose.** `mirrorPose` negates each joint's `x` and `rotation` as bind plus delta,
  so it blends, samples, and resolves like any other, and the rig faces the other way with no negative scale. A
  joint the pose leaves at its bind gets a nonzero delta wherever its bind is nonzero. Applied twice it gives the
  pose back.

### Inverse kinematics

`solveIk(skeleton, pose, options)` rotates a chain of joints so its tip reaches a point, and answers an `IkResult`.
Only the chain joints' `rotation` changes. Weigh it against an animated pose by holding its `pose` on the rig's
target: `animator.hold({ target: rig.target, value: solveIk(…).pose, weight: w })` beside the clip at `1 - w`.

| `SolveIkOptions` field | Default | Meaning |
|---|---|---|
| `joints` | Required | The joints the solver may turn, root first, each the parent of the next. |
| `tip` | Required | The end effector, in the last joint's local frame. |
| `target` | Required | Where the tip should go, in skeleton space. Under a placed rig, carry it back through the root's inverse first. |
| `limits` | None | `Record<string, IkLimit>`: `{ min, max }` on a joint's rotation delta from its bind, radians, `-PI <= min <= max <= PI`. A joint without one turns freely. |
| `pole` | The input pose's bend | Two-joint chains only: the middle joint bends toward this point, in skeleton space. |
| `iterations` | `32` | The most cyclic coordinate descent (CCD) sweeps, a whole number. |
| `tolerance` | `0.01` | The tip-to-target distance that counts as reached, in skeleton units. |

| `IkResult` field | Meaning |
|---|---|
| `pose` | The input pose with each chain joint's rotation replaced, held to its limit. |
| `distance` | The tip-to-target distance it ended at. |
| `reached` | `distance <= tolerance`. False for a target out of reach. |
| `iterations` | CCD sweeps run; `0` when the two-joint solution or straightening settled it. |

- **Two joints are solved first, in the frame the chain hangs from.** The target and `pole` are carried into that
  frame, where the first link keeps its length whatever the parent does, so the solution holds under a parent scaled
  unevenly, sheared, or mirrored, and with any scale on the joints; an uneven scale on the first joint is a quartic in
  the second joint's half angle. Of the bends that reach, it takes the one on `pole`'s side, else the input pose's
  side, then the other bend if limits refuse it, then CCD. Only a singular parent leaves it to CCD.
- **Out of reach,** the chain straightens toward the target, where the parent and every chain joint but the last scale
  evenly, so the links keep their lengths; the last joint's scale only sets the tip's. Where a limit keeps a joint from
  pointing straight, CCD then turns the chain. Under any other frame, CCD alone turns the chain.
- **A stalled sweep starts again.** A sweep that turns nothing short of the target is a stall: a straight chain
  whose tip and target lie on one ray, a target on a pivot, or a pose between limit bounds where no single turn helps.
  From the stalled pose CCD starts again with each joint turned 0.5 rad each way, then each limited joint at each of
  its bounds, until one reaches the target or the starts or `iterations` (a cap on every sweep together) run out. It
  answers the nearest pose of those it tries, the first stall giving way only to one nearer by more than 1e-9, which
  need not be the nearest pose there is.
- **Throws** an `Error` for a chain joint the skeleton lacks or one that is not the next one's parent, and a
  `RangeError` for a `target`, `tip`, or `pole` that is not finite, `iterations` that is not a whole number of at
  least 0, or a `tolerance` that is NaN or negative. An empty `joints` answers the pose copied, `distance`
  `Infinity`, and `reached` false.

### Editing a skeleton

Each answers a new value and changes nothing it is given. The bone tool is built on them
([§6.14](../06-editing/14-rigging.md)).

| Function | Answers | Throws |
|---|---|---|
| `addJoint(skeleton, parent, x, y, name?)` | `{ skeleton, name }`: a joint resting at `(x, y)` under `parent`, or a root for `null`, appended. Unnamed, it takes the first of `joint`, `joint2`, … not in use. | For a `name` in use, a `parent` the skeleton lacks, or a parent singular at rest. |
| `moveJoint(skeleton, name, x, y)` | The skeleton with `name` resting at `(x, y)`; the joints under it move along. | For a joint the skeleton lacks, or a parent singular at rest. |
| `removeJoint(skeleton, name)` | `{ skeleton, removed }`: without `name` and every joint under it, and their names. | Never. |
| `dropSkinJoints(skin, joints, opts?)` | `skin` without those joints' weights; the same object when it weighs none of them. At a point they weighed, the joints left with a weight above 0 keep it between them; a point left with none goes wholly to `opts.heir` (created if the skin lacks it, ignored if it is among `joints`). Without an heir such a point stays unweighted and at rest. | Never. |

`x` and `y` are in the skeleton's space; the joint's bind keeps them in its parent's frame.

## A rig

`bindRig(options)` binds a skeleton to scene nodes and answers a `Rig`. `useRig(options)` is the same for a
component's lifetime: its overrides are dropped on unmount.

| `BindRigOptions<TPose>` field | Default | Meaning |
|---|---|---|
| `scene` | Required | A `RigScene<TPose>`: `get`, `childrenOf`, `composition`, `overrides`, `setPose`, `update`, and `batch`. A `Scene` is one. |
| `skeleton` | Required | |
| `bindings` | `{}` | Joint name to the node or nodes that ride it whole. Each keeps the offset from its joint it has at the bind pose. |
| `skins` | `{}` | Node id to the `Skin` its path bends by. |
| `restPath` | `dataRestPath` | `RestPath<TPose>`: a skinned node's path at the bind pose, in the scene's space, or `null` for none. The node it is given has its `pose` in that space too. |
| `storePath` | Writes `data.path` | `StorePath<TPose>`: `(node, path) => data`, the node's data with a baked path where `restPath` reads it. `path` is as `data.path` would hold it, for the `pose` the node is given with. |
| `apply` | `rigidRigApply(descriptor)` | `RigApply<TPose>`: turns a joint's world transform into a bound node's pose. |
| `descriptor` | `AUTO_POSE_DESCRIPTOR` | The pose descriptor the default `apply` and the skins' poses go through. |

| `Rig` member | Does |
|---|---|
| `skeleton` | The skeleton bound. |
| `target` | `Target<SkeletonPose>`: the rig's pose as a value an animator moves. Its committed value starts as `{}`, the bind pose. |
| `pose(pose, root?)` | Commits `pose` and shows it now, beneath any run on the target. `root` replaces the placement, as `place` does. |
| `place(root?)` | Places the rig in the world by `root`, a `GlMat3` that may mirror it, and shows the target there. It stays until placed again; with no `root` the rig goes back to where its skeleton puts it. |
| `world()` | The joints' world transforms as last shown, root applied; computed from the target if never shown. |
| `bake(label?)` | Writes the frame shown into the bound nodes' document poses, and each skinned node's bent path into its `data.path`, or where `storePath` puts it, with its pose, as one undo entry labeled `label` (default `'Bake rig pose'`). Then releases. Does nothing if nothing is shown. |
| `release()` | Drops the overrides; the nodes show their document poses until the rig is next shown. |

Rules that bite:

- **Nothing a rig shows is recorded.** Each frame the target shows, the rig resolves the skeleton (root applied),
  sets each bound and skinned node's pose override, and commits the overrides table once. No history entry, no
  document write, no version bump. Only `bake` writes the document.
- **Everything animating the target adds.** Clips on one rig crossfade by weight, weights short of 1 leave the rest
  to the committed pose, and a `tween` or `spring` from another pose adds on top. A clip track names the rig as
  `rig:<name>` through `sceneClipTargets`' `rigs` ([§8.4](04-timelines-and-clips.md)).
- **A custom `restPath` needs a `storePath` to bake.** Without one, `bake` throws an `Error` before it writes
  anything if a skinned node is shown; posing needs none.
- **Bake does not compound.** The rig's rest is read when it is bound, so frames after a bake stay relative to it.
- **Nodes may be under any container.** Joints are in the scene's space, and each node's pose is stored in the frame
  of its container, taken where the rig shows that container if it moves it too. A gesture moving a container above
  the rig carries the rig along. Under a container flattened to nothing, a node
  shows its document pose, and a bake leaves it out.
- **A node deleted since binding** is skipped; one an undo brings back shows again.
- **`bindRig` throws** an `Error` for a joint in `bindings` or weighed by any key of a skin that the skeleton lacks,
  a joint singular at the bind pose, a node bound to two joints, a node both bound and skinned, a node the scene
  lacks, and a skinned node whose `restPath` answers `null`.

**`useRig` rebinds** whenever an option's identity changes, reading every node's rest pose again, so hoist or
memoize `scene`, `skeleton`, `bindings`, and `skins`. A rebind keeps `target`, its committed pose, its placement, and the
animations running on it while the skeleton's joints keep their names and order. When they change, the rig gets a
new `target` that takes over the placement and the pose of every joint the new skeleton still names; animations go
on running on the old target and show through the new one, so a renamed joint stops moving. A `Rig` kept from before
either acts on the rig as it is now, though its `skeleton` and `target` are its own. Given another `scene`, `useRig`
starts afresh: a new `target` at the bind pose, unplaced, and what was animating the old one stopped.

### Applying a joint to a node

`RigApply<TPose>` is `(world, ctx) => TPose`, the only part of a rig that knows the scene's pose shape. The pose it
answers is in the scene's space.

| `RigApplyContext<TPose>` field | Meaning |
|---|---|
| `joint`, `node` | The joint the node rides, and the node. |
| `rest` | The node's document pose, in the scene's space, when the rig was bound. |
| `restWorld` | The joint's world transform at the bind pose. |
| `fromRest` | `world * inverse(restWorld)`: the joint's motion since the bind pose. Carrying `rest` by it welds the node to the joint. |

`rigidRigApply(descriptor)` moves the center of `rest`'s bounds by `fromRest` (through `descriptor.translate`, else
`remapBounds`) and, where the descriptor has `withRotation`, turns the pose with its x axis. Under a mirrored joint
it mirrors the pose too, through the descriptor's `withTransform`; a pose that cannot carry a reflection, or a
descriptor without that method, only turns. Scale in the chain moves positions but not sizes; write an `apply` that reads `world` to size nodes by joint scale.

## Bindings and skins

A `Skin` is `Readonly<Record<string, readonly number[]>>`: one array per joint, indexed by point.

- **A point** is the `i`-th coordinate pair of the path as a polygon, `toSkinPolygon(path)`: anchors and curve
  handles alike, and a rect's four corners clockwise from the top left.
- **Missing weighs nothing.** A joint left out, an index past an array's end, and a key the record inherits rather
  than owns.
- **Weights need not sum to 1.** Only a weight above 0 counts, and each point's are normalized as they are applied.

| Function | Answers |
|---|---|
| `skinPath(path, skin, motions)` | `PolygonPath`: `path`, the shape at the bind pose in the space `motions` are in, bent by linear blend skinning. Each point goes where its joints' motions carry it, averaged by weight. |
| `motionsFromRest(skeleton, world)` | `Map<string, GlMat3>`: each joint's `world * inverse(restWorld)`, from what `resolveSkeleton` or `rig.world()` answers. A joint `world` leaves out, or one singular at the bind pose, is left out of the map. |
| `toSkinPolygon(path)` | The polygon whose points a skin indexes; a polygon path as is. |
| `autoSkin(path, skeleton, options?)` | A `Skin` for `path`, in the skeleton's space, from each point's distance to each bone at the bind pose. |

`skinPath` does not modify `path`, and answers the same commands and points, so its skin still fits a baked result. A
point no joint weighs stays where it is. The result keeps the bind origin while its points fit near it, else takes
one of its own; a path that draws before its first `M` starts at its origin, which no weight moves, so it keeps the
bind origin, or none, however far its points go. Each corner's radius scales by the mean scale, `sqrt(|det|)`, of
its anchor's blended motion, as `transformPath` scales one by its map's, and stays one editable radius under an uneven
scale; a corner on a point no joint weighs keeps its radius. It throws an `Error` for a joint that
weighs some point above 0 and has no motion, which includes one `motionsFromRest` left out as singular at the bind
pose; a joint that weighs none needs none, as with `bindRig`, which inverts only the joints its members follow.

| `AutoSkinOptions` field | Default | Meaning |
|---|---|---|
| `power` | `4` | Falloff: a weight goes as `1 / distance ** power`. Higher keeps a bend nearer its joint; `Infinity` puts each point wholly on its nearest bone. |
| `max` | `2` | The most joints a point follows, the nearest kept; at least 1. |

A **bone** runs from a joint to each of its children, so a joint with no child has none, unless it is also a root,
which gets a bone of zero length at its position. A tie goes to the bone nearer the root. Each point's weights sum
to 1, and a point lying on bones is split evenly among the kept bones it lies on. Distances within rounding of the
nearest count as tied with it: a few float32 steps at the magnitude of the path's stored coordinates, plus double
rounding at the magnitude of the points and joints. So a point drawn on a joint is on both its bones wherever the
joint is, and tied bones share a point equally.

`brushWeights`, `jointShares`, and `setJointWeights` are what the weight brush paints with; their rules are in
[§6.14](../06-editing/14-rigging.md#the-brush).

### How a rig shows a skin

For each skinned node, binding reads its rest path through `restPath` and its pose. Each frame the rig computes the
motion of every joint any skin names, bends each path with `skinPath`, and sets the node's override to the bent
`path` and a `pose` made by `descriptor.fromBounds` from the path's bounds and the rest pose, stored in the node's
container's frame. `dataRestPath(node)` is the default `restPath`: the node's `data.path` carried through its pose
(`pathInWorld`), as it is painted, or `null` for a node with none. Given a node as `scene.get` answers it, the path is
in its container's frame. `bake` writes the bent path into `data.path` (the rest of `data` spread through), or through `storePath`, and that pose.

## A rig in the scene

A rig can live in the document as node data, which `RigNodeData` types:

| Field | On | Meaning |
|---|---|---|
| `skeleton` | The rig node | A `Skeleton` relative to the node's pose: root joints offset from its box's top-left corner and turned, scaled, skewed, and mirrored with the node, so a pose's delta on a root acts along the node's axes. Joints under a root are relative to their parents. |
| `skin` | A path under it | The `Skin` its path bends by. |
| `joint` | Any node under it | The joint it rides whole. A node with a `skin` is skinned, and its `joint` is not read. |

| Function | Answers |
|---|---|
| `placeSkeleton(skeleton, pose, descriptor?)` | The skeleton moved by the rig node's `pose`, into the space that pose is in: the scene's, for `worldPoseOf(scene, id, 'document')`. The joints are as stored; `frame` places them. |
| `unplaceSkeleton(skeleton, pose, descriptor?)` | The inverse: a skeleton in the space `pose` is in, as the node would keep it, with no `frame`. |
| `rigMembersOf(scene, id)` | The nodes under rig `id`, depth first, not descending into a node with a `skeleton` of its own. |
| `rigFromNode(scene, id, descriptor?)` | `RigNodeParts`, `{ skeleton, bindings, skins }`, as `bindRig` takes them: the placed skeleton and every member with a `skin` or a `joint`. |
| `useRigNode(options)` | A `Rig` read from a node and kept bound to it. |

`descriptor` defaults to `AUTO_POSE_DESCRIPTOR`. `rigFromNode` throws an `Error` for a node the scene lacks or one
with no `data.skeleton`. A joint the skeleton lacks, renamed or removed since, is left out: a node naming it is not
bound, and a skin weighing it bends by its other joints. `RigNodeSource<TPose>` is the part of a scene it reads,
`get`, `childrenOf`, and `composition`.

| `UseRigNodeOptions<TPose>` field | Default | Meaning |
|---|---|---|
| `scene` | Required | A `RigScene` and `RigNodeSource` with `subscribe` and `getVersion`. |
| `node` | Required | The node whose data holds the skeleton. |
| `painting` | None | A `PaintedSkins`: weights bound in place of a node's `data.skin` while it holds them. |
| `apply`, `descriptor`, `restPath`, `storePath` | As `bindRig`'s | |

`PaintedSkins` is `{ painted(): ReadonlyMap<NodeId, Skin>; listen(fn): () => void }`, a new map whenever the
weights change. The weight tool's `RigEditState` is one, so a stroke bends the path as it is painted.

Rules that bite:

- **It rebinds on its own members only:** when the rig node or a member changes its data or its document pose in the scene, whether by an edit
  to it, to a container above it, or to a node its `derivePose` reads; when a custom `restPath` answers another path; and
  when members come or go or the painted weights change. An edit elsewhere leaves it alone. A rebind keeps the target as `useRig`'s
  does.
- **Left out, with a warning.** A member naming a joint the skeleton lacks, and a member with a skin and no path
  for `restPath` to bend, are left out with a `console.warn`.
- **The last rig holds** while the rig node is deleted, has no skeleton, or is drawn flat by a singular `transform`, so an undo can bring it back. On the
  first render there is no last rig, and it throws as `rigFromNode` does.
- **Another `scene` or `node` is another rig.** It starts afresh, as `useRig` does given another scene, and throws where
  the scene lacks the node.
- **A bake resets it.** Its `bake` stops whatever is animating the rig, committing none of it, and leaves the rig at the bind pose and unplaced, since the nodes it binds then hold
  the baked frame as their rest.

## Editing a skinned path

`remapSkin(skin, origins)` answers `skin` after an edit to the points of the path it weighs. `origins` says where
each point of the new path came from, as `editAnchorSetTracked` (`@weasel-js/geom`) answers. A kept point keeps its
weights; a point the edit made between two takes weights between theirs; a point with no origin weighs 0. A joint
left weighing nothing is dropped.

- **Path edit carries it.** An anchor edit through the `editAnchors` dep that passes `origins` renumbers the node's
  `data.skin` in the same history entry, with its vertex colors and widths (`anchorDataPatch`). An edit with no
  origins keeps the skin as it was, unrenumbered.
- **Replacing the path drops it.** `skin` is one of `GEOMETRY_BOUND_DATA`, which a writer replacing a node's path
  some other way removes. `pathCopy` and the path commands built on it drop it explicitly.
- **Removing a joint** drops its weights from every member's skin ([§6.14](../06-editing/14-rigging.md#what-one-edit-writes)).

## Where the blend runs, and what it costs

From the source, not measured:

- **On the CPU, on the main thread, each frame the target shows.** The renderer has no skinning: it is handed each
  skinned node's bent path as a pose override, like any other override path.
- **Per frame:** one `resolveSkeleton` (a matrix and a multiply per joint), one motion matrix per joint a binding or
  skin names, one `apply` per bound node, and one `skinPath` per skinned node, which is linear in points times the
  joints that weigh them and allocates its working arrays and the new path. Then one overrides commit for the rig.
- **At rest, nothing.** A rig that no animation moves shows only when `pose` or `place` is called, or when it is
  bound again.
- **On a scene change,** `useRigNode` walks the rig's members again to see whether any changed; it rebinds only when
  one did.
- **On commit, once.** `bake` writes each bound node's pose and each skinned node's path and pose in one batch.

## Read from

In `packages/animator/src/`: `index.ts`, and in `rig/`, `types.ts`, `resolveSkeleton.ts`, `skeletonAxes.ts`,
`solveIk.ts`, `mirrorPose.ts`, `skin.ts`, `autoSkin.ts`, `skeletonEdits.ts`, and `weightEdits.ts`. In
`packages/core/src/`: `animation/rig/` (`index.ts`, `bindRig.ts`, `useRig.ts`, `rigNode.ts`, `rigSeat.ts`,
`skinBinding.ts`), `animation/index.ts`, `animation/clipTargets.ts`, `core/scene/poseOverrides/poseOverrideTypes.ts`
(`PoseOverride.path`), `domains/paths/anchorData.ts`, `domains/paths/pathEditExtension.ts`
(`GEOMETRY_BOUND_DATA`), `canvas/deps/editAnchors.ts`, `canvas/deps/pathEditCommits.ts`, and
`interactions/actions/pathCommands/pathNodes.ts`. In `packages/geom/src/paths/anchorOrigins.ts`:
`remapPointValues`. A search of `packages/renderer/src` for skinning; and `packages/rig/src/bone/placedRig.ts` and
`bone/liveSubscribe.ts`, which hold nothing a player needs (2026-12-13).
