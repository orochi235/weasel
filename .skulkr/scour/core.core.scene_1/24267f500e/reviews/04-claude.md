## memoizeCompose keys on pose object identity, so an override pose mutated in place returns a stale composed pose
- where: packages/core/src/core/scene/composeFrame.ts:176 (memoized / memoizeCompose)
- scenario: The render walk's `composePose` is `memoizeCompose(scene.composition.compose)` (canvas/sceneAdapter.ts:49), fed by `effectivePose`, which answers the override's `pose` object. `poseOverrideTypes.ts` tells writers to hoist one entry per node, mutate its `pose` in place every frame, and `commit()`. `commit` drops the node's pose-keyed memo slots (poseOverrides.ts `invalidate`) but cannot reach this WeakMap, which keys on `(parent object, child object)` and caches the first result forever. A gesture that drags a container this way mutates the container's override pose; each frame `compose(sameParentObj, childPose)` hits the memo and answers the child's world pose from the first frame, so the children stay put (or `getWorldPose` answers a stale position) while the container moves. It should recompute when the parent's value changes.
- evidence: read (traced sceneAdapter → effectivePose override branch → poseOverrides.read returning the ply's pose reference; did not confirm whether the ply fold copies the pose)
- severity: medium
- fix: packages/core/src/core/scene/composeFrame.ts, packages/core/src/core/scene/poseOverrides.ts
- size: function
- cause: identity-keyed memo over mutable override poses
- confidence: likely

## carryPathBy holds one carried copy per source path, so two readers in different frames thrash it every frame
- where: packages/core/src/core/scene/depFrame.ts:97 (carryPathBy)
- scenario: Two derived nodes in different containers (e.g. two connectors under differently posed groups) both depend on the same shape. Each reads the dep's path through `carryDepPath` with its own matrix. `carried` keeps one `{ key, path }` per source path, so reader A's call evicts B's entry and vice versa; every read returns a fresh `Path`. The doc says the copy is kept because "a derivation's memo compares the path it read by reference" (`sameDep` in depMemo.ts compares `record.paths[i] !== dep.path`), so both derivations miss their memo and re-derive every frame, and any paint memo keyed on the path misses too. Should keep a copy per (path, matrix).
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/depFrame.ts
- size: function
- cause: single-slot cache per path key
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

<!-- done: 2 findings, files read: 25 -->
