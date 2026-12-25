## The overview bypasses the editor's minimum resize size
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:288 (StoatEditor)
- scenario: Resize the same selected box using its handles in the overview, which shares the scene, selection and active tool. Only the main canvas passes DRAG_OPTIONS, so the overview can commit a size below the editor's 60 × 40 minimum.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing selectTool prop on the overview
- confidence: sure

## Hidden boxes still attract connector endpoints
- where: apps/guide-stoat/src/steps/27-clipboard/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work in Paint order and drag a connector from Start near Work's former center. The render-order walk still includes Work, and the snap session can measure its geometry, so the endpoint can jump to an invisible box and show a snap mark there. The final pick skips the hidden box, so the apparent snap target cannot accept the connection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snap candidates ignore effective visibility
- confidence: sure

## Clicking an unavailable box row clears the current selection
- where: apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:76 (SelectionList)
- scenario: Lock Work in Paint order, select Start, then click Work in Boxes. The row still activates and the click policy replaces the selection with Work. The scene filters Work out of the replacement and leaves nothing selected. The unavailable row should refuse activation and preserve Start.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: list activation skips scene selectability
- confidence: sure

## Canceling a color drag replaces an off-palette fill with blue
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:227 (StoatEditor)
- scenario: Give Start a gradient through the Style panel, drag its color slider, and press Escape. The slider rolls back through onInput to its initial numeric value, zero, which writes the palette's blue into Start. Canceling should restore the gradient.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback uses a lossy palette index
- confidence: sure

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/27-clipboard/TreePanel.tsx:65 (TreePanel)
- scenario: Uncheck page-1 in Paint order. The node flag hides its scene content, but usePlacedPages still includes page-1, so Stoat continues to paint its white paper in both canvases and label it in the main canvas. The page's Show toggle should govern its visible presentation.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
- size: function
- cause: page chrome ignores scene visibility
- confidence: sure

## A short viewport can make the dispatch log impossible to scroll
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.css:101 (.stoat-dispatches)
- scenario: Open the editor in a short browser window where the toolbars and the fixed 320px stage already exceed the available height, then run a command. The log has flex sizing and a zero minimum height, so it collapses to a zero-height scrollport. Scrolling the chapter to the bottom cannot reveal the records inside it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no minimum usable height for the nested scrollport
- confidence: sure

## Ending one touch carry removes the ghost for another
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:50 (StencilPalette)
- scenario: On a touchscreen, drag two stencils with two fingers and release the first while the second remains held. Each touch is accepted and starts its own pointer session, but either completion clears the one shared ghost, so the second stencil's preview vanishes until that finger moves again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: multiple live carries share one unowned ghost
- confidence: sure

## Files read

apps/guide-stoat/src/steps/27-clipboard/ActionButton.tsx
apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
apps/guide-stoat/src/steps/27-clipboard/DispatchLog.tsx
apps/guide-stoat/src/steps/27-clipboard/GridField.tsx
apps/guide-stoat/src/steps/27-clipboard/HistoryPanel.tsx
apps/guide-stoat/src/steps/27-clipboard/PageCaption.tsx
apps/guide-stoat/src/steps/27-clipboard/Preferences.tsx
apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx
apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx
apps/guide-stoat/src/steps/27-clipboard/Stoat.css
apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
apps/guide-stoat/src/steps/27-clipboard/StylePanel.tsx
apps/guide-stoat/src/steps/27-clipboard/TreePanel.tsx
apps/guide-stoat/src/steps/27-clipboard/arrange.ts
apps/guide-stoat/src/steps/27-clipboard/centers.ts

<!-- done: 7 findings, files read: 15 -->
