## A NaN on one axis can still cause a command to be culled
- where: packages/renderer/src/cullDrawCommands.ts:112 (boxMisses)
- scenario: With an identity transform, a candidate at finite coordinates and a cull rect with x set to NaN and y wholly below the candidate produce NaN horizontal comparisons but a true vertical comparison. Both public cull entry points can therefore reject the candidate despite the documented NaN-keeps rule.
- evidence: read
- severity: low
- fix:
- size: line
- cause: independent axis comparisons without a NaN guard
- confidence: sure

## The culling oracle misses destructive composites with no visible children
- where: packages/renderer/src/cullTree.fixture.ts:112 (paintsInside)
- scenario: Given a visible background followed by an empty destination-in group, checkCull accepts an output containing just the background. The oracle's children.some returns false for the group, but rendering the group clears the background inside its composite window, so the group must stay.
- evidence: read
- severity: low
- fix:
- size: function
- cause: oracle checks source geometry alone
- confidence: sure

## Sub-1 DPR can cull the shape under a pixel returned by a point pick
- where: packages/renderer/src/cullDrawCommands.ts:101 (slackBox)
- scenario: At DPR 0.25, renderIds with a zero-size rect at CSS (3.9, 2) reads device pixel (0, 0), whose sample center is CSS (2, 2). A picked rectangle spanning CSS x=1.8 to 2.2 and y=1 to 3 covers the sample. The culler sees the unrounded request with its fixed 1 CSS px margin, rejects the rectangle because 2.2 < 2.9, and the read returns 0 instead of the pick ID. Culling the actual read window accounts for the device pixel the API promises to return.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/idRender.ts
- size: function
- cause: cull window differs from the device-rounded read window
- confidence: sure

## Culling an isolated group's children can erase pixels created by its color matrix
- where: packages/renderer/src/cullDrawCommands.ts:63 (cullOne)
- scenario: In a 100×100 drawing at DPR 1, an isolated group has a rect at (10, 10) of size 4×4, a pick ID, and a color matrix with a positive alpha bias. For a pick at (20, 20), the uncropped id render allocates the group's 64-pixel-rounded offscreen window, and its composite turns the transparent texel at (20, 20) into a visible pixel carrying the group's ID. The cropped render drops the group's only child and then the group. Its read returns 0 at the same pixel.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: cull models source geometry alone for surface composites
- confidence: sure

## The culling oracle accepts removal of a rectangle covering the entire view
- where: packages/renderer/src/cullTree.fixture.ts:86 (painted)
- scenario: An image from (0, 0) to (100, 100) covers a view at (20, 20) of size 10×10. Its four corners lie outside the view, so checkCull accepts an empty result even though all view pixels are covered. The same blind spot applies to a filled triangle enclosing the view.
- evidence: read
- severity: low
- fix:
- size: function
- cause: vertex samples stand in for coverage
- confidence: sure

## Changing image minification re-registers a lost renderer's cache
- where: packages/renderer/src/contextResources.ts:136 (setImageMinification)
- scenario: A WebGL renderer with an image drawn in its latest frame loses its context, which removes its image cache from the shared live set. The caller switches image minification before the context comes back. The setter registers a replacement cache immediately and inherits the previous frame's draw history. Until restoration or disposal, the lost renderer can again make imageSourceInLatestFrame report true and lower the maximum image size used by live renderers.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts
- size: line
- cause: cache replacement ignores context loss
- confidence: sure

## Blur makes translucent shadows substantially darker than their specified color
- where: packages/renderer/src/dropShadow.ts:79 (dropShadowCommand)
- scenario: A 100×50 box with blur 8 and rgba(0,0,0,0.5) uses seven nested fills. Each fill carries the color's 0.5 alpha as well as its layer opacity. Over transparent pixels, the interior reaches about 0.79 alpha instead of 0.5, which is what the same shadow color yields with blur 0. An enclosing opacity group can produce the same error when it multiplies each child separately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: requested opacity applied to each overlapping layer
- confidence: sure

## Shadows with a negative spread can lose most of their peak opacity
- where: packages/renderer/src/dropShadow.ts:66 (dropShadowLayers)
- scenario: A 10×10 box with spread -5 and blur 6 has three drawable layers, with extents 3, 2, and 1 past the spread edge. The four inner layers degenerate and are skipped. The three surviving opacities still assume seven layers, so the center reaches 3/7 coverage despite the documented full interior coverage.
- evidence: read
- severity: low
- fix:
- size: function
- cause: opacity normalization includes discarded layers
- confidence: sure

## Program readiness ignores a pending ID composite program
- where: packages/renderer/src/contextResources.ts:88 (programsReady)
- scenario: On WebGL with parallel shader compilation, let the startup programs finish, then render an ID frame consisting only of ordinary filled rects. The first ID frame starts compiling idComposite, but no offscreen group uses it and its location lookups are deferred. While that program is pending, programsReady returns true. The next ID frame containing an isolated group can then wait for a compile that the readiness check was supposed to include.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readiness list omits the ID composite
- confidence: sure

## An empty trailing span gets charged for another span's draw
- where: packages/renderer/src/drawStream.ts:23 (drawStream)
- scenario: Render one batchable rect with span A covering [0, 1) and span B covering [1, 1). No command in B closes the run. The stream nevertheless makes the final flush inside B's accounting and reports A with zero draws and B with one. The last command belongs to A, so closing the stream should charge A and leave B at zero.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closing flush attributed by span array position
- confidence: sure

## Files read

packages/renderer/src/contextResources.ts
packages/renderer/src/cullDrawCommands.ts
packages/renderer/src/cullTree.fixture.ts
packages/renderer/src/draw.ts
packages/renderer/src/drawBatch.ts
packages/renderer/src/drawStream.ts
packages/renderer/src/dropShadow.ts

<!-- done: 10 findings, files read: 7 -->
