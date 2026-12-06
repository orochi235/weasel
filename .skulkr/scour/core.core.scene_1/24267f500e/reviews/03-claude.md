# Findings: core.core.scene.part1_1

## memoizeCompose serves a stale world pose when a pose override's buffer is mutated in place
- where: packages/core/src/core/scene/composeFrame.ts:181 (memoized / memoizeCompose)
- scenario: The memo keys on the parent and child pose objects and never drops an entry. A pose override is stored by reference and is meant to be mutated in place (poseOverrides.test.ts: "stores the caller's entry by reference so it can be mutated in place"; `commit` drops only the pose-keyed node memo slots), and `effectivePose` returns `overrides.read(id).pose` by reference (effectivePose.ts:326). `scenePoseReads` in canvas/sceneAdapter.ts:49 folds world poses through `memoizeCompose(scene.composition.compose)`. So under a composing strategy, a gesture that mutates a container's override buffer, or a child's, in place across frames gets the first frame's composed result back from `getWorldPose` / `worldOfStored` / the render walk's `composePose`. The child is drawn and hit-tested where it was when the drag started, when it should follow the buffer.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/composeFrame.ts, packages/core/src/canvas/sceneAdapter.ts
- size: function
- cause: identity-keyed memo over objects that are mutated in place
- confidence: likely

## carryPathBy keeps one carried copy per path, so two readers in different frames re-derive on every frame
- where: packages/core/src/core/scene/depFrame.ts:97 (carryPathBy)
- scenario: The `carried` WeakMap holds a single `{ key, path }` per source path. Take two derived nodes, such as connectors, in different containers that both depend on one node with a derived path. Each frame, reader A carries the path under matrix A and stores it, then reader B carries it under matrix B and replaces A's entry. On the next frame A gets a fresh object, and so does B. The derivation memo compares the path it read by reference (depMemo.ts `sameDep`: `path !== dep.path`), so both derivations miss and re-derive every frame, with no scene change. The doc comment says the copy is kept so that memo can hit.
- evidence: read
- severity: low
- size: function
- cause: single-slot cache keyed by path only, not by (path, matrix)
- confidence: likely

## pathFromParts joins parts under nonzero without matching their winding, so overlapping parts of opposite direction cancel
- where: packages/core/src/core/scene/derivedParts.ts:68 (concatPaths)
- scenario: Unless some part fills `evenodd`, the parts go through `joinPaths`, which concatenates contours and labels the result `fillRule: 'nonzero'` without reorienting them (geom pathOrigin.ts:101). Two parts that overlap and run in opposite directions, such as a repeat whose copy is mirrored (negative scale reverses winding) or a tween between shapes drawn in opposite directions, sum to winding 0 where they overlap. That region drops out of the derived path that picking and every `DerivedDep.path` reader see, so a click there misses a node that is painted there, and a boolean group or derivation reading the path gets a hole. Each part should keep its own fill area: union them, or orient their contours alike before joining.
- evidence: read
- severity: medium
- size: function
- cause: nonzero join assumes all parts share a winding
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

<!-- done: 3 findings, files read: 25 -->
