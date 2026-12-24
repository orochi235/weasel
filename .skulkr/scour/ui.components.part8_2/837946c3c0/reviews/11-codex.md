## A replacement seek callback can receive the release while the original stays held

- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:40 (seekDrag)
- scenario: Press a strip whose callback sets a transport's scrubbing flag from `held`. Switch to a different transport's callback while the pointer is stationary, then release. The original transport gets only `held: true`. The new transport gets `held: false` despite never starting the hold. The callback that received the hold must receive its end.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release resolves the latest callback again
- confidence: sure

## An implicit span loses its predecessor's end when the window clips the beginning

- where: packages/ui/src/components/SpanStrip/spanLayout.ts:69 (timed)
- scenario: Pass an explicit span at 0 lasting 100 ms, then a span of 200 ms with no start on the same track. With a window of 150–400 ms, the second span starts at 150 and ends at 350. It should keep its start at 100 and end at 300, showing only the visible tail. Panning the window currently moves these spans in time.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the window origin is a lower bound for every track cursor
- confidence: sure

## An unseen pointer release commits at the next hover position

- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:55 (seekDrag)
- scenario: Scrub from 200 ms to 500 ms, release outside the page without a delivered pointerup, then reenter at 800 ms. Routing detects the missing release from the unpressed pointer move and supplies that move's position with reason `missed`. The strip commits 800 ms even though the user was no longer dragging there. Its lost-pointer behavior should restore 200 ms.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the drag end ignores the reason a release was reported
- confidence: sure

## Padding on a strip makes pointer seeking disagree with its playhead

- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:24 (msAt)
- scenario: Give a seekable strip a class with 20 px of left padding. If the box inside its borders is 200 px wide, the drawn midpoint is 100 px into that box. Pressing it seeks to about 44% because seeking starts after the padding and divides by 180 px. The playhead and the pointer should use the same bounds.
- evidence: read
- severity: low
- fix:
- size: function
- cause: seeking measures the content box while absolute marks use the padding box
- confidence: sure

## Curved swatch strips ignore their explicit alignment

- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:158 (SwatchStrip)
- scenario: Give a short palette `align="end"` and render it inside a curved Along with room left on the ring. The swatches use the enclosing run's alignment or center, while the same strip on a straight run honors the requested end alignment.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the curved branch omits the alignment prop
- confidence: sure

## A cleared color text value leaves the None swatch unmarked

- where: packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:80 (same)
- scenario: Bind `value` to a color text field and clear it to an empty string while the Basic palette is showing. The strip leaves every swatch unmarked even though its comparison contract equates blank text with no color. None is marked only when the caller supplies null directly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: null is compared before blank strings are normalized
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
