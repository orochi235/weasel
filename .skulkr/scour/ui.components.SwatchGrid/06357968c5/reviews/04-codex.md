## Leaving a disabled swatch can keep its readout active
- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:41 (useSwatchReadout)
- scenario: In the Pinned story, pin three colors, focus a pinned swatch, then hover an unpinned swatch. Reporting the hover rerenders the story and recreates its disabled option object. Move the pointer from that swatch onto the gap between tiles. The leave handler receives the replacement option and ignores it, leaving the unpinned color in the readout where the focused color should return.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: pointer ownership compared by option object identity
- confidence: sure

## Removing a focused swatch leaves it in the readout
- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:46 (useSwatchReadout)
- scenario: In the Pinned story, focus a color and remove it with Storybook's options control. In a browser that sends no blur for the removed button, the grid clears its roving tab stop through useSwatchStop, while the readout retains the removed color. Hover a surviving color and leave it to see the removed color return. The readout should fall back to null once neither pointer nor focus holds a swatch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: focus ownership only cleared by blur
- confidence: sure

## Arrows can reverse when reaching a clipped swatch
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:267 (ringSpotOf)
- scenario: Use a right-to-left palette with enough colors to scroll along a short top arc. Navigate along the visible colors toward the reading end on the left. When the next color is held wholly past the end, ringStep substitutes a vector pointing right because it derives the vector from the swatch's CSS angle. Left can stop advancing where it should focus and reveal the next color. The same mismatch occurs with a left-to-right palette on a curve where rowRun uses a right-to-left TrackRun to preserve the shape's order.
- evidence: read
- severity: medium
- size: function
- cause: CSS rotation describes item orientation independently of reading direction
- confidence: sure

## Adding a second palette to an already folded ring can hide all its colors
- where: packages/ui/src/components/SwatchGrid/ringPlan.ts:100 (shareFoldedRings)
- scenario: Mount a curved SwatchStrip without recents on an arc of radius 15px, with one palette on one measured ring. Then provide a recent-colors store through its store prop. The recent group is inserted ahead of the palette, and both planned rings fold onto the outer one. The span array still has just index 0, so splitting returns just one ring. The recent group takes it, and the palette renders no ring and can never measure the missing span that would give it one.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: folded ring count taken from measured spans instead of the plan
- confidence: sure

## Palettes can get rings that the clearance check already rejected
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:63 (SwatchRings)
- scenario: With 20px swatches, a 4px gap and a radius-50px arc, show a recent palette and a regular palette with multiple colors. The clearance test allows only one ring, but the plan reserves one slot per palette and ringsOf emits the second at a radius of about 26px because the track still exists there. At that radius adjacent square swatches 24px apart along the arc intersect at their inner corners. The palettes should share a viable ring as the SwatchRings contract describes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/ringPlan.ts
- size: function
- cause: final ring placement tests track folding without the swatch clearance used by the planner
- confidence: sure

## Applying a recent color can leave keyboard focus on an invisible swatch
- where: packages/ui/src/components/SwatchGrid/ringFocus.ts:19 (useRingFocus)
- scenario: With RecentColorsProvider and a curved SwatchStrip whose recents overflow a single ring, navigate toward the end until the ring scrolls, then press Enter. Applying the color promotes it to index 0 within the same ring. Its keyed button can keep DOM focus, and the unchanged content length preserves the scroll offset, so the now-focused button is held past the start and fades out. The ring should reveal the moved swatch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: focus recovery only checks for a disconnected element and scrolling only reveals new focus
- confidence: sure

## A disabled standalone swatch still runs forwarded press handlers
- where: packages/ui/src/components/SwatchGrid/SwatchButton.tsx:168 (SwatchButton)
- scenario: Use the public SwatchButton with a disabled option and an onClick that updates application state, just as an enabled SwatchButton accepts a caller-supplied click handler. The caller's handler runs before the disabled check, so clicking the disabled swatch can still perform the action. The same path exists for onContextMenu. The primitive hold rules require disabled controls to suppress forwarded press handlers.
- evidence: read
- severity: medium
- size: function
- cause: disabled guard is inside the second composed handler
- confidence: sure

## The readout keeps a swatch after focus moves into a palette lead
- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:51 (useSwatchReadout)
- scenario: In a curved RingGroup with a focusable lead and onHoverChange, focus the first swatch with the pointer outside the group, then Shift+Tab into the lead. The group contains the new focus target, so the blur handler leaves the old swatch in the readout. It should report null because neither focus nor pointer holds one of that group's swatches.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: focus inside the group treated as focus on a swatch
- confidence: sure

## The Pinned story can disable the swatches needed to unpin a full palette
- where: packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx:79 (Pinned)
- scenario: In the Pinned story, supply options through args with distinct ids, as in the Glyphs story, and fill the last pin slot. Selection stores the new swatch's id, but the full-palette guard looks for its paint in that list. The swatch is both pressed and disabled, so the user cannot unpin it by clicking it.
- evidence: read
- severity: low
- size: line
- cause: disabled guard compares paint with selection ids
- confidence: sure

## A palette disabled while focused can still move focus by arrow key
- where: packages/ui/src/components/SwatchGrid/SwatchButton.tsx:89 (swatchKeyDown)
- scenario: Focus a swatch, then rerender with disabled and no disabledReason, for example by toggling the story arg. The grid makes every button's tabIndex negative, but the focused native button remains enabled, and an arrow still programmatically focuses the next enabled button. Curved palettes also continue roving via ringKeyDown. The repository's reasonless hold policy requires the control to be natively disabled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: line
- cause: an unreachable hold changes sequential tab order only
- confidence: sure

## Changing the row gap can leave ring spacing based on the previous gap
- where: packages/ui/src/components/SwatchGrid/swatchMetrics.ts:38 (useSwatchMetrics)
- scenario: Toggle an ancestor class that overrides --wzl-space-2 without a React render or a change to swatch and lead dimensions. For a curved SwatchGrid with one swatch per ring, useRunGap detects the attribute change, but each ring's span remains the width of one swatch, so the parent does not commit and its observer has no size change to report. The radial spacing and ring budget keep using the previous gap while the drag band CSS immediately takes the new width.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: planner measures the gap independently of the row's live measurement
- confidence: sure

## Direction set on the palette class is ignored when laying out rings
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:57 (SwatchRings)
- scenario: In an otherwise left-to-right page, give SwatchGrid a class that sets direction: rtl. The flat grid reads the direction on its buttons, while the curved version puts the class on the inner ring group and measures direction on the outer wrapper. Move the same palette inside a curved Along and its swatch order now starts at the shape's left-to-right end despite the palette's computed right-to-left direction.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx
- size: function
- cause: direction measured upstream of the styled palette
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
<!-- done: 12 findings, files read: 10 -->
