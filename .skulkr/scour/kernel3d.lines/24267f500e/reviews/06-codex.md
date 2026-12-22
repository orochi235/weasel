## A retracing arrow can point sideways from its final leg
- where: packages/kernel3d/src/lines/pass.glsl.ts:114 (headVertex)
- scenario: At constant depth, draw a long vertical leg up to a corner and then retrace exactly 8 screen pixels downward to the tip. With the default 16-pixel head, the sampled base and tip coincide in screen space. The shader picks screen +x and paints a right-facing triangle on a vertical line. The degenerate chord needs an aim from the run, such as its final nonzero screen direction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: world-independent fallback for a coincident projected base and tip
- confidence: sure

## A translucent span followed by an opaque span leaves stencil state changed
- where: packages/kernel3d/src/lines/pass.ts:184 (createLinePass, draw)
- scenario: A host configures its stencil function, operations and write mask, disables stencil testing temporarily, then draws a translucent line followed by an opaque line into a stencil framebuffer. The helper disables testing for the opaque line and clears its restoration flag, so the draw returns with the line pass's stencil function, operations and mask. When the host re-enables testing, its next draw uses those settings.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/cover.ts
- size: line
- cause: disabling the stencil test is treated as restoring its parameters
- confidence: sure

## The last measured segment can end at a nonzero distance from its own tip
- where: packages/kernel3d/src/lines/screen.ts:54 (writeRunScreenLengths)
- scenario: Draw a headed run with an ordinary fractional screen length such as 10.1 pixels. The total sums the double-precision lengths, while the forward walk subtracts lengths read back after Float32 rounding. Its last end is therefore nonzero, contrary to the exact-zero contract, and shader cut comparisons use the resulting shifted offsets.
- evidence: read
- severity: low
- fix:
- size: function
- cause: totals and segment offsets sum different rounded lengths
- confidence: sure

## The browser drawing fixture silently uses standard depth for log cameras
- where: packages/kernel3d/src/lines/testing/drawLines.ts:52 (drawLines)
- scenario: Pass a camera made with depth set to log and set the fixture's depth clear to the log depth of an occluder between the arrow's ends. The fixture compares standard-depth line fragments against that log value, which can hide the whole arrow even where it is in front. Its depthOf helper also returns standard depth for the same camera, so a test using both helpers can pass without exercising the log shader.
- evidence: read
- severity: low
- fix:
- size: function
- cause: camera depth mode dropped by both fixture helpers
- confidence: sure

## The browser drawing fixture defeats the camera's relative-origin precision
- where: packages/kernel3d/src/lines/testing/drawLines.ts:52 (drawLines)
- scenario: Reuse the perspective fixture for a line a few centimeters across near an Earth-radius camera target. The fixture projects the original points in double precision through screen(), while drawLines() packs the absolute world points as Float32 and also uploads an absolute-world matrix. A line that should match the fixture's projected pixel locations can shift or collapse.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixture uses absolute-world packing and projection for GPU drawing
- confidence: sure

## Children of a custom none rung can still be picked
- where: packages/kernel3d/src/pickIndex.ts:176 (WorldIndex.asDrawn)
- scenario: Give a container a painter ladder with a coarse rung { id: 'none', fromPx: 0 } and a finer full rung. At the coarse rung drawnNodes3d drops the whole subtree, even when the rung omits children. The recorded pick has skip false, so drawnAsIn admits descendants whose own rung defaults to full. A ray or marquee over such a child can select it while the whole subtree is absent.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/lod/lodWalk.ts
- size: line
- cause: implicit subtree pruning for none is missing from the recorded skip flag
- confidence: sure

## A folded group can become unpickable with a conforming custom LOD state
- where: packages/kernel3d/src/pickIndex.ts:172 (WorldIndex.asDrawn)
- scenario: Supply a LodState adapter that delegates the required methods to createLodState but omits optional skipping(). Draw a group at its box rung. The index excludes the group from its own-box path and excludes the children as folded, but never enumerates the group's replacement box, so ray and marquee picks miss it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/lod/lodState.ts
- size: design
- cause: folded-box picking depends on an optional enumeration
- confidence: sure

## Broad-phase padding leaks into rendered and picked LOD boxes
- where: packages/kernel3d/src/pickIndex.ts:163 (WorldIndex.reachOf)
- scenario: In a georeferenced scene near x = 6,400,000, a centimeter-wide node's index box grows about 6.4 mm on every face. drawnNodes3d measures the enlarged box for its rung and gives it to the renderer for a box rung, so a 1 cm object can be measured and shown at more than twice its actual width. Folded ray and marquee picks also use the padded bounds as exact geometry.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: exact subtree geometry is read back from the padded candidate index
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
