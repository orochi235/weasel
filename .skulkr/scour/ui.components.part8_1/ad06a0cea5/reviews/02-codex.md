## Seams can paint at the edges for spans ending outside the visible interior
- where: packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)
- scenario: Pan a window to [1000, 2000] immediately after a span ending at 1000. Its seam is centered at zero and paints a sliver inside the strip despite the span having no visible portion. At the other edge, a span starting at 0.1 with duration 0.3 in [0.1, 0.4] likewise gets a seam because 0.3 / (0.4 - 0.1) is slightly below 1, even though its end time is exactly 0.4.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one-sided bounds check on a reconstructed fraction
- confidence: sure

## Played ink and fill from an older span can cover a newer overlapping span
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:77 (.played)
- scenario: On the same track, draw a red done span from 0 to 100 and then a blue span from 25 to 75 with fill 0 and the playhead at 100. In the unfilled layer the blue span is on top, but the separate played layer then paints the first span's solid red and its label over the blue span. The top span should remain the visible one even when its own fill is zero.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanSegments.tsx
- size: design
- cause: separate played layer overrides segment stacking order
- confidence: sure

## Keyboard focus can scroll the time window away from its declared bounds
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:12 (.strip)
- scenario: Put the Details button pattern from SpanStrips.content.browser.test.tsx in a span starting just beyond the right edge of a fixed window. Tab to it. The real button stays in the tab order while the strip's overflow:hidden box can scroll to bring it into view, shifting the drawn timeline while the declared window and stack ruler stay put. Keyboard navigation should leave the fixed window intact and skip its out-of-window controls.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanSegments.tsx
- size: function
- cause: scrollable clipping with focusable content outside the window
- confidence: likely

## The played overlay hides focus feedback on the real control
- where: packages/ui/src/components/SpanStrip/SpanSegments.tsx:47 (SpanPlayed)
- scenario: Tab to the Details button from SpanStrips.content.browser.test.tsx when it is fully inside an opaque played region. The underlying button takes focus, but the solid played segment draws the idle copy over it, hiding the underlying button's focused appearance. The visible button should show focus where keyboard activation will land.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css
- size: design
- cause: independent inert copy obscures the focused control
- confidence: likely

## Playheads lose their height in vertical writing modes
- where: packages/ui/src/components/SpanStrip/SpanStrip.module.css:112 (.playhead)
- scenario: Mount a strip or stack inside a vertical-rl container. Both playhead rules use inset-block to stretch their empty element, which then stretches horizontally while its automatic physical height is zero. Segments and seams still use physical vertical dimensions. The playhead should run down the strip at the selected time.
- evidence: read
- severity: low
- fix:
- size: line
- cause: logical block insets mixed with physical time coordinates
- confidence: sure

## Files read

packages/ui/src/components/SidebarPanel/index.ts
packages/ui/src/components/SpanStrip/SpanMarks.tsx
packages/ui/src/components/SpanStrip/SpanSegments.tsx
packages/ui/src/components/SpanStrip/SpanStrip.module.css
packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx

<!-- done: 5 findings, files read: 5 -->
