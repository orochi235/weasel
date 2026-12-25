## The overview omits the main canvas's minimum resize dimensions
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:287 (StoatEditor)
- scenario: Select the same box and drag a resize handle inward in each canvas. The main canvas clamps the box to 60 by 40 through DRAG_OPTIONS. The overview uses default resize behavior and can commit a smaller box into the shared scene.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: overview omits selectTool options
- confidence: sure

## Shift-arrow navigation in Boxes does not extend selection
- where: apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:76 (SelectionList)
- scenario: Select a box, focus its row, and press Shift+Down. ItemList moves focus but only reports keyboard range extension through onSelectRange, which Stoat leaves unset. Shift-click and Shift+Space on the next row can extend the selection.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: keyboard range callback omitted
- confidence: sure

## Hiding a page in Paint order leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/27-clipboard/TreePanel.tsx:66 (TreePanel)
- scenario: Turn off the first page's visibility checkbox. The scene hides its subtree, but both canvases still paint its white sheet and the main canvas still displays its caption. Alt-clicking another page to solo it likewise leaves white sheets for the pages that were turned off.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
- size: function
- cause: paper and caption render from the unfiltered page layout
- confidence: sure

## Connect snaps to centers of hidden boxes
- where: apps/guide-stoat/src/steps/27-clipboard/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide a box in Paint order, then drag a connector from another box within 24 screen pixels of the hidden center. The center source still offers the hidden box's bounds and can pull the endpoint away from the pointer. On release the canvas pick cannot connect to that hidden box, so the snap preview can indicate a target where the drop finds none.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: center candidates skip the scene's visibility gates
- confidence: sure

## Ending one stencil carry removes the other carry's ghost
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:48 (StencilPalette.press)
- scenario: On a touchscreen, start two stencil carries with different fingers, move the second so its ghost is displayed, then lift the first. The first pointer's callback clears the shared ghost while the second carry is still active. The second ghost only reappears after another move.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: per-pointer sessions share an unowned ghost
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

<!-- done: 5 findings, files read: 15 -->
