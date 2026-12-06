# Findings: core.core.scene.part1_1

## memoizeCompose answers a stale world pose after a pose override is mutated in place
- where: packages/core/src/core/scene/composeFrame.ts:181 (memoized / memoizeCompose)
- scenario: the memo keys only on the identity of the parent and child pose objects. `effectivePose` returns a pose override's buffer by reference (`effectivePose.ts:326`), and overrides are meant to be rewritten in place each frame (`poseOverrides.test.ts:93`, `nodeMemo.ts:180`, `derivedPainter.ts:27`). `sceneAdapter.ts:49` wraps `scene.composition.compose` in `memoizeCompose` and uses it for `getWorldPose`, `worldOfStored` and the render walk's `composePose`. So when a gesture drags a container by rewriting its override pose `{x, y, …}` in place and commits, `compose(sameParentBuffer, child)` returns the cached world pose from the first frame: the children's world poses, and anything else read through the adapter's world pose (hit tests, bounds, selection chrome), stay at the old place while the container moves. The same happens for a node whose own override buffer is mutated in place, composed under an unchanged parent. Expected: world poses that follow the mutated values. Other memos in the repo handle in-place mutation with `snapshotPose`/`samePoseValue` or by dropping slots on `overrides.commit()`. This WeakMap is private, so neither commit nor anything else can clear it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/composeFrame.ts, packages/core/src/canvas/sceneAdapter.ts
- size: function
- cause: identity-keyed memo over pose buffers that are mutated in place
- confidence: likely

## Files read
packages/core/src/core/scene/NodeProperties.ts
packages/core/src/core/scene/NodeRouting.ts
packages/core/src/core/scene/annotation.ts
packages/core/src/core/scene/anyScene.ts
packages/core/src/core/scene/appliedLog.ts
packages/core/src/core/scene/arrivalTypes.ts
packages/core/src/core/scene/arrivalWindow.ts
packages/core/src/core/scene/arrivals.ts
packages/core/src/core/scene/booleanGroup.ts
packages/core/src/core/scene/booleanOfChildren.ts
packages/core/src/core/scene/boundOps.ts
packages/core/src/core/scene/carryDescendants.ts
packages/core/src/core/scene/clipNothing.ts
packages/core/src/core/scene/composeFrame.ts
packages/core/src/core/scene/composePose.ts
packages/core/src/core/scene/declaredFieldSetters.ts
packages/core/src/core/scene/depFrame.ts
packages/core/src/core/scene/depMemo.ts
packages/core/src/core/scene/dependents.ts
packages/core/src/core/scene/derivedParts.ts
packages/core/src/core/scene/derivedPath.ts
packages/core/src/core/scene/docValues.ts
packages/core/src/core/scene/documentOf.ts
packages/core/src/core/scene/editMode.ts
packages/core/src/core/scene/editPass.ts

<!-- done: 1 findings, files read: 25 -->
