## Modified clicks on a connection handle have no matching action
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:120 (connectContribution)
- scenario: Hold Shift or Ctrl before pressing a connection handle and release without dragging. The layer claims the press, but the unmodified-only click binding misses it, so the dispatcher drops the claimed click and emits the development warning the grab action is meant to prevent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing click modifier coverage
- confidence: sure

## Connection drags snap to hidden boxes
- where: apps/guide-stoat/src/steps/32-editor/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work using Paint order and drag a connection near where Work's center was. The render-order walk still includes Work and the bounds reader still returns its geometry, so the overlay can snap toward the hidden box and show a center mark. The drop picker ignores the hidden node, so releasing on that indicated target creates no link.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snap candidates skip effective visibility
- confidence: sure

## Shift has no constraint to activate during a connection drag
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:69 (connectAction.invoker.start)
- scenario: Drag from Start's handle into empty space while holding Shift. The action advertises Shift to constrain and passes the modifier to the session, but its request supplies no constraint. The snap session therefore leaves the endpoint free in both dimensions.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing snap constraint in request
- confidence: sure

## An image above a box prevents Connect from finding the box
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:62 (connectAction.invoker.start, boxAt)
- scenario: Paste an image over part of Work, including its center, and drag Start's connector onto the visible edge of Work close enough to snap to its center. The center source accepts Work but the drop looks up the topmost pick and gets the image. The role check rejects it without checking the box underneath, so the indicated connection is lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target filtering after single-best pick
- confidence: sure

## Zoom commands can change magnification in the opposite direction
- where: apps/guide-stoat/src/steps/32-editor/commands.ts:49 (useCommands, zoomBy)
- scenario: Use the canvas wheel or pinch to reach 500%, then click Zoom in. The canvas zoom actions allow up to 800%, but the command clamps the increased factor to 400%, visibly zooming out. Below 25%, Zoom out similarly jumps inward.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: function
- cause: command and gesture zoom bounds disagree
- confidence: sure

## The overview bypasses the editor's minimum resize size
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:299 (StoatEditor)
- scenario: Select a box and shrink it using the overview's resize handles. Both canvases edit the same scene, but only the main canvas receives DRAG_OPTIONS. A box can be made smaller than the editor's 60 by 40 minimum by doing the same drag in the overview.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted overview resize configuration
- confidence: sure

## Style fields remain interactive for locked boxes
- where: apps/guide-stoat/src/steps/32-editor/StylePanel.tsx:32 (PaintRow)
- scenario: Select a box, lock it or its layer through Paint order, and return to the inspector. Fill and Stroke still present enabled controls. Choosing another paint is refused by the action because the ids include a locked box, so the user's edit does nothing. This also affects a mixed locked and unlocked box selection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: action availability absent from field state
- confidence: likely

## A paste with different omission reasons attributes every omission to the first reason
- where: apps/guide-stoat/src/steps/32-editor/clipboard.ts:18 (omissionNote)
- scenario: Paste a batch that omits both a link missing an endpoint and a child whose container was omitted. The status gives the total count but attaches only the first reason, so it can report both nodes as missing a dependency even though the child was skipped because of its container.
- evidence: read
- severity: low
- fix:
- size: function
- cause: heterogeneous omissions summarized by first entry
- confidence: sure

## Box labels keep their original layout box when the box is resized
- where: apps/guide-stoat/src/steps/32-editor/document.ts:47 (label)
- scenario: Resize Start to half its original width using its right handle. The label is a child with a fixed 120 by 80 pose, and the kit's resize holds child geometry in place. The label stays centered in the old rectangle and can extend beyond the box, instead of centering and wrapping in its new bounds.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx
- size: design
- cause: label dimensions stored independently of its parent
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/Stoat.tsx
apps/guide-stoat/src/steps/32-editor/StylePanel.tsx
apps/guide-stoat/src/steps/32-editor/TreePanel.tsx
apps/guide-stoat/src/steps/32-editor/arrange.ts
apps/guide-stoat/src/steps/32-editor/centers.ts
apps/guide-stoat/src/steps/32-editor/clipboard.ts
apps/guide-stoat/src/steps/32-editor/commands.ts
apps/guide-stoat/src/steps/32-editor/connect.ts
apps/guide-stoat/src/steps/32-editor/cursors.ts
apps/guide-stoat/src/steps/32-editor/document.ts
apps/guide-stoat/src/steps/32-editor/drawBox.ts

<!-- done: 9 findings, files read: 11 -->
