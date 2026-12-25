## A zero-duration final span can paint a label across an empty track
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:63 (.segment[data-open])
- scenario: Append a labeled zero-duration span at 500 ms in a 1000 ms window with nothing after it. The layout marks it open despite its zero share, so the visible-overflow rule and max-content label paint text over the empty track. A zero-duration span should paint nothing, as specified by the geometry test.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/spanLayout.ts
- size: line
- cause: open-label eligibility omits positive duration
- confidence: sure

## An earlier span's fill hides a later overlapping span
- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:44 (SpanPlayed)
- scenario: On one track, put a completed red span at 0–1000 ms and a later-listed blue span at 300–800 ms with fill 0. At 900 ms the red played copy paints above the blue segment across its entire width. Hover still targets the blue segment and the spoken span at times inside the overlap is blue. The visible top segment should agree with that ordering, including where its own fill is empty.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanStrip.tsx, packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: design
- cause: all played copies stack above all base segments
- confidence: sure

## A span ending at the window's start leaves a dotted line inside the window
- where: packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)
- scenario: Move the window to 1000–2000 ms with a preceding span at 0–1000 ms. The preceding span has no visible duration, but its end fraction of zero passes the seam predicate. The centered two-pixel seam leaves one pixel inside the strip. The fully excluded span should leave no mark over the visible track.
- evidence: read
- severity: low
- size: line
- cause: seam test lacks a lower window bound
- confidence: sure

## Stripe labels use a different height from their segments in stacked strips
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:42 (.segment)
- scenario: In the default 22 px stack rows, each strip is 23 px border-box with a 21 px interior. The single-track line box is 20 px and sits at the stripe's top, so its center is half a pixel above the stripe's center. In a standalone strip with content-box sizing the interior is 22 px and the error is a full pixel. The line box and font cap should derive from the actual stripe height.
- evidence: read
- severity: low
- size: function
- cause: hard-coded border deduction ignores the actual box geometry
- confidence: sure

## Files read

packages/ui/src/components/SidebarPanel/index.ts
packages/ui/src/components/SpanStrip/SpanMarks.tsx
packages/ui/src/components/SpanStrip/SpanSegments.tsx
packages/ui/src/components/SpanStrip/SpanStrip.module.css
packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx

<!-- done: 4 findings, files read: 5 -->
