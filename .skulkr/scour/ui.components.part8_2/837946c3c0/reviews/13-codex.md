## Replacing the seek callback can leave the previous recipient held
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:39 (seekDrag)
- scenario: Callback A receives the initial press and sets its scrubbing flag. The parent switches to callback B for a new playback target while the pointer is down. Releasing without another move calls B with held=false and leaves A's target scrubbing indefinitely. The callback that received the hold should receive its matching release.
- evidence: read
- severity: medium
- size: function
- cause: callback replaced before closing its outstanding hold
- confidence: sure

## Panning the window changes the time of an implicitly placed span
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:69 (timed)
- scenario: A track starts with an explicit span at 0 ms lasting 100 ms, followed by a 200 ms span without a start. Showing 0–400 ms places the second span at 100–300 ms. Panning the same strip to 150–400 ms moves it to 150–350 ms because the cursor is floored at the window origin. The visible portion should still end at 300 ms.
- evidence: read
- severity: medium
- size: function
- cause: window origin floors populated track cursors
- confidence: sure

## The shared playhead uses a wider time axis than its rows
- where: packages/ui/src/components/SpanStrip/SpanStrips.tsx:99 (SpanStrips)
- scenario: In a stack with a playhead at the window start, the line is centered on the grid column's left edge while the first time coordinate of each row starts inside its one-pixel border. At the window end the difference reverses. The shared line should mark the same horizontal time coordinate as the fill and seams at both ends.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: line
- cause: shared playhead uses the full grid cell while segments use the strip's inner box
- confidence: sure

## An off-window span can leave a label on the visible track
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:114 (placeSpans)
- scenario: Set the window to 100–1100 ms and give a track one span at 90–99 ms with the label “Preparing assets”. The segment ends outside the window, but it is still marked open, so the overflowing label can extend into the otherwise empty visible track. Once the whole span scrolls out, its label should scroll out with it.
- evidence: read
- severity: low
- size: line
- cause: label overflow eligibility ignores window intersection
- confidence: sure

## A long-running clock can move the figures beside it
- where: packages/ui/src/components/StatRow/StatRow.module.css:44 (clock value rule)
- scenario: An elapsed-time dashboard uses a clock tone and an untruncated hours counter. When it advances from 999:59:59 to 1000:00:00, the added digit can widen the stat and shift its neighbors because 8ch is only a minimum. The clock tone promises stable sizing as the displayed time changes.
- evidence: read
- severity: low
- size: design
- cause: minimum width cannot accommodate the caller's full clock format at a stable width
- confidence: sure

## SwatchStrip drops its explicit alignment on a curved run
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:158 (SwatchStrip)
- scenario: Set align="end" on a strip with a six-color, four-column palette. On a straight run the short last row aligns to the end. Inside a curved Along with default alignment, the same strip centers that row because the ring branch only reads the enclosing run's alignment. The explicitly supplied strip alignment should place the last row in both cases.
- evidence: read
- severity: low
- size: line
- cause: curved branch bypasses the strip's align prop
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
packages/ui/src/components/SwatchStrip/SwatchStrip.module.css
packages/ui/src/components/SwatchStrip/SwatchStrip.stories.tsx
packages/ui/src/components/SwatchStrip/SwatchStrip.tsx
packages/ui/src/components/SwatchStrip/index.ts

<!-- done: 6 findings, files read: 16 -->
