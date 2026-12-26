## Connection snapping can pull a drop off the box under the pointer
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:75 (connectAction)
- scenario: Place two boxes so the front box covers the rear box's center, then drag a connection over an exposed part of the rear box within 24 screen pixels of its center. The unconditional center source can snap to the covered center, where the release pick selects the front box. The rear center should be ineligible because the drop cannot resolve to its owner there.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snap source ignores the drop pick
- confidence: sure

## Shift fails to constrain the connection drag
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:73 (connectAction)
- scenario: Drag a connection handle with Shift held at an angle between the normal 15-degree steps, away from other snap targets. The line follows the raw angle because the snap session receives no constraint. The action advertises Shift as Constrain, and the Chapter 40 connection drag supplied the angle step.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing snap constraint
- confidence: sure

## Grouping boxes in a lane bypasses its four-box limit
- where: apps/guide-stoat/src/steps/46-chart/lane.ts:12 (LANE_LAYOUT)
- scenario: Add four boxes, select two of them, and run Group. Group creates a child of the lane at the members' common parent. The layout and Add Box now count three children, so Add Box succeeds and leaves five boxes in the lane. Dragging the same group into a lane would have been rejected by LaneDrops.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/edits.ts, apps/guide-stoat/src/steps/46-chart/preset.ts
- size: design
- cause: box-only admission is enforced only on drops
- confidence: sure

## The Paint context row depends on which member of a mixed selection is clicked
- where: apps/guide-stoat/src/steps/46-chart/menus.ts:26 (CONTEXT_MENUS)
- scenario: Select Start and the lane, then open the context menu on each in turn. The menu on Start includes Paint and the menu on the lane omits it, although both have the same operands. The box-only menu is documented to apply to selections of boxes, with mixed selections using the generic menu.
- evidence: read
- severity: low
- fix:
- size: design
- cause: hit kind used as selection kind
- confidence: sure

## Resizing a box leaves its label at the original size
- where: apps/guide-stoat/src/steps/46-chart/document.ts:50 (label)
- scenario: Select Start and drag its right resize handle inward. The box narrows while its label still wraps and centers within the original 120-by-80 child pose. Once the box is narrow enough the label paints outside it. The label is meant to fill the current box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx, apps/guide-stoat/src/steps/46-chart/edits.ts
- size: design
- cause: label dimensions are captured at creation
- confidence: sure

## Export can download a renamed page under its old name
- where: apps/guide-stoat/src/steps/46-chart/exporting.ts:67 (exportBoxes)
- scenario: Start exporting a page to SVG and rename its tab while the exporter is warming assets. The export capture retries after the document edit and reads the current page name for the SVG title. The download name still comes from the PlacedPage captured before the await, so it uses the old name.
- evidence: read
- severity: low
- fix: packages/export/src/exportPages.ts
- size: design
- cause: file name and page content use different revisions
- confidence: sure

## A link misses the outline of a box skewed by a resize
- where: apps/guide-stoat/src/steps/46-chart/link.ts:31 (edgeToward)
- scenario: Connect two boxes, rotate one, then select both and stretch the shared selection horizontally. The shared resize can put the rotated box's skew in RectPose.transform. The link endpoint calculation undoes only rotation, so it intersects the unskewed rounded rectangle and can leave an arrow floating outside the box or inside its fill. The endpoint should use the same affine frame as the painter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline intersection ignores the pose transform
- confidence: sure

## Files read

apps/guide-stoat/src/steps/46-chart/connect.ts
apps/guide-stoat/src/steps/46-chart/document.ts
apps/guide-stoat/src/steps/46-chart/drawBox.ts
apps/guide-stoat/src/steps/46-chart/edits.ts
apps/guide-stoat/src/steps/46-chart/exporting.ts
apps/guide-stoat/src/steps/46-chart/file.ts
apps/guide-stoat/src/steps/46-chart/lane.ts
apps/guide-stoat/src/steps/46-chart/large.ts
apps/guide-stoat/src/steps/46-chart/link.ts
apps/guide-stoat/src/steps/46-chart/menus.ts
apps/guide-stoat/src/steps/46-chart/model.ts
apps/guide-stoat/src/steps/46-chart/paint.ts
apps/guide-stoat/src/steps/46-chart/prefs.ts
apps/guide-stoat/src/steps/46-chart/preset.ts
apps/guide-stoat/src/steps/46-chart/stencilDrop.ts
apps/guide-stoat/src/steps/46-chart/stencilHandler.ts
apps/guide-stoat/src/steps/46-chart/stencils.ts
apps/guide-stoat/src/steps/46-chart/toolbars.tsx

<!-- done: 7 findings, files read: 18 -->
