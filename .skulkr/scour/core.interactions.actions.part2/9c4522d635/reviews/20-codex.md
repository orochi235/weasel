## A preview can draw descendants of a container another preview deletes
- where: packages/core/src/interactions/actions/resolvePreviews.ts:146 (resolvePreviews)
- scenario: A transform follower previews deleting a container while another preview names a mark inside it. The removed container is filtered out of ids, so the mark is built as a root and remains visible. Previewing the container deletion should hide its whole subtree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal checked on each candidate without checking its ancestors
- confidence: sure

## Move, resize, and rotate options give the wrong meaning for onRunEnd
- where: packages/core/src/interactions/actions/moveOptions.ts:23 (MoveOptions.onRunEnd)
- scenario: A consumer uses onRunEnd(true) to record that the document changed, as the option comment specifies. A behavior can return [] to claim a release and the callback receives true with no document write. The option comments should describe the commit claim as part of the callback contract.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/resizeOptions.ts, packages/core/src/interactions/actions/rotateOptions.ts
- size: line
- cause: option comments omit successful empty behavior claims
- confidence: sure

## The anchor-edit fixture turns a refused edit into a successful one
- where: packages/core/src/interactions/actions/testUtils.ts:76 (makeEditAnchorsDep)
- scenario: A path-tool test supplies an applyEdit override that returns false to simulate an extension refusing the edit, then invokes an anchor edit with a replacement selection. The fixture discards false and applies the selection anyway. Callers see undefined, which the dep contract treats as a successful commit, and the fixture selects anchors the document never acquired.
- evidence: read
- severity: low
- fix:
- size: line
- cause: applyEdit wrapper drops the return value and updates selection unconditionally
- confidence: sure

## A removed follower still supplies its old preview pose to later followers
- where: packages/core/src/interactions/actions/transformFinish.ts:134 (previewFollowers)
- scenario: Three transform followers pose a link, delete that link, and reposition a label if the frame has a pose for its link. The third follower still receives the stale link pose and previews the label moving. The removed link's preview should have been dropped from the frame, as its preview data and pin already are.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: removal leaves the accumulated pose map entry intact
- confidence: sure

## A follower removal cannot suppress an earlier proposed addition
- where: packages/core/src/interactions/actions/transformFinish.ts:128 (previewFollowers)
- scenario: One follower stages a badge insert and another stages deletion of that same known id later in the batch. During the drag the id appears in both previewAdds and previewRemoves. resolvePreviews hides the direct ghost, but consumers of previewAdds still receive the proposed badge as an addition. The combined preview should omit an addition canceled by a removal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: proposed additions bypass the removal check and are never cleared by removal
- confidence: sure

## Immediate plane-wrapped actions ignore the grabbed affordance when choosing the layer
- where: packages/core/src/interactions/actions/planeInput.ts:112 (inPlane)
- scenario: A custom click action wrapped with inPlane and selectionLayer clicks an affordance targeting an object on a parallax layer while a different object on the main layer is selected. The dispatcher includes the hit in ImmediateParams.affordance, but layerOf receives only deps, so the command's world and press arrive in the selected object's plane. The grabbed affordance should take precedence as it does for ongoing invocations.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: immediate route omits the affordance argument to the layer selector
- confidence: sure

## An active gesture ignores parallax added to the first parallax layer
- where: packages/core/src/interactions/actions/planeInput.ts:165 (livePlane)
- scenario: Start moving a mark in a scene with no parallax settings, then set parallax on its layer while holding the drag. The handle is returned unwrapped, so it keeps reading camera-world coordinates after the layer gets a different plane. The same change is picked up live if another layer had parallax before the drag began.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the initial scene-wide parallax check bypasses the live conversion for the whole run
- confidence: sure

## Nudging an envelope group changes the authored fallback pose
- where: packages/core/src/interactions/actions/moveNodes.ts:151 (moveEachOps)
- scenario: Nudge a group with a pose derived from its children. The group and its children enter the write list because the envelope is no frame. Its displayed pose follows the moved children, but the batch also offsets the group's authored pose. Removing the last child later reveals that modified fallback even though no move of that stored pose was required.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subtree enumeration does not distinguish derived nodes from writable poses
- confidence: sure

## Undoing a move of duplicate copies leaves its offset in the next repeat
- where: packages/core/src/interactions/actions/transform-again/memory.ts:85 (recordTransform)
- scenario: Duplicate a mark by 12 px, nudge its copy 1 px, undo that nudge, nudge the same copy 1 px again, then run Transform Again. The copy is 13 px from its original but the next duplicate steps 14 px because the old fold still contains the undone nudge. The repeat offset should reflect where the copy actually landed.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/nudge.ts, packages/editing/src/actions/move/action.ts
- size: design
- cause: incremental duplicate fold survives undo and never revalidates the copied subjects' positions
- confidence: sure

## A child scope's ingest registration can remove the parent's paste action
- where: packages/core/src/interactions/actions/useActionSet.ts:144 (yieldWhileRegistered)
- scenario: A parent useActionSet registers clipboard.pasteEvent and an active child ActionsProvider registers ingest. The parent's reg.list() resolves from the active child and includes ingest, so the parent releases its paste action even though ingest belongs only to the child. A sibling scope that resolves through the parent without the child's ingest can then lack its paste action. The yield decision should use registrations in the same scope as the yielding action.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx, packages/routing/src/interactions/actions/registry.ts
- size: design
- cause: active-leaf registry snapshot used for a same-scope registration decision
- confidence: sure

## Files read

packages/core/src/interactions/actions/moveNodes.ts
packages/core/src/interactions/actions/moveOptions.ts
packages/core/src/interactions/actions/notices.ts
packages/core/src/interactions/actions/operands.ts
packages/core/src/interactions/actions/pathCommands/pathNodes.ts
packages/core/src/interactions/actions/pathGestureTags.ts
packages/core/src/interactions/actions/pbt.fixture.ts
packages/core/src/interactions/actions/pbtScene.fixture.ts
packages/core/src/interactions/actions/planeInput.ts
packages/core/src/interactions/actions/pointerState.ts
packages/core/src/interactions/actions/poseDescriptorDep.ts
packages/core/src/interactions/actions/poseFrame.ts
packages/core/src/interactions/actions/regionSelectDeps.ts
packages/core/src/interactions/actions/resizeOptions.ts
packages/core/src/interactions/actions/resolveOverlays.ts
packages/core/src/interactions/actions/resolvePreviews.ts
packages/core/src/interactions/actions/rotateOptions.ts
packages/core/src/interactions/actions/runLifecycle.ts
packages/core/src/interactions/actions/selectionSubtree.ts
packages/core/src/interactions/actions/settleWithinRounding.ts
packages/core/src/interactions/actions/snapDep.ts
packages/core/src/interactions/actions/spatialReference.ts
packages/core/src/interactions/actions/testUtils.ts
packages/core/src/interactions/actions/transform-again/memory.ts
packages/core/src/interactions/actions/transformFinish.ts
packages/core/src/interactions/actions/useActionSet.ts
packages/core/src/interactions/actions/useNotices.ts

<!-- done: 10 findings, files read: 27 -->
