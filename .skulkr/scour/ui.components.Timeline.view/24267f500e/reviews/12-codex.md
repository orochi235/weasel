## Graph lanes truncate RTL names to make room for value labels drawn elsewhere
- where: packages/ui/src/components/Timeline/Timeline.module.css:138 (.lane[data-graph='true'] .laneLabel)
- scenario: Switch a numeric lane with a name that fits in dope mode to Graph inside a dir="rtl" interface. LaneGraph draws the value labels inside the plot in RTL, but the CSS still takes 32 px away from the name. A name that needs 90 px fits in the default 120 px column before the switch and gets truncated afterward despite the space beside it being empty.
- evidence: read
- severity: low
- fix:
- size: function
- cause: graph label padding assumes an outside value axis
- confidence: sure

## Switching modes leaves an event drag open
- where: packages/ui/src/components/Timeline/Timeline.tsx:154 (Timeline)
- scenario: Hold and move a footstep event in dope mode, then switch to graph mode with another pointer or a controlled mode update before releasing. Timeline keeps the same Lane mounted and its dope-mark liveness stays true because events are never graphed. Releasing still commits the event move even though TimelineProps documents cancellation on a mode switch. The same happens on sampled tracks with string values.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: function
- cause: drag liveness tracks mark renderer but ignores mode changes
- confidence: sure

## A fixed mode still exposes an operable-looking Graph switch
- where: packages/ui/src/components/Timeline/Timeline.tsx:154 (Timeline)
- scenario: Render Timeline with mode="graph" to pin the editor to graph mode and omit onModeChange. The switch remains in the tab order and accepts activation, but useHeld can neither update the controlled mode nor notify its owner. The switch should be unavailable for a fixed mode, as window controls already are for a fixed window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: switch availability ignores controlled mode without a callback
- confidence: sure

## A focused dope-sheet key can have its outline clipped at a window edge
- where: packages/ui/src/components/Timeline/Timeline.module.css:174 (.root)
- scenario: Tab to a key at the end of a 1500 ms window in the default theme. A 9 px square rotated by 45 degrees with a 2 px outline and 1 px outline offset reaches about 10.61 px from center, but the track clip margin and scrollport inset reserve only 9.75 px. The focused diamond can lose its outer tip even in a left-to-right timeline.
- evidence: read
- severity: low
- fix:
- size: line
- cause: edge budget uses an unrotated allowance for the focus outline
- confidence: likely

## The drag ghost is offset from the actual landing point
- where: packages/ui/src/components/Timeline/Timeline.module.css:105 (.keyGhost and .eventGhost)
- scenario: Mount the timeline with its theme tokens and the browser's default content-box sizing. Drag an event dot to a ruler tick. The ghost's 1 px border adds to its declared width, while its negative left margin still centers only the content width. The ghost's center sits 1 px to the right of the tick and of the committed mark.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ghost border is outside the size used to center it
- confidence: sure

## The Live story comment describes controls the other stories omit
- where: packages/ui/src/components/Timeline/Timeline.stories.tsx:84 (LiveHarness)
- scenario: Open Dope, Graph, GraphBezier, or Nested expecting the inert playback controls described by the LiveHarness comment. All four omit transport, so Timeline renders only a time readout and Graph switch. The comment should describe the controls actually present.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story comment describes a different transport default
- confidence: sure

## A narrow label column shifts graph keys away from their ruler times
- where: packages/ui/src/components/Timeline/Timeline.module.css:31 (.laneLabel)
- scenario: Set the supported --wzl-timeline-label-w override to 32px and switch a numeric lane to Graph. The reserved inline-end padding is 38 px with the default theme, which already exceeds the column width. The start-padding cap becomes negative and resolves to zero. The lane label still needs at least 38 px for its padding, while the ruler gutter stays 32 px, so the same time lands at different horizontal coordinates.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: only the start padding is capped against the label width
- confidence: sure

## Timeline stories overflow their preview on narrow screens
- where: packages/ui/src/components/Timeline/Timeline.stories.module.css:2 (.frame)
- scenario: Open a Timeline story in a 480 px-wide preview. The frame keeps its 640 px width, leaving the right side of the ruler and the late keys outside the preview's visible width. The frame can preserve its fixed height without exceeding the available width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed story width has no available-width cap
- confidence: sure

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx

<!-- done: 8 findings, files read: 4 -->
