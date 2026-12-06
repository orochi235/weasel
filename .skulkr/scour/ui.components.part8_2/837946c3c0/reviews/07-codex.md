## Making a strip read-only leaves its consumer in the held state
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:25 (useSpanSeek)
- scenario: A caller records `held` to pause playback and removes `onSeek` while a press is active. The effect cancels the pointer session, but cancellation reads the newly committed undefined callback, so the receiver of `held: true` never receives the final `held: false`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation resolves only the current optional callback
- confidence: sure

## Slider announces conflicting span names and positions outside a zoomed window
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:109 (spokenAt)
- scenario: Show the window 100–200 ms with one span covering 0–100 ms and the next starting at 100 ms. An `at` of 50 ms places the playhead and ARIA numeric value at the start of the second span, but the default spoken value names the first span. The spoken label should describe the position the control exposes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: span lookup uses the unclamped playhead
- confidence: sure

## Fractional ruler steps can freeze rendering on an epoch-based clock
- where: packages/ui/src/components/SpanStrip/SpanStrips.tsx:50 (rulerTicks)
- scenario: With a window from 1700000000000 to 1700000000000.001 ms, a 1024 px ruler, and steps of [0.0001], the initial tick index exceeds 2^53. Its computed time is within the window, but incrementing the index leaves it unchanged. Rendering keeps appending the same tick instead of returning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: loop index exceeds integer precision
- confidence: sure

## A zero-valued stat tip is silently dropped
- where: packages/ui/src/components/StatRow/StatRow.tsx:44 (StatItem)
- scenario: Pass `{ label: 'retries', value: 4, tip: 0 }`. A number is a valid ReactNode, but the truthiness check skips the tooltip and its focusable trigger. The label should still offer the tooltip containing 0.
- evidence: read
- severity: low
- fix:
- size: line
- cause: optional ReactNode tested for truthiness
- confidence: sure

## Stat tooltips use a trigger that warns about its missing role
- where: packages/ui/src/components/StatRow/StatRow.tsx:46 (StatItem)
- scenario: Render the Counts story in development. Its estimate tip mounts a bare span with tabIndex inside Focusable. The kit's trigger validation requires a non-native trigger to have an interactive role, so the stock example logs a warning.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tooltip trigger lacks a required interactive role
- confidence: sure

## Swatch previews stay active after the pointer moves off the swatch
- where: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:117 (SwatchGridLine)
- scenario: Hover a swatch in an incomplete final row, then move sideways into the blank part of the grid. The pointer has left the swatch, but the callback only clears on leaving the enclosing grid. A ring has the same problem when moving onto its lead or drag band. The caller still shows the former swatch as hovered.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: pointer exit is tracked at group level
- confidence: sure

## Leaving the swatch palette with one input clears a preview still held by the other
- where: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:115 (SwatchGridLine)
- scenario: Tab to a swatch, hover it, then move the pointer off the palette without moving keyboard focus. The unconditional pointer-leave callback clears the readout although the swatch still has focus. Likewise, tabbing away clears the readout with a stationary pointer over a swatch. The rendered preview should reflect the source still active.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: hover and focus independently clear the same callback
- confidence: sure

## Ring spacing stays stale when a palette lead resizes on its own
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:57 (useSwatchMetrics)
- scenario: A lead changes its own height when an image loads or a child expands without rerendering SwatchRings. The ring's item observer measures width in the child, while the parent only reads lead height during its own commits. The next ring keeps its old depth and can overlap the now-taller lead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: radial metrics are measured only on parent commits
- confidence: sure

## Ring arrow keys include swatches from nested palettes
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:129 (RingGroup)
- scenario: Put a small SwatchGrid in a group's supported lead slot before the group's own colors. The descendant query returns the lead palette's buttons first, but ring indices count only the group's options, so arrow navigation measures the wrong centers and can focus a lead swatch.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchGrid/SwatchButton.tsx
- size: function
- cause: descendant query crosses palette boundaries
- confidence: sure

## Arrow navigation can stall on an overflowing closed ring
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:231 (ringKeyDown)
- scenario: Start-align two 20 px swatches with a 4 px gap on a closed circular run of length 21 px. The first center is 10 px along the run and the second swatch starts at 24 px, wholly past the end. The second's DOM center is held at the seam, more than half a turn forward from the first center. An arrow pointing along the first swatch's forward tangent fails the screen-direction test, leaving the second swatch unreachable by that arrow even though moving focus would scroll it into view.
- evidence: read
- severity: low
- fix:
- size: function
- cause: directional navigation uses clipped presentation coordinates
- confidence: likely

## Switch thumbs move outside the track under CSS-only RTL direction
- where: packages/ui/src/components/Switch/Switch.module.css:56 (selected thumb)
- scenario: Give an ancestor `direction: rtl` in CSS without setting an HTML dir attribute. The thumb's logical inset anchors it to the right, but the selector `:dir(rtl)` follows document directionality and fails to reverse the transform. Turning the switch on shifts the thumb farther right instead of across the track. The mixed state has the same mismatch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: logical inset and transform use different direction sources
- confidence: sure

## Pointer seeking is offset from the displayed playhead near the strip edges
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:44 (useSpanSeek)
- scenario: Click at the left inside edge of a 22 px-wide strip with its default 1 px border. That edge draws the 0% playhead, but the border-box mapping seeks approximately 4.5% into the time window. The right inside edge likewise falls short of the end. Pressing the drawn edge should seek to its endpoint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pointer mapping uses the border box while the playhead uses the interior
- confidence: sure

## Fractional windows collapse to a single accessible slider value
- where: packages/ui/src/components/SpanStrip/SpanStrip.tsx:44 (SpanStrip)
- scenario: Use a 0.1–0.4 ms window with `at` equal to 0.25 ms. Pointer and keyboard seeking use the real fractional range, while all three numeric ARIA values are 0. A slider with custom value text still needs to expose the actual range and position for assistive technologies.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric accessibility values round away fractional ranges
- confidence: sure

## Large span strips can throw before any spans are drawn
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:81 (placeSpans)
- scenario: Pass a long imported trace with hundreds of thousands of events. The track maximum spreads the entire array into one Math.max call, exceeding the engine's function argument limit. With the implicit window, the same pattern in stripWindow can throw even earlier. The maximum of a finite list should be computable without passing all entries as arguments.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded spread into a function call
- confidence: sure

## Removing a focused swatch can leave the palette's tab stop on the wrong color
- where: packages/ui/src/components/SwatchGrid/SwatchButton.tsx:105 (useSwatchStop)
- scenario: Arrow onto the second swatch in a four-color palette, then remove that swatch while keeping the first selected. When the browser removes the focused element without a blur event, the saved index 1 stays in range and the third color takes the palette's tab stop even though focus is outside. Tab should reenter on the selected first color.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: focus ownership is stored as an index and cleared only on blur
- confidence: likely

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
packages/ui/src/components/SwatchGrid/SwatchButton.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.module.css
packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.tsx
packages/ui/src/components/SwatchGrid/SwatchRings.tsx
packages/ui/src/components/SwatchGrid/index.ts
packages/ui/src/components/SwatchGrid/ringPlan.ts
packages/ui/src/components/Switch/Switch.module.css
packages/ui/src/components/Switch/Switch.stories.tsx

<!-- done: 15 findings, files read: 21 -->
