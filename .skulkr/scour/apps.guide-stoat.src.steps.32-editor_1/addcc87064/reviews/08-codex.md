## An Escape-canceled stencil press survives palette teardown
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:112 (StencilPalette)
- scenario: Hold a stencil down, press Escape, and navigate away from the editor while the pointer remains down. The carry has already removed itself from the teardown set, and the replacement session stays registered on the document and window until another pointer event or blur ends it. A later release can also arm click suppression after the palette is gone. Unmount should close both sessions.
- evidence: read
- severity: low
- size: function
- cause: replacement pointer session is outside the teardown set
- confidence: sure

## A stencil carry can suppress another finger's tap
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:105 (StencilPalette)
- scenario: Touch two stencils, drag the first finger far enough for the browser to omit its release click, and lift it while the second finger is still down. If the second press generates a click before the 500 ms suppression expires, the window listener consumes it, so the tapped stencil is not inserted. Suppression should apply only to the carry's own click.
- evidence: read
- severity: low
- size: function
- cause: window-wide suppression lacks pointer identity
- confidence: likely

## Holding Space inserts a box for every keyboard repeat
- where: apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx:72 (onKeyDown)
- scenario: Tab to Note and hold Space long enough for the OS to repeat it. Each repeated keydown calls `canvas.ingest`, adding boxes at the same view center and creating separate undo entries. One Space press should activate the stencil once.
- evidence: read
- severity: medium
- size: line
- cause: activation accepts repeated keydowns
- confidence: sure

## The sidebar can be resized narrower than its overview canvas
- where: apps/guide-stoat/src/steps/32-editor/Stoat.css:72 (.stoat-side)
- scenario: Drag the sidebar seam to its supported 200 px minimum. The fixed 240 px overview canvas extends past the sidebar's content box, and the sidebar's vertical auto overflow also makes it a horizontal scroll container. The right side of the overview is out of view until the user scrolls the entire sidebar sideways. The overview should fit at every supported sidebar width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/prefs.ts
- size: line
- cause: sidebar minimum is smaller than fixed overview width
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx
apps/guide-stoat/src/steps/32-editor/CommandDialogs.tsx
apps/guide-stoat/src/steps/32-editor/Panels.tsx
apps/guide-stoat/src/steps/32-editor/StencilPalette.tsx
apps/guide-stoat/src/steps/32-editor/Stoat.css

<!-- done: 4 findings, files read: 5 -->
