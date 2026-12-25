## Releasing a guide past the canvas can delete it as if it were over a ruler

- where: packages/guides/src/rulers/actions.ts:122 (createRulersGuideAction)
- scenario: Drag an existing guide off the right side with the pointer still in the top 20 pixels and release under pointer capture. The top strip is treated as extending indefinitely to the right, so the guide is deleted even though the release never reached a visible ruler.
- evidence: read
- severity: medium
- fix: packages/guides/src/rulers/actions.ts, packages/guides/src/rulers/hit.ts
- size: function
- cause: drop hit test ignores canvas dimensions
- confidence: sure

## Moving a guide back over a ruler makes its original line reappear

- where: packages/guides/src/rulers/createRulers.ts:146 (settled)
- scenario: In RulersDemo, drag a placed guide and then hover over either ruler before release. The action clears the draft and settled returns the original guide again, drawing a line at its old offset while the live drag is previewing its removal.
- evidence: read
- severity: low
- fix: packages/guides/src/rulers/createRulers.ts, packages/guides/src/rulers/actions.ts, packages/guides/src/rulers/layout.ts
- size: design
- cause: draft presence doubles as drag ownership
- confidence: sure

## Snap marks remain at the last canvas position while a guide is over a ruler

- where: packages/guides/src/rulers/actions.ts:123 (createRulersGuideAction)
- scenario: Drag a guide through a position with an alignment mark and then back over a ruler. The guide draft disappears but the previous alignment mark remains until another snap evaluation or drag end. The mark should clear as soon as the draft does.
- evidence: read
- severity: low
- size: function
- cause: returning to the ruler bypasses snap evaluation without clearing its marks
- confidence: sure

## Fine custom ruler steps produce duplicate labels

- where: packages/guides/src/rulers/ticks.ts:84 (rulerTicks)
- scenario: Use a custom 0.0001-unit step under a magnified technical view where each step spans 50 screen pixels. Several consecutive ticks have the same three-place label, even though scaleBar retains the precision of the custom length. Tick labels should distinguish the adjacent readings.
- evidence: read
- severity: medium
- size: function
- cause: fixed label precision independent of step
- confidence: sure

## Explicit snap exclusions change which nodes count as the subject's siblings

- where: packages/guides/src/sources/targets.ts:16 (targetIds)
- scenario: When beginning a move of a nested child, pass an explicit exclusion list containing the child and a top-level reference. Alignment and spacing now include top-level targets as though the reference were moving too. The extra exclusion should only remove a target.
- evidence: read
- severity: medium
- size: function
- cause: exclusion list doubles as subject identity
- confidence: sure

## A container grid's pitch is scaled again when snapping inside a parallax plane

- where: packages/guides/src/sources/grid.ts:91 (gridSnapSource)
- scenario: Use a 10-unit container grid on a parallax layer with a camera-to-plane scale of 2. The drawing applies the container's box frame to the 10-unit lattice in the layer's own coordinates, but the snap source maps the pitch to 20 before applying a box frame that is already in those coordinates. A child can snap past every other visible line.
- evidence: read
- severity: medium
- size: line
- cause: camera-to-plane scaling applied to container-local pitch
- confidence: likely

## Two spacing presets overwrite each other's distance marks

- where: packages/guides/src/spacingHints/distanceReadout.ts:91 (createDistanceReadoutContribution)
- scenario: Install two named spacing presets on one canvas, as the preset id option documents, with Alt and Shift readouts. Hold both modifiers over a valid target. Both hover actions can produce marks, but the second action replaces the first action's marks in the shared store. Removing a contribution showing a readout also clears the entire store, including the other contribution's marks.
- evidence: read
- severity: medium
- fix: packages/guides/src/spacingHints/distanceReadout.ts, packages/core/src/domains/snap/outcomeStore.ts
- size: design
- cause: multiple readouts write and clear one unowned mark list
- confidence: sure

## A grabbed guide jumps to the pointer instead of preserving the grab offset

- where: packages/guides/src/rulers/actions.ts:124 (createRulersGuideAction)
- scenario: With snapping suspended, press 3 CSS pixels to the right of a vertical guide, within its 4-pixel hit tolerance, then drag directly down. The guide moves 3 pixels horizontally even though the pointer has no horizontal movement.
- evidence: read
- severity: low
- size: function
- cause: absolute pointer coordinate used as the guide offset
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
