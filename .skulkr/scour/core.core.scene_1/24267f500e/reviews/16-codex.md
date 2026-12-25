## Rolled-back edits leave stale layout baseline poses
- where: packages/core/src/core/scene/arrivalWindow.ts:264 (restore)
- scenario: Inside an open arrival window, a nested edit resizes a container and fails, and the outer edit catches the error. The restored mark drops the container from changed but leaves its entry in before. If the outer edit then changes another container, the handler receives a baseline for the rolled-back container despite the documented correspondence with changed. If the outer edit later deletes and recreates that ID and changes it, the new container can also inherit the old baseline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arrival savepoint omits the baseline map
- confidence: sure

## The combined derived outline can fill a stroke-only open part
- where: packages/core/src/core/scene/derivedParts.ts:74 (concatPaths)
- scenario: Derive two disjoint three-point open polylines, one with openFill 'close' and one with openFill 'none'. With the closing part first, the winding shortcut passes both to joinPaths, which assigns the first open part's policy to the entire path. A downstream boolean or area test sees a filled triangle where the second part has no filled area. Reversing the order can instead lose the first triangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: winding shortcut merges incompatible open-fill policies
- confidence: sure

## A caught failed batch can leave later edit passes reading an abandoned summary
- where: packages/core/src/core/scene/editPass.ts:181 (run)
- scenario: In a scene.batch edit, an edit pass calls scene.applyBatch with a pose change followed by an op that throws, catches the error, and returns a different pose op. The recorder rolls back the failed change and restore replaces collecting, but run still holds the old summary. The next pass sees the rolled-back pose id and misses the successful pose op returned by the first pass.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: run retains the summary object across savepoint restoration
- confidence: sure

## Changing an operand group's clip leaves a cached boolean outline stale
- where: packages/core/src/core/scene/declaredFieldSetters.ts:60 (createDeclaredFieldSetters)
- scenario: Render a boolean union containing an ordinary group with a child extending outside the group's box. Call scene.setClip on the operand group with 'outline'. Its children now clip to its box, but the enclosing union can retain the protruding outline. The clip op mutates the same node without invalidating its dependents, and the dependency memo does not compare clip. Undo and redo use the same write path.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneEdits.ts
- size: function
- cause: clip writes omit derived dependency invalidation
- confidence: sure

## A failed untracked move drops a successful arrival from the outer edit
- where: packages/core/src/core/scene/arrivalWindow.ts:247 (noteDeparture)
- scenario: In a batch, move A and then B into a container. In a nested scene.untracked callback, move A out and throw, then catch that error in the batch. Atomic rollback puts A back, but the pending arrival for A was removed by noteDeparture and rollback bypasses noteArrival. The final handler is told only B arrived. An arrival-order layout can therefore place or accept only B even though both moves landed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: function
- cause: nested untracked rollback skips arrival savepoint restoration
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
packages/core/src/core/scene/drawnAs.ts
packages/core/src/core/scene/drawnParts.ts
packages/core/src/core/scene/editMode.ts
packages/core/src/core/scene/editPass.ts

<!-- done: 5 findings, files read: 27 -->
