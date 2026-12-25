## Moving a placed guide loses the pointer's grab offset
- where: packages/guides/src/rulers/actions.ts:124 (createRulersGuideAction)
- scenario: With snapping suspended at 1× zoom, grab a vertical guide at x=100 by pressing at x=103, within its 4 px hit band. Drag straight down. The guide moves sideways to x=103 and commits there, although there was no horizontal movement.
- evidence: read
- severity: medium
- size: function
- cause: absolute pointer coordinate replaces guide offset
- confidence: sure

## A guide marked for removal reappears at its original location during the drag
- where: packages/guides/src/rulers/createRulers.ts:146 (settled)
- scenario: Use settled as documented for the guides layer and drag a placed guide onto a ruler. Setting the draft to null makes settled return the original guide, which flashes back into place until the release removes it. The original should stay hidden while the guide is being dragged.
- evidence: read
- severity: low
- fix: packages/guides/src/rulers/actions.ts, packages/guides/src/rulers/layout.ts
- size: design
- cause: moving identity stored only in drawable draft
- confidence: sure

## Alignment and spacing reuse stale targets when the host cannot report a drawing generation
- where: packages/guides/src/sources/targets.ts:52 (cachedPerScene)
- scenario: A host supplies LOD records without a generation callback. During a drag, zoom changes which siblings are drawn while the scene version and drawnBox callback stay fixed. Core supplies NaN specifically to invalidate caches on each frame, but Object.is(NaN, NaN) reuses the old targets, so hidden siblings can still snap and newly visible ones cannot.
- evidence: read
- severity: medium
- size: line
- cause: NaN invalidation sentinel compared equal
- confidence: sure

## The exclusion list can choose the wrong container's snap targets
- where: packages/guides/src/sources/targets.ts:16 (targetIds)
- scenario: Move a child in group A with a snap request that explicitly excludes a child in group B. Alignment and spacing derive siblings from the excluded child, offering group B's targets instead of group A's. SnapBegin keeps the subjects and exclusions separate so the exclusions can suppress targets without changing the subject's neighborhood.
- evidence: read
- severity: medium
- size: function
- cause: excluded ids used as subject ids
- confidence: sure

## Equal-pitch grids in different containers can snap a selection onto neither grid
- where: packages/guides/src/sources/grid.ts:70 (latticeFor)
- scenario: Select children across two axis-aligned containers whose local grids have a 10-unit pitch and whose world origins are x=3 and x=6. Their serialized rules match, so the source uses the root origin and offers x=10. Neither container has a line there. The grids differ in phase, so they should not offer that shared x lattice.
- evidence: read
- severity: medium
- size: function
- cause: grid comparison omits frame transforms
- confidence: sure

## Container grid pitch is scaled again in a parallax gesture
- where: packages/guides/src/sources/grid.ts:91 (gridSnapSource)
- scenario: Move a child of an unrotated container with local grid pitch 10 on a layer whose camera-to-gesture scale is 2. The container's scene frame already maps local coordinates into the gesture's pose world. The snap source changes local pitch to 20 before applying that frame, so it misses every other grid line.
- evidence: read
- severity: medium
- size: line
- cause: camera-to-plane scale applied to container-local coordinates
- confidence: sure

## Ruler tick labels lose precision for explicit fractional lengths
- where: packages/guides/src/rulers/ticks.ts:84 (rulerTicks)
- scenario: Configure inch-based rulers with an explicit 1/16-inch step, 0.0625, at zoom high enough to separate the ticks. The matching scale bar shows 0.0625in, but the first ruler label reads 0.063. A finer customary subdivision such as 1/1024 inch also produces duplicate labels.
- evidence: read
- severity: low
- size: function
- cause: fixed three-decimal label rounding
- confidence: sure

## A class-based guide store loses its receiver during hit testing
- where: packages/guides/src/rulers/createRulers.ts:131 (createRulers)
- scenario: Pass a class implementing GuideStore whose getGuides returns this.guides. Off the ruler strips, hit testing calls the extracted method as a bare function, so an ordinary canvas press throws instead of testing the guide list.
- evidence: read
- severity: medium
- size: line
- cause: unbound store method passed as callback
- confidence: sure

## Moving a segment guide previews a full-canvas line
- where: packages/guides/src/rulers/createRulers.ts:118 (createRulers)
- scenario: Drag a guide with a span while rendering settled guides using the default guides layer. Its draft runs across the canvas even though the committed guide retains its span, so release changes the visible extent of the line.
- evidence: read
- severity: low
- size: line
- cause: draft layer forces full extent
- confidence: sure

## Multiple distance readouts overwrite or clear each other's marks
- where: packages/guides/src/spacingHints/distanceReadout.ts:91 (createDistanceReadoutContribution)
- scenario: Install two named spacing presets as documented, with different readout modifiers. Show both over a shape, then release one modifier. Both contributions write the same snap outcome store, and the one that hides can clear the marks of the still-active one. Likewise, detaching a shown contribution clears the other contribution's marks.
- evidence: read
- severity: medium
- size: design
- cause: shared marks store has no per-contribution ownership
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
<!-- done: 10 findings, files read: 23 -->
