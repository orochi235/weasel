## RTL clipping cuts the first key and its focus ring
- where: packages/ui/src/components/Timeline/Timeline.module.css:195 (.lanes)
- scenario: Put the Timeline inside a Hebrew or Arabic UI with a dope-sheet key at 0 ms. The label moves to the right of the track, but time still increases from physical left to right. The key at 0 ms is centered on the lanes' physical left clip edge, where its left half and focus outline disappear. The track's clip margin needs room inside the scrollport on that side.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.module.css
- size: line
- cause: logical end padding for physical time coordinates
- confidence: sure

## Deep nesting clips the disclosure out of the label column
- where: packages/ui/src/components/Timeline/Timeline.module.css:31 (.laneLabel)
- scenario: Extend the nested-track chain from the browser test to eleven nested timelines and open the ancestors. At depth 10, the default 12px indent step has already reached the cap of 114px in the 120px column. The disclosure starts in the last 6px of the label, leaving most of it clipped and no room for the name. A narrower label column or larger spacing reaches the same state sooner. A capped indent should leave room to see and operate the disclosure and identify the row.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/Timeline.module.css
- size: line
- cause: indent cap reserves padding alone
- confidence: sure

## Held marks block touch scrolling where they cannot drag
- where: packages/ui/src/components/Timeline/Timeline.module.css:81 (key, event and graph mark touch-action)
- scenario: In a read-only timeline with enough rows to scroll, start a vertical swipe directly on a visible key. The lane refuses key edits, but the mark still has touch-action: none, so the browser cannot scroll the lanes from that touch. Starting the same swipe beside the key scrolls normally.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.module.css
- size: line
- cause: drag touch policy applied to held marks
- confidence: sure

## The Graph switch stays enabled when the caller fixes the mode
- where: packages/ui/src/components/Timeline/Timeline.tsx:154 (Timeline)
- scenario: Supply mode="graph" without onModeChange, as in Timeline.browser.test.tsx's numeric graph fixture. The Graph switch is enabled and focusable. Clicking or pressing Space invokes the setter, which can neither update the controlled value nor notify an owner, so the switch never changes. A fixed mode should be shown without offering an enabled toggle.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: function
- cause: switch ignores controlled mode without a setter
- confidence: sure

## RTL graph lanes truncate names to reserve space for an axis elsewhere
- where: packages/ui/src/components/Timeline/Timeline.module.css:137 (graph lane label)
- scenario: In an Arabic or Hebrew timeline, switch a numeric lane with a name near the label width into Graph mode. The name loses 32px and can ellipsize even though the plot draws the value axis inside its own left edge in RTL, as Timeline.graphLabels.test.tsx specifies. The empty strip on the other side of the track should remain available for the name.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/Timeline.module.css
- size: line
- cause: outside-axis label reservation applied to the inside axis
- confidence: sure

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx
<!-- done: 5 findings, files read: 4 -->
