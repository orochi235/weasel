## Canceling a stencil carry leaves an untracked pointer session
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:112 (StencilPalette)
- scenario: Press a stencil, cancel with Escape, then unmount Stoat before releasing the pointer. The carry was removed from the cleanup set and its replacement session was never added. Document and window listeners remain active, and releasing after navigating away can still arm click suppression. Unmounting should end both sessions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: untracked release session after Escape
- confidence: sure

## A stencil drag can swallow a click from another finger
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:105 (StencilPalette)
- scenario: Start a second touch on another control while carrying a stencil, then release the dragged finger where the browser produces no click, as with a moved touch. Release the second finger to tap the control within 500 ms. The window-wide suppressor consumes that click because its pointerdown preceded the suppressor. Only the drag's own trailing click should be consumed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release click suppression ignores pointer identity
- confidence: likely

## The stencil carry captures even a press that leaves the row below the drag threshold
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:105 (StencilPalette)
- scenario: With a mouse, press just inside a stencil row's edge, move one pixel outside it, then release. Pointer capture retargets the click to the stencil and the movement falls below slop, so the row adds a box even though the mouse was released outside it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pointer capture starts before drag recognition
- confidence: sure

## Explicitly unpainted boxes get the preference colors
- where: apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx:54 (BoxInsert)
- scenario: A caller supplies the documented insert style `{ fill: null, stroke: null }` to make a box with neither paint. The box receives both preference paints because both fields use nullish coalescing. Only omitted fields should fall back to the preferences.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/model.ts, apps/guide-stoat/src/steps/27-clipboard/drawBox.ts
- size: design
- cause: explicit no-paint values treated as omitted
- confidence: sure

## The stencil strip moves focus in the opposite direction in RTL
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:67 (StencilPalette)
- scenario: Mount the palette in an RTL document and focus Step, the middle stencil. ArrowRight moves to Risk on its left. The flex strip follows the inherited direction, but the `rowKey` shape omits `dir` and therefore uses LTR arrow ordering.
- evidence: read
- severity: low
- fix:
- size: line
- cause: roving keys omit the strip's inherited direction
- confidence: sure

## The handle fixture times out when the requested box is already selected
- where: apps/guide-stoat/src/steps/31-themes/Stoat.fixture.tsx:83 (atHome.showHandle)
- scenario: Call `showHandle('Start', START_HANDLE)` twice without changing selection. The second call samples the handle's painted pixel as its baseline and clicks the already selected row. The handle stays visible, but the fixture times out waiting for its color to change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readiness depends on a pixel transition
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
