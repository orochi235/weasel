## An earlier Open can replace a newer document while its picker is pending
- where: apps/guide-stoat/src/steps/47-diagram/file.ts:40 (openFromFile)
- scenario: A browser returns focus before delivering the file selection, a delay explicitly supported by pickFile. Run Open, choose a file, then run New or Open large document before that selection arrives. The old Open takes a fresh ticket after the replacement and loads the file over it. The replacement should invalidate Opens that are still waiting for a selected file, as well as those already reading one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invalidation starts after file selection
- confidence: sure

## Grouping a connector lets the same boxes be connected twice
- where: apps/guide-stoat/src/steps/47-diagram/diagram.ts:36 (canConnectIn)
- scenario: On the first page, select Start and the Start-to-Work connector and run Group. The connector moves into the group on the same page. Clear the selection and try to connect Start to Work again. The duplicate check examines only the page's direct children and accepts the second connector, although Stoat allows only one connector per box pair.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duplicate search stops at the page's direct children
- confidence: sure

## Fit page and PDF export stay enabled for documents without pages
- where: apps/guide-stoat/src/steps/47-diagram/commands.ts:76 (useCommands)
- scenario: Open a page-free Stoat file from Chapter 11. Pages as PDF runs with zero regions and triggers the export failure toast. Fit page at line 101 remains enabled but silently does nothing. Both need a page and should be disabled with a reason, as SVG and PNG already are.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing page availability checks
- confidence: sure

## The Paint context menu depends on which member of a mixed selection is clicked
- where: apps/guide-stoat/src/steps/47-diagram/menus.ts:26 (CONTEXT_MENUS)
- scenario: Select Start and the lane together. Right-click Start and Paint appears and can recolor Start. Right-click the selected lane with the same operands and Paint disappears. Stoat's menu declares that a mixed selection should get the generic selection menu, but bodyKind describes only the hit node.
- evidence: read
- severity: low
- fix:
- size: design
- cause: hit-node kind used as selection kind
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
