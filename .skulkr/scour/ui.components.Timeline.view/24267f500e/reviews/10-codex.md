## The end of the dope sheet clips the focus outline on an endpoint key
- where: packages/ui/src/components/Timeline/Timeline.module.css:174 (.root)
- scenario: Tab to a sampled key at the exact end of the visible window with the stock 9px handle. The 45-degree rotation turns the 4.5px half-edge plus 3px of outline and offset into a horizontal reach of about 10.61px. The track clip and scrollport inset allow only 9.75px, so the focus outline loses its tip. The endpoint should retain the full focus indicator.
- evidence: read
- severity: low
- size: line
- cause: edge inset underestimates the rotated focus outline
- confidence: sure

## RTL graph rows shorten the track name to reserve space for labels drawn inside the plot
- where: packages/ui/src/components/Timeline/Timeline.module.css:137 (.lane[data-graph='true'] .laneLabel)
- scenario: In an RTL timeline with a numeric track whose name fits in the dope-sheet gutter, switch to graph mode. The graph moves its value ticks inside the plot in RTL, as covered by Timeline.graphLabels.test.tsx. The label column still subtracts the 32px value-axis allowance and can ellipsize the name even though that portion of the column is empty.
- evidence: read
- severity: low
- size: line
- cause: value-axis reservation is independent of label placement
- confidence: sure

## A narrow label gutter puts graph keys out of alignment with the ruler
- where: packages/ui/src/components/Timeline/Timeline.module.css:29 (.laneLabel)
- scenario: Set the documented --wzl-timeline-label-w hook to 32px for a compact timeline and switch to graph mode. The numeric lane's end padding alone is the 32px value-axis allowance plus --wzl-space-3. The start padding bottoms out at zero and the label's border box cannot shrink below its padding, so the numeric track starts farther along than the ruler's 32px gutter and the other tracks.
- evidence: read
- severity: medium
- size: function
- cause: label padding can exceed the shared column width
- confidence: sure

## Timeline stories extend beyond a narrow preview
- where: packages/ui/src/components/Timeline/Timeline.stories.module.css:2 (.frame)
- scenario: Open the Dope story with a 400px-wide preview. Its frame stays 640px wide, putting part of the ruler, the rightmost keys and the Graph switch outside the visible preview. The story frame should fit the available width so these controls remain visible.
- evidence: read
- severity: low
- size: line
- cause: fixed story width without an available-width cap
- confidence: sure

## The embedded transport can seek past the end of the timeline
- where: packages/ui/src/components/Timeline/Timeline.tsx:226 (TransportRow)
- scenario: Render a 2000ms timeline with transport.start set to 500ms and give both seek controls the same callback. The ruler's End key seeks to 2000ms. The transport's position slider has a maximum of 2500ms because Transport adds start to the forwarded duration. Its absolute readout also says the animation ends at 2500ms. Both controls should agree about the timeline's end.
- evidence: read
- severity: medium
- size: design
- cause: the transport accepts an independent start and interprets duration as a span
- confidence: sure

## An empty-lane press discards selection tracking for an edit awaiting its tracks
- where: packages/ui/src/components/Timeline/Timeline.tsx:190 (Timeline)
- scenario: In an uncontrolled-selection timeline with sampled keys at 0, 400 and 800ms, delete the 400ms key while the owner defers applying onChange, for example while saving the edit. Click a separate empty lane before the new tracks arrive. The unconditional onPressEmpty calls dropSegment even though no segment is selected. That clears the pending edit in useKeyAndSegment. When the new two-key array arrives, the hook treats it as an external track replacement and drops the selection instead of keeping it on the surviving 0ms key.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/keySelection.ts
- size: line
- cause: clearing an absent segment also clears edit bookkeeping
- confidence: sure

## Held dope-sheet marks prevent touch scrolling
- where: packages/ui/src/components/Timeline/Timeline.module.css:81 (.key, .eventMark)
- scenario: In a scrollable read-only or disabled timeline, start a vertical swipe on a key or event mark. The hold prevents the edit, but the browser also refuses to pan the lanes because the mark still has touch-action: none. A swipe that starts beside the mark scrolls the same lanes. Held marks should allow the vertical pan.
- evidence: read
- severity: medium
- size: line
- cause: touch pan suppression is applied even when marks cannot drag
- confidence: sure

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx

<!-- done: 7 findings, files read: 4 -->
