## A guide can redirect a drop from one box to its neighbor
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:83 (connectAction)
- scenario: With Shift released, drop just inside box A's edge while a nearby guide pulls the preview endpoint across the gap into box B. The action commits to B because it tries the snapped pick first. Its drop rule says a guide that pulls the end off the box under the pointer should preserve that box as the intended target. The raw pick is only consulted when the snapped pick finds no box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the drop treats a guide snap and a box-center snap as interchangeable
- confidence: sure

## The link can leave the Shift-constrained ray on release
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:85 (connectAction)
- scenario: Start at (50, 50) and Shift-drag to (300, 50) over a box spanning (280, 40) to (400, 120). The horizontal constrained ray ends inside the box, so the drop succeeds, but the link is written to its center at (340, 80), about 7.9 degrees from horizontal. The committed link should honor the same 15-degree constraint as the visible drag. A drop can decline when the center cannot satisfy the constraint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the commit replaces the constrained endpoint with an unchecked center
- confidence: sure

## A connect drag can commit using a source from before the document changed
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:48 (connectAction)
- scenario: Start a connect drag while an Open operation is still reading a file. Open replaces the contents of the same scene. Releasing over a box in the opened document still uses the old source id and center, even if the source is absent or the opened document reused that id. The preview also continues to show the old origin. A removed or replaced source should invalidate the drag. A source that simply moved should be read at its current center, including for the snap origin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the drag captures the source center once and drops source validation
- confidence: sure

## Connecting boxes with coincident centers creates an invisible history entry
- where: apps/guide-stoat/src/steps/20-schemas/connect.ts:24 (addLink)
- scenario: Center a smaller box over a larger one, select the larger box by its exposed edge, and drag its connection handle to the smaller box. The pick excludes the source so it accepts the smaller box. Both center coordinates match, so the app records Connect and inserts a zero-length butt-capped line that draws nothing. The action should decline the drop if it cannot draw a visible link between those centers.
- evidence: read
- severity: low
- fix:
- size: line
- cause: distinct node ids are accepted without checking whether their centers coincide
- confidence: sure

## A scrollbar gutter change can leave the overview wider than its sidebar
- where: apps/guide-stoat/src/steps/20-schemas/sideFit.ts:32 (useSideFit)
- scenario: Put the sidebar at its minimum with overlay scrollbars in a fixed-width guide frame, then change macOS to always show scrollbars. A classic scrollbar can reserve a gutter inside the sidebar without changing the body width. The hook keeps the old chrome measurement and the 240 px overview no longer fits the sidebar's client width. The fit needs to react to the sidebar's own available width changing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the chrome measurement only tracks body width
- confidence: likely

## A resize in progress can save the stacked layout's forced width
- where: apps/guide-stoat/src/steps/20-schemas/sideFit.ts:37 (useSideFit)
- scenario: Begin dragging the seam from a 320 px sidebar, then narrow the containing frame below the stacking threshold while the pointer is held. The seam is hidden with CSS but remains mounted with a live edit. If the drag releases after the layout switches, its live bounds have collapsed to the sidebar minimum and the release can persist that forced width. Widening the frame then restores the minimum instead of the prior preference. Entering the stacked layout should end the seam edit without persisting a width.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx
- size: line
- cause: stacking hides the control without canceling the active edit
- confidence: likely

## Files read

apps/guide-stoat/src/steps/20-schemas/connect.ts
apps/guide-stoat/src/steps/20-schemas/drawBox.ts
apps/guide-stoat/src/steps/20-schemas/prefs.ts
apps/guide-stoat/src/steps/20-schemas/preset.ts
apps/guide-stoat/src/steps/20-schemas/sideFit.ts

<!-- done: 6 findings, files read: 5 -->
