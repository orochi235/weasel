## The history slider reports blue for a box with a gradient or custom fill
- where: apps/guide-stoat/src/steps/46-chart/toolbars.tsx:89 (HistoryBar)
- scenario: Recolor twice on the opening document so Start receives Done’s gradient, or paint Start with a custom color. The slider and its accessible value report the first blue swatch although Start has a different fill. After Start is deleted, or after opening the large document, the same slider remains interactive and its edits have no target.
- evidence: read
- severity: low
- size: function
- cause: unsupported colors and missing targets both map to the first swatch
- confidence: sure

## A link reverses direction while two boxes partially overlap
- where: apps/guide-stoat/src/steps/46-chart/link.ts:32 (endsOf)
- scenario: Connect two 120-wide boxes on the same row, then move the target until its center is 100 units to the right of the source center. With the source center at x=0, the computed start is x=60 and the arrowhead is at x=40, pointing left into the overlap. The facing edges have crossed, so there is no exposed segment to draw between them.
- evidence: read
- severity: medium
- size: function
- cause: tests each center against the opposite box without checking the order of the edge points
- confidence: sure

## A click with a snap modifier leaves the connection handle's exclusive claim unhandled
- where: apps/guide-stoat/src/steps/46-chart/connect.ts:120 (connectContribution)
- scenario: Hold Shift before pressing a selected box's connection handle, then release without moving far enough to start a drag. The handle claims primary clicks, but the only click binding matches an unmodified press. The dispatcher drops the claimed click and issues its dead-claim warning in development. The same no-op action that absorbs an unmodified click should absorb this click.
- evidence: read
- severity: low
- size: line
- cause: click binding omits the modifiers accepted at drag start
- confidence: sure

## Zooming out brings a disabled box outline back as a solid block
- where: apps/guide-stoat/src/steps/46-chart/drawBox.ts:113 (BOX_PAINTER)
- scenario: Use the box inspector to set Stroke width to zero, leaving the box's original stroke color stored. Zoom out until the block rung takes over. It fills the entire box with the disabled stroke's color. Its visible paint at full detail is the fill.
- evidence: read
- severity: low
- size: line
- cause: block paint tests for a stroke paint without checking stroke width
- confidence: sure

## Deleting an earlier added box makes the next box reuse an existing label
- where: apps/guide-stoat/src/steps/46-chart/edits.ts:43 (addBox)
- scenario: Run Add box twice, delete Box 1, then run Add box again. The count of surviving non-opening boxes is one, so the new box also gets the label Box 2. The two boxes should get distinct generated labels.
- evidence: read
- severity: low
- size: function
- cause: live box count used as a sequence number
- confidence: sure

## The Paint command drops the fill's alpha when changing its color
- where: apps/guide-stoat/src/steps/46-chart/paint.ts:47 (paintAction)
- scenario: Set a box's solid fill to partial opacity in the Style panel, choose an RGB paint color in the toolbar, then run Paint. The whole fill is replaced with an opaque one. The kit's color-only Set fill operation carries forward the existing alpha when given a six-digit color.
- evidence: read
- severity: low
- size: line
- cause: replaces fill with a fresh paint record on a color-only edit
- confidence: sure

## Files read
apps/guide-stoat/src/steps/46-chart/connect.ts
apps/guide-stoat/src/steps/46-chart/cursors.ts
apps/guide-stoat/src/steps/46-chart/document.ts
apps/guide-stoat/src/steps/46-chart/drawBox.ts
apps/guide-stoat/src/steps/46-chart/edits.ts
apps/guide-stoat/src/steps/46-chart/exporting.ts
apps/guide-stoat/src/steps/46-chart/file.ts
apps/guide-stoat/src/steps/46-chart/fonts.ts
apps/guide-stoat/src/steps/46-chart/handle.ts
apps/guide-stoat/src/steps/46-chart/icons.ts
apps/guide-stoat/src/steps/46-chart/label.ts
apps/guide-stoat/src/steps/46-chart/lane.ts
apps/guide-stoat/src/steps/46-chart/large.ts
apps/guide-stoat/src/steps/46-chart/link.ts
apps/guide-stoat/src/steps/46-chart/menus.ts
apps/guide-stoat/src/steps/46-chart/paint.ts
apps/guide-stoat/src/steps/46-chart/prefs.ts
apps/guide-stoat/src/steps/46-chart/preset.ts
apps/guide-stoat/src/steps/46-chart/properties.ts
apps/guide-stoat/src/steps/46-chart/rulers.ts
apps/guide-stoat/src/steps/46-chart/shell.ts
apps/guide-stoat/src/steps/46-chart/stencilDrop.ts
apps/guide-stoat/src/steps/46-chart/stencilHandler.ts
apps/guide-stoat/src/steps/46-chart/stencils.ts
apps/guide-stoat/src/steps/46-chart/theme.ts
apps/guide-stoat/src/steps/46-chart/toolbars.tsx
apps/guide-stoat/src/steps/46-chart/tools.ts
<!-- done: 6 findings, files read: 27 -->
