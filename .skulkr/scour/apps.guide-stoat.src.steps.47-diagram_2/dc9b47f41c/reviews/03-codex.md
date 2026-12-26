## Grouping a connector defeats Stoat's one-connector rule
- where: apps/guide-stoat/src/steps/47-diagram/diagram.ts:37 (canConnectIn)
- scenario: Select the Start–Work connector, group it with Cmd+G on the same page, then connect Start to Work again → the second connector is accepted because the first is now inside a group. The Group action accepts a single node and reparents it, and same-page follower placement leaves it there. Stoat should refuse the second connection regardless of the first connector's nesting.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/47-diagram/diagram.ts
- size: function
- cause: duplicate lookup checks only direct children
- confidence: sure

## Fit Page and PDF Export stay enabled in documents without pages
- where: apps/guide-stoat/src/steps/47-diagram/commands.ts:76 (useCommands)
- scenario: Save the opening document in Chapter 11 and open it in Chapter 47 → Open accepts the scene and it has no page run. Pages as PDF stays enabled and hands an empty regions list to an exporter that rejects it. Fit Page at line 101 also stays enabled and silently does nothing. Both commands should be disabled until there is a page, as SVG and PNG already are.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/47-diagram/commands.ts
- size: line
- cause: missing page availability checks
- confidence: sure

## Resizing a box leaves its label in the old box
- where: apps/guide-stoat/src/steps/47-diagram/document.ts:69 (label)
- scenario: Drag Start's right resize handle substantially to the right → its rounded rectangle grows, but Start's text remains centered within the original 120-unit label width. Shrinking the box can leave the label over the surrounding page. The label should track its box's center and wrap width. A plain child pose supplies the initial label bounds, and the stock resize action does not resize that child's text box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx, apps/guide-stoat/src/steps/47-diagram/edits.ts
- size: design
- cause: static label bounds
- confidence: sure

## Small filled boxes lose visibly thick borders
- where: apps/guide-stoat/src/steps/47-diagram/drawBox.ts:83 (BOX_PAINTER)
- scenario: Draw a small box with the Box tool and set its Stroke width to 8, then zoom until the box enters the sub-12-device-pixel rung → its border disappears as soon as it enters the rung, even at a view scale where its outline would still be several device pixels thick. The cheaper rectangular drawing should retain the outline when it is still a substantial part of the box's ink.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/47-diagram/drawBox.ts
- size: function
- cause: block painter treats every visible fill as a reason to omit its stroke
- confidence: sure

## Files read

apps/guide-stoat/src/steps/47-diagram/commands.ts
apps/guide-stoat/src/steps/47-diagram/cursors.ts
apps/guide-stoat/src/steps/47-diagram/diagram.ts
apps/guide-stoat/src/steps/47-diagram/document.ts
apps/guide-stoat/src/steps/47-diagram/drawBox.ts
apps/guide-stoat/src/steps/47-diagram/edits.ts
apps/guide-stoat/src/steps/47-diagram/exporting.ts
apps/guide-stoat/src/steps/47-diagram/file.ts
apps/guide-stoat/src/steps/47-diagram/large.ts
apps/guide-stoat/src/steps/47-diagram/menus.ts
apps/guide-stoat/src/steps/47-diagram/model.ts
apps/guide-stoat/src/steps/47-diagram/paint.ts
apps/guide-stoat/src/steps/47-diagram/preset.ts
apps/guide-stoat/src/steps/47-diagram/sideFit.ts
apps/guide-stoat/src/steps/47-diagram/theme.ts
apps/guide-stoat/src/steps/47-diagram/toolbars.tsx
<!-- done: 4 findings, files read: 16 -->
