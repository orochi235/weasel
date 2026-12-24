## Tab order stays stale when the Zoom slider is toggled
- where: apps/ui-lab/src/along/InputTraceView.tsx:34 (useTabOrder)
- scenario: Turn off Zoom slider while focus is on the story's configuration panel. The slider unmounts without a stage event, so the Tab order still lists Zoom until another logged event occurs.
- evidence: read
- severity: medium
- size: function
- cause: tab order refresh depends on event log identity
- confidence: sure

## Disabling focus logging can freeze the focused Tab stop
- where: apps/ui-lab/src/along/InputTraceView.tsx:47 (InputTraceView)
- scenario: Disable Focus logging and Tab from Before to a toolbar control. The keydown on Before may refresh the display, but Tab from After out of the stage can leave After highlighted once focus has moved if Keys is disabled too. The focused row should track actual focus independently of log filters.
- evidence: read
- severity: low
- size: function
- cause: focus tracking is coupled to enabled log events
- confidence: sure

## Undoing a preset can leave the previous handles on the wrong arc
- where: apps/ui-lab/src/along/TrackGeometryView.tsx:92 (load)
- scenario: Start on Top half, load Bottom, ccw, and undo the scene batch. Undo restores the top preset's 270° and 90° handles, but direction was changed outside the batch and stays ccw. The restored arc runs along the bottom instead of the original top.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/along/TrackGeometry.stories.tsx
- size: design
- cause: preset geometry is split between scene history and story configuration
- confidence: sure

## Distinct nearby handles can turn a short arc into a whole circle
- where: apps/ui-lab/src/along/trackGeometry.ts:47 (specFromHandles)
- scenario: At radius 150 px put the start directly above center and drag the end to 1 px right of that position. Its clockwise bearing is about 0.38°, but both bearings round to zero and the rendered sweep jumps to 360° instead of showing the short arc.
- evidence: read
- severity: medium
- size: line
- cause: rounding geometry before the equal-end full-circle check
- confidence: sure

## Focus departures describe the destination as the source
- where: apps/ui-lab/src/along/useEventLog.ts:50 (detailOf)
- scenario: Tab from Before to Undo. The focusout row targets Before but says “from button Undo”. Undo is where focus is going, so that row should say “to button Undo”.
- evidence: read
- severity: low
- size: line
- cause: shared relatedTarget wording for focusin and focusout
- confidence: sure

## The Keys filter omits key releases
- where: apps/ui-lab/src/along/useEventLog.ts:23 (LOGGED)
- scenario: Press and release an arrow key on the Zoom slider with Keys enabled. The trace claims to show every key event but displays only keydown, so it cannot show the release that reached the thumb.
- evidence: read
- severity: low
- size: line
- cause: keyup is absent from the event group
- confidence: sure

## The curved label guide draws a circle outside the actual baseline
- where: apps/ui-lab/src/along/CurvedLabel.stories.module.css:7 (.box)
- scenario: Open CurvedLabel with its default size. The dashed guide is the outer border, while both text arcs are inset 20 px. The faint guide that is supposed to show the text baseline marks the wrong radius.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/along/CurvedLabelView.tsx
- size: function
- cause: guide ignores the arc inset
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
