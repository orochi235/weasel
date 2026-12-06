## Removing onSeek during a drag leaves the consumer in its held state
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:25 (useSpanSeek)
- scenario: A parent records held=true from a press, then removes onSeek to disable the strip. Cancellation clears the pointer session but never tells the parent held=false at the starting position.
- evidence: read
- severity: medium
- size: function
- cause: cancellation reads the callback after it has been cleared
- confidence: sure

## Pointer seek measures a different track from the playhead
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:44 (useSpanSeek)
- scenario: In a 102px strip with its default 1px borders and a 0–1000ms window, pressing at the inside left edge seeks to about 9.8ms instead of zero. The playhead's percentage is based on the inner track, while seeking divides by the border-box width.
- evidence: read
- severity: low
- size: line
- cause: border-box coordinates for an inner-box playhead
- confidence: sure

## Arrow keys can clear held state before the pointer drag ends
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:32 (useSpanSeek)
- scenario: A user holds the pointer down on a focused seekable strip and presses Right. The key handler sends held=false even though the session is active. The next pointer move sends held=true again. A consumer treating held=false as the end of a seek commits prematurely.
- evidence: read
- severity: medium
- size: line
- cause: keyboard seeks bypass the active pointer session
- confidence: sure

## Ruler tick generation can loop without advancing
- where: packages/ui/src/components/SpanStrip/SpanStrips.tsx:50 (rulerTicks)
- scenario: With window {from: 0, to: 0.001}, width 1024, steps [0.0001] and an origin of -2000000000000ms, the first tick index is 20000000000000000. It generates a tick at zero, but adding one cannot change the index at that magnitude, so rendering keeps adding the same tick.
- evidence: read
- severity: low
- size: function
- cause: unguarded increment of an unsafe integer
- confidence: sure

## Large span collections throw while computing the window or track count
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:76 (stripWindow)
- scenario: Passing a trace with 200,000 spans spreads one argument per span into Math.max and exceeds the JavaScript engine's argument limit. Supplying an explicit window bypasses that call but placeSpans spreads one argument per span again for its track count.
- evidence: read
- severity: low
- size: function
- cause: unbounded arrays spread into function arguments
- confidence: sure

## A zero-valued tooltip is dropped
- where: packages/ui/src/components/StatRow/StatRow.tsx:44 (StatItem)
- scenario: A stat supplies tip={0} to explain a count. Zero is a renderable ReactNode, but the truthiness test returns the plain word with no focus target or tooltip.
- evidence: read
- severity: low
- size: line
- cause: truthiness test for optional React content
- confidence: sure

## Reordering swatches can move the tab stop off the focused button
- where: packages/ui/src/components/SwatchGrid/SwatchButton.tsx:105 (useSwatchStop)
- scenario: Focus B in [A, B] and rerender the palette as [B, A]. React retains the focused button by key, but the stored index still points to slot 1, so A acquires tabindex=0. Tab from B can stay in the palette by going to A.
- evidence: read
- severity: medium
- size: design
- cause: focused index persists across option reorder
- confidence: sure

## The hover readout keeps a swatch after the pointer moves into a gap
- where: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:117 (SwatchGridLine)
- scenario: Hover the last swatch in a short row, then move horizontally into the empty part of that same row. The pointer no longer covers a swatch, yet onHoverChange never receives null until the pointer leaves the whole grid. The ring implementation likewise misses exits onto a drag band within the group.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: leave handlers watch the container instead of the swatch
- confidence: sure

## A swatch in a ring's lead shifts keyboard navigation indices
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:129 (RingGroup)
- scenario: Supply a swatch-based palette control as the group's lead before its ring options. swatchesIn includes the lead's buttons, but key handlers use indices from the group's options alone. End can focus the wrong button, and arrows calculate directions from the wrong center.
- evidence: read
- severity: medium
- size: function
- cause: descendant query includes swatches outside the group's option list
- confidence: sure

