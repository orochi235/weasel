## Returning children keep an obsolete arrival position
- where: packages/core/src/core/scene/arrivalWindow.ts:180 (noteDeparture)
- scenario: In one batch, move A into a container, move A back out, move B in, then move A in again. Both children finish inside, but the handler receives [A, B] because A retained its first slot. The surviving arrivals occurred in order [B, A], which matters to handlers that place new children in arrival order.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pending arrival survives departure
- confidence: sure

## An old disposer can clear a newer installation of the same arrival handler
- where: packages/core/src/core/scene/arrivalWindow.ts:166 (setHandler)
- scenario: Register a shared layout callback, register it again for a new owner, then dispose the first registration. The function equality check clears the active second registration, and later drops bypass the installed handler.
- evidence: read
- severity: low
- fix:
- size: function
- cause: callback identity used as registration identity
- confidence: sure

## Reading a dependency's children twice can discard a path the derivation used
- where: packages/core/src/core/scene/depMemo.ts:80 (RecordedDep.children)
- scenario: A derivation uses dep.children[0].path for its output, then accesses dep.children again to check the child count. The second read replaces the first child record. If the first child's path later changes because an external source moves, with its own pose, data and layer unchanged and no invalidation pushed to the reader, the memo still matches and returns the old result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child read record replaced on every access
- confidence: sure

## Nested path reads in separate scenes can trigger a false dependency cycle
- where: packages/core/src/core/scene/derivedPath.ts:68 (resolveDerivedPath)
- scenario: Load two scenes from the same document, then have a live derivation consult the original scene's derived path for the matching node ID. While resolving the live node, the original node returns null without evaluating its derivation. The nodes are separate objects and the original derivation need not read back from the live scene.
- evidence: read
- severity: low
- fix:
- size: function
- cause: process-wide recursion guard keyed by node ID
- confidence: sure

## A reentrant scene subscriber can erase a committed reflow notification
- where: packages/core/src/core/scene/arrivalWindow.ts:112 (open)
- scenario: An op-driven edit settles nonempty layout moves. Before runEdit calls emitReflow, outerOps.apply exits its deferred notification hold and a scene subscriber starts another edit. Opening that edit clears the first edit's pending moves. onReflow listeners miss the first reflow even though its poses landed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/outerOps.ts
- size: design
- cause: shared pending reflow across reentrant edits
- confidence: sure

## Carrying a container in an absolute-pose scene skips its children
- where: packages/core/src/core/scene/carryDescendants.ts:52 (carriedDescendants)
- scenario: A layout translates a container in a scene using IDENTITY_POSE_COMPOSITION. The immediate child's nearest declared frame is the container, so the helper skips the child as if the container carried it. Identity composition leaves the child at its previous world position, and deeper descendants are skipped for the same reason.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame traversal ignores composition closure
- confidence: sure

## A clipped group contributes invisible geometry to a boolean result
- where: packages/core/src/core/scene/booleanOfChildren.ts:32 (operandOf)
- scenario: Put a rectangle in a group whose box clip cuts the rectangle in half, then use the group as a boolean union operand. The result fills the whole rectangle because operandOf unions the child outlines without the group clip. The group's operand should cover the portion the group shows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group operand ignores its child clip
- confidence: sure

## Rebasing a singular dependency applies its surviving scale twice
- where: packages/core/src/core/scene/depFrame.ts:72 (carryDepPath)
- scenario: An explicit dependency has a 2D transform [0, 0, 0, 2] and a derived path, and its reader lives in a translated frame. The path already has the dependency's vertical scale. The source inverse fails, so carryDepPath translates the already-scaled path and then applies the rebased pose's vertical scale of 2 again. In the reader's frame only the translation should change the path.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/effectivePose.ts
- size: design
- cause: frame change reconstructed from a singular operand pose
- confidence: sure

## An even-odd part drops unrelated open strokes from the aggregate path
- where: packages/core/src/core/scene/derivedParts.ts:69 (concatPaths)
- scenario: Return pathFromParts with an even-odd donut and a separate open, stroke-only line. The painter still paints the line from its saved part, but the aggregate path is a fill union, which discards the unfilled open line. Bounds, picking and another derivation reading the path lose that painted geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill-only union replaces the compound path
- confidence: sure

## Edit-pass operations on external state survive undo and a refused batch
- where: packages/core/src/core/scene/editPass.ts:131 (run)
- scenario: A scene edit pass returns an invertible op that updates an external store without a kit scene write. The pass invokes apply directly. Undo of a scene.batch restores the scene but never runs the external op's inverse. If a later pass throws, the kit log rolls back scene changes while the external write still survives.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: pass ops bypass recording and rollback
- confidence: sure

## A caught rollback leaves failed writes in the edit-pass summary
- where: packages/core/src/core/scene/editPass.ts:158 (note)
- scenario: Inside scene.batch, call applyBatch with one op that changes A's data and a second op that throws. Catch the error and successfully change B. The inner rollback restores A and truncates the recorded ops, but passes still see A in dataChanged alongside B and can make follow-up edits based on a write that never landed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: design
- cause: summary writes have no savepoint
- confidence: sure

## A caught rollback still triggers layout for the reverted container
- where: packages/core/src/core/scene/arrivalWindow.ts:172 (noteArrival)
- scenario: An outer scene.batch catches a failed inner applyBatch that moved a child into G before its next op threw. The rollback moves the child back. settle filters the pending arrival out but still reports G in changed, so a layout handler can restack G or refuse the outer batch even though no surviving write touched G.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: design
- cause: arrival tracking has no rollback savepoint
- confidence: sure

## Opposite winding cancels an area painted by two separate parts
- where: packages/core/src/core/scene/derivedParts.ts:70 (concatPaths)
- scenario: Supply two filled nonzero polygons with overlapping areas and opposite winding, as when one copy is mirrored. Their individual paints cover the overlap, but the aggregate joins their contours into one nonzero fill. Winding sums to zero in the overlap, so a subsequent boolean using the aggregate sees a hole that the parts did not paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent fills merged as a single winding group
- confidence: sure

## Merging a large successful nested edit can throw and roll it back
- where: packages/core/src/core/scene/appliedLog.ts:54 (atomically)
- scenario: A scene.batch runs an untracked import containing several hundred thousand successful scene writes. The nested log spreads the entire array as arguments to push when handing it to the outer log. Once the JavaScript engine's argument limit is exceeded, the handoff throws a RangeError and rolls back the import.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded array spread into a function call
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

<!-- done: 14 findings, files read: 25 -->
