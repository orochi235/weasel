## memoizeCompose answers a stale world pose for a pose override mutated in place
- where: packages/core/src/core/scene/composeFrame.ts:181 (memoized / memoizeCompose)
- scenario: the overrides table stores a caller's entry by reference and supports mutating its pose in place then calling `commit()` (poseOverrides.test.ts:17, :93, :128); `effectivePose` returns that buffer itself (effectivePose.ts:326-327). `sceneAdapter.ts:49` folds world poses through `memoizeCompose`, whose WeakMap keys on the parent and child *objects*. A child whose override buffer has its `x` changed in place, under an unchanged parent frame, hits the memo and gets the world pose computed for the old `x`; `commit()` drops `nodeMemo` slots but nothing clears this table. Should answer the composed pose of the current values (or key/invalidate by value or generation).
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/composeFrame.ts, packages/core/src/canvas/sceneAdapter.ts
- size: function
- cause: memo keyed on object identity of mutable pose buffers
- confidence: likely

## sceneDependentsOf answers nodes that do not derive from `id`
- where: packages/core/src/core/scene/dependents.ts:17 (sceneDependentsOf)
- scenario: it filters `scene.removalClosure([id])`, which also holds every dependent of `id`'s descendants and every descendant of a dependent (nodeStore.ts:178-193). For a connector C with `dependsOn: [id, other]` that has a label child L, `sceneDependentsOf(scene, id)` returns `[C, L]`; L names nothing in `dependsOn`. Likewise a connector attached to a child of a group `id` is returned for the group. The doc promises "nodes that list `id` in their `dependsOn`, directly or through others"; path-edit extensions read it through `PathEditFinishCtx.dependents` / `PathTransformFinishCtx.dependents` (pathEditCommits.ts:41, :143) and act on nodes that are not dependents.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/dependents.ts (walk `scene`'s dependents index transitively instead of the removal closure)
- size: function
- cause: removal cascade used as dependency relation
- confidence: likely

## An edit pass hears a node as added (or posed, data-changed) after the same edit removed it
- where: packages/core/src/core/scene/editPass.ts:153 (noteInto / snapshot)
- scenario: one batch adds node N, sets its pose, then removes it (or a pass before it removes it). The summary handed to each pass has N in `added`, `posed` and `removed` at once; a pass that writes ops for `added`/`posed` ids (e.g. `ops.setPose(N, …)`) targets a node that no longer exists and its op throws, reverting the whole edit. The arrival window filters its lists against what landed (`heldMoves`, arrivalWindow.ts:142-148); the edit-pass summary does not.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/editPass.ts
- size: function
- cause: summary not reconciled against removals
- confidence: likely

## SceneArrivalRefused from a refusal over departures or resizes only carries no arrivals and a malformed message
- where: packages/core/src/core/scene/arrivalWindow.ts:151 (settle)
- scenario: a handler returns `null` for an edit with no arrivals (only a child removed or a container resized, `landed.size === 0`, `touched.size > 0`). `new SceneArrivalRefused(landed)` gets an empty map, so the thrown error reads `Scene:  refused the nodes joining it` and `arrivals` names nothing, though the refusal concerned `touched`/`left`.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/arrivalWindow.ts, packages/core/src/core/scene/arrivals.ts
- size: line
- cause: error built only from arrivals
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

<!-- done: 4 findings, files read: 25 -->
