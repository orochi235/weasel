## A span ending at the window start leaves a seam for a span outside the view
- where: packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)
- scenario: A strip showing 10–20 ms contains a span from 0–10 ms and another from 10–20 ms. The first span is entirely outside the visible time range, but its positive share passes the check and its seam is centered at the left edge. The strip clips only the outside half of the dotted border, leaving an internal dotted line against the left border.
- evidence: read
- severity: low
- fix:
- size: line
- cause: seam endpoint has no lower window bound
- confidence: sure

## A zero-duration final span paints a label across an empty track
- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:25 (Segment)
- scenario: In a 0–1000 ms window, a final step with start 500 and ms 0 receives open because its coincident start and end are inside the window and there is no following step. Segment emits data-open on its zero-width box, so the label floats visibly into the remaining 500 ms even though the step occupies no visible time.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/spanLayout.ts
- size: line
- cause: open-label eligibility does not require a visible positive-duration span
- confidence: sure

## Stripe text sizing disagrees with the height used for the segment
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:42 (.segment)
- scenario: With the default 22px height and 1px border, a standalone strip in a content-box host has a 22px segment area and a stacked strip has 21px. Both center text in a 20px line box. The same component's text consequently sits above its stripe center, and the font cap uses a shorter stripe than the one actually painted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: text height is derived from a nominal border-box height while the segment uses the actual inner height
- confidence: sure

## The playhead loses its height in vertical writing mode
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:112 (.playhead), packages/ui/src/components/SpanStrip/SpanStrip.module.css:174 (.stackHead::before)
- scenario: Put a strip at 50% inside an element with writing-mode vertical-rl. Its segments still use physical top, height, left and width, but inset-block sets left and right instead of top and bottom on the playhead. The empty marker has no physical height and cannot draw the vertical line at halfway.
- evidence: read
- severity: low
- fix:
- size: line
- cause: logical insets on a physically positioned marker
- confidence: sure

## Failed story uses the playhead to hide part of the whole run
- where: packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx:26 (Failed)
- scenario: The 1,440,000 ms run sets at to 1,425,000 ms and leaves the failed span's fill at its default of 1. The story's completed run with a short final step therefore shows the global clock stopped inside the step. Moving the playhead to the completed run's end loses the short fill. The span's own fill should encode how far it got independently of the completed run's playhead.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story encodes span progress in the shared clock
- confidence: sure

## Files read

packages/ui/src/components/SidebarPanel/index.ts
packages/ui/src/components/SpanStrip/SpanMarks.tsx
packages/ui/src/components/SpanStrip/SpanSegments.tsx
packages/ui/src/components/SpanStrip/SpanStrip.module.css
packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx

<!-- done: 5 findings, files read: 5 -->
