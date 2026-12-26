## A Shift-constrained connection can commit a line at an unconstrained angle
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:84 (connectAction.onEnd)
- scenario: Hold Shift and release a horizontal connect drag inside a box whose center is vertically offset from the source center. The horizontal preview endpoint hits the box, so the drop succeeds, but the committed link uses the box center and becomes diagonal. A target whose center cannot satisfy the held angle should not be accepted for a center-to-center link.
- evidence: read
- severity: medium
- size: function
- cause: drop tests the constrained pointer but commits a different endpoint
- confidence: sure

## The sidebar fit budgets one pixel less than the resize seam occupies
- where: apps/guide-stoat/src/steps/20-schemas/sideFit.ts:7 (useSideFit)
- scenario: In the standalone guide, widen the sidebar to its allowed maximum in a 420px body. The hook allows 256px for the sidebar, but the vertical ResizeHandle has a 4px content width and a 1px border. Its 5px outer width leaves the canvas 159px instead of the promised 160px. At the stacking threshold the same error keeps the layout side by side one pixel too long.
- evidence: read
- severity: low
- size: line
- cause: seam budget excludes its border
- confidence: sure

## Connecting boxes with the same center creates an invisible link
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:21 (addLink)
- scenario: Use the Box tool to draw a second box directly over Start, select either box from the Boxes list, and drag its handle onto their common center. The picker excludes the source, so it accepts the other box. The action writes a Connect entry and a zero-width, zero-height link. The link painter strokes a segment with identical endpoints and no visible ink. The action should reject a drop it cannot represent as a visible link.
- evidence: read
- severity: low
- size: line
- cause: identical endpoints accepted
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/connect.ts
apps/guide-stoat/src/steps/20-schemas/drawBox.ts
apps/guide-stoat/src/steps/20-schemas/prefs.ts
apps/guide-stoat/src/steps/20-schemas/preset.ts
apps/guide-stoat/src/steps/20-schemas/sideFit.ts

<!-- done: 3 findings, files read: 5 -->
