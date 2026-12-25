## Drawing a box inside an entered group commits it outside the group
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the Work and Done group and draw a box inside it. The editing insert session resolves its preview parent using insertInto, but BoxInsert resolves the commit site using only the press point. The new box becomes a sibling of the group under the page, so moving the group leaves the new box behind.
- evidence: read
- severity: medium
- fix: BoxInsert.tsx
- size: function
- cause: custom commit drops the entered container and drop gate
- confidence: sure

## Escape during a stencil drag can still insert the stencil
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:100 (StencilPalette)
- scenario: Drag a stencil past slop, return the pointer to its row, press Escape while holding the button, then release on the row. Escape cancels the carry and removes its session listeners, so the later click reaches the row's insertion handler. Canceling should leave the document unchanged.
- evidence: read
- severity: medium
- fix: StencilPalette.tsx
- size: function
- cause: click suppression runs only on normal carry end
- confidence: sure

## Add chart throws when the current page or its layer is locked
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:72 (useCommands)
- scenario: Lock the first page or the boxes layer in Paint order, then invoke Add chart while the first page is in view. The command stays enabled because its predicate only checks for a page. addChart calls scene.add, whose addPayload rejects locked layers and parents by throwing. The command should refuse before it starts the history batch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/chart.ts
- size: function
- cause: page-presence check omits insertion eligibility
- confidence: sure

## Connect snaps to the centers of hidden boxes
- where: apps/guide-stoat/src/steps/46-chart/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Done in Paint order and drag a connector from Work within range of Done's old center. The render-order enumeration includes hidden nodes, and drawnBox measures their poses, so the drag gets a snap glyph and can land on the hidden center even though the endpoint pick cannot select Done.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/centers.ts
- size: line
- cause: center candidates skip exclusions but never check effective visibility
- confidence: sure

## The 100% command jumps away from the current page
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:86 (useCommands)
- scenario: Go to the second page with the page strip and choose 100%. Assigning HOME_VIEW changes both the scale and the translation to the world origin, so the first page replaces the second. Changing magnification should keep the current part of the document in view, as the adjacent zoom commands do.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/commands.ts
- size: line
- cause: full view reset used for a scale command
- confidence: sure

## Two simultaneous stencil drags overwrite each other's ghost
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:86 (StencilPalette)
- scenario: On a touchscreen, drag two stencil rows with two fingers and lift one while holding the other still. The press check accepts both touches, but both carries update the same ghost and the first release clears it even though the second carry can still drop a box. The remaining drag should keep its own feedback, or the palette should accept only one drag at a time.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx
- size: function
- cause: multiple pointer sessions share a single ghost without ownership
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

<!-- done: 6 findings, files read: 21 -->
