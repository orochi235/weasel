## Repeated points in a closed polyline break its joins
- where: packages/kernel3d/src/lines/pack.ts:91 (windowRun)
- scenario: Draw a closed rectangle with its second corner listed twice consecutively. The zero-length segment supplies coincident neighbors on both sides of that corner, so the two visible edges use separate square ends and leave a notch where they should miter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole closed runs bypass duplicate-point removal
- confidence: sure

## Perspective projection can leave a gap between an arrow's shaft and head
- where: packages/kernel3d/src/lines/pass.glsl.ts:96 (main)
- scenario: Draw a two-point arrow receding from the camera, with endpoints projecting 100 CSS pixels apart and clip w increasing from 1 to 4. The default 16 px head starts at pixel 84. The shaft stops at world fraction 0.856, which projects to about pixel 60, so a visible gap opens where the shaft should meet the head.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: screen distance converted to world distance using average projected scale
- confidence: sure

## The line pass inherits the host's blend equation
- where: packages/kernel3d/src/lines/pass.ts:134 (createLinePass.draw)
- scenario: A host leaves FUNC_REVERSE_SUBTRACT enabled after another pass. The line pass sets source-over factors but keeps subtraction, so a red line over transparent black disappears instead of compositing as straight alpha.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blend factors set without setting the blend equation
- confidence: sure

## A duplicated seam point makes an untrimmed loop open
- where: packages/kernel3d/src/lines/pack.ts:90 (windowRun)
- scenario: Pass a closed rectangle whose point list repeats its first point at the end. The full-length trim ends at the last positive-length edge because curveSpan skips the zero-length closing edge. The full-coverage check fails and the output loses its closed join at the seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment indices used as a proxy for full length coverage
- confidence: sure

## Skipping singleton runs changes which subpath a trim addresses
- where: packages/kernel3d/src/lines/pack.ts:69 (visibleRuns)
- scenario: Supply three runs in order, a singleton, segment A and segment B, then trim from {subpath: 1} to {subpath: 2}. The line draws B, although those indices in the authored runs name the start and end of A.
- evidence: read
- severity: low
- fix:
- size: function
- cause: run indices renumbered before trim resolution
- confidence: sure

## An end-on final segment can remove both the head and part of the shaft
- where: packages/kernel3d/src/lines/pass.glsl.ts:78 (main)
- scenario: With the default head, let a first segment project to 10 px over 10 local units and continue for 2 units directly along the viewing ray. The first segment computes a 6 px head and cuts the shaft at local length 6.6. The final segment computes a zero screen density and culls the head, leaving the visible shaft cut 3.4 px early.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-segment density fallback disagrees about head layout
- confidence: sure

## Arrowhead bases depth-test at the tip's depth
- where: packages/kernel3d/src/lines/pass.glsl.ts:103 (main)
- scenario: Draw a receding arrow whose tip is behind an opaque plane but whose centerline at the head base is in front of it. Every head fragment tests at the hidden tip's depth, so the whole head disappears while the shaft remains visible up toward the base. The visible part of the head should test at the depth of that part of the arrow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tip clip z and w copied to every head vertex
- confidence: sure

## Translucent arrowheads have a darker or more opaque seam
- where: packages/kernel3d/src/lines/pass.glsl.ts:96 (main)
- scenario: Draw a straight arrow at constant depth with alpha 0.5 over a transparent framebuffer. The shaft and head both paint the deliberate overlap using source-over, producing alpha 0.75 in its center while neighboring pixels have alpha 0.5.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pass.ts
- size: design
- cause: overlapping triangles composite the same translucent stroke twice
- confidence: sure

## Shader compilation failure leaks resources from the line pass
- where: packages/kernel3d/src/lines/pass.ts:59 (link)
- scenario: A driver fails to compile the fragment shader while the context remains live. The failure deletes the fragment shader and throws, but leaves the program and already compiled vertex shader allocated. The caller receives no pass to dispose and retries can accumulate resources.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resource cleanup only runs after both compiles succeed
- confidence: sure

