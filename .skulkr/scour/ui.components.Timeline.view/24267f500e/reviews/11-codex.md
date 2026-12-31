## Deep nested rows clip their own disclosure controls
- where: packages/ui/src/components/Timeline/Timeline.module.css:31 (.laneLabel)
- scenario: Open a chain of nested timelines until the default 120px label column reaches the indentation cap. The entire content width has been allocated to padding, so the non-shrinking disclosure starts 6px before the column's clipping edge and its icon and focus indicator are cut off. The Timeline browser test opens eight levels with programmatic clicks, which bypass the clipped hit area. A user opening the same chain needs a visible, usable disclosure at every depth.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.module.css
- size: line
- cause: indentation cap reserves padding but no disclosure width
- confidence: sure

## A right-to-left timeline reserves key overhang on the wrong side
- where: packages/ui/src/components/Timeline/Timeline.module.css:202 (.lanes)
- scenario: Place a dope timeline inside a Hebrew or Arabic page with `dir="rtl"` and put a key at the visible end. The lane flex row puts the label on the right, but key positions still increase from physical left to right. The reserved edge padding moves to the physical left, so the final key and its focus ring protrude into the right-hand label column, overlapping a long lane name.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.module.css
- size: function
- cause: logical padding follows layout direction while time coordinates stay physical
- confidence: sure

## Off-window dope marks still paint over the label column
- where: packages/ui/src/components/Timeline/Timeline.module.css:103 (.key[data-off-window], .eventMark[data-off-window])
- scenario: Zoom a dope timeline so a key is several pixels to the left of the visible start. The track's clip margin leaves some or all of the diamond visible over the label column. The off-window rule removes pointer interaction only, so it still looks like a key despite its time being outside the displayed interval. The existing browser test checks hit testing and therefore passes for a painted mark with pointer events disabled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.module.css
- size: line
- cause: off-window styling gates hit testing without hiding the mark
- confidence: sure

## A nested run outside the window leaves a false bar at the start
- where: packages/ui/src/components/Timeline/Timeline.module.css:145 (.nestedBar)
- scenario: In the Nested story, zoom and pan the visible interval to 1200–2000 ms. The blink run occupies 600–1000 ms. `windowRun` gives it `left: 0%` and `width: 0%`, but the nested bar still draws a vertical border at the start of the window. The row should show no run in that interval.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: line
- cause: fully clipped run still produces a painted border
- confidence: sure

## Long graph tick labels lose their leading digits
- where: packages/ui/src/components/Timeline/Timeline.module.css:142 (.lane[data-graph] .laneTrack)
- scenario: Graph a track whose values are near 0.00001 with enough variation to show decimal ticks. The outside value labels are right-aligned 10px left of the plot. The default 32px clip margin leaves only 22px of horizontal text, so longer tick strings lose the leading characters that tell the reader their scale.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/LaneGraph.tsx, packages/ui/src/components/Timeline/Timeline.module.css
- size: function
- cause: fixed clip margin independent of formatted label width
- confidence: sure

## A fixed mode leaves an enabled Graph switch that cannot change the view
- where: packages/ui/src/components/Timeline/Timeline.tsx:153 (Timeline)
- scenario: Give Timeline `mode="dope"` with no `onModeChange`, as in the test for a controlled mode. The Graph switch is reachable and announced as enabled, but clicking or pressing Space calls a setter that can neither change the controlled value nor notify its owner. The switch should communicate that the mode is fixed.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: function
- cause: switch availability ignores controlled mode ownership
- confidence: sure

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx

<!-- done: 6 findings, files read: 4 -->

