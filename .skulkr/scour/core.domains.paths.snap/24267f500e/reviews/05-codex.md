## Path snapping omits live path-effect results
- where: packages/core/src/domains/paths/pathSnap/sceneIndex.ts:61 (createSceneSnapIndexer)
- scenario: Apply a live path effect such as Offset Path, then move a drawing pointer near a corner of the result. The index asks for the effect mark's silhouette without its derived geometry, so the visible result supplies no corner target. Painting and point picking supply the derived path and see the result.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathSnap/snapGeometry.ts
- size: function
- cause: silhouette queried without derived geometry
- confidence: sure

## Function color overrides skip vertex colors supplied through getStroke
- where: packages/core/src/domains/paths/pathLayer.ts:133 (createPathLayer)
- scenario: Return a stroke containing per-anchor vertexColors from getStroke and register cycleVertexColors on its stroke channel. Without a separate getStrokeVertexColors callback, the registry receives undefined and skips the cycle, so the stroke keeps its static colors. The scene painter passes the stroke's own array as the base for the same override.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stroke's own vertex colors omitted from override base
- confidence: sure

## Path targets on other parallax layers snap at the wrong screen position
- where: packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:42 (pathSnapSource)
- scenario: Pan a canvas with an offset parallax layer, then draw on that layer toward an anchor on the base layer. The probe is in the drawing layer's plane and the indexed anchor is in the base layer's plane. The anchor misses at its visible location and can snap at the displaced position where the two sets of coordinates happen to agree.
- evidence: read
- severity: low
- fix: packages/core/src/domains/paths/pathSnap/sceneIndex.ts, packages/core/src/domains/snap/types.ts, packages/core/src/domains/snap/session2d.ts
- size: design
- cause: snap query compares points from different layer planes
- confidence: sure

## Path snapping offers anchors clipped out by a parent
- where: packages/core/src/domains/paths/pathSnap/sceneIndex.ts:60 (createSceneSnapIndexer)
- scenario: Place a rectangle partly outside a scrolling container's clip and draw near one of the clipped-out corners. The child passes the node gate and the index offers its full silhouette. The corner can pull the pointer and show a snap mark outside the container even though the child is invisible there.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathSnap/pathSnapSource.ts
- size: design
- cause: snap index ignores ancestor clips
- confidence: sure

## A fixed color override can erase a valid base palette after an anchor edit
- where: packages/core/src/domains/paths/pathLayer.ts:141 (createPathLayer)
- scenario: Animate the fill of a four-anchor path with a fixed 16-value override, then insert an anchor and update the base palette to 20 values while the override is still in the registry. The old override wins resolution but fails validation. The draw falls back to flat paint, or disappears if the vertex colors were its only fill. The valid 20-value base is still available and the scene painter retains its base in the same case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invalid resolved colors discarded without retrying the base palette
- confidence: sure

## pathNode can declare a custom layer while emitting default
- where: packages/core/src/domains/paths/pathNode.ts:51 (pathNode)
- scenario: Call pathNode<{}, 'ink'>('line', 'M0 0 L20 20') and add it to a scene typed for the ink layer only. The optional placement lets the call typecheck and its result claims layer 'ink', but the returned spec names 'default', outside that scene's layer set. The custom-layer overload should require the actual layer when default is outside the declared layer type.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unchecked default layer cast
- confidence: sure

## Zoom can turn a satisfied path constraint into a visible conflict
- where: packages/core/src/domains/paths/usePathEdit.ts:93 (usePathEditOverlayLayer)
- scenario: Edit a 100-unit segment with a length constraint of 100 on a parallax layer with zoom tracking set to zero. At camera zoom 2 the overlay maps the edit path into camera world, where that segment measures 50 units. The constraint extension checks the mapped path against the stored 100-unit length and paints a conflict, while path editing checks the same unchanged segment in its own plane and finds the constraint satisfied.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathEditingOverlayLayer.ts, packages/path-tools/src/constraints/constraintsExtension.ts
- size: design
- cause: overlay passes projected geometry to a constraint check
- confidence: sure

## Files read

packages/core/src/domains/paths/pathEditingOverlayLayer.ts
packages/core/src/domains/paths/pathLayer.ts
packages/core/src/domains/paths/pathNode.ts
packages/core/src/domains/paths/pathRepresentation.ts
packages/core/src/domains/paths/pathSnap/glyphs.ts
packages/core/src/domains/paths/pathSnap/pathSnapSource.ts
packages/core/src/domains/paths/pathSnap/sceneIndex.ts
packages/core/src/domains/paths/pathSnap/snapGeometry.ts
packages/core/src/domains/paths/selectedMark.ts
packages/core/src/domains/paths/shapeGenerator.ts
packages/core/src/domains/paths/strokeOutline.ts
packages/core/src/domains/paths/strokeRegion.ts
packages/core/src/domains/paths/useAnchorFields.ts
packages/core/src/domains/paths/usePathEdit.ts

<!-- done: 7 findings, files read: 14 -->
