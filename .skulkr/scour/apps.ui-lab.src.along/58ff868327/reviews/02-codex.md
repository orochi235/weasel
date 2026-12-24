## Tab-order display stays stale after controls or focus change
- where: apps/ui-lab/src/along/InputTraceView.tsx:33 (useTabOrder)
- scenario: Turn off Zoom slider using the story controls while no event reaches the trace stage. The displayed order still contains Zoom because the log array has not changed. Turning off the Focus and Keys log groups also lets a keyboard user Tab between buttons without moving the highlighted row.
- evidence: read
- severity: medium
- size: function
- cause: DOM focus and tab-stop tracking depends on filtered event log updates
- confidence: sure

## Focus-out rows label the destination as the origin
- where: apps/ui-lab/src/along/useEventLog.ts:50 (detailOf)
- scenario: Tab from Before to an enabled bar button. The focusout row for Before says “from” the bar button, even though that button is where focus went.
- evidence: read
- severity: low
- size: line
- cause: shared direction label for focusin and focusout
- confidence: sure

## A small gap between the angle handles can turn into a full circle
- where: apps/ui-lab/src/along/trackGeometry.ts:47 (specFromHandles)
- scenario: Starting from the top half, drag the end handle toward the start bearing from the short-sweep side, keeping it farther from the center so the handles are independently grabbable. At 270.4° with the start at 270°, the lab draws a full circle and reads 360° instead of the short arc between the handles.
- evidence: read
- severity: medium
- size: function
- cause: bearing quantization collapses distinct endpoints into the full-circle sentinel
- confidence: sure

## The Whole circle preset draws two stations on top of each other
- where: apps/ui-lab/src/along/trackGeometry.ts:113 (measureTrack)
- scenario: Pick Whole circle with the default seven stations. The samples at 0 and 1 have the same position and orientation, so only six distinct stations appear and the gap between neighbors is 60° instead of 360° divided by seven.
- evidence: read
- severity: low
- size: line
- cause: inclusive endpoint sampling on a closed track
- confidence: sure

## The Keys toggle records presses but omits releases
- where: apps/ui-lab/src/along/useEventLog.ts:23 (LOGGED)
- scenario: Focus Before and press and release Shift with Keys enabled. The trace shows keydown and omits keyup, so the lab's advertised key-event trace cannot show when the modifier was released.
- evidence: read
- severity: low
- size: line
- cause: keyup absent from the event filter
- confidence: sure

## The curved-label baseline guide is missing
- where: apps/ui-lab/src/along/CurvedLabelView.tsx:25 (CurvedLabelView)
- scenario: Open the story and switch Align to Start. The only guide is the dashed circumference around each box, 20 px outside the label's arc and running around the entire circle. The faint arc described by the story stylesheet is missing, so there is no guide showing where the inset text track starts or ends.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/along/CurvedLabel.stories.module.css
- size: function
- cause: the story draws a box border but supplies no path guide
- confidence: sure

## Files read

apps/ui-lab/src/along/ClockSweep.stories.module.css
apps/ui-lab/src/along/ClockSweep.stories.tsx
apps/ui-lab/src/along/ClockSweepView.tsx
apps/ui-lab/src/along/CurvedLabel.stories.module.css
apps/ui-lab/src/along/CurvedLabel.stories.tsx
apps/ui-lab/src/along/CurvedLabelView.tsx
apps/ui-lab/src/along/InputTrace.stories.module.css
apps/ui-lab/src/along/InputTrace.stories.tsx
apps/ui-lab/src/along/InputTraceView.tsx
apps/ui-lab/src/along/LensRim.stories.module.css
apps/ui-lab/src/along/LensRim.stories.tsx
apps/ui-lab/src/along/LensRimView.tsx
apps/ui-lab/src/along/TrackGeometry.stories.tsx
apps/ui-lab/src/along/TrackGeometryView.tsx
apps/ui-lab/src/along/lensImage.ts
apps/ui-lab/src/along/trackDraw.ts
apps/ui-lab/src/along/trackGeometry.ts
apps/ui-lab/src/along/useEventLog.ts

<!-- done: 6 findings, files read: 18 -->
