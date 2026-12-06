## memoizeCompose caches on pose object identity, so a pose override buffer mutated in place returns a stale world pose
- where: packages/core/src/core/scene/composeFrame.ts:181 (memoized / memoizeCompose)
- scenario: `sceneToAdapter`'s pose reads (`packages/core/src/canvas/sceneAdapter.ts:49`) fold world poses through `memoizeCompose(scene.composition.compose)`, and their `getPose` returns `effectivePose`. That function returns an override's `pose` by reference (`effectivePose.ts:326`). Overrides are built to be rewritten in place each frame: `poseOverrides.test.ts:17` and `:93` test exactly that, and `derivedPainter.ts:27` keys on values for this reason. A gesture that holds one override buffer for a container and rewrites its `x`/`y` each frame hands `compose` the same parent object every frame. The `WeakMap<parent, WeakMap<child, result>>` then answers the result from the first frame, so `getWorldPose`, `worldOfStored` and the render walk's `composePose` put the container's children at the pose they had when the gesture started. The same happens when the child's buffer is the one mutated. What should happen: the fold should follow the buffer's current values, by keying on a value snapshot like `samePoseValue`, or by dropping the memo on the override generation.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/composeFrame.ts, packages/core/src/canvas/sceneAdapter.ts
- size: function
- cause: identity memo over mutable pose buffers
- confidence: likely

## A refusal caused by a departure or a resize throws SceneArrivalRefused with an empty `arrivals` map and a blank message
- where: packages/core/src/core/scene/arrivalWindow.ts:142 (settle)
- scenario: `settle` asks the handler whenever `landed` or `touched` is non-empty. Suppose an edit only removes a child from a laid-out container, or only resizes one, and the handler refuses it (say, a container that must keep a minimum number of children). Then `landed` is empty and the code throws `new SceneArrivalRefused(landed)`. The error's `arrivals` is an empty map, and its message reads `Scene:  refused the nodes joining it`, which names no container. A caller of `batch` or a bare `remove` that inspects `err.arrivals` to report which container refused finds nothing. What should happen: the error should name the containers in `touched` and the departures that caused the refusal, or carry them in a field of their own.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/arrivals.ts
- size: function
- cause: error built from arrivals only
- confidence: sure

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

<!-- done: 2 findings, files read: 25 -->
