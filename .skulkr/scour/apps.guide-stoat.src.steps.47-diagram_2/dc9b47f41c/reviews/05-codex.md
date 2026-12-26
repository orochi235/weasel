## Grouping a connector bypasses the one-connector-per-pair rule
- where: apps/guide-stoat/src/steps/47-diagram/diagram.ts:36 (canConnectIn)
- scenario: Select the existing Start–Work connector and group it on page 1, then drag from another Start port to Work. Group reparents the wire without changing either endpoint's page. The duplicate check searches only the page's immediate children, so it accepts a second Start–Work connector where it should refuse.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duplicate detection assumes direct page parentage
- confidence: sure

## An older file picker can overwrite a newer document
- where: apps/guide-stoat/src/steps/47-diagram/file.ts:40 (openFromFile)
- scenario: Start Open, then run New or Open large document while the picker result is outstanding, for example when the browser returns focus before delivering the chosen file. The replacement calls dropOpens, but the pending picker acquires its ticket afterward and overwrites the newer document. An older picker cancellation delivered late can also overwrite the newer command's status with “Nothing opened.”
- evidence: read
- severity: medium
- fix:
- size: function
- cause: picker completion is outside the invalidation window
- confidence: sure

## Zoom In can zoom out after a wheel or pinch zoom
- where: apps/guide-stoat/src/steps/47-diagram/commands.ts:96 (useCommands)
- scenario: Use the main canvas's wheel or pinch to zoom to 500%, within its default 800% maximum, then click Zoom In. The command multiplies by 1.25 and clamps the result to its separate 400% maximum, moving the view farther away.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/47-diagram/commands.ts, apps/guide-stoat/src/steps/47-diagram/Stoat.tsx
- size: line
- cause: inconsistent zoom maxima
- confidence: sure

## An unpaged document offers page commands that cannot run
- where: apps/guide-stoat/src/steps/47-diagram/commands.ts:76 (useCommands)
- scenario: Save the stock Chapter 11 document and open it in Chapter 47. The snapshot has no page run. Pages as PDF remains enabled and sends zero regions to the exporter, which rejects the request and raises a failure toast. Fit page at line 101 also stays enabled and silently does nothing. Both commands should be unavailable until the document has a page.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing page-availability predicates
- confidence: sure

## A narrow lane's title extends beyond its culling bounds
- where: apps/guide-stoat/src/steps/47-diagram/drawBox.ts:122 (LANE_PAINTER.bounds)
- scenario: Resize the empty opening lane to about 20 units wide. Its painter starts the 11-unit-font title “Lane” 8 units from the left. The layout allows an unbreakable word to overflow the available width, so the title extends past the lane. Pan so the right-hand glyphs would still be visible but the stated lane bounds are offscreen. With culling enabled the title disappears early.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounds include the title row's height but omit its horizontal ink
- confidence: likely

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
<!-- done: 5 findings, files read: 16 -->
