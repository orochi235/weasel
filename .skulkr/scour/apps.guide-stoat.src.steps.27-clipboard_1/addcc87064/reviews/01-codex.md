## Start's color slider reports blue for gradients and missing boxes
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:227 (StoatEditor)
- scenario: Set Start's fill to a gradient in Style, or delete Start. The slider shows and announces the first blue swatch in both cases. After deletion it still accepts input even though the edit has no target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the same fallback maps unsupported fills and missing targets to a real swatch
- confidence: sure

## Hiding a page in Paint order leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:110 (StoatEditor)
- scenario: Untick page-1 in Paint order. The scene hides its descendants, and the page row reads hidden. The paper renderer and DOM caption still draw that page because both use the unfiltered placement list.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the page display ignores effective scene visibility
- confidence: sure

## Clicking a locked or hidden box row clears the current selection
- where: apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:76 (SelectionList)
- scenario: Lock Work in Paint order, select Start, then click Work in Boxes. The row runs the replace-selection click policy with Work as the sole target. The scene rejects Work and ends up with an empty selection. The row should refuse activation and preserve Start.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the row enables activation for targets the scene cannot select
- confidence: sure

## The Start color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:228 (StoatEditor)
- scenario: Lock Start or its page in Paint order and move the color slider. The enabled slider calls setBoxColor, whose scene.update on Start throws under the effective lock. The control should refuse the edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the control omits the scene lock check
- confidence: sure

## Add box offers an edit under a locked lane
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:150 (StoatEditor)
- scenario: Lock Lane in Paint order with free slots remaining, then press B or click Add box. The enabled predicate accepts the lane, but scene.add under that lane throws and creates nothing. The action should refuse with a lock reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/edits.ts
- size: function
- cause: capacity is checked without checking the lane's lock
- confidence: sure

## Connect snaps to boxes that have been hidden
- where: apps/guide-stoat/src/steps/27-clipboard/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work in Paint order and drag a connector from Start past Work's former center. Render order still enumerates Work and the bounds reader still measures its ink geometry, so the connection preview can snap and show a center mark on empty paper. The hidden box cannot be picked as the drop target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the snap source walks structural order without filtering effective visibility
- confidence: sure

## The dispatch log skips records when switching canvases
- where: apps/guide-stoat/src/steps/27-clipboard/DispatchLog.tsx:79 (DispatchLog)
- scenario: In a dev build, switch from the main canvas to the overview with a wheel gesture or an input that dispatches as it activates that scope. The new trace can already contain the dispatch when the effect runs. The effect advances its cursor past the existing records without displaying them, and it continues displaying the previous canvas's retained rows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the subscription treats the entire new trace history as read
- confidence: sure

## Cancelling a stencil carry can still insert the stencil by click
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:64 (StencilPalette)
- scenario: Press a stencil, drag past the threshold, return over the same button, press Escape, then release on the button. Escape cancels the session and removes the ghost, but the same-button release can generate a click and ingest a stencil into the main canvas. A cancelled carry should create no box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression is installed only on normal carry completion
- confidence: likely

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

<!-- done: 8 findings, files read: 15 -->
