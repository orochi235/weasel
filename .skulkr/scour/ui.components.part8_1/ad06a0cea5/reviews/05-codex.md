## A span that starts before the window can lose its entire label
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:69 (open label)
- scenario: Show a single 60-second span in the window from 30 to 60 seconds. Its segment starts one strip-width off the left edge. The max-content label starts there too, so a short label such as “Review” is completely clipped even though the segment fills the visible strip. The label should start within the visible portion.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanSegments.tsx
- size: function
- cause: label anchored to the unclipped start
- confidence: sure

## Played pixels hide focus and hover feedback from the real control
- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:44 (SpanPlayed)
- scenario: Use the “Details” button from the SpanStrips content browser test and advance the playhead to the end. Hit testing and keyboard focus reach the original button, but the opaque played copy above it shows an inert, unfocused button. The user's focus or hover indicator on the original is covered wherever the span is filled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: design
- cause: an inert visual duplicate covers the interactive instance
- confidence: sure

## An earlier filled span can cover a later overlay's label
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:77 (played layer)
- scenario: Use the overlapping Base and Overlay spans from the spanAt test, with Overlay's fill set to 0 and the playhead at 500. The filled Base covers the later Overlay's label on their shared stripe before the playhead. spanAt announces Overlay as topmost there. The same span order should apply to the filled and unfilled rendering.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanSegments.tsx
- size: design
- cause: fill stacking takes precedence over span order
- confidence: sure

## A span outside the window can leave a dotted mark inside it
- where: packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)
- scenario: In a 400px strip showing 10,000–20,000ms, a span ending at 9,990ms still gets a seam. Its center is 0.4px outside the left edge, but its 2px stroke reaches into the strip. A span that ends before the window should leave no mark in it.
- evidence: read
- severity: low
- size: line
- cause: seam visibility checks only the right boundary
- confidence: sure

## Font-relative strip heights produce a different line height for the label
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:42 (.segment)
- scenario: A consumer sets the documented sizing property `--span-strip-height: 2em` on a parent with 16px text and uses `--span-strip-text: 10px`. The strip's height resolves to 32px, but the segment's line height resolves the same 2em against its own 10px font, yielding 18px on a single track. The label sits above the stripe's center because its line box should use the actual stripe height.
- evidence: read
- severity: low
- size: function
- cause: the inherited height expression resolves in two font contexts
- confidence: sure

## Files read

packages/ui/src/components/SidebarPanel/index.ts
packages/ui/src/components/SpanStrip/SpanMarks.tsx
packages/ui/src/components/SpanStrip/SpanSegments.tsx
packages/ui/src/components/SpanStrip/SpanStrip.module.css
packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx

<!-- done: 5 findings, files read: 5 -->
