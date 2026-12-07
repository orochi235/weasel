## Duplicate vertices break joins on closed lines
- where: packages/kernel3d/src/lines/pack.ts:91 (windowRun)
- scenario: Draw a closed square with its second corner listed twice consecutively. The zero-length edge produces no shaft, and the two visible edges at that corner each see their own endpoint as their immediate neighbor. They keep square ends and leave an outside gap where the other corners miter.
- evidence: read
- severity: medium
- size: function
- cause: whole closed runs bypass consecutive and wraparound deduplication
- confidence: sure

## Translucent arrowheads darken where they overlap the shaft
- where: packages/kernel3d/src/lines/pass.glsl.ts:99 (LINE_VS main)
- scenario: Draw a straight arrow at alpha 0.5. The shaft covers the first 10% of the head's length, including its center. The pass blends those pixels twice and tests depth without writing it, so the overlap contributes 0.75 opacity where the rest of the arrow contributes 0.5.
- evidence: read
- severity: medium
- size: design
- cause: overlapping geometry under straight-alpha compositing
- confidence: sure

## The arrowhead can exceed its configured share of the visible line
- where: packages/kernel3d/src/lines/pass.glsl.ts:92 (LINE_VS main)
- scenario: With an orthographic camera and the default head, use a 100-unit penultimate segment pointing along the view axis and a 4-unit last segment projecting to 4 CSS pixels. The line projects to 4 pixels, but the cap reads 104 pixels from the local tip density times total length. The 16-pixel head extends beyond the entire visible line despite the documented half-length cap.
- evidence: read
- severity: medium
- size: design
- cause: local tip scale extrapolated over the full run
- confidence: sure

## A last segment aligned to the view axis makes the shaft cut inconsistent
- where: packages/kernel3d/src/lines/pass.glsl.ts:74 (LINE_VS main)
- scenario: A 10-pixel horizontal shaft has a one-unit final segment pointing directly away from an orthographic camera. The final segment and head see zero projected length, while the preceding segment falls back to its own positive density. It narrows and cuts its shaft for an arrowhead that the final segment never draws.
- evidence: read
- severity: medium
- size: function
- cause: per-segment fallback for a run-wide layout
- confidence: sure

## The line pass inherits the host's blend equation
- where: packages/kernel3d/src/lines/pass.ts:133 (createLinePass draw)
- scenario: A host leaves FUNC_REVERSE_SUBTRACT active after its previous pass and then draws an opaque red line over black. The line pass sets source-over factors but leaves subtraction active, yielding black instead of red.
- evidence: read
- severity: medium
- size: function
- cause: incomplete blend state setup
- confidence: sure

## A shader compile failure leaks partially created resources
- where: packages/kernel3d/src/lines/pass.ts:56 (link)
- scenario: If a live WebGL context rejects the fragment shader, compile deletes that shader and throws. The previously compiled vertex shader and the program allocated before compilation are left without explicit deletion or a returned handle. A vertex compile failure likewise leaves the program.
- evidence: read
- severity: low
- size: function
- cause: partial initialization lacks cleanup
- confidence: sure

## A head can detach from its shaft at a bend near the tip
- where: packages/kernel3d/src/lines/pass.glsl.ts:96 (LINE_VS main)
- scenario: With a constant scale of one pixel per unit, draw from (0, 100) to (0, 0) to (1, 0) in screen pixels. The default head points right and its base lies at x = -15. The shaft is cut 14.4 units back along the run, leaving its end at y = 13.4, completely clear of the triangle. The arrowhead and shaft should form a continuous arrow.
- evidence: read
- severity: medium
- size: design
- cause: shaft cutoff follows arc length while the head extends along the last segment's axis
- confidence: sure

## A small segment can vanish after a long segment in the same run
- where: packages/kernel3d/src/lines/pack.ts:181 (packRun)
- scenario: On a large-world line with no head, follow a segment of length 16,777,216 with a one-unit segment close to the camera. Its packed positions can still be distinct and project many pixels apart. Its start and end lengths both round to 16,777,216 in float32, so LINE_VS rejects it as a zero-length span.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pass.glsl.ts
- size: design
- cause: segment length reconstructed from rounded cumulative lengths
- confidence: sure

## The lines README describes a different behind-eye clipping rule
- where: packages/kernel3d/src/lines/pass.glsl.ts:50 (LINE_VS main)
- scenario: Draw a segment from behind the eye to a point in front of the near plane. The README says the segment is dropped, but the shader clips it to the near plane and draws the surviving stretch. A caller following the README cannot use that rule to predict what will appear.
- evidence: read
- severity: low
- fix: packages/kernel3d/README.md
- size: line
- cause: README still describes endpoint rejection
- confidence: sure

## Screen bounds ignore the data override used by picking
- where: packages/kernel3d/src/pickIndex.ts:45 (screenBoxOf)
- scenario: Supply a bounds callback that reads a sphere radius from node data, then preview a larger radius through a scene data override. The pick index boxes the displayed sphere via worldBoxes(world, 'shown'), but screenBoxOf passes the stored radius to the same callback and returns a smaller rectangle.
- evidence: read
- severity: medium
- size: line
- cause: stored node combined with shown pose
- confidence: sure

## Replacing the scene on a world keeps its cached pick geometry from the old scene
- where: packages/kernel3d/src/pickIndex.ts:185 (worldPickIndex)
- scenario: Keep a World3d and its point-pick dep while replacing world.scene with another scene and keeping the same bounds callback. If the new scene has different node IDs, its nodes cannot be picked. The cached ReachSource still reads the old scene's roots and changes, while the hit callback looks up those old IDs in the new scene.
- evidence: read
- severity: low
- size: function
- cause: cache checks bounds identity but omits scene identity
- confidence: sure

## Orienting a node on a vertical path can leave it pointing sideways
- where: packages/kernel3d/src/pathMotion3.ts:61 (pathMotion3 facing)
- scenario: Move a node with identity rotation up a straight +y path with orient enabled and default up. Both the requested up and the fallback pose's local +y project to zero in the plane normal to the tangent. The function returns identity, leaving the node's local +x pointing sideways instead of along the path.
- evidence: read
- severity: medium
- size: function
- cause: parallel up vectors bypass tangent alignment
- confidence: sure

## Path motion loses prototype-backed pose descriptor methods
- where: packages/kernel3d/src/pathMotion3.ts:75 (pathMotion3)
- scenario: Pass a class instance implementing PoseDescriptor with prototype methods for getBounds, remapBounds and fromBounds. The object spread copies none of those methods, and calling the returned descriptor's getBounds throws. A forNode method that reads instance state also loses its receiver when invoked.
- evidence: read
- severity: low
- size: function
- cause: spreading only own properties and detaching method receiver
- confidence: sure

## Files read

packages/kernel3d/src/lines/pack.ts
packages/kernel3d/src/lines/pass.glsl.ts
packages/kernel3d/src/lines/pass.ts
packages/kernel3d/src/logDepth.ts
packages/kernel3d/src/overlays.ts
packages/kernel3d/src/pathMotion3.ts
packages/kernel3d/src/pbt.fixture.ts
packages/kernel3d/src/pickIndex.ts

<!-- done: 13 findings, files read: 8 -->
