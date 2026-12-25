## A refused anchor deletion can delete the whole path on a non-modal canvas
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:211 (deleteAnchorsAction.enabled)
- scenario: On a canvas without a mode registry that installs path editing and standard Delete, select one endpoint of a selected two-anchor path and press Delete. Geometry refuses to leave a single anchor, so the anchor gate declines and the same key reaches node Delete, which removes the selected path. The refused anchor edit should leave the path intact.
- evidence: read
- severity: high
- fix: packages/editing/src/actions/delete/delete.ts
- size: function
- cause: anchor edit applicability doubles as routing ownership
- confidence: sure

## An additive marquee loses the selected mark after sweeping across an anchor
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:304 (areaSelectAnchorsAction)
- scenario: Select an extension mark, then Shift-drag a marquee over an anchor and pull the rectangle back off it before releasing. The final empty rectangle leaves nothing selected. An additive marquee that ends over the same empty rectangle without crossing an anchor preserves the mark. The live preview should restore the starting mark whenever it adds no anchors.
- evidence: read
- severity: medium
- size: function
- cause: intermediate anchor selection clears the mark and later frames never restore it
- confidence: sure

## Select Anchor documents a non-modal routing failure the dispatcher already prevents
- where: packages/path-tools/src/pathEdit/anchorEditing.ts:125 (selectAnchorAction)
- scenario: A consumer without a mode registry clicks a visible anchor over empty canvas with the standard Select tool. The action's documentation says the node selection clears. The active clearSelection action sees editAnchors.editingId and declines, so the ambient action selects the anchor.
- evidence: read
- severity: low
- size: line
- cause: documentation predates the clearSelection gate
- confidence: sure

## The anchor field action accepts handle edits for multiple selected anchors
- where: packages/path-tools/src/pathEdit/anchorFields.ts:41 (fieldEdit)
- scenario: A custom control uses the typed setAnchorField trigger with { field: 'outLength', to: 15 } while two anchors with outgoing handles are selected. The action enables and writes both lengths even though its documented handle fields apply to a lone anchor and anchorFieldsOf exposes no such field for this selection.
- evidence: read
- severity: low
- size: line
- cause: selection cardinality is checked only for an empty selection
- confidence: sure

## Anchor dragging can snap to a stale edge beside a rounded corner
- where: packages/path-tools/src/pathEdit/editAnchors/dragSnap.ts:29 (anchorDragSnap)
- scenario: On a path with consecutive anchors A, B, C and a radius at B, drag A far enough to change the angle at B. The tangent point where B's rounded corner meets B–C moves even though B and C stay fixed. The session keeps the press-time B–C run, including its old tangent endpoint, available to snap sources. It can snap to an endpoint or edge portion the live path no longer draws.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathAwayFromAnchors.ts
- size: function
- cause: stationary segment membership ignores adjacent corner geometry dependencies
- confidence: likely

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

<!-- done: 5 findings, files read: 9 -->
