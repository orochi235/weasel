## Path nodes can claim a custom layer while placing the mark on default
- where: packages/core/src/domains/paths/pathNode.ts:49 (pathNode)
- scenario: A scene has only a `'drawing'` layer. A caller uses `pathNode<{}, 'drawing'>('p', 'M0 0 L20 20')`. The result type promises a mark on `'drawing'`, but the returned layer is `'default'`. An omitted layer should only be accepted where the declared layer type includes the default.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: optional custom-layer placement and unchecked default cast
- confidence: sure

## Path snapping uses stored visibility when an override changes what draws
- where: packages/core/src/domains/paths/pathSnap/sceneIndex.ts:53 (createSceneSnapIndexer)
- scenario: Hide a group temporarily with `scene.overrides.set(groupId, { hidden: true })`, then drag near an anchor on a child. The drawn walk hides the subtree, but the snap index still offers the anchor because its gates read stored flags. Conversely, a stored-hidden group with a `hidden: false` override, as in the proposed-boxes fixture, draws children the index omits.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: gates bypass the shown-node lookup
- confidence: sure

## Path targets on different parallax planes snap at the wrong screen position
- where: packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:42 (pathSnapSource)
- scenario: Pan the camera 100 units at 1×, draw a normal-plane path near the visible endpoint of a path on a `pan: 0` layer, and enable anchor snapping. The pointer is measured in camera world and the endpoint is indexed in the stationary layer's world. The visible endpoint is missed and the snap is offered at a position 100 units away. The reciprocal case also fails because the query's gesture plane is ignored.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathSnap/sceneIndex.ts, packages/core/src/domains/snap/session2d.ts
- size: design
- cause: one index mixes target coordinates from different planes
- confidence: sure

## Derived marks snap to their stored geometry or offer no targets
- where: packages/core/src/domains/paths/pathSnap/sceneIndex.ts:61 (createSceneSnapIndexer)
- scenario: Apply a live path effect that paints a curve computed from a source mark. The renderer supplies the computed path to the derived painter, whose silhouette reads that path from its context. The snap index passes only the pose and painter registry. It omits the result when the painter returns null and can index a polygon pose directly even when the painter draws a different computed path.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathSnap/snapGeometry.ts, packages/core/src/domains/paths/strokeOutline.ts
- size: design
- cause: derived geometry is missing from the snap outline lookup
- confidence: sure

## Boolean results offer no snap targets
- where: packages/core/src/domains/paths/pathSnap/sceneIndex.ts:60 (createSceneSnapIndexer)
- scenario: Union two overlapping rectangles as a Boolean group, then draw a line toward a visible corner of the union. The group's consumed children are correctly gated out, but the group itself is skipped by the mark-only filter even though it paints the result.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathSnap/snapGeometry.ts
- size: design
- cause: leaf-only indexing omits self-painting groups
- confidence: sure

## Function stroke color overrides skip colors supplied by getStroke
- where: packages/core/src/domains/paths/pathLayer.ts:133 (createPathLayer)
- scenario: Supply a painted stroke with a valid `vertexColors` ramp in `getStroke` and register a function override that fades its alpha. The base ramp would paint from the stroke descriptor, but the registry receives undefined because there is no separate `getStrokeVertexColors` callback. The override is skipped and the stroke stays opaque.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: override lookup reads only one source of base stroke colors
- confidence: sure

## A constraint selection discarded by undo can return on redo
- where: packages/core/src/domains/paths/selectedMark.ts:26 (heldMark)
- scenario: Add a constraint and select its mark, then undo the addition while staying in path edit. The mark reads as unselected, as promised. Redo the addition without clicking the mark. The old selection comes back and Delete acts on the constraint, because the identity check only masked the saved mark when the constraint was absent.
- evidence: read
- severity: low
- fix: packages/core/src/domains/paths/pathEditState.ts, packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/domains/paths/usePathEdit.ts
- size: design
- cause: invalid mark identity is masked without clearing selection
- confidence: sure

## Anchor fields miss changes announced by an external path-edit host
- where: packages/core/src/domains/paths/useAnchorFields.ts:51 (useAnchorFields)
- scenario: A canvas uses a `pathEdit` host with its own anchors and a `subscribe` method. The host changes the selected anchor from one at X=20 to one at X=80 and announces the change. The canvas repaints its markers, but the mounted fields panel can keep showing X=20 until another dependency event. The panel subscribes only to the dep registry, and the canvas forwards its own path-edit state and modes to that registry while routing the host notification to redraw.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneStandardActions.ts, packages/core/src/canvas/deps/changes.ts
- size: function
- cause: host notifications reach the renderer but bypass the panel subscription
- confidence: sure

## A rectangular drawn pose is discarded when an extension reads drawnPath
- where: packages/core/src/domains/paths/pathEditingOverlayLayer.ts:112 (createPathEditingOverlayLayer)
- scenario: A consumer supplies a polygon edit pose and a `RectPath` from the documented `getDrawnPose` hook, whose return type is `Path | null`. An extension drawing marks along `drawnPath` reads the editable polygon instead of the rectangle the node paints. The rectangle can be converted to a polygon for the marks context.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: drawn-path fallback treats a valid rectangle as an absent pose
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
<!-- done: 9 findings, files read: 14 -->
