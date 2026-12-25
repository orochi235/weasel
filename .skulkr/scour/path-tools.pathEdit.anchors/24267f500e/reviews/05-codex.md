## Clicking an off-body anchor clears node selection in non-modal path editing
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:138 (selectAnchorAction)
- scenario: In a canvas using the standard Select tool and path editing without a mode registry, click an anchor whose hit radius extends into empty canvas. The active tool's empty-click binding clears the node selection before the ambient anchor click can select the anchor. The anchor should be selectable anywhere inside its click target.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/useSelectTool.ts
- size: function
- cause: anchor hit is resolved only after binding priority has been decided
- confidence: sure

## A rejected bend frame leaves an earlier bend eligible to commit
- where: packages/path-tools/src/pathEdit/bendSegment.ts:76 (bendSegmentAction.onMove)
- scenario: Drag a segment through a position that an installed finishEdit extension accepts, then to a position it rejects and release. The handle keeps showing the last accepted bend and commits that stale geometry. A rejected current frame should clear the preview and leave nothing to commit, as the preview contract describes.
- evidence: read
- severity: medium
- size: line
- cause: rejected frames leave current untouched
- confidence: sure

## A Shift-marquee can erase a selected mark while adding zero anchors
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:308 (areaSelectAnchorsAction.onMove)
- scenario: Select an extension mark, then Shift-drag a marquee that briefly encloses an anchor before shrinking back to an empty area and releasing. The first nonempty preview clears the mark through setSelectedAnchors. When the preview becomes empty, the mark stays cleared, even though an additive marquee ending over no anchors should leave the original mark selected.
- evidence: read
- severity: medium
- size: function
- cause: live previews restore anchors from the press snapshot but restore the mark only on cancel
- confidence: sure

## Join enablement checks different origin data from the actual join
- where: packages/path-tools/src/pathEdit/anchorJoin.ts:120 (joinAnchorsAction.enabled)
- scenario: Join at the coincident ends of two open two-anchor subpaths, with the second selected end being the last anchor of its subpath. That subpath reverses and loses one anchor to the merge, so automatic tracking has too few surviving neighbors to infer its reversal. A typed finishEdit extension that validates the surviving anchor's reversal to transfer directional data can reject the probe even though the actual commit adds the reversal flag and would pass. Both calls should check the same tracked frame.
- evidence: read
- severity: low
- size: function
- cause: enablement bypasses the explicit origin correction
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

<!-- done: 4 findings, files read: 9 -->
