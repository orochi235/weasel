## An explicitly undefined overlay option erases its default
- where: packages/core/src/domains/paths/anchorMarkers.ts:58 (pathOverlayStyleOf)
- scenario: Pass an options object with anchorSizePx set to the result of an optional preference lookup. With no preference, the spread replaces 8 with undefined, which is then passed as the square marker's size. The omitted preference should use the same 8 px marker as an omitted property.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw optional values spread over resolved defaults
- confidence: sure

## The host's next path can stay masked by an already applied open request
- where: packages/core/src/domains/paths/pathEditState.ts:169 (createPathEditState)
- scenario: Open A through setEditingId on a host that sets its id immediately. Before any state call settles the request, the host opens B through its own mode machine. getEditingId returns B, but setSelectedAnchors and setMarquee still write against A, and their getters hide those writes on B. The completed request should stop governing subsequent writes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synchronous host acknowledgement is only sampled on a later settle
- confidence: sure

## Editing a path converts missing stroke vertex colors to transparent black
- where: packages/core/src/domains/paths/anchorData.ts:63 (anchorDataPatch)
- scenario: Give a three-anchor path an opaque blue stroke and one explicit RGBA entry for its first anchor. Stroke.vertexColors documents plain-stroke fallback past the end of the array. Drag the third anchor. remapAnchorValues materializes four zero channels for both unset anchors and the edited stroke takes those channels as transparent black.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorValues.ts
- size: function
- cause: generic zero-fill remap replaces the paint fallback
- confidence: sure

## Inserting a point into a mixed-width pixel stroke changes the taper
- where: packages/core/src/domains/paths/anchorData.ts:36 (carryWidths)
- scenario: Draw a straight two-anchor segment at unit zoom with width { px: 4 } and vertexWidths [12, NaN], then insert an anchor halfway along it. The original midpoint width is 8 world units. vertexWidthFallbackOf supplies NaN, and blending 12 with that fallback writes an unset width, so the new midpoint draws at 4 world units. The inserted point needs to preserve the interpolated contribution of the pixel width, including when zoom changes.
- evidence: read
- severity: low
- fix: packages/paint/src/vertexWidth.ts
- size: design
- cause: a blended world and pixel width cannot be represented by an unset entry
- confidence: sure

## Live path lookup loses the node fields used to select its painter
- where: packages/core/src/domains/paths/editablePath.ts:168 (previewedShape)
- scenario: Register a scene painter that matches marks by layer, then ask liveEditablePath for a pathless rect mark on that layer. resolveEditablePathOf on the full node rejects it because its painter owns the geometry. The live read rebuilds the node without layer even with no previews, so it resolves the rect fallback and returns editable box corners. The same disagreement can occur with the built-in derived painter, whose match reads dependsOn and derivePath.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reduced preview shape passed into full-node painter predicates
- confidence: sure

## The overlay outline leaves an implicit start at the screen origin
- where: packages/core/src/domains/paths/anchorMarkers.ts:67 (onScreen)
- scenario: Open a polygon beginning with a line command and no move command, as exercised in geom's transform tests. With the view panned by 20 world units in x at unit scale, the start marker is at screen x=-20. onScreen maps only the explicit endpoint and removes the path origin, so the outline starts at screen x=0. The outline should start at the projected implicit pen position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: manual path projection ignores the implicit pen origin
- confidence: sure

## A deferred host exposes the requested path's anchor indices on the previous path
- where: packages/core/src/domains/paths/pathEditState.ts:181 (createPathEditState)
- scenario: Use a PathEditHost with a deferred setEditingId and a synchronous selectedAnchors store. Ask to switch from A to B, then seed B with anchor 2 before the host applies the switch, as createPathEditState supports. getEditingId still returns A, but its anchor getter immediately reads B's index 2 from the host. Writes made during the switch should only appear once B is open.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: host anchor reads and writes bypass the pending target boundary
- confidence: sure

## A finishing extension can reorder path points without any way to carry their origins
- where: packages/core/src/domains/paths/pathEditExtension.ts:170 (FinishedPathEdit)
- scenario: Install a finishEdit extension that canonicalizes a closed contour by moving its first anchor to the end. Drag an anchor on a contour with distinct vertex colors. The extension can return its reordered path, but the result type cannot return a matching origin map. pathEditCommits passes the original map to subsequent extensions, and editAnchors remaps the colors against the finished path with that same map, shifting which anchors own the colors.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/pathEditCommits.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: extension result omits point provenance for returned geometry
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

<!-- done: 8 findings, files read: 10 -->
