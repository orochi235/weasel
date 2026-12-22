## Ending a seek can release a callback that never received the hold
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:40 (seekDrag)
- scenario: Press with a seek callback that pauses player A while held. Switch the strip to player B and release without moving. B gets the release and A stays paused. If the pointer moves after the switch, B receives the new hold but A still keeps its old hold.
- evidence: read
- severity: medium
- size: function
- cause: callback ownership changes without releasing the previous owner
- confidence: sure

## The stack playhead and row fills use different horizontal bounds
- where: packages/ui/src/components/SpanStrip/SpanStrips.tsx:98 (SpanStrips)
- scenario: At the start or end of a window, the shared playhead is positioned at the outside edge of the grid column, while the strips fill from and to their inside border edges. This offset varies with the fraction and makes the shared line disagree with the fill boundary.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: line
- cause: grid-column bounds differ from strip content bounds
- confidence: sure

## The default playhead announcement names a covered span
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:132 (spanAt)
- scenario: Put a blue Base span from 0 to 1000 ms on track 0, then an orange Overlay span from 250 to 750 ms on the same track. At 500 ms the later orange span paints over blue, but the slider announces Base. The default announcement should identify Overlay where it covers Base.
- evidence: read
- severity: medium
- size: line
- cause: first-match lookup disagrees with paint order
- confidence: sure

## A short span's label can run over a longer span that still occupies the track
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:107 (placeSpans)
- scenario: On a 400 px strip showing 1000 ms, put a Base span across the entire track, then put a 40 ms Overlay at 200 ms with a long label. Overlay's label spills past its 16 px segment over Base's occupied track. It should be clipped at the segment end because that track is still occupied.
- evidence: read
- severity: low
- size: function
- cause: open-label detection checks starts and misses spans extending past the end
- confidence: sure

## A long unbroken statistic label can push the row past its container
- where: packages/ui/src/components/StatRow/StatRow.module.css:15 (.stat)
- scenario: Display a statistic labeled with a long filename or a German compound word in a narrow inspector. The flex item keeps its automatic minimum width at the unbroken label's width and overflows even after the row wraps. The figure and label should fit the available row width.
- evidence: read
- severity: low
- size: line
- cause: automatic flex minimum and no breaks inside long labels
- confidence: sure

## Color matching can mark an sRGB swatch current for a visibly different wide-gamut color
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:83 (same)
- scenario: Use `#f00` as a preset and `color(srgb 1.1 0 0)` as the current paint on a wide-gamut display. The browser can display the extended red channel, while matching clamps it to 1 and marks the ordinary red preset current. Applying that preset changes the paint.
- evidence: read
- severity: low
- size: function
- cause: lossy gamut conversion before comparing CSS paints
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
