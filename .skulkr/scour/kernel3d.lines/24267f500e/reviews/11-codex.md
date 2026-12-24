## A line that leaves the far plane and returns can lose visible shaft sections
- where: packages/kernel3d/src/lines/screen.ts:37 (writeRunScreenLengths)
- scenario: An arrow ends just inside the far plane after its preceding point passes beyond it. The screen walk counts the beyond-far portion as part of the visible tip piece and can put the head base beyond the far plane. The GPU then clips the head and the shaft has already been cut as if the whole arrowhead were drawable. The tip layout should stop at the first far-plane crossing.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/lines/pass.glsl.ts
- size: function
- cause: tip-piece clipping handles only the near plane
- confidence: sure

## A bent arrow's shaft can protrude outside its head
- where: packages/kernel3d/src/lines/screen.ts:61 (writeRunScreenLengths)
- scenario: A 10 px shaft with the default head projects through (16, 30), (16, 0), (0, 0) in tip-relative pixels. The head base is (16, 12) and the cutoff is about (16, 8.25), inside the triangle. The cutoff corner at (21, 8.25) sticks out past the base edge. The containment check needs the shaft's cross section to keep the square end tucked under the head.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/lines/pass.glsl.ts
- size: function
- cause: containment tests only the shaft center
- confidence: sure

## A segment aligned with the view ray breaks the join between its visible neighbors
- where: packages/kernel3d/src/lines/pass.glsl.ts:148 (shaftVertex)
- scenario: Look along a headless polyline's middle segment so its two ends project to the same screen point, with the preceding leg entering horizontally and the following leg leaving vertically. Neither visible leg gets a miter because its immediate neighbor has zero projected length. The bevel also drops both joints because one leg has zero projected length. The outside corner is missing even though the screen path turns by 90 degrees.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/lines/screen.ts
- size: design
- cause: join adjacency uses segments that collapse in projection
- confidence: sure

## A consuming node's skip rung picks against child geometry the renderer did not use as a stand-in
- where: packages/kernel3d/src/pickIndex.ts:195 (WorldIndex.asDrawn)
- scenario: A consuming node has a small custom world box and a child with a separate box farther away. A custom painter ladder chooses a rung with children set to skip. For this node, partsAtRung preserves self-only drawing because the node already consumes its children. The pick index treats the skip bit alone as a stand-in and uses the union of both boxes, so a ray that misses the node and enters only the remote child box still hits the node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: skip bit used in place of the shared stand-in decision
- confidence: sure

## Insert preview boxes omit the copies published by the gesture
- where: packages/kernel3d/src/overlays.ts:31 (collectOverlayBoxes)
- scenario: An insert preview publishes its rectangular bounds and a copy translated 100 pixels to the right, as the insert action does for a repeating container. Core's preview painter draws the original and its copy. The 3D rectangle collector emits only the original, leaving the consumer renderer without gesture chrome at the copied position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resolved preview copies ignored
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

<!-- done: 5 findings, files read: 11 -->
