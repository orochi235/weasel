## Child versions retain deleted container IDs
- where: packages/core/src/core/scene/childrenVersions.ts:117 (catchUp)
- scenario: Keep a scene open and repeatedly add a fresh group, insert a child, read childrenVersion to catch up, and delete the group. The map keeps an entry for every such group after deletion, even when the reader stays up to date. Its size should track live containers.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: version entries are only cleared when the reader falls behind the journal
- confidence: sure

## A failed nested batch can erase or replace a resize anchor seen by edit passes
- where: packages/core/src/core/scene/editPass.ts:152 (refill)
- scenario: In an outer scene.batch, resize a node with setPose and a right-edge anchor. In a nested batch resize it again with a left-edge anchor, throw, and catch the exception in the outer batch. The nested pose rolls back and the outer edit pass still sees the node as posed, but it receives the left-edge anchor. A quantizing pass can move the wrong edge of the surviving resize.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: savepoint restoration refills the sets but omits poseAnchors
- confidence: sure

## A self-crossing part can cut a hole in the combined derived outline
- where: packages/core/src/core/scene/derivedParts.ts:98 (windingOf)
- scenario: A path derivation returns pathFromParts with a closed, nonzero bow tie such as M0 0 L20 20 L0 20 L20 0 Z and a small ordinary rectangle wholly inside its negatively wound top lobe. The bow tie has zero net signed area, so the fast join keeps both orientations. Its top lobe cancels the rectangle's positive winding on the overlap. The independently filled parts still paint there, while the combined outline used for region tests has a hole.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: net signed area does not establish uniform winding across a self-crossing contour
- confidence: sure

## A nested arrival handler sees old poses for containers deferred to the enclosing edit
- where: packages/core/src/core/scene/arrivalWindow.ts:276 (carveOut)
- scenario: Install an arrival handler and edit container A in an outer batch. Then resize A and B in a nested scene.untracked call. The nested settle correctly leaves A out of changed so the outer settle owns it, but before still includes A alongside B. An arrival handler using the documented before map to process resized containers can process A in both settles.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: carving out a changed container copies its before entry without removing it
- confidence: sure

## setPageRun accepts a nested group that page lookup cannot find
- where: packages/core/src/core/scene/declaredFieldSetters.ts:80 (set)
- scenario: Add an upright group inside another group in an unpaged scene, then call scene.setPageRun on the inner group with ordinary run settings. The call succeeds and stores pageRun, but pageRunOf and isPaged only inspect roots and still report no page run. The setter should refuse the nested target.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: page-run declaration checks tilt without checking the parent
- confidence: sure

## A painted structural group's own outline disappears when used as a boolean operand
- where: packages/core/src/core/scene/booleanOfChildren.ts:70 (operandOf)
- scenario: Give a structural group a filled data.path and put it under a boolean group along with a disjoint rectangle. The path painter draws the structural group's own path when the group is shown on its own, but boolean union drops that outline and keeps only the rectangle if the structural group has no children. With children, only their clipped union survives. The operand should include the group's own outline, which is drawn outside its own child clip.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the group operand branch only gathers child outlines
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

<!-- done: 6 findings, files read: 32 -->
