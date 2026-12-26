## An Escape-canceled stencil press leaves its replacement pointer session behind on unmount
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:112 (StencilPalette)
- scenario: Start a stencil carry, press Escape, then unmount the guide while the pointer is still down. The carry is removed from the tracked set, but its replacement session still holds the detached cell and listens on the document. Releasing over the newly mounted UI can arm a global click suppressor after the palette has gone. Palette teardown should close both kinds of session.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
- size: function
- cause: untracked release session
- confidence: sure

## Releasing a secondary stencil drag can eat a primary finger's tap
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:105 (StencilPalette)
- scenario: Hold a primary finger on Note without moving, then use a second finger to drag Risk and release Risk first. The secondary touch can end without producing a click, but its carry still arms a window-wide click suppressor. Lift the first finger within 500 ms and its legitimate Note click can be swallowed, since it began before the suppressor was armed.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
- size: function
- cause: click suppression has no pointer identity
- confidence: likely

## Widening the sidebar pushes it out of the chapter's documented frame
- where: apps/guide-stoat/src/steps/31-themes/Panels.tsx:34 (Panels)
- scenario: In the guide's 832 px embed, focus Resize panels and press End. The separator offers a 480 px width and persists it even though the main column already needs 560 px. The right side of the overview and panels then lies beyond the frame. The preceding chapter constrains the displayed width to the available space and stacks the panels when they cannot fit beside the canvas.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/Panels.tsx, apps/guide-stoat/src/steps/31-themes/Stoat.tsx, apps/guide-stoat/src/steps/31-themes/Stoat.css
- size: design
- cause: viewport-independent width bounds and no stacked layout
- confidence: sure

## The sidebar resize direction reverses in a right-to-left frame
- where: apps/guide-stoat/src/steps/31-themes/Panels.tsx:39 (Panels)
- scenario: Render Stoat in a right-to-left frame. The flex row puts the sidebar to the left of the separator. Dragging the separator right should grow the left pane, but the unconditional invert flag subtracts that movement from its width. The right arrow also shrinks the pane.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/Panels.tsx
- size: function
- cause: fixed physical resize direction
- confidence: sure

## The stencil palette's arrow keys run backward in a right-to-left frame
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:67 (StencilPalette)
- scenario: Render Stoat in a right-to-left frame and tab to Note at the right end of the strip. ArrowLeft should focus Step immediately to its left, but rowKey receives no direction and attempts to move to the preceding index, which does not exist. ArrowRight moves focus left to Step instead.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
- size: line
- cause: direction omitted from row navigation
- confidence: sure

## A mouse release just outside the stencil can still insert a box
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:94 (StencilPalette)
- scenario: Press a pixel inside the bottom edge of Note, move just outside the cell while staying below the drag threshold, and release. The carry captures the pointer on press, so the browser targets the click at the cell. The release did not cross slop, so the click is accepted and inserts Note even though the mouse was released outside the target.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
- size: function
- cause: pointer capture starts before click intent is resolved
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/ActionButton.tsx
apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx
apps/guide-stoat/src/steps/31-themes/CommandDialogs.tsx
apps/guide-stoat/src/steps/31-themes/Panels.tsx
apps/guide-stoat/src/steps/31-themes/Preferences.tsx
apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
apps/guide-stoat/src/steps/31-themes/Stoat.css
apps/guide-stoat/src/steps/31-themes/Stoat.fixture.tsx

<!-- done: 6 findings, files read: 8 -->
