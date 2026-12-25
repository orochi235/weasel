## A bare click on an off-outline anchor can clear the node selection
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:142 (selectAnchorAction)
- scenario: In a canvas with the Select tool and no mode registry, edit a path and click an anchor whose position is classified as empty canvas. The active-tier clearSelection binding wins before selectAnchor can resolve the anchor hit, so the click clears the node selection instead of selecting the anchor.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: ambient anchor selection loses to active empty-canvas clearing
- confidence: sure

## A refused anchor deletion can fall through and delete the whole path
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:213 (deleteAnchorsAction.enabled)
- scenario: In a non-modal canvas with standard actions, select one end of an open two-anchor path and press Delete. The anchor delete probe refuses to leave a lone anchor and disables its action. The node-level Delete binding can then delete the selected path, although Delete with anchors selected should address the anchors.
- evidence: read
- severity: high
- fix: 
- size: function
- cause: rejected edit and absent anchor selection share keyboard fall-through
- confidence: sure

## Anchor marquee ignores the pointer-up position after the drag has started
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:312 (areaSelectAnchorsAction)
- scenario: Drag on empty canvas, move far enough to start an anchor marquee, then release just across an anchor from the last pointermove coordinate. The dispatcher delivers that final point through onEnd alone. Selection still reflects the rectangle from the last move, omitting the anchor enclosed by the release.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: commit keeps the last move's rectangle
- confidence: sure

## A segment bend ignores the pointer-up position after the drag has started
- where: packages/path-tools/src/pathEdit/bendSegment.ts:78 (bendSegmentAction)
- scenario: Drag the middle of a straight segment away from its press point, then release at the press point with no pointermove at that exact position. The dispatcher delivers release through onEnd alone. The action commits the previously bent frame even though a release at the press point should leave the segment straight.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: commit keeps the last move's bend
- confidence: sure

## Select and Cut measure anchor-click reach using the camera zoom on a parallax layer
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:154 (selectAnchorAction), packages/path-tools/src/pathEdit/anchorEditing.ts:242 (cutPathAtAnchorAction)
- scenario: Edit a path on a layer whose parallax zoom factor is 0 with the camera zoomed to 4×. Click six screen pixels from a closed subpath's anchor with the default ten-pixel reach. The input wrapper converts the point to the layer's coordinates, but the dep measures that six-unit distance at the camera's 4× scale and rejects it as 24 pixels. A bare click can clear selection and Alt+Shift-click fails to cut.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/interactions/actions/editAnchorsDep.ts
- size: function
- cause: pointer mapped to the editing plane but hit tolerance uses the outer view
- confidence: sure

## A fixed anchor leaves its nudge and position edit enabled when the solver restores the original position
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:100 (anchorEditWouldChange)
- scenario: Fix an anchor with the constraints extension, select it alone, then probe an upward nudge or a new Y value. The raw candidate differs and the solver finishes successfully by restoring the fixed anchor, so the action reports enabled even though the final path has no movement. The shared commit helper also forwards that no-op candidate to applyEdit.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: the gate checks finish success without checking its resulting edit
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
