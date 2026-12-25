## Moving an implicit anchor can reopen its closed curve
- where: packages/core/src/interactions/actions/edit-anchors/geometry.ts:120 (translateAnchor)
- scenario: For a path such as `M0 0 Q5 10 0 0 Z L10 0`, translating the implicit start of the line changes the shared M coordinate alone. The preceding quadratic still ends at the old point, so Z acquires a straight closing edge and enumeration now exposes an extra anchor. An edit of the shared point should preserve the closed curve's coincident endpoints and anchor numbering.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/edit-anchors/geometry.test.ts
- size: function
- cause: shared opening coordinate loses closing endpoint association
- confidence: sure

## Moving a group between pages bypasses admission for its nested followers
- where: packages/core/src/interactions/actions/admitsChild.ts:33 (followerPages)
- scenario: On page 1, group a connector with one of its endpoint shapes, leaving its other endpoint beside the group. Drag the group to page 2. The admission check only evaluates the group's own dependsOn, so it admits the group even though the connector now spans pages and belongs in the run. The follower rehoming pass skips the moving group's entire subtree, leaving the connector on page 2.
- evidence: read
- severity: medium
- fix: packages/core/src/core/pages/pagePlacement.ts
- size: function
- cause: follower validation examines only moved roots
- confidence: sure

## Batched moves add a parent and child translation together
- where: packages/core/src/interactions/actions/moveNodes.ts:127 (moveEachOps)
- scenario: Pass a frame group with dx 10 as the first entry and its child with dx 20 as the second. The first target list contains only the group, leaving the child unclaimed. The second list writes the child 20 units in its stored frame, and the parent carries it another 10 units. The documented first-entry rule promises 10 units for the child.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/moveNodes.test.ts
- size: function
- cause: deduplication tracks pose writes instead of carried nodes
- confidence: sure

## Admission can throw when the destination was removed
- where: packages/core/src/interactions/actions/admitsChild.ts:50 (childVerdict)
- scenario: A consumer using the exported childVerdict keeps a container id from a drag hover, removes the container during the drag, then checks admission against that id in a composing scene. The lookup returns undefined, but drawsFlat still passes the id to frameInverts. The pose adapter treats the missing id as a frame and requireDocumentPose throws. A missing destination should decline the drop.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/admitsChild.test.ts
- size: line
- cause: missing destination reaches frame lookup
- confidence: sure

## Files read

packages/core/src/interactions/actions/actionGroups.ts
packages/core/src/interactions/actions/actionParamSchema.ts
packages/core/src/interactions/actions/actionParams.extension.fixture.ts
packages/core/src/interactions/actions/actionParams.typetest.ts
packages/core/src/interactions/actions/admitsChild.ts
packages/core/src/interactions/actions/canSwap.ts
packages/core/src/interactions/actions/defaultCommitAdapter.ts
packages/core/src/interactions/actions/depSchema.ts
packages/core/src/interactions/actions/drawnBoxes.ts
packages/core/src/interactions/actions/dropVerdict.ts
packages/core/src/interactions/actions/duplicateOffset.ts
packages/core/src/interactions/actions/edit-anchors/geometry.ts
packages/core/src/interactions/actions/edit-anchors/params.ts
packages/core/src/interactions/actions/editAnchorsDep.ts
packages/core/src/interactions/actions/editDeps.ts
packages/core/src/interactions/actions/engineDeps.ts
packages/core/src/interactions/actions/finiteFrame.ts
packages/core/src/interactions/actions/followerMoves.ts
packages/core/src/interactions/actions/geometryProjection.ts
packages/core/src/interactions/actions/gestureFrames.ts
packages/core/src/interactions/actions/groupSlot.ts
packages/core/src/interactions/actions/hitSelection.ts
packages/core/src/interactions/actions/ingestionDeps.ts
packages/core/src/interactions/actions/insertDeps.ts
packages/core/src/interactions/actions/layoutDeps.ts
packages/core/src/interactions/actions/magnification.ts
packages/core/src/interactions/actions/moveNodes.ts

<!-- done: 4 findings, files read: 27 -->
