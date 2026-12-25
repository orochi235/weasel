## A span ending at the window start leaves a dotted seam inside the strip

- where: packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)
- scenario: Show a window from 1,000 to 2,000 ms with a span from 0 to 1,000 ms. Its positive share and end fraction of zero pass the seam filter. The centered two-pixel dotted border leaves one pixel inside the strip even though the span has no visible time in the window.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: line
- cause: seam filter checks the right boundary only
- confidence: sure

## A zero-duration span can show a full label

- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:26 (Segment)
- scenario: In a strip from 0 to 10,000 ms, append a labeled step at 5,000 ms with a duration of 0, such as a step that finishes in the same millisecond it starts. With no later step on that track, it gets the open treatment and its floated label can occupy the entire remaining half of the strip despite the step occupying zero time.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/spanLayout.ts
- size: line
- cause: open-label eligibility omits positive duration
- confidence: sure

## Standalone and stacked strips use the wrong height to center labels

- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:42 (.segment)
- scenario: At the default 22px strip height, a standalone strip on a content-box page has a 22px stripe but a 20px line box. The same strip in a stack is 23px border-box with two 1px borders, so a full-height stripe is 21px and still gets a 20px line box. Both labels sit above the center of the painted stripe, and the same mismatch affects the font cap.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: function
- cause: fixed border subtraction ignores actual box sizing and stack overlap
- confidence: sure

## The playhead collapses in a vertical-writing container

- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:112 (.playhead and .stackHead::before)
- scenario: Put the strip on a Japanese page using writing-mode: vertical-rl. Segments and seams still use physical top, height, and left, but the playhead's inset-block sets horizontal insets. Its empty box has no vertical insets or height and collapses vertically, so the accent line disappears. The stack's playhead pseudo-element has the same geometry.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: line
- cause: logical block insets mixed with physical timeline coordinates
- confidence: sure

## Files read

packages/ui/src/components/SidebarPanel/index.ts
packages/ui/src/components/SpanStrip/SpanMarks.tsx
packages/ui/src/components/SpanStrip/SpanSegments.tsx
packages/ui/src/components/SpanStrip/SpanStrip.module.css
packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx

<!-- done: 4 findings, files read: 5 -->
