## Switching modes leaves event-key drags open
- where: packages/ui/src/components/Timeline/Timeline.tsx:154 (Timeline)
- scenario: In the Dope story, drag a footstep event and switch the controlled mode to graph before releasing. The event row stays mounted with dope marks and the edit can still commit on release. The Timeline edit contract says switching mode cancels the drag.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/useTrackEdits.ts
- size: function
- cause: drag liveness checks the row's rendering branch but misses mode changes that preserve it
- confidence: sure

## A narrow label column shifts graph lanes off the ruler
- where: packages/ui/src/components/Timeline/Timeline.module.css:138 (.lane[data-graph='true'] .laneLabel)
- scenario: Set the theme's timeline label width to 32px and switch a numeric row to graph mode with the default 32px value axis. End padding alone exceeds the column width once the spacing token is added. The label box grows beyond the ruler gutter, so a key at time zero and the ruler's zero tick have different x coordinates.
- evidence: read
- severity: low
- fix:
- size: line
- cause: graph end padding is uncapped
- confidence: sure

## Dope-sheet focus rings clip at the time-window edges
- where: packages/ui/src/components/Timeline/Timeline.module.css:174 (.root)
- scenario: Tab to the first key at 0 ms in the Dope story. Its 9px square rotates 45 degrees, so its 2px outline with a 1px offset reaches about 10.61px past the key center. The 9.75px clip margin cuts off the tip. A key at the window's right edge also meets the scrollport clip.
- evidence: read
- severity: low
- fix:
- size: line
- cause: edge allowance underestimates the rotated outline
- confidence: sure

## Deep nesting clips the disclosure icon and hides the row name
- where: packages/ui/src/components/Timeline/Timeline.module.css:31 (.laneLabel)
- scenario: Extend the browser test's chain of eight nested timelines to ten and expand the rows with the default theme. At depth nine the start padding reaches 114px of the 120px label column. Only 6px of the 13px disclosure remains visible and the name gets no space, so the control loses the part of its sign that distinguishes open from closed and the row loses its visible name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: indentation cap reserves padding but no space for the disclosure or label
- confidence: sure

## The Graph switch looks operable in a fixed controlled mode
- where: packages/ui/src/components/Timeline/Timeline.tsx:239 (TransportRow)
- scenario: Render the controlled-mode example from Timeline.test.tsx with mode="dope" and no onModeChange. The switch is enabled and keyboard-focusable, but clicking or pressing Space has no effect because the chosen mode can only come from props and there is no callback to request a change. The control should expose that it cannot be toggled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: switch availability uses the hold state alone
- confidence: sure

## The transport and ruler accept different times for the same playhead
- where: packages/ui/src/components/Timeline/Timeline.tsx:67 (TimelineProps)
- scenario: Use the transport's documented start offset to show a 1000ms timeline at start=500, with both scrub controls wired to the same playhead setter. The ruler's Home seeks 0ms while the transport's Home seeks 500ms. At 0ms the transport also displays 500ms because it clamps the shared playhead. The integrated controls need one time domain, or the props need to exclude an incompatible transport offset.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: inherited transport offset applies to only one time control
- confidence: sure

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx

<!-- done: 6 findings, files read: 4 -->
