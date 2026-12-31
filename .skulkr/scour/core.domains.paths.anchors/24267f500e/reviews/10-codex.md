## Optional overlay style values can erase required defaults
- where: packages/core/src/domains/paths/anchorMarkers.ts:58 (pathOverlayStyleOf)
- scenario: A canvas passes a style with `anchorSizePx: undefined` from an optional setting. The spread overwrites the 8 px default, and the marker builder receives undefined as the square size. The marker should use the default until the setting has a value. The same issue affects the handle radius, outline width and several colors.
- evidence: read
- severity: low
- size: function
- cause: optional properties spread over resolved defaults
- confidence: sure

## Stale representations receive edits in the wrong coordinate layout
- where: packages/core/src/domains/paths/editablePath.ts:146 (storeEditablePath)
- scenario: A preset's representation returns null from editPath when a node's saved form no longer describes its drawn path. Path edit then exposes the drawn anchors. Dragging one calls store with those drawn anchors despite its contract that edited is an edit of the representation's own edit path. A store implementation that reads its usual control-point indices can change the wrong geometry or throw. The stale form should be dropped and the drawn-path edit stored directly.
- evidence: read
- severity: medium
- size: function
- cause: save dispatch checks representation kind without checking whether the form is in use
- confidence: sure

## Path edits turn ignored vertex colors into active transparent paint
- where: packages/core/src/domains/paths/anchorData.ts:55 (anchorDataPatch)
- scenario: A caller passes an empty stroke vertexColors array to represent a plain stroke, which the renderer treats as having no per-anchor colors. Drag any anchor. The remap produces a full-length RGBA array of zeroes, which the renderer now uses, making the stroke transparent. The original plain paint should remain visible. A wrong-length array ignored by createPathLayer likewise becomes active after an edit.
- evidence: read
- severity: medium
- size: function
- cause: color remap pads absent or invalid color arrays with transparent black
- confidence: sure

## Overlay outlines leave the implicit start at the canvas origin
- where: packages/core/src/domains/paths/anchorMarkers.ts:69 (onScreen)
- scenario: Open the line from the geometry package's implicit-start test, with a leading L command, origin (5, 7), and endpoint (10, 0). At unit zoom and camera origin (0, 0), the anchor marker appears at (5, 7) but the overlay line runs from (0, 0) to (10, 0). Panning also produces the mismatch for an implicit start at world (0, 0). The outline should start at the same projected point as the marker and the painted path.
- evidence: read
- severity: medium
- size: function
- cause: screen projection transforms explicit coordinates and discards the implicit start
- confidence: sure

## Rect path promotion can change which drawn corner each anchor index names
- where: packages/core/src/domains/paths/editablePath.ts:66 (classifyPathStorage)
- scenario: Use a rect data path with width -40 and a positive-width pose at x=100 with width 40. The path painter fits the rect to the pose and starts its contour at x=100. Path edit first polygonizes the original signed rect, so it fits the polygon's AABB and puts anchor zero at x=140. The first edit then preserves vertex paint entries by that reversed corner order, moving them to different corners. Anchor indices should follow the fitted rect's order.
- evidence: read
- severity: medium
- size: function
- cause: data rect is polygonized before rect-specific pose fitting
- confidence: sure

## A deferred host opening writes the new path's selection into the old path
- where: packages/core/src/domains/paths/pathEditState.ts:192 (createPathEditState)
- scenario: Mount a canvas with defaultPathEdit opening B and seeding anchor 4, while its host still shows A and applies setEditingId through a deferred state update. The canvas calls setSelectedAnchors immediately after requesting B. The host receives anchor 4 while A is still open, so A can display it, and a host that resets selection on a target change discards it when B opens. The seed should belong only to B and survive the handoff.
- evidence: read
- severity: medium
- size: design
- cause: hosted anchor writes bypass pending-target ownership
- confidence: sure

## An unaccepted host request can hide canvas-owned path-edit state indefinitely
- where: packages/core/src/domains/paths/pathEditState.ts:129 (createPathEditState)
- scenario: A host that owns only the edit id declines a request to open B, then later opens C through its own mode UI. The stored id is C and path edit shows its outline, but the pending request for B is never settled. Clicking anchors or selecting an extension mark on C updates state attributed to B, and the getters keep hiding it. Opening C should allow selections and the marquee on C.
- evidence: read
- severity: medium
- size: design
- cause: pending target expires only when the host reports that exact target
- confidence: sure

## Inserting an anchor changes the width of a mixed pixel and world stroke
- where: packages/core/src/domains/paths/anchorData.ts:36 (carryWidths)
- scenario: At unit zoom, draw a straight segment with stroke width {px: 4}, the first anchor set to world width 12 and the second unset. The stroke is 8 px wide at the midpoint. Insert an anchor at the midpoint. The fallback passed to the blend is NaN, so the inserted entry is entirely unset and the stroke becomes 4 px wide there. Inserting a point without moving the curve should preserve the interpolated width, including when zoom changes.
- evidence: read
- severity: medium
- fix: packages/paint/src/vertexWidth.ts, packages/stroke/src/
- size: design
- cause: interpolated widths cannot represent a blend of pixel and world units
- confidence: sure

## Editing a stretched rounded path assigns paint from the wrong source anchors
- where: packages/core/src/domains/paths/anchorData.ts:55 (anchorDataPatch)
- scenario: Give a rounded polygon a different color at each stored anchor and a nonuniform pose transform. The renderer rounds in the pose box and carries per-anchor paint onto the rounded contour. Path edit gets an already expanded world path from pathInWorld. Drag an anchor. The tracked origins index that expanded path, but the remap treats those indices as positions in the original, shorter color array. Colors shift or become transparent even at untouched corners. Width entries have the same indexing problem.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/editablePath.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: corner expansion loses the mapping back to stored paint entries
- confidence: sure

## Files read

packages/core/src/domains/paths/anchorData.ts
packages/core/src/domains/paths/anchorMarkers.ts
packages/core/src/domains/paths/anchorSelectionOp.ts
packages/core/src/domains/paths/anchorUnder.ts
packages/core/src/domains/paths/editablePath.ts
packages/core/src/domains/paths/index.ts
packages/core/src/domains/paths/nodeFrame.ts
packages/core/src/domains/paths/originProjection.ts
packages/core/src/domains/paths/pathEditExtension.ts
packages/core/src/domains/paths/pathEditState.ts

<!-- done: 9 findings, files read: 10 -->
