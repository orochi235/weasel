## The frame readout can miss the frame that enabled it
- where: apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:25 (FrameReadout)
- scenario: Enable the readout on an idle canvas. If the redraw for the debug prop lands before this passive effect subscribes, the canvas already has a debug snapshot but the output stays at “Waiting for a frame” until another redraw. The subscription only hears future paints and does not schedule one.
- evidence: read
- severity: low
- size: line
- cause: no initial snapshot read
- confidence: likely

## Frame readout counts offscreen nodes as painted
- where: apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:25 (FrameReadout)
- scenario: Open the large document, turn on the readout, and turn off culling. Boxes on other pages outside the viewport still contribute to “Painted N” because the scene layer records origins when visiting nodes to build commands. An origin records a visit even if the painter returns no commands or the commands draw outside the canvas. A count of visits needs a different label from a count of nodes actually painted in the view.
- evidence: read
- severity: low
- size: line
- cause: debug origin count used as rendered node count
- confidence: sure

## Last step survives replacement of the document
- where: apps/guide-stoat/src/steps/40-export/HistoryPanel.tsx:17 (HistoryPanel)
- scenario: Undo an edit and choose New. The history list returns to Start of history, but Last step still describes the old document's undo. New loads into the same scene and clears its history, and the history observer does not report clears or restores.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx, apps/guide-stoat/src/steps/40-export/Panels.tsx
- size: function
- cause: step state scoped to scene identity across document loads
- confidence: sure

## Canceling a stencil drag can still insert the stencil on release
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:100 (StencilPalette)
- scenario: Drag a stencil past the threshold, press Escape with the mouse still held, then release over the row where the press started. Cancellation releases pointer capture and clears the ghost. A click from that press and release still targets the row and calls add because only onEnd suppresses the release click. Canceling should suppress insertion for that press.
- evidence: read
- severity: medium
- size: function
- cause: click suppression only on successful session completion
- confidence: likely

## Ending one stencil press clears another pointer's drag ghost
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:84 (StencilPalette)
- scenario: Drag a stencil with a finger, then tap another row with a second finger while the first holds still. The second pointer qualifies as a primary-button press and opens its own carry. Ending that tap unconditionally clears the first drag's ghost until the first finger moves again, even though its carry is still active.
- evidence: read
- severity: low
- size: function
- cause: shared ghost cleared without checking pointer ownership
- confidence: sure

## The stencil palette moves focus opposite the arrow in RTL
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:19 (KEYS)
- scenario: Embed Stoat under an element with dir="rtl". The flex strip lays out its stencils from right to left, but the horizontal roving key handler receives no direction, so Right advances toward the stencil on the left. The navigation direction should follow the rendered strip.
- evidence: read
- severity: low
- size: function
- cause: horizontal key policy ignores inherited direction
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/ActionButton.tsx
apps/guide-stoat/src/steps/40-export/BoxInsert.tsx
apps/guide-stoat/src/steps/40-export/CommandDialogs.tsx
apps/guide-stoat/src/steps/40-export/DispatchLog.tsx
apps/guide-stoat/src/steps/40-export/FrameReadout.tsx
apps/guide-stoat/src/steps/40-export/GridField.tsx
apps/guide-stoat/src/steps/40-export/HistoryPanel.tsx
apps/guide-stoat/src/steps/40-export/Inspector.css
apps/guide-stoat/src/steps/40-export/Inspector.tsx
apps/guide-stoat/src/steps/40-export/Panels.tsx
apps/guide-stoat/src/steps/40-export/SelectionList.tsx
apps/guide-stoat/src/steps/40-export/StencilPalette.tsx
apps/guide-stoat/src/steps/40-export/Stoat.css

<!-- done: 6 findings, files read: 13 -->