## Pencil inserts appear as bounding boxes in gesture chrome
- where: packages/kernel3d/src/overlays.ts:28 (collectOverlayBoxes)
- scenario: An insert action publishes a pencil preview with samples tracing an L. resolveOverlays preserves it as an insertPreview with pencil geometry. The collector renders its bounding rectangle even though the documented behavior excludes pencil paths from this box-only renderer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: filtering by overlay kind alone admits path-based insert previews
- confidence: sure

## A vertical path can leave a node pointing across the path
- where: packages/kernel3d/src/pathMotion3.ts:61 (pathMotion3.facing)
- scenario: Move an identity-rotated node along a vertical +y path with orient true and the default up. Both attempted up vectors are +y and project to zero, so the code returns identity and the node's local +x remains horizontal instead of tracking the tangent. This also skips any rotation offset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both up candidates can be parallel to the tangent
- confidence: sure

## Screen bounds disagree with picking under a data override
- where: packages/kernel3d/src/pickIndex.ts:45 (screenBoxOf)
- scenario: Give a mark a bounds function that reads a dimension from node.data, then widen the displayed dimension with a data override. The pick index boxes the widened mark through worldBoxes in shown mode. screenBoxOf still passes stored data to the bounds function and returns the old, smaller rectangle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shown pose combined with stored node data
- confidence: sure

## Replacing a world's scene leaves its pick tree on the old scene
- where: packages/kernel3d/src/pickIndex.ts:185 (worldPickIndex)
- scenario: Get a pick index, assign a new scene with different nodes to the same World3d object, and pick again with the same bounds function. The cached tree still enumerates and boxes the old scene while exact hit checks look up IDs in the new one, so the new nodes cannot be picked.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cache invalidation omits scene identity
- confidence: sure

## Short segments disappear late in long polylines
- where: packages/kernel3d/src/lines/pack.ts:181 (packRun)
- scenario: Pack a headless route that travels 20 million meters before a final one-meter edge, with the packing origin near that edge. Its two positions can still be represented distinctly, but the float32 cumulative distances 20,000,000 and 20,000,001 round to the same value. The shader rejects the edge for having a zero span.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pass.glsl.ts
- size: design
- cause: adjacent cumulative lengths share one float32 precision scale
- confidence: sure

## An arrowhead can detach from a shaft at a sharp bend
- where: packages/kernel3d/src/lines/pass.glsl.ts:96 (main)
- scenario: At constant depth, draw a 100 px horizontal shaft with a final 4 px segment turning 90 degrees upward. The default head extends 16 px straight back from the tip, while the shaft is cut 14.4 px back along the bent path. On the horizontal leg the shaft ends 10.4 px before the turn, beyond the head's 7 px maximum half-width, so the head floats apart from the shaft.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shaft cut follows the bent path while the head extends along the last segment
- confidence: sure

## A nearly end-on last segment can shrink the head on a long visible line
- where: packages/kernel3d/src/lines/pass.glsl.ts:93 (main)
- scenario: The first segment of a two-segment arrow projects to 100 px and the last to 1 px, with both segments 10 local units long. The default head should retain its requested 16 px given the 101 px projected length. The shader estimates the entire line at the last segment's density, caps the head to 1 px and narrows the whole shaft.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: tip density substitutes for total projected length in the cap
- confidence: sure

## Path motion drops the receiver of node-specific pose descriptors
- where: packages/kernel3d/src/pathMotion3.ts:81 (pathMotion3)
- scenario: A descriptor implements forNode(node) as a method that looks up a shape-specific descriptor and falls back to this. Specialization through pathMotion3 calls the detached method with undefined as its receiver, so passing a node without a specific descriptor throws while wrapping the fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: destructured method invoked without its receiver
- confidence: sure

## A large log-depth knee collapses the depth normalization
- where: packages/kernel3d/src/logDepth.ts:23 (logDepthAt)
- scenario: Configure far 1000 and knee 1e20 to approximate linear depth inside the visible range. In double precision far + knee rounds back to knee, so the CPU helper produces NaN at the eye and far plane, and the uniform helper produces an infinite normalization factor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: adding a small far distance directly to the knee loses the normalization range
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

<!-- done: 18 findings, files read: 8 -->
