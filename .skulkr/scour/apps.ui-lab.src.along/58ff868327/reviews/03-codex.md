## The displayed Tab order can stay stale after removing the slider
- where: apps/ui-lab/src/along/InputTraceView.tsx:33 (useTabOrder)
- scenario: Turn off the Zoom slider in the story while focus is on the configuration controls. The slider unmounts, but the stage's log need not change, so the list can retain the removed slider until another logged event. With Focus logging disabled, moving focus by an unlogged event can likewise leave the highlight stale.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/along/InputTraceView.tsx
- size: function
- cause: Tab order and focus refresh depend on event logging
- confidence: sure

## Focus-out entries label their destination as the source
- where: apps/ui-lab/src/along/useEventLog.ts:50 (detailOf)
- scenario: Tab from Before to the next control. The focusout entry has Before as its target and the newly focused control as relatedTarget, but labels the latter “from” instead of “to”.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/along/useEventLog.ts
- size: line
- cause: focusin and focusout share the same direction label
- confidence: sure

## Ordinary right clicks add persistent picture marks
- where: apps/ui-lab/src/along/LensRimView.tsx:77 (mark)
- scenario: Right-click the lens picture to open the browser context menu. The pointerdown adds and saves a mark and updates the last-press readout even though the user did not perform the primary marking action.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/along/LensRimView.tsx
- size: line
- cause: unfiltered pointer button
- confidence: sure

## Near-coincident angle handles turn a short arc into a full circle
- where: apps/ui-lab/src/along/trackGeometry.ts:47 (specFromHandles)
- scenario: Drag the end handle to a visibly distinct point less than half a degree clockwise from the start bearing, keeping it on a different radius so both handles remain accessible. Rounding both bearings to the same integer gives arcShape equal ends, so the short clockwise arc abruptly becomes a full circle.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/along/trackGeometry.ts
- size: function
- cause: bearing rounding before arc construction
- confidence: sure

## A whole circle draws one fewer distinct station than selected
- where: apps/ui-lab/src/along/trackGeometry.ts:113 (measureTrack)
- scenario: Select Whole circle and set Stations to 2. Both stations are placed at the seam, so the two readout rows correspond to one visible station. A closed run needs two distinct samples.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/along/trackGeometry.ts
- size: function
- cause: inclusive sampling on a closed track
- confidence: sure

## Restoring saved handles can restore the complementary arc
- where: apps/ui-lab/src/along/TrackGeometryView.tsx:80 (TrackGeometryView)
- scenario: Load the Bottom, ccw preset and reload the lab with its default configuration. The stored start and end handle positions return, while Direction defaults to cw, making the restored arc run through the top instead of the bottom.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/along/TrackGeometryView.tsx, apps/ui-lab/src/along/TrackGeometry.stories.tsx
- size: design
- cause: persistence omits the direction needed to reconstruct the arc
- confidence: likely

## The curved-label guide misses the text track
- where: apps/ui-lab/src/along/CurvedLabel.stories.module.css:7 (.box)
- scenario: Open the default curved label example. The dashed guide traces the box perimeter, but both text tracks are inset by 20 pixels, and Along draws no path. The guide therefore cannot show where the label lies along its arc as described.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/along/CurvedLabelView.tsx
- size: function
- cause: perimeter border used for an inset track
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

<!-- done: 7 findings, files read: 18 -->
