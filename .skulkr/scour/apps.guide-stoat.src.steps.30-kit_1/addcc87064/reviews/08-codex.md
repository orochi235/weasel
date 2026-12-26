## Canceling a stencil drag on window blur can strand document listeners
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:112 (StencilPalette.press)
- scenario: Hold a stencil with the mouse, switch windows, release in the other window, and return without moving or pressing that pointer in Stoat. The blur handler opens a replacement pointer session with blur and Escape disabled. No release reaches its document, and unmounting the palette only cancels carries in `live`, so the replacement session and its document listeners remain after the palette is removed.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx
- size: function
- cause: cancellation opens an untracked pointer session
- confidence: sure

## A secondary touch drag can swallow the first finger's stencil tap
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:109 (StencilPalette.press)
- scenario: Hold one finger on Note without moving it, then drag another stencil with a second finger and lift that finger first. When the secondary touch produces no click, its drag still arms a window-wide click suppressor. Lift the first finger within the suppression window and its valid tap can be swallowed because its pointerdown already happened before suppression was armed.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx
- size: function
- cause: click suppression has no pointer identity
- confidence: likely

## Releasing just outside a stencil can still add it
- where: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx:100 (StencilPalette.press)
- scenario: Press the mouse near the edge of Note, move just outside that row by less than the drag threshold, and release. The carry has already captured the pointer to the row, so the click still targets the row and adds a Note. A release off the row that never became a drag should leave the scene alone.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx
- size: function
- cause: immediate pointer capture treats an off-row release as activation
- confidence: sure

## Drawing with the boxes layer hidden commits an invisible box
- where: apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx:47 (BoxInsert.commit)
- scenario: In Paint order, uncheck Show boxes layer while leaving that layer unlocked. Draw a box. The hidden page refuses children, so insertion falls back to the scene root, where the override puts the box and its label on the same hidden boxes layer anyway. The drag produces a Draw box history entry with no visible result. Refusing the insert would leave the scene and history alone.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx
- size: line
- cause: the root layer override checks locking but omits visibility
- confidence: sure

## A short wide frame collapses the dispatch log to zero height
- where: apps/guide-stoat/src/steps/30-kit/Stoat.css:143 (.stoat-dispatches)
- scenario: Open Stoat in a wide frame around 360 CSS pixels high and use a tool. After the menu and dock rows, the fixed 320px stage and the tool and stencil rows consume more than the workspace height. The dispatch log can shrink to zero, and only the width-triggered stacked layout gives the workspace a scroll container. The resulting dispatch cannot be read.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.css
- size: function
- cause: the log has no minimum height and the side-by-side main column has no scroll fallback
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/ActionButton.tsx
apps/guide-stoat/src/steps/30-kit/BoxInsert.tsx
apps/guide-stoat/src/steps/30-kit/CommandDialogs.tsx
apps/guide-stoat/src/steps/30-kit/PageCaption.tsx
apps/guide-stoat/src/steps/30-kit/Panels.tsx
apps/guide-stoat/src/steps/30-kit/Preferences.tsx
apps/guide-stoat/src/steps/30-kit/SelectionList.tsx
apps/guide-stoat/src/steps/30-kit/StencilPalette.tsx
apps/guide-stoat/src/steps/30-kit/Stoat.css
apps/guide-stoat/src/steps/30-kit/Stoat.fixture.tsx

<!-- done: 5 findings, files read: 10 -->
