## Replacing an option while hovered makes its pointer leave ineffective
- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:41 (useSwatchReadout)
- scenario: In the Pinned story, click an unpinned swatch to fill the third slot, then move over another now-disabled swatch. Reporting that hover rerenders the story and recreates the disabled option object for the same button. Move into the gap between swatches while still inside the grid. The leave handler receives the replacement object, fails the reference comparison and keeps reporting the departed swatch. The readout should fall back to the focused swatch, or clear if none has focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer ownership identified by option object reference
- confidence: sure

## The Pinned story limits colors instead of the IDs it pins
- where: packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx:79 (Pinned)
- scenario: Supply the story with the ID-keyed TAPES options used by Glyphs. Pin White as the third entry. Its ID is `white`, but the disable test looks for `#f4f4f0ff`, so White becomes disabled and cannot be unpinned. A pinned entry should remain enabled and the limit should use the same identity as the select handler.
- evidence: read
- severity: low
- fix:
- size: line
- cause: disabled-state check uses paint instead of swatch ID
- confidence: sure

## Removing a focused swatch can leave its readout active
- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:46 (useSwatchReadout)
- scenario: Focus a swatch without hovering it, then remove that option while leaving the grid mounted, as in the focused-option removal in SwatchGrid.focus.test.tsx. When the removed button sends no blur, the readout keeps the old option and never reports null. A later hover and leave can even bring that removed option back into the readout.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: focus ownership clears only on blur
- confidence: sure

## Moving focus into a ring lead leaves the departed swatch in the readout
- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:51 (useSwatchReadout)
- scenario: Give the outer ring palette a readout and use the nested lead palette from SwatchGrid.along.test.tsx. With the pointer outside, focus an outer swatch and then a lead swatch. The outer group contains the new target, so blur keeps reporting the outer swatch even though the outer palette has neither a focused nor a hovered swatch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: DOM containment used as swatch focus ownership
- confidence: sure

## A newly folded palette can disappear permanently before its length is measured
- where: packages/ui/src/components/SwatchGrid/ringPlan.ts:100 (shareFoldedRings)
- scenario: Mount a SwatchStrip with a preset palette and no recent store on a 15 px radius arc. Add its optional store while mounted, introducing a Recent group before the preset group. The two groups fold onto one physical ring, but spans still contains one length. Slicing spans supplies one entry to splitRing, so only the Recent group receives a run. The preset never mounts a Ring to measure the missing second span and stays absent.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: line
- cause: geometry array sized from incomplete measurements
- confidence: sure

## Arrow direction reverses at a clipped neighbor on runs whose reading tangent opposes the CSS angle
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:269 (ringSpotOf)
- scenario: Put an overflowing single-row palette on a top arc that reads right to left. Focus the last visible swatch before the clipped tail and press the arrow pointing down the run toward that tail. Visible neighbors are ranked by their screen positions, but the clipped neighbor is ranked using the swatch's left-to-right CSS angle. With a run whose direction is rtl, this tangent is reversed, so the expected arrow cannot advance to the clipped neighbor and the opposite arrow can take it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: item orientation substituted for the run's forward tangent
- confidence: sure

## Folded palettes can reserve nearly the entire arc for the gap between them
- where: packages/ui/src/components/SwatchGrid/ringPlan.ts:113 (splitRing)
- scenario: Use the two single-color palettes from SwatchRings.fold.test.tsx on a 10 px radius semicircle with the standard 20 px swatches and 4 px gap. The 31.4 px arc keeps a 28 px separator and gives each palette roughly 1.7 px of run. Each swatch stays nearly transparent even when scrolled into view. The separator should shrink to preserve usable swatch space on the short arc.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed separator reserved before allocating visible content
- confidence: sure

## Disabling a focused palette without a reason still allows arrow navigation
- where: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:130 (SwatchGridLine)
- scenario: Focus Red in the enabled palette from SwatchGrid.hold.test.tsx, then set disabled without a reason. Red remains focused because only its tab index and ARIA state change. ArrowRight still moves focus to Green. The documented exception for a reasonless disabled palette should stop its roving keyboard navigation. The curved path also leaves the key handler installed and can restore focus to a remounted button even while unreachable.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx, packages/ui/src/components/SwatchGrid/ringFocus.ts
- size: function
- cause: reachability applied only to the tab stop
- confidence: sure

## Files read

packages/ui/src/components/SwatchGrid/SwatchButton.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.module.css
packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.tsx
packages/ui/src/components/SwatchGrid/SwatchRings.tsx
packages/ui/src/components/SwatchGrid/index.ts
packages/ui/src/components/SwatchGrid/ringFocus.ts
packages/ui/src/components/SwatchGrid/ringPlan.ts
packages/ui/src/components/SwatchGrid/swatchMetrics.ts
packages/ui/src/components/SwatchGrid/swatchReadout.ts

<!-- done: 8 findings, files read: 10 -->
