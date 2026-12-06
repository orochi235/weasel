## Rejoining a container can put a child ahead of an earlier arrival
- where: packages/core/src/core/scene/arrivalWindow.ts:176 (noteDeparture)
- scenario: In one batch, move A into a container, move A out, move B in, then move A back in. The handler receives A then B because the first departure leaves A in the arrival list and the second arrival deduplicates it. The surviving arrivals occurred in the order B then A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: departed new arrivals keep their original list positions
- confidence: sure

## Closing an arrival window retains the last edit's tracking collections
- where: packages/core/src/core/scene/arrivalWindow.ts:147 (abandon)
- scenario: Touch thousands of containers in a batch on a scene that stays open and idle afterward. The closed window still holds every touched ID in changed. If the batch throws before settlement, it also retains the departure lists. Closing the window should release its edit-local collections.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete window teardown
- confidence: sure

## An old arrival-handler disposer can clear a newer installation
- where: packages/core/src/core/scene/arrivalWindow.ts:163 (setHandler)
- scenario: Install a shared handler, replace it or clear it, then install that same function again. Invoking the first installation's disposer clears the current handler because both installations use the same function identity. The next edit skips the current handler.
- evidence: read
- severity: low
- fix:
- size: function
- cause: remover checks callback identity instead of installation identity
- confidence: sure

## A large nested edit can throw while merging its rollback log
- where: packages/core/src/core/scene/appliedLog.ts:54 (atomically)
- scenario: An outer batch runs a nested untracked bulk import that applies hundreds of thousands of kit ops. The import body succeeds, but spreading the log as function arguments exceeds the JavaScript engine's argument limit and causes the import to roll back.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded spread into a function call
- confidence: sure

## A boolean group can paint its single operand's per-part colors
- where: packages/core/src/core/scene/booleanOfChildren.ts:59 (booleanOfChildren)
- scenario: Leave one visible, upright multi-part effect under a union group with its own fill and stroke. The fast path returns the operand's exact Path object. The derived painter finds the operand's part metadata on that object and uses its per-part paints instead of the boolean group's paint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: geometry fast path retains operand paint metadata
- confidence: sure

## A clipped group contributes geometry outside its clip to a boolean
- where: packages/core/src/core/scene/booleanOfChildren.ts:30 (operandOf)
- scenario: Use a group clipped to a small rectangle as a subtract operand. Put a larger rectangle in the clipped group. Subtraction cuts the whole larger rectangle because operandOf unions the raw child outlines. The group operand is documented as the union of what it shows.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/ownClip.ts
- size: design
- cause: group operands ignore their declared child clip
- confidence: sure

## A nested derived-path read can report a false cycle across scenes
- where: packages/core/src/core/scene/derivedPath.ts:68 (resolveDerivedPath)
- scenario: A derivation in scene A reads a template path from scene B, and both scenes contain a distinct node with the same ID, as when a document is cloned. If the A node is resolving, the B read returns null even with an acyclic dependency graph.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: module-wide cycle guard keys on scene-local IDs
- confidence: sure

## Reading dependency children twice can erase a path read from the memo key
- where: packages/core/src/core/scene/depMemo.ts:80 (RecordedDep.children)
- scenario: A derivation first reads a grandchild's path through dep.children, then reads dep.children again to compute its count. The second getter replaces the child record. If the grandchild's shown path changes while its node, pose and data stay stable and no invalidation is pushed, the memo can return geometry from its old path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: repeated child lookup replaces recorded reads
- confidence: sure

## Edit-pass operations outside the scene are dropped from undo
- where: packages/core/src/core/scene/editPass.ts:131 (run)
- scenario: A pass returns an invertible op that updates an external store through its adapter without writing a kit op. The edit runs it, but a recorder batch stores only kit ops. The op-driven path records either captured kit ops or the edit-pass wrapper, whose inverse is a no-op and whose later apply has no open summary. Undo leaves the external write in place.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: direct apply discards the returned op's history and inverse
- confidence: sure

## A failed inner op batch can report rolled-back changes to edit passes
- where: packages/core/src/core/scene/editPass.ts:158 (note)
- scenario: In a scene.batch callback, call applyBatch with an op that writes a node pose followed by an op that throws. Catch the error and finish the outer batch. Recorder.join reverts the pose and truncates its ops, but the pass still receives the node in posed and can commit a follow-up based on a change that failed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: design
- cause: edit summary has no rollback checkpoint
- confidence: sure

## Rollback can trigger layout on a container whose edit failed
- where: packages/core/src/core/scene/arrivalWindow.ts:132 (settle)
- scenario: Inside scene.batch, catch an applyBatch failure after its first op moves a child between containers. The inner rollback restores the old parent. Settlement filters out the stale move records but leaves both containers in changed. A handler can reflow either container or refuse the unrelated edits that the outer batch goes on to make.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: design
- cause: arrival window has no rollback checkpoint
- confidence: sure

## Descendants stay behind when explicitly carried under absolute-pose composition
- where: packages/core/src/core/scene/carryDescendants.ts:52 (carriedDescendants)
- scenario: A layout moves a group in a scene using IDENTITY_POSE_COMPOSITION and calls carriedDescendants to translate its children by the same delta. The helper skips a child of an ordinary group because it finds the root as an ancestor frame. Identity composition leaves the child's world pose unchanged, so the helper needs to return a translated pose for it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame ownership check ignores composition closure
- confidence: sure

## Opposite winding can erase the combined outline of visible parts
- where: packages/core/src/core/scene/derivedParts.ts:68 (concatPaths)
- scenario: Return two overlapping closed paths as separately filled parts, with one wound clockwise and the other counterclockwise, both using nonzero fill. They paint independently, but joinPaths puts them into one nonzero compound path whose winding cancels in the overlap. A reader using the returned silhouette can exclude an area both parts visibly fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compound nonzero winding used for independently filled parts
- confidence: sure

## Rebasing a singular dependency can collapse an already flattened path again
- where: packages/core/src/core/scene/depFrame.ts:69 (carryDepPath)
- scenario: A child with a rectangular path override has a singular transform that flattens it along local X and a 90-degree rotation. Its parent translates it into the reader's frame. The dependency path is already a vertical segment, but the inverse of the child's pose frame is unavailable, so carryDepPath applies the destination's singular frame directly and projects the segment to a point. The translated result should remain a segment.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/effectivePose.ts
- size: design
- cause: reconstructing a frame change from a singular node pose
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
