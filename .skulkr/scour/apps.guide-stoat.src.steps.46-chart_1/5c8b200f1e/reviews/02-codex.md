## Box insertion ignores the group the user entered
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter an editable group and draw a box on its page. The insert action resolves its preview parent from the entered group, but the custom commit resolves the site solely from the pointer, so the box and label end up directly under the page instead of inside the group.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: dropped insert target and target policy
- confidence: sure

## Hidden boxes still attract connector snapping
- where: apps/guide-stoat/src/steps/46-chart/centers.ts:13 (BOX_CENTERS.collect)
- scenario: Hide a box or its parent using the Order panel, then drag a connector endpoint through the box's former center. Render order still includes the node and the drawn-box reader still provides its bounds, so the pointer snaps to an invisible target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing effective visibility check
- confidence: sure

## Escape can turn a canceled stencil drag into an insertion
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:100 (StencilPalette.press)
- scenario: Press a stencil, drag beyond the threshold, move back over the stencil, and press Escape before releasing the mouse. Escape ends the carry and removes the ghost, but releasing over the pressed row still produces a click that inserts a stencil. Canceling the carry should leave the document alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression only on normal carry end
- confidence: likely

## Adding a chart can attach it to a different node than the shown page
- where: apps/guide-stoat/src/steps/46-chart/chart.ts:68 (addChart)
- scenario: Open a document with an existing content node named page-3, then add a third page. The page API can assign page-3 as the logical ID and mint a different node ID because page-3 is occupied. Add chart uses the logical ID as the parent, so it attaches to the content node on the old page and applies the new page's local coordinates there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: logical page ID used as a scene node ID
- confidence: sure

## Chart edits discard visibility changes made in the Order panel
- where: apps/guide-stoat/src/steps/46-chart/TreePanel.tsx:66 (TreePanel)
- scenario: Add a chart, hide a chart mark such as the title from the Order panel, then drag a bar's value handle. The plot edit replaces the generated title node with a fresh node that has no hidden flag, so the title reappears.
- evidence: read
- severity: medium
- fix: packages/plot/src/plotScene.ts
- size: function
- cause: generated marks rebuilt without their row flags
- confidence: sure

## Add chart remains enabled when its destination is locked
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:70 (useCommands)
- scenario: Lock the current page or the boxes layer in the Order panel, then invoke Add chart. Its enabled check only requires a shown page, so the command attempts the write and scene.add rejects the locked destination. The command should refuse before attempting to insert.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/chart.ts
- size: function
- cause: availability ignores insertion locks
- confidence: sure

## Fit page is enabled in a document with no pages
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:83 (useCommands)
- scenario: Open a page-less document and invoke Fit page through the toolbar or menu. The control is enabled but the handler returns without fitting anything or giving a reason. The page requirement used by Add chart and the single-page exports should also apply here.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing enabled predicate
- confidence: sure

## Ending one stencil carry clears another pointer's ghost
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:83 (StencilPalette.press)
- scenario: On a touch screen, drag a stencil with one finger, then press and release another stencil with another finger while the first remains held still. Both presses qualify and own their own carry, but ending the second one clears the first one's drag ghost until the first finger moves again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared ghost cleared without checking pointer ownership
- confidence: sure

## Files read

apps/guide-stoat/src/steps/46-chart/ActionButton.tsx
apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx
apps/guide-stoat/src/steps/46-chart/CommandDialogs.tsx
apps/guide-stoat/src/steps/46-chart/DispatchLog.tsx
apps/guide-stoat/src/steps/46-chart/FrameReadout.tsx
apps/guide-stoat/src/steps/46-chart/GridField.tsx
apps/guide-stoat/src/steps/46-chart/HistoryPanel.tsx
apps/guide-stoat/src/steps/46-chart/Inspector.css
apps/guide-stoat/src/steps/46-chart/Inspector.tsx
apps/guide-stoat/src/steps/46-chart/Panels.tsx
apps/guide-stoat/src/steps/46-chart/SelectionList.tsx
apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx
apps/guide-stoat/src/steps/46-chart/Stoat.css
apps/guide-stoat/src/steps/46-chart/Stoat.tsx
apps/guide-stoat/src/steps/46-chart/StylePanel.tsx
apps/guide-stoat/src/steps/46-chart/TreePanel.tsx
apps/guide-stoat/src/steps/46-chart/arrange.ts
apps/guide-stoat/src/steps/46-chart/centers.ts
apps/guide-stoat/src/steps/46-chart/chart.ts
apps/guide-stoat/src/steps/46-chart/clipboard.ts
apps/guide-stoat/src/steps/46-chart/commands.ts

<!-- done: 8 findings, files read: 21 -->
