## Click routing and click actions can disagree about the box under the pointer
- where: apps/site/demos/RoutingDemo.tsx:347 (onPointerDown)
- scenario: Press just inside a selected box and release just outside it with movement below the drag threshold. The press target routes to Recolor and the trace says it fired, but Recolor hit-tests the release point and changes nothing. The target used for routing should agree with the target acted on.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: press target paired with release coordinates
- confidence: sure

## A second touch can leave the first pointer session active after unmount
- where: apps/site/demos/RoutingDemo.tsx:326 (onPointerDown)
- scenario: Put two fingers down on the SVG, lift the second, then navigate away while the first is still down. Each touch has button 0 and its own pointer ID. Opening the second session overwrites the first handle, so unmount only cancels the already-ended second session. The first session can retain document listeners and dispatch callbacks after the demo is gone until its pointer ends or the session otherwise aborts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one cleanup handle for multiple accepted pointer IDs
- confidence: sure

## Cancelling a move still changes the selection
- where: apps/site/demos/RoutingDemo.tsx:160 (makeActions)
- scenario: Select box A, begin dragging unselected box B, then press Escape. The cancel handler puts B's geometry back but leaves B selected and A deselected. Cancelling the move should restore the selection captured at drag start along with the geometry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cancel restores only the box positions
- confidence: sure

## A straight marquee can select boxes even though it encloses no area
- where: apps/site/demos/RoutingDemo.tsx:190 (makeActions)
- scenario: Shift-drag horizontally through the middle of a box. The marquee has zero height, but both vertical overlap comparisons succeed because its single Y coordinate is inside the box. The box is added to the selection even though the displayed rectangle has no area.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overlap test assumes a nondegenerate rectangle
- confidence: sure

## The rulers switch away from the units the demo advertises
- where: apps/site/demos/RulersDemo.tsx:14 (RulersDemo)
- scenario: Zoom in over the document until an inch spans more than 100 screen pixels. The default scale-bar candidates exclude fractions of secondary units, so the ruler labels switch to points despite the demo promising inches. To keep the documented units, the demo must constrain the tick-step candidates or the unit systems it supplies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: default tick selection across mixed units
- confidence: sure

## Reset can restore the scribble without reopening it for path editing
- where: apps/site/demos/SandLabDemo.tsx:80 (BrushTrial)
- scenario: Leave path edit with Escape, then reset the trial. Reset reloads the same scene object, so the mounted mode machine does not reapply its initial scribble target. The trial canvas only reopens a path when given a default to reopen. The reset scribble is therefore visible but not open for brushing as it was on first load.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mount-only path-edit initialization without reset wiring
- confidence: likely

## The scale demo requires horizontal scrolling on a phone
- where: apps/site/demos/ScaleDemo.module.css:5 (.demo)
- scenario: Open the demo in a 375 CSS-pixel-wide viewport. The 560-pixel controls and axes extend beyond the visible pane, leaving the slider's maximum and the ends of both axes offscreen. The user must scroll horizontally to inspect the endpoint or drag the thumb through the full range.
- evidence: read
- severity: low
- fix: apps/site/demos/ScaleDemo.tsx
- size: line
- cause: fixed container and SVG widths
- confidence: sure

## Files read

apps/site/demos/RoutingDemo.tsx
apps/site/demos/RulersDemo.tsx
apps/site/demos/SandLabDemo.tsx
apps/site/demos/ScaleDemo.module.css
apps/site/demos/ScaleDemo.tsx

<!-- done: 7 findings, files read: 5 -->
