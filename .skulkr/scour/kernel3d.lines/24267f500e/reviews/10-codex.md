## A depth-aligned middle edge leaves a hole in the projected line join
- where: packages/kernel3d/src/lines/pass.glsl.ts:150 (shaftVertex)
- scenario: Draw a headless polyline that runs horizontally to the center of the view, follows the viewing axis for one edge, then turns vertically away from the center. The two middle points project to the same pixel. The middle quad has zero area, both visible edges keep square ends because their immediate neighbor direction has zero screen length, and joinVertex rejects both bevels. The outside quadrant of the turn is missing.
- evidence: read
- severity: medium
- size: design
- cause: adjacency follows world segments even when they collapse in projection
- confidence: sure

## A mixed draw can leave the host's stencil configuration changed
- where: packages/kernel3d/src/lines/pass.ts:184 (createLinePass.draw)
- scenario: With a stencil attachment and stencil testing disabled, draw a translucent line followed by an opaque line in one call. The opaque transition disables the test and resets the helper's ours flag. The final restore is skipped, leaving the cover bit write mask and EQUAL/ZERO configuration in place. A host that later enables stencil testing using its previously configured state gets different rendering.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/cover.ts
- size: function
- cause: final restoration keyed to the current span mode
- confidence: sure

## Packed vertices are documented as encoding a segment count they never write
- where: packages/kernel3d/src/lines/pack.ts:160 (packLines)
- scenario: A reader decoding the documented float 18 for the first vertex of a headed two-point line reads 7, the combined start flags. The segment contains 9 vertices, and no part of that field encodes that count.
- evidence: read
- severity: low
- size: line
- cause: stale packed layout documentation
- confidence: sure

## Reading a pixel outside a canvas row can return a different row's pixel
- where: packages/kernel3d/src/lines/testing/drawLines.ts:80 (pixelAt)
- scenario: Ask for the pixel at x = W and y = 1 while testing a line crossing the right viewport edge. The linear offset reads the first pixel of the next buffer row. It can return painted RGBA for an off-canvas point, while inked rejects the same position.
- evidence: read
- severity: low
- size: line
- cause: flattened offset without coordinate bounds checks
- confidence: sure

## The shaft cap protrudes from both sides of a default straight arrowhead
- where: packages/kernel3d/src/lines/pass.glsl.ts:91 (layoutOf)
- scenario: Draw a straight default arrow at least 32 CSS pixels long. The head is 16 pixels long with a 7-pixel base half-width, and the shaft ends 14.4 pixels from the tip. The triangle is only 0.7 pixels wide on either side of the center there, but the shaft's half-width is still 2 pixels. The shaft corners stick out below the sloped edges where the shaft is supposed to end under the triangle. The CPU layout repeats the same calculation.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/head.ts
- size: design
- cause: using the remaining tip distance fraction as the fraction of base width
- confidence: sure

## A shaft that doubles back under its arrowhead can extend beyond the tip
- where: packages/kernel3d/src/lines/pass.glsl.ts:137 (shaftVertex)
- scenario: At constant depth, draw a default arrow whose horizontal screen coordinates run from -20 to 8.5 and then back to 1. Its 16-pixel head starts from the point at x = 0 on the incoming edge and aims right toward x = 1. The shaft ends at x = 1.6 because the shader advances another 1.6 pixels along the incoming edge. The rectangular shaft passes the tip of the arrow.
- evidence: read
- severity: medium
- size: design
- cause: shaft overlap measured along the run independently of the triangle it must fit inside
- confidence: sure

## A folded container becomes unpickable with a LodState that omits its optional iterator
- where: packages/kernel3d/src/pickIndex.ts:172 (WorldIndex.asDrawn)
- scenario: Use a custom LodState that delegates the required methods to createLodState while omitting skipping, which the interface declares optional. Draw a group at the box rung with a cube underneath. The regular candidate path rejects the group via skips and its cube via drawnAsIn, while the folded path has no candidates. Ray and marquee picks miss the only item the view drew.
- evidence: read
- severity: medium
- size: function
- cause: suppressing normal candidates without a fallback enumeration of folded candidates
- confidence: sure

## Folded picks use padded bounds as exact hit geometry
- where: packages/kernel3d/src/pickIndex.ts:173 (WorldIndex.asDrawn)
- scenario: A box-rung group has its front face exactly at the segment limit of a ray pick, with another node's exact front face at the same depth. The group looks closer by the padding applied in source(), so nearestOnRay can choose the group despite the other node preceding it in render order. A maxT just short of the group can also admit the padded hit. The broad-phase padding is supposed only to add candidates.
- evidence: read
- severity: low
- size: design
- cause: using the broad-phase reach for exact folded hit tests
- confidence: sure

## Files read

packages/kernel3d/src/lines/pack.ts
packages/kernel3d/src/lines/pass.glsl.ts
packages/kernel3d/src/lines/pass.ts
packages/kernel3d/src/lines/screen.ts
packages/kernel3d/src/lines/testing/drawLines.ts
packages/kernel3d/src/lod.ts
packages/kernel3d/src/logDepth.ts
packages/kernel3d/src/overlays.ts
packages/kernel3d/src/pathMotion3.ts
packages/kernel3d/src/pbt.fixture.ts
packages/kernel3d/src/pickIndex.ts

<!-- done: 8 findings, files read: 11 -->
