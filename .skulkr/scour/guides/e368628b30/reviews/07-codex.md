## Multi-container grid snapping compares spacing rules and ignores lattice origins and orientation
- where: packages/guides/src/sources/grid.ts:70 (gridSnapSource)
- scenario: Select children of two containers with 10-unit grids whose world x origins are 3 and 8. The spacing rules serialize identically, so the move offers world x=0,10,20 even though neither container draws those lines. Rotated grids with identical pitches also pass the comparison.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: lattice comparison omits frames
- confidence: sure

## One differing grid axis disables snapping on a shared axis
- where: packages/guides/src/sources/grid.ts:71 (gridSnapSource)
- scenario: Move children of two world-aligned containers at the same origin with x pitch 10 in both and y pitches 10 and 20. The complete grid comparison discards x snapping even though both containers offer the same x lines.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: grid compatibility is tested for both axes together
- confidence: sure

## Insertion alignment uses root nodes instead of the destination's children
- where: packages/guides/src/sources/targets.ts:31 (targetBoxes)
- scenario: With alignment enabled, use the insert place action inside a container with a child rect. The action passes the destination as the point session's parent. With no excluded ids, the source offers root edges and centers and misses the existing child's edges and centers.
- evidence: read
- severity: medium
- fix: packages/guides/src/sources/targets.ts (including its cache key)
- size: function
- cause: target lookup ignores the insertion parent
- confidence: sure

## Excluding an extra node changes which containers supply alignment and spacing targets
- where: packages/guides/src/sources/targets.ts:16 (targetIds)
- scenario: Begin a move for a child of group A and exclude that child plus a node in group B through the snap session's explicit exclusion option. A sibling of the excluded node in B becomes a target even though the subject has no siblings in B.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: target lookup treats excluded nodes as gesture subjects
- confidence: sure

## Returning a guide to the ruler leaves its snap marks and held state active
- where: packages/guides/src/rulers/actions.ts:123 (createRulersGuideAction)
- scenario: Drag a guide until an alignment line snaps and displays a mark, then move back onto its ruler and pause. The draft clears, but the snap session keeps the old mark and held state until the next off-ruler move or release.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: the over-ruler branch skips updating the live snap session
- confidence: sure

## A guide draft can become a placed guide when released inside the ruler corner
- where: packages/guides/src/rulers/actions.ts:113 (createRulersGuideAction)
- scenario: Press at screen (30, 10) on a 20-pixel top ruler, drag left, and release at (10, 10) without entering the canvas area below the ruler. The corner is classified separately from the top strip, so release creates a horizontal guide even though the drag stayed on the ruler chrome.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: a new guide's return test omits the corner
- confidence: sure

## Custom fractional-inch tick steps are rounded to inaccurate ruler labels
- where: packages/guides/src/rulers/ticks.ts:84 (rulerTicks)
- scenario: Set lengths to a single 1/16-inch step and zoom until that step spans several pixels. The scale bar preserves 0.0625 in, while the first major tick reads 0.063 even though it sits at 0.0625 in.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: tick labels always cap precision at three decimal places
- confidence: sure

## Reusing a spacing preset across canvases leaves marks on the previous canvas
- where: packages/guides/src/spacingHints/distanceReadout.ts:86 (createDistanceReadoutContribution)
- scenario: Install the same spacing hints preset on two simultaneously mounted canvases. Show a distance on A and then show a distance on B before A's readout is cleared, for example through distinct dispatcher surfaces. The action overwrites its store reference with B's store. Cleanup of A now clears B and leaves A's marks in its store. Both instances also share the measured distances returned by read().
- evidence: read
- severity: medium
- fix: packages/guides/src/spacingHints/preset.ts
- size: design
- cause: readout state and the last store are shared across attachments
- confidence: likely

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
