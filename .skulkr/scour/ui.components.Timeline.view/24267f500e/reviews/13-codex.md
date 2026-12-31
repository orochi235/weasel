## RTL timelines reserve the edge inset on the wrong side
- where: packages/ui/src/components/Timeline/Timeline.module.css:195 (.lanes)
- scenario: Mount the Dope timeline inside an Arabic interface with `dir="rtl"`. Flex places the label column on the right, but the keys still use physical `left` percentages and time increases to the right. The logical end padding goes on the left, so a start key protruding left into that padding has room while an end key protrudes into its row label. Axis labels in graph mode likewise extend left, away from the label column that reserves space for them. The timeline needs a consistent pairing of the time axis and its surrounding gutters in RTL.
- evidence: read
- severity: medium
- size: design
- cause: logical gutters around a physical time axis
- confidence: sure

## Deeply nested timelines lose their disclosure button
- where: packages/ui/src/components/Timeline/Timeline.module.css:21 (.laneLabel)
- scenario: Open successive levels of a nested timeline until the indentation reaches its cap. That cap leaves only the trailing padding and zero content width. The nonshrinking disclosure is clipped by `overflow: hidden` along with the title, so a pointer user cannot open the next level. The indentation cap should leave room for the disclosure.
- evidence: read
- severity: medium
- size: line
- cause: indentation cap ignores disclosure width
- confidence: sure

## Timeline stories overflow narrow preview panes
- where: packages/ui/src/components/Timeline/Timeline.stories.module.css:1 (.frame)
- scenario: Open Dope or Live with a preview pane narrower than 640px. The frame stays 640px wide so the right end of the ruler and lanes falls outside the pane, requiring horizontal scrolling or getting clipped by the host. The frame should retain its target size when there is room and fit narrower panes.
- evidence: read
- severity: low
- size: line
- cause: fixed width without a container cap
- confidence: sure

## Scrolling lanes also shrink the ruler out of view
- where: packages/ui/src/components/Timeline/Timeline.module.css:191 (.body)
- scenario: Open Graph in its 240px-tall story frame. Three lanes at 72px each plus the transport and ruler exceed the frame height. Both `.body` and `.lanes` have a positive flex shrink factor, and `.body` has `overflow: hidden` so its automatic minimum height is zero. Flexbox takes some of the deficit from the ruler wrapper and clips the ruler even though the lane scrollport could absorb all of it. The ruler should keep its height while the lanes scroll.
- evidence: read
- severity: medium
- size: line
- cause: ruler wrapper participates in vertical flex shrink
- confidence: sure

## A transport start offset gives the same playhead two time ranges
- where: packages/ui/src/components/Timeline/Timeline.tsx:67 (TimelineProps)
- scenario: Embed a transport with its documented `start: 1000`, set the timeline duration to 2000, and route both seek callbacks to the same playhead state. The ruler spans 0–2000ms and its End key seeks to 2000ms, but the transport spans 1000–3000ms and its End key seeks to 3000ms, outside the ruler. At playhead 0 the transport clamps its readout to 1000ms. Both surfaces should agree on the playable range, or the timeline's embedded transport type should exclude a separate start offset.
- evidence: read
- severity: medium
- size: design
- cause: transport bounds can override the shared time origin
- confidence: sure

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx

<!-- done: 5 findings, files read: 4 -->
