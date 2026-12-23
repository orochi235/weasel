# core.animation_3

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Defensive correctness and reliability, comparing user-facing contracts with actual results.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 5 | 5 |

## CORE-ANIMATION-3-01 — Rigid attachments lose the reflection when a rig is mirrored

- **Location** `packages/core/src/animation/rig/bindRig.ts:108`
- **Severity** Medium
- **Behavior** Mirroring a rig moves a rigidly bound node's center to the reflected position, but an asymmetric node is drawn with the wrong handedness.
- **Evidence** `Rig.place` explicitly accepts a mirroring root. `rigidRigApply` transforms the center and turns the node to match the transformed x-axis. It never applies the reflection to the node's frame. For example, reflecting an unrotated node across the vertical axis gives it a half-turn, which also reverses its vertical direction.

## CORE-ANIMATION-3-02 — Nonuniform rig-node scaling misplaces child joints

- **Location** `packages/core/src/animation/rig/rigNode.ts:81`
- **Severity** Medium
- **Behavior** A rotated root under a nonuniformly scaled rig node can place its descendants at different positions from the same skeleton drawn through the node's frame.
- **Evidence** `placeSkeleton` promises to scale the skeleton as the node is drawn and leaves child binds unchanged. `turnBind` preserves the transformed root's first axis and derives the second scale from the determinant, forcing the second axis perpendicular to the first. A 45-degree root under a 2× horizontal stretch has nonperpendicular transformed axes. A child offset along the root's local y-axis therefore follows the substituted axis.

## CORE-ANIMATION-3-03 — Baking a moving rig can bring back overrides and displace the baked frame

- **Location** `packages/core/src/animation/rig/rigNode.ts:277`
- **Severity** Medium
- **Behavior** Baking midway through an animation can make the node jump away from the frame just baked when the animator publishes again.
- **Evidence** `bindRig.ts:249` writes the displayed frame into the document and releases the overrides. `useRigNode` then resets the seat, and the next binding reads the baked frame as its rest. `resetSeat` at `rigSeat.ts:113` clears the seat's committed pose, placement, and carried state. The animation on the seat's target remains live. Its remaining offset is published through the new binding and applied to the already-baked rest geometry, recreating the overrides.

## CORE-ANIMATION-3-04 — An exit can remove a node before it reaches its exit pose

- **Location** `packages/core/src/animation/wrappers/animateLifecycle.ts:108`
- **Severity** Medium
- **Behavior** Removing a node during a scene-backed pose tween can make it disappear short of its exit destination, or after passing it.
- **Evidence** The exit uses `tweenPose`, whose target branch at `poseHelpers.ts:120` starts a tween with `interrupt: false`. The earlier tween's remaining offset continues to contribute to the displayed pose. The exit's `onDone` removes the node as soon as the exit tween ends, even if the earlier tween still contributes an offset. For example, an exit that finishes before an existing horizontal glide finishes can remove the node at a different x-coordinate from `exitTo`.

## CORE-ANIMATION-3-05 — A skipped pose write to a single-value store is overwritten by the glide

- **Location** `packages/core/src/animation/wrappers/animateOnSetPose.ts:65`
- **Severity** Medium
- **Behavior** A write skipped by `shouldAnimate` or `skipDuringGesture` can appear immediately and then be overwritten on the next frame. The store can ultimately settle on the earlier destination.
- **Evidence** The skip branch calls `endGlide`, which leaves the glide running whenever `poseTarget` exists, then writes straight to the adapter. For the documented `createWrittenPoseTarget` store, `writtenPoseTarget.ts:32` retains the glide's committed value once it has separated from the store. The active target writes its displayed pose each frame and restores its retained committed value at rest, bypassing the skipped write.

## Files read

- `packages/core/src/animation/rig/bindRig.ts`
- `packages/core/src/animation/rig/skinBinding.ts`
- `packages/core/src/animation/wrappers/instantPose.ts`
- `packages/core/src/animation/rig/rigNode.ts`
- `packages/core/src/animation/rig/useRig.ts`
- `packages/core/src/animation/wrappers/animateLifecycle.ts`
- `packages/core/src/animation/wrappers/animateOnSetPose.ts`
- `packages/core/src/animation/wrappers/overlayAdapter.ts`
- `packages/core/src/animation/wrappers/index.ts`
- `packages/core/src/animation/rig/index.ts`
- `packages/core/src/animation/writtenPoseTarget.ts`
- `packages/core/src/animation/rig/rigSeat.ts`

<!-- done: 5 findings, files read: 12 -->
