## A depth-aligned edge breaks the join between its visible neighbors
- where: packages/kernel3d/src/lines/pass.glsl.ts:190 (joinVertex)
- scenario: Draw a headless polyline whose first edge runs right into the center of the viewport, whose second edge moves directly away from the camera on its center ray, and whose third edge runs up from that ray. The middle edge projects to length zero, so both joins are dropped and each visible edge falls back to its own square end. The outside quadrant of the right-angle turn is empty, whereas a projected right-angle turn should have a filled join.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/screen.ts, packages/kernel3d/src/lines/pass.ts
- size: design
- cause: projected zero-length edge masks both usable tangents
- confidence: sure

## A translucent span followed by an opaque span leaves host stencil settings overwritten
- where: packages/kernel3d/src/lines/pass.ts:184 (createLinePass.draw)
- scenario: With a stencil buffer bound, stencil testing disabled, and a host-configured stencil function, operation or write mask, draw a translucent line followed by an opaque line. The cover helper installs scratch settings for the translucent line, then only disables the test and clears its restoration flag for the opaque line. When the host later enables stencil testing, it gets the pass's settings instead of its own.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/cover.ts
- size: line
- cause: disabling the stencil test clears the pending restore
- confidence: sure

## The final screen offset can be negative and leak into a later headless draw
- where: packages/kernel3d/src/lines/screen.ts:55 (writeRunScreenLengths)
- scenario: Draw a headed polyline with two projected edges each measuring 10.1 px. The exact-length sum is 20.2, but adding the two lengths after rounding each to float32 gives approximately 20.20000076, leaving a negative final end offset despite the promised zero. Reuse the pass with a headless line in the same slots. The buffer is retained, and shaftVertex compares its zero cut distance against the stale negative offset and takes the head-cut branch. The headless line should ignore prior screen lengths entirely.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/lines/pass.glsl.ts
- size: function
- cause: mixed precision prefix sums and unguarded shader cut
- confidence: sure

## Packed layout documentation promises a segment count the buffer never contains
- where: packages/kernel3d/src/lines/pack.ts:160 (packLines)
- scenario: Read float 18 to obtain the documented segment vertex count when walking a headed segment with a join. The first float is a combination of start flags and later ones are zero. A caller following the layout cannot recover the count from that field.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale packed layout documentation
- confidence: sure

## Collapsed nodes disappear from picks with a valid LOD state that omits skipping
- where: packages/kernel3d/src/pickIndex.ts:172 (WorldIndex.asDrawn)
- scenario: Supply a World3d LOD state that delegates the required methods to createLodState but omits the optional skipping iterator. Draw a group at the box rung. Its children fail drawnAs and the group fails the skips guard on itself, but the iterator fallback adds no folded box, so a ray through the rendered box misses it. The required skips and rungOf methods already describe the collapsed group.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: required pick behavior depends on optional enumeration
- confidence: sure

## The same viewport can project a node differently for its screen box and rectangle pick
- where: packages/kernel3d/src/pickIndex.ts:249 (WorldIndex.inScreenRect)
- scenario: Give the world Z-up, pass its raw viewport without an up override to screenBoxOf, then use that viewport and a tight rectangle inside the result with inScreenRect. The former injects world up while the latter uses the viewport's default up. For an off-center node and a camera with nonzero yaw, the node can project outside the rectangle used to pick it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inconsistent viewport normalization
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

<!-- done: 6 findings, files read: 11 -->
