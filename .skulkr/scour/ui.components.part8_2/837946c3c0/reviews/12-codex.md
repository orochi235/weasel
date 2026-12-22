## Replacing the seek callback can strand its held state

- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:40 (seekDrag)
- scenario: Callback A enters scrubbing mode on a press. The parent switches to callback B before pointer-up, with no intervening move. Pointer-up sends held=false to B, which never heard a hold, and A remains in scrubbing mode. The release should reach the callback that last heard the hold, as the comment specifies.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release refreshes the hold recipient
- confidence: sure

## Panning the window can move implicit spans on the timeline

- where: packages/ui/src/components/SpanStrip/spanLayout.ts:69 (timed)
- scenario: A span explicitly starts at 0 and lasts 100 ms, and its successor on the same track has no start and lasts 100 ms. With window 0–300 the successor starts at 100. Panning to 150–450 moves the successor to 150 and displays all 100 ms, although its start should still be 100 and only the last 50 ms should show.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the window origin floors established track cursors
- confidence: sure

## The shared playhead uses a wider time axis than its strips

- where: packages/ui/src/components/SpanStrip/SpanStrips.tsx:99 (SpanStrips)
- scenario: In a stack with at equal to window.from, the shared line is centered on the outer left edge of the strip column. The fills and seams measure time from inside each strip's 1 px border. The two axes agree at the midpoint but diverge toward the ends, so the head does not line up with the played fill edge.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: line
- cause: grid-column coordinates for the head and content coordinates for segments
- confidence: sure

## Padding on a seekable strip shifts the time selected under the pointer

- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:24 (msAt)
- scenario: Use the documented className to apply 12 px of left padding to a strip. The absolutely positioned segments and playhead use the padding box, while msAt starts at the content box after the padding. Pressing directly on the drawn quarter-time mark seeks earlier than quarter time.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pointer mapping and painted time use different boxes
- confidence: sure

## A single unbroken stat can overflow a narrow row

- where: packages/ui/src/components/StatRow/StatRow.module.css:13 (.stat)
- scenario: A sidebar displays a figure whose label is an unbroken identifier such as renderer.pipeline.composite.linearize. Once the sidebar is narrower than the label's min-content width, the figure overflows even after moving to its own flex line. The row needs the item and its text to fit the available width for wrapping to contain it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: flex item keeps its automatic minimum and text has no emergency break
- confidence: likely

## A curved swatch strip ignores its explicit alignment

- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:158 (SwatchStrip)
- scenario: Pass align="end" with the story's six-swatch, four-column Brand palette and place the strip on a curved Along. The short row uses the enclosing run's alignment or center, while the same prop puts the short row at the end on a straight strip. The explicit alignment should reach the curved layout too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: curved renderer reads only inherited alignment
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
