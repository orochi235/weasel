## Disabling seeking mid-drag drops the final release notification
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:25 (useSpanSeek)
- scenario: A consumer records `held=true` on press and then removes `onSeek`, for example when playback starts. The effect cancels the pointer session after the latest callback becomes undefined. The external state never receives the matching `held=false` and stays in scrubbing mode.
- evidence: read
- severity: medium
- size: function
- cause: cancellation reads the removed callback
- confidence: sure

## Pointer seeking and the painted playhead use different track widths
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:43 (useSpanSeek)
- scenario: On a 102px-wide strip with a 1px border, press at the inside left edge of a 10-second window. The seek reports about 98ms even though that edge paints time zero. The inside right edge similarly falls short of the end.
- evidence: read
- severity: medium
- size: line
- cause: seek uses the border box while the playhead uses the inner box
- confidence: sure

## Sub-millisecond windows can expose a constant accessible slider value
- where: packages/ui/src/components/SpanStrip/SpanStrip.tsx:44 (SpanStrip)
- scenario: A seekable strip shows 0–0.4ms. Home, End, and arrows move the playhead and change the value text, but the numeric accessibility minimum, maximum, and current value all remain 0. The slider should expose the time range it actually traverses.
- evidence: read
- severity: low
- size: line
- cause: integer rounding of ARIA range and value
- confidence: sure

## An epoch offset can make the ruler tick loop hang
- where: packages/ui/src/components/SpanStrip/SpanStrips.tsx:50 (rulerTicks)
- scenario: A 640px ruler shows a relative window of 0–0.0009ms with a 0.0001ms step and an epoch origin of 1700000000000ms. Its initial index is about -1.7e16, where adding 1 can leave the number unchanged. The tick time is still within the loop's upper bound, so rendering repeatedly appends the same tick instead of returning.
- evidence: read
- severity: low
- size: function
- cause: incrementing an unsafe integer tick index
- confidence: sure

## Reusing a span object prevents an earlier occurrence from clipping its label
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:88 (placeSpans)
- scenario: A caller renders `[phase, phase]` with a short duration and a long label. Timing places the occurrences end to end, but the first is marked open because the second has the same object identity. Its label can run into the second segment instead of truncating at the first segment's end.
- evidence: read
- severity: low
- size: line
- cause: span identity used in place of occurrence identity
- confidence: sure

## A numeric zero tooltip is silently omitted
- where: packages/ui/src/components/StatRow/StatRow.tsx:44 (StatItem)
- scenario: A caller passes `tip={0}` to show a calculated count. Zero is a valid React node, but the truthiness check renders the plain label without a focusable tooltip. Hover and keyboard users cannot read the count.
- evidence: read
- severity: low
- size: line
- cause: tooltip presence checked by truthiness
- confidence: sure

## The flat palette keeps reporting a swatch when the pointer moves over an empty tile
- where: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:117 (SwatchGridLine)
- scenario: With the Pinned story's readout, move the pointer from a swatch onto an empty part of an incomplete row or into a gap inside the grid. The last color stays in the readout until the pointer exits the entire grid, although it has already left the swatch.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: pointer exit tracked at group boundaries instead of swatch boundaries
- confidence: sure

## Removing the focused option can leave the palette's tab stop on the wrong swatch
- where: packages/ui/src/components/SwatchGrid/SwatchButton.tsx:105 (useSwatchStop)
- scenario: Focus the middle swatch in a three-color palette with the first color selected, then have the parent remove the focused option. Removing the focused DOM node need not dispatch blur. The stored index still fits the new count, so tabbing back enters the former third color instead of the current first color.
- evidence: read
- severity: medium
- size: function
- cause: focus ownership stored as an index and cleared only by blur
- confidence: sure

## Arrow navigation can strand overflow swatches on the innermost ring
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:208 (ringStep)
- scenario: A two-column palette fits two rings. The second ring holds indexes 2 through 5 after compression. From index 4 or 5, the only outward candidate the code tries is index 2 or 3, which is on the same ring and is rejected. On a bottom arc, Down cannot reach the outer ring even when an outer swatch lies directly below.
- evidence: read
- severity: medium
- size: function
- cause: fixed column jump applied to a ring with merged rows
- confidence: sure

## Ring spacing stays stale when a lead or palette theme changes size
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:59 (useSwatchMetrics)
- scenario: A lead expands after a font loads or an ancestor density change increases the swatch pitch without rerendering the palette. Each child ring can remeasure its own along-track layout, but the parent still places the rings at the original radial depths. Adjacent rings can overlap until another parent render.
- evidence: read
- severity: medium
- size: function
- cause: ring thickness and pitch only measured on React commits
- confidence: sure

## A tight curve places separate palette groups on top of each other
- where: packages/ui/src/components/SwatchGrid/ringPlan.ts:85 (ringsOf)
- scenario: Two one-swatch groups are centered on a circular arc with radius smaller than one swatch pitch. Planning reserves one ring per group, but shifting by the second ring's depth folds the curve. Reusing the first ring puts the two equally sized, centered swatches at the same position, where the latter intercepts clicks meant for the former.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/ringPlan.ts, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: design
- cause: folded rings reuse an occupied run without sharing its layout
- confidence: sure

## The accessible span label can describe a time beyond the visible window
- where: packages/ui/src/components/SpanStrip/SpanStrip.tsx:47 (SpanStrip)
- scenario: A row shows the 0–100ms window, with “Review” covering 0–200ms and “Publish” starting at 200ms. At 250ms the playhead and numeric value sit at the right edge, but the value text says “Publish, 100% through” even though that span is outside the visible window. All three should describe the same displayed moment.
- evidence: read
- severity: low
- size: line
- cause: value text uses the unclamped playhead
- confidence: sure

## Multi-line stat labels offset the figures within a row
- where: packages/ui/src/components/StatRow/StatRow.module.css:12 (StatRow styles)
- scenario: Put a short label and a longer label that wraps under two accented figures, for example in a narrow panel. The flex items stretch to the same height, and the reversed columns pack from the bottom. The figure above the single-line label sits lower than the other figure even though their accent bars align.
- evidence: read
- severity: low
- size: line
- cause: bottom packing in stretched reversed columns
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
packages/ui/src/components/SwatchGrid/SwatchButton.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.module.css
packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.tsx
packages/ui/src/components/SwatchGrid/SwatchRings.tsx
packages/ui/src/components/SwatchGrid/index.ts
packages/ui/src/components/SwatchGrid/ringPlan.ts
packages/ui/src/components/Switch/Switch.module.css
packages/ui/src/components/Switch/Switch.stories.tsx

<!-- done: 13 findings, files read: 21 -->
