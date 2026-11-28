## Weight tool reads skinned paths through their own pose only, so a rig node with a transform puts the dots and the brush in the wrong place
- where: packages/rig/src/weight/weightActions.ts:51 (weighedPaths)
- scenario: a rig node that is not an envelope (the demo's `kind: 'group'` with no `derivePose`) defines a frame for its children (`definesFrame` in core/scene/effectivePose.ts; `composeWorldPose` composes ancestors). Give the rig node a rotation or a `transform` → the canvas draws its child paths through that frame, and `placedRig` puts the skeleton through it too (`placeSkeleton` applies `poseFrameOf(pose)`), but `weighedPaths` takes `dataRestPath(node)`, which applies only the child's own pose. The weight overlay draws the dots off the drawn path, and `dab` compares a scene-space brush center against rig-local points, so strokes weight the wrong points or none. Expected: points in the same scene space as the pointer and the placed skeleton.
- evidence: read (core's `rigFromNode`/`bindSkins` share the same `dataRestPath` convention, so the binding may carry the same mismatch)
- severity: medium
- fix: packages/rig/src/weight/weightActions.ts, packages/core/src/animation/rig/skinBinding.ts
- size: design
- cause: rest path ignores the rig node's and ancestors' frames
- confidence: likely

## Bone tool places the skeleton through the rig node's pose alone, ignoring the frames of its ancestors
- where: packages/rig/src/bone/placedRig.ts:24 (placedRig); packages/rig/src/bone/boneActions.ts:49 (commitSkeleton)
- scenario: put the rig node inside a non-envelope parent that is rotated or translated by a `transform` (a parent defines a frame unless it derives its pose from its children). `placeSkeleton(local, node.pose)` gives joint positions in the parent's frame, but `jointAt`, the press, the drag deltas and the overlay's `worldToScreen` all use scene-world points → presses miss joints, new bones land offset from the cursor, and the bones are drawn away from the rig. `unplaceSkeleton` on commit inverts only the same local pose, so the write round-trips wrong too. Expected: placement through the node's world pose (`getWorldPose`).
- evidence: read
- severity: medium
- fix: packages/rig/src/bone/placedRig.ts, packages/rig/src/bone/boneActions.ts
- size: function
- cause: local pose used as world pose
- confidence: likely

## A `subscribe` option that changes after mount is never listened to: the overlays keep the first one
- where: packages/rig/src/bone/useBoneTool.ts:62 (env.listen); packages/rig/src/weight/useWeightTool.ts:60 (overlay listen)
- scenario: `listen` reads `opts.current.subscribe` once, when the render layer subscribes (once per overlay object). The overlays' memos do not depend on `subscribe`, so a consumer that later passes a different `subscribe` (a new selection store, or none → one) keeps the layer on the old source; changes reported only through the new one never repaint the overlay, and the old subscription stays attached until the layer unmounts. Expected: resubscribe when `subscribe` changes, or forward through a stable listener that reads the current one.
- evidence: read
- severity: low
- fix: packages/rig/src/useRigTools.ts
- size: function
- cause: subscription source captured at subscribe time
- confidence: likely

## Rig tools always place skeletons with the auto pose descriptor, ignoring a canvas's own
- where: packages/rig/src/bone/placedRig.ts:24 (placedRig); packages/rig/src/bone/boneActions.ts:49 (commitSkeleton)
- scenario: `placeSkeleton`/`unplaceSkeleton` take a `descriptor` (core's `rigFromNode` and `bindRig` accept one), but the rig tools never pass it and no option lets a caller. With a pose type the auto descriptor reads differently (custom bounds), the tool's placed skeleton disagrees with what `useRigNode` binds with the canvas's descriptor → joints drawn and committed at a different spot than the bound rig. Expected: a `descriptor` option threaded through, as core's binding has.
- evidence: read
- severity: low
- fix: packages/rig/src/useRigTools.ts, packages/rig/src/bone/useBoneTool.ts, packages/rig/src/weight/useWeightTool.ts
- size: function
- cause: option dropped on the tools' path
- confidence: likely

## Files read
packages/rig/src/actionParamSchema.ts
packages/rig/src/bone/boneActions.ts
packages/rig/src/bone/boneOverlay.ts
packages/rig/src/bone/placedRig.ts
packages/rig/src/bone/rigEditState.ts
packages/rig/src/bone/useBoneTool.ts
packages/rig/src/icons.gen.ts
packages/rig/src/icons.table.ts
packages/rig/src/index.ts
packages/rig/src/kitSettings.ts
packages/rig/src/pbt.fixture.ts
packages/rig/src/toolSets.ts
packages/rig/src/useRigTools.ts
packages/rig/src/weight/useWeightTool.ts
packages/rig/src/weight/weightActions.ts
packages/rig/src/weight/weightOverlay.ts

<!-- done: 4 findings, files read: 16 -->
