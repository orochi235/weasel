## A failed nested edit leaves its resize anchor in the enclosing edit summary
- where: packages/core/src/core/scene/editPass.ts:152 (refill)
- scenario: In a batch with edit passes installed, resize a node with an anchor, then attempt a different anchored resize in a nested batch that throws and whose error you catch. The pose rolls back and the outer pass still sees the node in posed, but poseAnchors reports the failed resize's anchor. An output-grid pass can then quantize around the wrong side. The summary should report the anchor of the outer resize.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: summary savepoint restoration omits poseAnchors
- confidence: sure

## Child-version bookkeeping retains deleted container IDs indefinitely
- where: packages/core/src/core/scene/childrenVersions.ts:117 (catchUp)
- scenario: In a long-lived scene, add a group with a child, render or read childrenVersion, then delete the group and read again. Repeat with new IDs. Every group leaves an entry in versions. Removing a group marks its surviving parent and never purges the group's entry. A reader that keeps up with the bounded journal never takes the unknown-span branch that clears the map.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneTouches.ts
- size: function
- cause: the versions map has no deletion path during normal catch-up
- confidence: sure

## Opposite lobes of a self-crossing part can cancel another part's fill
- where: packages/core/src/core/scene/derivedParts.ts:76 (concatPaths)
- scenario: Return pathFromParts with a closed, nonzero bow-tie path such as M0 0 L20 20 L0 20 L20 0 Z and a small rectangle entirely inside its negatively wound lobe. The bow-tie's signed area is zero, so the fast path joins it unchanged with the positively wound rectangle. The rectangle's interior becomes a hole in the combined path used for picking and derivations, although the painter draws both filled parts there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: net signed area is treated as proof of uniform winding
- confidence: sure

## A nested node can be declared the page run and then ignored by page lookup
- where: packages/core/src/core/scene/declaredFieldSetters.ts:79 (createDeclaredFieldSetters)
- scenario: Call scene.setPageRun on an upright group nested under another group. The setter records pageRun on the nested node and makes the write undoable, but pageRunOf scans scene.roots only and reports no run. The setter, which declares a root as the run, should refuse the nested target.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the setter checks tilt without checking root membership
- confidence: sure

## Nested leave-and-return loses the final arrival order
- where: packages/core/src/core/scene/arrivalWindow.ts:282 (mergeIn)
- scenario: In a batch, move A into a container, then in an untracked call move A out, move B in, and move A back in. A was already in the container when the nested window opened, so the nested departure and return cancel and only B is carried back. The handler sees A then B. Running the same moves in one window sees B then A, since A's departure removes its first arrival and its return appends it. A handler that places arrivals in sequence lays out the same moves differently.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: nested arrival deltas discard ordering information needed by the enclosing window
- confidence: sure

## Boolean operands turn an already turned path override a second time
- where: packages/core/src/core/scene/booleanOfChildren.ts:72 (operandOf)
- scenario: Give a data.path child of a boolean group a 90-degree pose and a path override showing its unturned 40×10 box. SceneDep.path and SlotDep.path apply the turn before handing it to the boolean. The outline reader then passes that path to the data-path painter as an unturned silhouette and bakes the pose again. The boolean uses a horizontal outline where the shown child is vertical.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/core/scene/builtInOutlines.ts
- size: design
- cause: the outline reader confuses painted dependency paths with painter-local paths
- confidence: sure

## Deleting a group can leave its own child-list version unchanged
- where: packages/core/src/core/scene/childrenVersions.ts:112 (catchUp)
- scenario: Read childrenOf and childrenVersion for a populated group, then remove the group and read both again by ID. childrenOf now answers empty. The removal journal names the removed nodes as content and the group's former parent as a changed parent. Since the removed nodes can no longer be looked up, catchUp never advances the group's own version, so a version-keyed reader can reuse the old child list.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sceneTouches.ts
- size: function
- cause: subtree removal journals the outer detachment but omits the child lists that disappear
- confidence: sure

## Reflow reports a move when a handler returns the unchanged pose
- where: packages/core/src/core/scene/arrivalWindow.ts:238 (settle)
- scenario: Install an arrival handler that returns all child placements, including a child already in its assigned slot. The unlocked child's equal from and to go into the reflow report even though the pose write elides. If every placement is unchanged, listeners still receive a reflow event. The same placement on a locked child is already discarded, and the listener contract reports poses the settle actually wrote.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pose equality is checked only for locked nodes
- confidence: sure

## Files read

packages/core/src/core/scene/NodeProperties.ts
packages/core/src/core/scene/NodeRouting.ts
packages/core/src/core/scene/ancestorClimb.ts
packages/core/src/core/scene/annotation.ts
packages/core/src/core/scene/anyScene.ts
packages/core/src/core/scene/appliedLog.ts
packages/core/src/core/scene/arrivalTypes.ts
packages/core/src/core/scene/arrivalWindow.ts
packages/core/src/core/scene/arrivals.ts
packages/core/src/core/scene/booleanGroup.ts
packages/core/src/core/scene/booleanOfChildren.ts
packages/core/src/core/scene/boundOps.ts
packages/core/src/core/scene/builtInOutlines.ts
packages/core/src/core/scene/carryDescendants.ts
packages/core/src/core/scene/childList.ts
packages/core/src/core/scene/childrenVersions.ts
packages/core/src/core/scene/clipNothing.ts
packages/core/src/core/scene/composeFrame.ts
packages/core/src/core/scene/composePose.ts
packages/core/src/core/scene/declaredFieldSetters.ts
packages/core/src/core/scene/depFrame.ts
packages/core/src/core/scene/depMemo.ts
packages/core/src/core/scene/departedPoses.ts
packages/core/src/core/scene/dependents.ts
packages/core/src/core/scene/derivedParts.ts
packages/core/src/core/scene/derivedPath.ts
packages/core/src/core/scene/docValues.ts
packages/core/src/core/scene/documentOf.ts
packages/core/src/core/scene/drawnAs.ts
packages/core/src/core/scene/drawnParts.ts
packages/core/src/core/scene/editMode.ts
packages/core/src/core/scene/editPass.ts

<!-- done: 8 findings, files read: 32 -->
