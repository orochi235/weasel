## A path node can advertise a layer that it never gets
- where: packages/core/src/domains/paths/pathNode.ts:49 (pathNode)
- scenario: In a scene typed with just the layer 'art', call pathNode<MyData, 'art'>(id, d, data) and add the resulting spec. The call typechecks and the spec advertises layer 'art', but it actually carries 'default'. Omitting the layer should require that 'default' be part of the layer type.
- evidence: read
- severity: medium
- size: design
- cause: unchecked cast of the default layer
- confidence: sure

## Shape edits and path snapping use different parallax coordinates
- where: packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:42 (pathSnapSource.collect)
- scenario: With a camera panned away from the origin, draw on a parallax plane and bring the pointer to a visible anchor on an ordinary layer. The probe arrives in the gesture's plane but the indexed ordinary-layer anchor is in camera world, so the anchor is missed or snapped at an offset. The reverse case, targeting a parallax path from an ordinary layer, also uses the path's coordinates before its layer's parallax projection.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathSnap/sceneIndex.ts, packages/core/src/domains/snap/types.ts, packages/core/src/domains/snap/session2d.ts
- size: design
- cause: the query and all indexed shapes are assumed to share one plane
- confidence: sure

## The own-geometry probe can start away from the nearest outline point
- where: packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:85 (ownGeometryAt)
- scenario: On the diagonal segment through (0, 0) and (2.5, 2.5), press at (3, 2) with the default reach. The existing cross-scene test gets the endpoint (0, 0), although (2.5, 2.5) is closer. The default move geometry probe consequently starts at the endpoint instead of the nearest outline point promised by its API.
- evidence: read
- severity: medium
- size: function
- cause: using a snap target query whose nearest-outline mode is a fallback
- confidence: sure

## A live Boolean result offers no path snap targets
- where: packages/core/src/domains/paths/pathSnap/sceneIndex.ts:61 (createSceneSnapIndexer)
- scenario: Union two overlapping rectangles with the live Boolean action and bring a pen point to a corner of the resulting contour. The children fail the draw gate, and the result reaches the derived painter's silhouette with no derived path in its context, so the whole visible contour is absent from the snap index.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathSnap/snapGeometry.ts
- size: function
- cause: silhouette lookup drops scene-derived geometry
- confidence: sure

## Path snapping offers anchors hidden by a container clip
- where: packages/core/src/domains/paths/pathSnap/sceneIndex.ts:60 (createSceneSnapIndexer)
- scenario: Put a path inside a clipped container with one endpoint beyond the clip. A pen point near that invisible endpoint snaps to it because the index tests draw flags and indexes the entire outline. The endpoint outside the clip should offer no target.
- evidence: read
- severity: medium
- size: design
- cause: indexing unclipped node geometry
- confidence: sure

## Repeated content has no path snap targets at the copies
- where: packages/core/src/domains/paths/pathSnap/sceneIndex.ts:61 (createSceneSnapIndexer)
- scenario: A container's copiesFromPose returns a translation 100 units to the right. Press near the copied child's visible endpoint, well outside reach of the original. The index only has the original child's outline and cannot snap to the copy.
- evidence: read
- severity: medium
- size: design
- cause: indexing nodes once without their drawn instances
- confidence: sure

## Anchor fields miss changes to a host-owned anchor selection
- where: packages/core/src/domains/paths/useAnchorFields.ts:51 (useAnchorFields)
- scenario: Give SceneCanvas a pathEdit host implementing selectedAnchors, setSelectedAnchors and subscribe, and keep the anchor fields panel mounted. Change the selected anchor on the same open path through the host. The host's announcement repaints the canvas, but the panel listens only to dep-registry notices. The path-edit state delegates the write to the host without emitting a state notice, so the panel can keep showing the old anchor's numbers until another change notifies the registry.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneStandardActions.ts
- size: function
- cause: the host's external store is missing from the dependency notifications
- confidence: sure

## The overlay and Delete can disagree about a selected extension mark
- where: packages/core/src/domains/paths/usePathEdit.ts:109 (usePathEditOverlayLayer)
- scenario: Select a constraint mark and install a scene data override that changes the constraint at that index. The overlay tests the mark against the committed data and still highlights it, while the editAnchors dep tests against shownNodeOf and rejects it as a changed mark. The selected-mark indicator should use the same identity check as Delete.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneCanvasLayers.ts
- size: function
- cause: the overlay validates marks against a different node read
- confidence: sure

## Outlining the painted parts of a marker-only stroke invents a ribbon
- where: packages/core/src/domains/paths/strokeRegion.ts:70 (strokePartsOfLocal)
- scenario: Call strokePartsOfLocal with a line, width 2, no stroke paint, and an end marker with its own solid fill. The renderer paints only the head, but the function also returns a ribbon in the line's paint. The split should contain only the head's painted parts.
- evidence: read
- severity: low
- size: function
- cause: unconditionally building the line region for an absent paint
- confidence: sure

## An explicit node ID can collide with an anonymous node's animation key
- where: packages/core/src/domains/paths/pathLayer.ts:85 (tokenId)
- scenario: A path layer enumerates an object with id '1' at index 0 and a token without an id at index 1. Both paths have the same anchor count. A color or trim override for the object with id '1' also applies to the anonymous path because they resolve under the same key.
- evidence: read
- severity: low
- size: design
- cause: positional fallback keys share the explicit ID namespace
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

<!-- done: 10 findings, files read: 14 -->
