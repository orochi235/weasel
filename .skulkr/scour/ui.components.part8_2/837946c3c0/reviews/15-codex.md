## Replacing the seek handler can strand the original drag owner
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:39 (seekDrag)
- scenario: Handler A sets a player's scrubbing flag on the press. The host switches to handler B before pointer-up, with no intervening move. The release resolves the latest callback and clears B's flag, leaving A in its held state. The handler that received the hold should receive its matching release.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: release reselects callback independently of hold
- confidence: sure

## Escape can restore a time outside the displayed seek range
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:33 (seekDrag)
- scenario: A shared playhead is at 1500 ms and a strip shows 0–1000 ms. It displays and announces 1000, and keyboard seeking starts there. Press the strip and then Escape. The emitted seek is 1500, outside the strip's range, instead of restoring the displayed starting value of 1000.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: cancel snapshots the unclamped input
- confidence: sure

## Zooming the strip's window moves untimed spans that follow offscreen spans
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:69 (timed)
- scenario: A 100 ms span starts explicitly at 0 and is followed on the same track by a 100 ms span with no start. In a 0–300 ms window the second span occupies 100–200 ms. Pan the window to 150–300 ms and the second span moves to 150–250 ms instead of showing the visible tail of 100–200 ms.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: viewport start doubles as a floor on existing track cursors
- confidence: sure

## Spoken time can identify a segment painted over by a later segment
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:131 (spanAt)
- scenario: Put two explicitly timed spans on track 0, one covering 0–100 ms and another covering 50–80 ms later in the array. At 60 ms the later segment paints over the first, while the default value text names the first. The value text should identify the segment shown on that stripe.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: hit lookup uses first match while paint order puts later siblings on top
- confidence: sure

## The stack ruler hides ticks and labels exactly at the right endpoint
- where: packages/ui/src/components/SpanStrip/SpanStrips.tsx:99 (SpanStrips)
- scenario: With a 0–1000 ms window, a 640 px ruler and 100 ms tick steps, rulerTicks includes 1000 and calls its formatter. Ruler positions the left edge of that tick and its label at 100%, and the stack's ruler clips everything there. The ending tick and its label should be visible inside the ruler.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SpanStrip/SpanStrip.module.css, packages/ui/src/components/Ruler/Ruler.tsx
- size: function
- cause: right-facing tick anchored on the clipping edge
- confidence: sure

## SwatchStrip stories discard the supplied selection callback
- where: packages/ui/src/components/SwatchStrip/SwatchStrip.stories.tsx:39 (StripWithField)
- scenario: Render Default or BuiltInPalettes with an onSelect spy in the story args, then click a swatch. The fill field updates, but the spy never sees the selection because the story replaces the supplied handler. The story can update its field and forward the same color and option to the supplied handler.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: explicit handler overwrites story args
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