## Ring spacing stays stale when CSS changes without a React render
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:61 (useSwatchMetrics)
- scenario: A media query enlarges swatches from 20px to 28px, or a lead expands when its font loads. Ring children can remeasure their own lengths, but the parent still spaces and fits rings using the old size or thickness until it renders again. Adjacent rows can overlap.
- evidence: read
- severity: medium
- size: function
- cause: ring metrics have no resize subscription
- confidence: sure

## Reusing a span object leaves its earlier occurrence open over later labels
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:88 (placeSpans)
- scenario: Pass the same short span object twice in one track, with a label wider than its segment. The two occurrences are placed end to end, but the earlier one is marked open because the later occurrence has the same object identity. Its label can extend beyond its own segment instead of being ellipsized.
- evidence: read
- severity: low
- size: line
- cause: placement identity tested by span object reference
- confidence: sure

## Zero-duration spans still paint a segment
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:84 (placeSpans)
- scenario: Include a completed span with ms=-1 in a strip alongside positive durations. Its duration and share become zero, but it is still sent to the segment renderer. The segment's horizontal padding gives even a zero-width border box a visible painted width. A negative span is documented to count as none.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/SpanSegments.tsx, packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: function
- cause: zero-duration placements still use padded segment boxes
- confidence: sure

## The switch thumb sits off center with default box sizing
- where: packages/ui/src/components/Switch/Switch.module.css:11 (.track)
- scenario: Use the Switch in a consumer with no global box-sizing reset. The track's 28×16px content box grows by two pixels in each dimension with the border, while the 12px thumb and its offsets assume a 26×14px interior. The thumb sits one pixel high and the mixed thumb also sits one pixel off the horizontal center.
- evidence: read
- severity: low
- size: line
- cause: thumb geometry assumes border-box track dimensions
- confidence: sure

## The spoken span can disagree with the visible playhead
- where: packages/ui/src/components/SpanStrip/SpanStrip.tsx:47 (SpanStrip)
- scenario: Show window 100–200ms with span A at 0–100ms and span B at 100–200ms, and set at=90ms. The playhead and aria-valuenow clamp to the start of B, but aria-valuetext says "A, 0% through" because it selects a span using the unclamped time.
- evidence: read
- severity: low
- size: line
- cause: position and spoken label use different times
- confidence: sure

## Fractional seek windows can expose an immovable ARIA range
- where: packages/ui/src/components/SpanStrip/SpanStrip.tsx:44 (SpanStrip)
- scenario: A seekable strip covers 100.1–100.4ms. The strip responds to pointer and arrow seeks across that range, while aria-valuemin, aria-valuemax and aria-valuenow are all 100 throughout the interaction.
- evidence: read
- severity: low
- size: line
- cause: rounding ARIA range values to whole milliseconds
- confidence: sure

## Files read

packages/ui/src/components/SpanStrip/SpanStrip.tsx
packages/ui/src/components/SpanStrip/SpanStrips.tsx
packages/ui/src/components/SpanStrip/index.ts
packages/ui/src/components/SpanStrip/spanLayout.ts
packages/ui/src/components/SpanStrip/useSpanSeek.ts
packages/ui/src/components/Spinner/Spinner.module.css
packages/ui/src/components/Spinner/Spinner.tsx
packages/ui/src/components/Spinner/index.ts
packages/ui/src/components/StatRow/StatRow.module.css
packages/ui/src/components/StatRow/StatRow.stories.tsx
packages/ui/src/components/StatRow/StatRow.tsx
packages/ui/src/components/StatRow/index.ts
packages/ui/src/components/SwatchGrid/SwatchButton.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.module.css
packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.tsx
packages/ui/src/components/SwatchGrid/SwatchRings.tsx
packages/ui/src/components/SwatchGrid/index.ts
packages/ui/src/components/SwatchGrid/ringPlan.ts
packages/ui/src/components/Switch/Switch.module.css
packages/ui/src/components/Switch/Switch.stories.tsx
<!-- done: 15 findings, files read: 21 -->
