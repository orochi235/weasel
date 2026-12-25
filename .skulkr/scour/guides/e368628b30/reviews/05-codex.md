## Dragging a guide off-center shifts it away from the grab offset
- where: packages/guides/src/rulers/actions.ts:123 (createRulersGuideAction)
- scenario: Grab a vertical guide three screen pixels beside its line, within the four-pixel hit band, and drag straight down with snapping suspended. Its x changes and the release records an undo step despite zero perpendicular movement. Moving should preserve the perpendicular grab offset.
- evidence: read
- severity: medium
- size: function
- cause: absolute pointer position used for an existing guide
- confidence: sure

## Dragging a bounded guide previews a full-canvas line
- where: packages/guides/src/rulers/createRulers.ts:118 (createRulers)
- scenario: Drag a vertical guide with span 30–60. The draft takes over from the settled segment and extends across the whole canvas until release, when the committed guide goes back to the same bounded span.
- evidence: read
- severity: low
- size: line
- cause: draft layer forces full extent
- confidence: sure

## Returning a guide to a ruler leaves the previous snap visibly held
- where: packages/guides/src/rulers/actions.ts:123 (createRulersGuideAction)
- scenario: Drag a settled guide until an alignment snap displays a line, then hover over the top ruler before releasing. The draft disappears, but the snap session's previous marks and held flag remain until release or until the pointer leaves the ruler. The frame over the ruler has no placement to snap.
- evidence: read
- severity: medium
- size: line
- cause: over-ruler branch skips the snap frame without clearing its outcome
- confidence: sure

## Fine custom ruler steps receive duplicate labels
- where: packages/guides/src/rulers/ticks.ts:84 (rulerTicks)
- scenario: Pass a custom step of 0.0001 in a one-unit system and zoom so it spans 50 CSS pixels. The first several labeled ticks all read 0, while the scale bar preserves 0.0001. Distinct major ticks should display their distinct readings.
- evidence: read
- severity: medium
- size: function
- cause: fixed three-decimal formatting for configurable steps
- confidence: sure

## A generationless LOD record freezes snap target visibility for a drag
- where: packages/guides/src/sources/targets.ts:52 (cachedPerScene)
- scenario: Supply a LOD draw record with no generation method, then hide or reveal a sibling through that record during a drag. Core's snapDetail emits NaN to force recomputation. The guide cache considers NaN equal to itself and keeps snapping to hidden siblings or omitting newly visible siblings until the next session.
- evidence: read
- severity: medium
- size: line
- cause: cache treats the unknown generation sentinel as stable
- confidence: sure

## Moving nodes across two grid owners loses the axis their grids share
- where: packages/guides/src/sources/grid.ts:70 (gridSnapSource)
- scenario: Select children of two containers at the same grid origin with x spacing 10 in both and y spacing 10 and 20 respectively. The source rejects both axes because the complete grid differs, so the selection cannot snap to the common x lattice.
- evidence: read
- severity: medium
- size: function
- cause: compares both grid axes as one value
- confidence: likely

## Detaching one distance readout can erase another readout's marks
- where: packages/guides/src/spacingHints/distanceReadout.ts:91 (createDistanceReadoutContribution)
- scenario: Mount two identified spacing presets, one measuring with Alt and one with Shift. Hold both keys and hover over a target to let both write distances, then detach the first while the second owns the visible marks. Teardown clears the shared store and the surviving readout still reports that its distances are shown.
- evidence: read
- severity: medium
- size: design
- cause: each contribution clears the shared store without checking ownership
- confidence: sure

## Containment distances disappear for a zero-width or zero-height subject
- where: packages/guides/src/spacingHints/distance.ts:59 (measureAxis)
- scenario: Measure from a horizontal 20-unit line with bounds x=30 through 50, y=20, height=0, to a rectangle x=0 through 100, y=0 through 40. The line is inside the rectangle on both axes. The readout can show the vertical margins but drops the horizontal margins of 30 and 50 even though both run through the shared y=20 coordinate.
- evidence: read
- severity: low
- size: function
- cause: positive-length intersection required for containment on the cross axis
- confidence: sure

## Files read

packages/guides/src/index.ts
packages/guides/src/pbt.fixture.ts
packages/guides/src/rulers/actions.ts
packages/guides/src/rulers/createRulers.ts
packages/guides/src/rulers/hit.ts
packages/guides/src/rulers/index.ts
packages/guides/src/rulers/layout.ts
packages/guides/src/rulers/reading.ts
packages/guides/src/rulers/settings.ts
packages/guides/src/rulers/ticks.ts
packages/guides/src/sources/alignment.ts
packages/guides/src/sources/grid.ts
packages/guides/src/sources/guides.ts
packages/guides/src/sources/index.ts
packages/guides/src/sources/lines.ts
packages/guides/src/sources/spacing.ts
packages/guides/src/sources/targets.ts
packages/guides/src/sources/testing/session.ts
packages/guides/src/spacingHints/distance.ts
packages/guides/src/spacingHints/distanceReadout.ts
packages/guides/src/spacingHints/index.ts
packages/guides/src/spacingHints/preset.ts
packages/guides/src/strategies/onPlane.ts

<!-- done: 8 findings, files read: 23 -->
