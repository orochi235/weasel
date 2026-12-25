## Child admission can approve a deleted destination
- where: packages/core/src/interactions/actions/admitsChild.ts:58 (childVerdict)
- scenario: Ask about a container id after the container has been removed, with a canDropInto callback that allows all destinations. The node lookup fails, but the callback can still return true, advertising a destination the scene cannot reparent into. A missing target should be refused before the policy runs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target bypasses structural admission
- confidence: sure

## Anchor enumeration turns an encoded closing edge into a phantom handle
- where: packages/core/src/interactions/actions/edit-anchors/geometry.ts:101 (foldClosingCurve)
- scenario: Pass a closed path written by writeAnchors with a spelled straight closing edge. The writer uses a zero-length curve with both controls at its endpoint to preserve distinct seam anchor indices. decodeAnchors recognizes this form and removes the preceding anchor's outgoing handle without assigning an incoming handle to the first anchor. enumerateAnchors instead assigns that first anchor a control at the seam and leaves the preceding outgoing control present. The path-tools handle picker, which reads enumerateAnchors, sees control points the editing anchor set has no handles for.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: closing-curve decoder misses the explicit seam encoding
- confidence: sure

## Unit-frame lookup throws on an unplaced node with a null pose
- where: packages/core/src/interactions/actions/magnification.ts:58 (createUnitFrameLookup)
- scenario: A consumer with nullable poses creates a scene with a unit-bearing group whose pose is null until it is laid out, then builds the lookup. sceneBoxFrames returns null for the missing box, but the lookup destructures the null pose before checking that result. The group has no hit box and should be skipped while the remaining frames stay queryable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pose destructuring precedes the box guard
- confidence: sure

## A child can take two deltas in one move batch
- where: packages/core/src/interactions/actions/moveNodes.ts:127 (moveEachOps)
- scenario: In a scene with composed frames, pass two move entries, first a framed group moved 10 units right and then its child moved 20 units right. The first entry claims the group but excludes the child from its stored-pose targets, since the frame already carries it. The second entry then adds a separate stored translation for the child, causing a world move of 30 units. Under the documented first-entry rule the child should move 10 units.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stored-pose targets are used as the set of affected nodes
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
