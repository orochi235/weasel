## Start's color slider reports blue when the box has a different fill
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:223 (StoatEditor)
- scenario: Choose Recolor on the opening scene. Done's gradient rotates into Start, and colorIndexOf returns -1. The slider reports the first swatch, blue, even though Start is orange. After deleting Start, the same control still accepts input but setBoxColor does nothing. The control should expose the off-palette state and disable editing when Start is absent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absent and off-palette fills coerced to the first swatch
- confidence: sure

## The dispatch log collapses in a short frame
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.css:22 (.stoat-stage)
- scenario: Fit Stoat into a 900-by-300 CSS-pixel frame. After the toolbars and palette, the main column has less than 320 pixels left. The fixed-size stage cannot shrink, so the dispatch log flexes down to zero height. The outer step can scroll to the bottom of the canvas, but there is no visible log viewport to scroll through its records.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: design
- cause: fixed nonshrinking stage in a height-constrained column
- confidence: sure

## Sidebar resizing can push controls outside the frame
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.css:57 (.stoat-side)
- scenario: In a 900-pixel-wide frame, drag the panel seam toward its 480-pixel maximum. The main column still requires 560 pixels for its canvas and the sidebar cannot shrink, so the right side extends past the frame even before accounting for the seam and padding. The sidebar's supported resize range should respect the available viewport or provide a scrollable layout.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: design
- cause: independent fixed canvas and sidebar width constraints
- confidence: sure

## A canvas switch can discard its first matched input from the dispatch log
- where: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:79 (DispatchLog)
- scenario: With the main canvas active, start a drag in the overview. Pointerdown activates that scope and can record a matched press in the overview trace before React installs the new effect. If that press is already buffered when the effect runs, initializing the cursor to the trace's current end skips the press permanently. The log should pick up dispatches that occurred while the subscription was switching.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subscription starts at the end of the new trace
- confidence: likely

## The overview bypasses the main canvas's minimum resize dimensions
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:273 (StoatEditor)
- scenario: Select Start and resize the same box from each canvas. The main canvas passes DRAG_OPTIONS and holds the proposed bounds to 60 by 40 world units. The overview mounts the editing presets and selection for the same scene but omits that policy, so its resize can commit a smaller box. The same document edit should keep the same minimum in both canvases.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize behavior supplied only to the main canvas
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/ActionButton.tsx
apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx
apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx
apps/guide-stoat/src/steps/20-schemas/GridField.tsx
apps/guide-stoat/src/steps/20-schemas/HistoryPanel.tsx
apps/guide-stoat/src/steps/20-schemas/PageCaption.tsx
apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx
apps/guide-stoat/src/steps/20-schemas/SelectionList.tsx
apps/guide-stoat/src/steps/20-schemas/Stoat.css
apps/guide-stoat/src/steps/20-schemas/Stoat.tsx

<!-- done: 5 findings, files read: 10 -->
