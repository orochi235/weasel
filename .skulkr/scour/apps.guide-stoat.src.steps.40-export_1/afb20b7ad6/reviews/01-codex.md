## Grid spacing documentation promises relative CSS units the field rejects
- where: apps/guide-stoat/src/steps/40-export/GridField.tsx:4 (SPACING_DISPLAY)
- scenario: Enter a CSS length such as 2rem as the comment permits → the field cannot parse it as a length and drops the edit. The configured table covers absolute CSS lengths only, so the comment should describe that limit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absolute unit table documented as all CSS lengths
- confidence: sure

## The frame readout counts nodes before final draw-command culling
- where: apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:25 (FrameReadout)
- scenario: Enable the frame readout and zoom in until a box straddles the workspace edge but its short centered label is off screen. A label whose node bounds still intersect the view can reach the painter and leave an origin even though final draw-command culling discards its text. The readout counts it as painted. The origin count measures nodes submitted to the painter, so the readout should describe that measure or count nodes with surviving draw commands.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneLayer.ts if retaining the painted-node measure
- size: design
- cause: origin records precede final command culling
- confidence: likely

## Ending a second touch hides the ghost of a stencil still being carried
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:84 (press)
- scenario: On a touchscreen, drag Note onto the canvas and keep holding it, then tap Step with another finger. A finger passes isPrimaryPress regardless of whether it is the primary pointer. When the Step carry ends below the drag threshold, its cleanup clears the Note ghost even though Note remains in flight and can still be dropped. The ghost should remain visible for its owning carry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent pointer sessions clear shared ghost state
- confidence: sure

## An Escape-canceled stencil drag can still insert through the row's click handler
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:100 (press)
- scenario: Drag a stencil past the threshold, press Escape while holding the mouse button, then return to the pressed stencil and release. Cancellation ends the carry and releases capture. A click on the original row can still follow the release and insert a box at the view center. An aborted drag should produce no insertion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression is installed only on completed carries
- confidence: likely

## Shift-arrow moves focus without extending the Boxes selection
- where: apps/guide-stoat/src/steps/40-export/SelectionList.tsx:64 (SelectionList)
- scenario: Select a row on the Boxes tab and press Shift+Down to extend to the next row. ItemList only enables range movement when onSelectRange is supplied. Focus moves but the scene selection still contains only the first row, while Shift-click selects the range.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing range callback on a multiple-selection list
- confidence: sure

## Long box or group names hide the row's page name
- where: apps/guide-stoat/src/steps/40-export/Stoat.css:166 (.stoat-list-row)
- scenario: Group several named boxes on Page 2 and open the Boxes tab at the default sidebar width. The first flex child keeps its automatic minimum width under ItemList's inherited nowrap. Once the group name uses the row's width, the page label is pushed into the clipped part of the cell. Truncating or wrapping the node name should leave the page name visible.
- evidence: read
- severity: low
- fix:
- size: line
- cause: name flex child cannot shrink below its unwrapped text
- confidence: sure

## Resizing the sidebar to its supported minimum clips the overview
- where: apps/guide-stoat/src/steps/40-export/Stoat.css:72 (.stoat-side)
- scenario: Drag the sidebar seam to its supported 200px minimum. The fixed 240px overview canvas plus panel inset exceeds the available width. The sidebar's vertical scrolling makes horizontal overflow scrollable too, leaving part of the overview out of view and making the user pan the sidebar to see it. The overview should fit within the supported pane width.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/prefs.ts, apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: function
- cause: minimum pane width is smaller than its fixed canvas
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

<!-- done: 7 findings, files read: 13 -->
