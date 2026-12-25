## The anchor click documentation gives a stale non-modal selection warning
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:127 (selectAnchorAction)
- scenario: In a canvas without a mode registry, click a path anchor over empty canvas while editing. The comment says the active clearSelection binding clears the node selection, but clearSelectionAction.enabled checks editAnchors.editingId and declines the click, leaving selectAnchor eligible.
- evidence: read
- severity: low
- size: line
- cause: documentation predates the clearSelection edit-mode guard
- confidence: sure

## A rejected bend frame leaves the preceding bend eligible to commit
- where: packages/path-tools/src/pathEdit/bendSegment.ts:76 (bendSegmentAction)
- scenario: Register a finishEdit extension that refuses a bend outside an allowed region by returning null. Drag the middle of a segment inside that region, continue outside, and release there. The rejected move leaves current pointing to the previous accepted frame, so the previous ghost stays visible and onEnd commits it. The preview contract says an unfinishable frame shows and commits nothing.
- evidence: read
- severity: medium
- size: line
- cause: current is only assigned for accepted nonzero moves
- confidence: sure

## Join eligibility finishes the candidate with different origins from the commit
- where: packages/path-tools/src/pathEdit/anchorJoin.ts:120 (joinAnchorsAction.enabled)
- scenario: Join two open two-anchor strokes at coincident ends so the join merges away an endpoint and reverses one stroke. A finishEdit extension that checks origin direction can receive an unmarked origin in the eligibility probe where tracking has no surviving same-subpath neighbor, then a reversed origin in the edit. An extension that refuses reversal can therefore leave the command enabled even though it cannot commit. Eligibility should check the same origins as the edit.
- evidence: read
- severity: low
- size: function
- cause: the enablement path skips turnedOrigins
- confidence: likely

## Anchor commands can report success after the representation refuses to store the edit
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:76 (commitAnchorFrame)
- scenario: Edit a node through a PathRepresentation whose store callback returns null for a candidate, for example when a typed coordinate would take a form outside its supported bounds. finishPathEditFrame succeeds because it checks finishEdit extensions only. The standard dep's applyEdit builds no reshape ops when storeEditablePath refuses, but commitAnchorFrame returns true and anchorEditWouldChange reports the edit as available.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: command success and enablement are inferred before storage
- confidence: sure

## Joining disjoint Spiro contours assigns point kinds to the wrong coordinates
- where: packages/path-tools/src/pathEdit/anchorJoin.ts:91 (commitAnchorJoin)
- scenario: Join two open Spiro contours by the first anchor of the first contour and the first anchor of the second contour, with a gap between them. Give the first contour three points and make its first point a corner and its last point smooth. The join reverses that contour without changing the point count. The join carries reversed origins to applyEdit, but the representation store never receives them. Spiro reconstructs the kinds by flat index when count stays unchanged, so the corner kind moves to the former last coordinate and the joining point gets the smooth kind.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/pathEditCommits.ts, packages/core/src/domains/paths/pathRepresentation.ts, packages/path-tools/src/spiro/spiroRepresentation.ts, packages/path-tools/src/spiro/spiroShape.ts
- size: design
- cause: representation storage lacks tracked origins
- confidence: sure

## The numeric anchor action documents handle editing as single-selection only
- where: packages/path-tools/src/pathEdit/anchorFields.ts:51 (setAnchorFieldAction)
- scenario: Trigger setAnchorField with { field: 'outLength', to: 20 } while two cubic anchors with outgoing handles are selected. fieldEdit passes both indices and writeAnchorField sets both lengths, although the action's doc comment describes handle fields as editing a lone anchor. The action reference should describe the supported multi-anchor write.
- evidence: read
- severity: low
- size: line
- cause: action documentation describes the single-anchor field display
- confidence: sure

## Files read

packages/path-tools/src/pathEdit/aidSettings.ts
packages/path-tools/src/pathEdit/anchorEditing.ts
packages/path-tools/src/pathEdit/anchorFields.ts
packages/path-tools/src/pathEdit/anchorHandles.tsx
packages/path-tools/src/pathEdit/anchorJoin.ts
packages/path-tools/src/pathEdit/anchorNudge.ts
packages/path-tools/src/pathEdit/anchorsTool.ts
packages/path-tools/src/pathEdit/bendSegment.ts
packages/path-tools/src/pathEdit/editAnchors/dragSnap.ts

<!-- done: 6 findings, files read: 9 -->
