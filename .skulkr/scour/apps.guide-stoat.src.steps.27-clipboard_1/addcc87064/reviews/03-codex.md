## The color slider reports a palette color that the box does not have
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:227 (StoatEditor)
- scenario: Give Start a gradient or an off-palette color in Style, or delete Start. colorIndexOf returns -1, but the slider shows and announces the first blue in all three cases. After deletion the control still looks editable, though dragging it writes nothing. The control should distinguish a missing box and a fill outside its palette from a box filled with the first blue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing and unrepresentable fills mapped to palette index zero
- confidence: sure

## Canceling a color drag leaves its history entry open for the next drag
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:229 (StoatEditor)
- scenario: Move Start's color thumb, cancel the drag with Escape, then start another color drag. Slider sends the starting color back via onInput on cancellation, but Stoat only seals history on onChange. The canceled drag writes history with the same coalesce key used by the next drag, instead of rolling back or closing its history transaction at cancellation.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/edits.ts
- size: function
- cause: history lifecycle handles commit only
- confidence: likely

## The overview permits resizes below the main canvas minimum
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:286 (StoatEditor)
- scenario: Select a box and drag a resize handle toward the opposite corner. The main canvas has a 60 by 40 clamp, but the overview uses its own default select-tool behaviors and can commit a smaller pose to the same scene. Both entry points should enforce the same minimum.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overview omits the shared resize options
- confidence: sure

## Hiding a page leaves its paper and caption on screen
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:110 (StoatEditor)
- scenario: Turn off Page 1 in Paint order. Its scene descendants disappear, but its white sheet stays in both canvases and its caption stays in the main canvas. placedPagesOf returns the hidden page and both visual paths use that unfiltered list. A hidden page should disappear as a whole.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent page render layer and DOM captions ignore scene visibility
- confidence: sure

## The dispatch log mixes records from different canvas scopes
- where: apps/guide-stoat/src/steps/27-clipboard/DispatchLog.tsx:75 (DispatchLog)
- scenario: Dispatch a matching input in the main canvas, then focus and use the overview. The root dependency resolves the active canvas's trace. The effect switches subscriptions but keeps the previous records and appends the new canvas's dispatches without a source label. A log of the active trace should correspond to that trace's records.
- evidence: read
- severity: low
- fix:
- size: function
- cause: log state survives trace identity changes
- confidence: sure

## A concealed box can still pull a connection away from a visible target
- where: apps/guide-stoat/src/steps/27-clipboard/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide a box in Paint order and drag a connection endpoint near its former center. Render order and the snap session's drawnBox lookup still provide its pose, so it supplies a snap point. The final nodeAtPoint excludes hidden nodes, meaning the preview can snap to a point where there is no valid link destination. Hidden content should supply no connection snap points.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: center candidates bypass effective visibility
- confidence: sure

## Two simultaneous stencil carries erase each other's drag ghost
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:50 (StencilPalette)
- scenario: With two touch contacts, drag a stencil from each of two buttons. isPrimaryPress accepts touch contacts and the palette tracks both carries. Lift the first contact while the second is stationary. The first carry clears the single ghost even if the ghost shows the second stencil, and it stays gone until the second contact moves. A carry ending should clear only its own feedback, or the palette should admit just one carry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: multiple pointer sessions share unowned ghost state
- confidence: sure

## Narrowing the sidebar hides part of the overview behind a horizontal scrollbar
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:289 (StoatEditor)
- scenario: Drag the sidebar to its supported minimum of 200 CSS pixels. The fixed 240-pixel overview plus panel padding exceeds the available width, and the sidebar's overflow makes the right part of the overview require horizontal scrolling. The overview should fit the supported sidebar width so that its fitted page run is visible together.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.css, apps/guide-stoat/src/steps/27-clipboard/prefs.ts
- size: function
- cause: fixed overview width exceeds the supported pane minimum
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
<!-- done: 8 findings, files read: 15 -->
