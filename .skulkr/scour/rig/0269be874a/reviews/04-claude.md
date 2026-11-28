# rig — blind review findings

## Weight overlay colors every point "no weight" instead of gray when the active joint is not in the current rig
- where: packages/rig/src/weight/weightOverlay.ts:45 (createWeightOverlay draw), packages/rig/src/weight/useWeightTool.ts:65 (`active: state.active`)
- scenario: draw a bone (active = "joint2"), then undo it, or select a different rig node whose skeleton has no "joint2". `state.active()` still answers "joint2"; the overlay tests only `active === null`, so it calls `jointShares(skin, 'joint2', n)` and paints every dot fully cold (zero weight). The doc says the dots are gray with no joint active, and the actions themselves (`activeJoint` in weightActions.ts) already treat a joint missing from the skeleton as none. Two answers to "is a joint active" in two places.
- evidence: read
- severity: low
- fix: packages/rig/src/weight/useWeightTool.ts
- size: line
- cause: overlay reads raw state, not skeleton-filtered active joint
- confidence: sure

## Rig skeleton and weighed paths are placed by the node's own pose only, ignoring ancestor frames
- where: packages/rig/src/bone/placedRig.ts:24 (placedRig), packages/rig/src/weight/weightActions.ts:52 (weighedPaths via dataRestPath)
- scenario: a rig node inside a group that defines a frame (moved or turned group in a scene that composes frames). `placeSkeleton(local, node.pose)` and `dataRestPath(node)` use the node's local pose, never the composed world pose, so the bone/weight overlays draw at the wrong spot and `jointAt` / `brushWeights` compare the world press point against local-space joints: presses miss joints, new bones land offset, and the brush paints the wrong points. Should place through the node's world pose (the scene's `getWorldPose`).
- evidence: read
- severity: medium
- fix: packages/rig/src/bone/placedRig.ts, packages/rig/src/weight/weightActions.ts, packages/core/src/animation/rig/rigNode.ts
- size: design
- cause: local pose treated as scene space
- confidence: likely

## Tool overlays capture the consumer's `subscribe` at subscribe time and never follow a new one
- where: packages/rig/src/bone/useBoneTool.ts:62 (env.listen), packages/rig/src/weight/useWeightTool.ts:58 (listen)
- scenario: a consumer passes `subscribe` that changes identity on a later render (say, a new selection store). `listenAll(..., opts.current.subscribe)` runs once when the renderer subscribes the layer; the layer object is memoized on `[env, state, kitSettings]`, which don't change, so it is never re-subscribed. The overlay stays on the old source and stops repainting when the rig changes outside the scene. `useLatest` makes this look live when it is not.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: latest-ref read only at subscribe time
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

<!-- done: 3 findings, files read: 16 -->
