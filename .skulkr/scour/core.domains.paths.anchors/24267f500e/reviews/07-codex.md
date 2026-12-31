## Explicit undefined overlay settings erase defaults
- where: packages/core/src/domains/paths/anchorMarkers.ts:58 (pathOverlayStyleOf)
- scenario: Pass `{ anchorSizePx: userSettings.anchorSizePx }` with no user override. The optional setting type allows undefined, and the spread replaces the 8 px default with undefined. Square markers receive an undefined size and the crowding comparison also stops working. An omitted setting and an undefined setting should both use the default.
- evidence: read
- severity: medium
- size: function
- cause: unfiltered spread over resolved defaults
- confidence: sure

## A refused host retarget clears the current path’s selection
- where: packages/core/src/domains/paths/pathEditState.ts:167 (createPathEditState, setEditingId)
- scenario: Use a host with selected anchor 2 on path A and a mode target that refuses to open B, as in createPathEditHost.test.ts. The canvas clears the host’s anchors and drops its own edit state before asking the host to switch. The host still reports A, but A loses its selection. The pending request also makes canvas-owned state for A unreadable until the requested id is observed or another request supersedes it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/canvas/SceneCanvas/pathEditHost.ts
- size: design
- cause: state reset before the host accepts the target
- confidence: sure

## Host-owned anchor writes can select anchors on the wrong path during a deferred switch
- where: packages/core/src/domains/paths/pathEditState.ts:190 (createPathEditState, setSelectedAnchors)
- scenario: Extend the deferred host in pathEditState.test.ts to own the anchor set as permitted by PathEditHost. While A is open, request B and seed B with anchor 1, as defaultPathEdit does. The canvas immediately writes anchor 1 to the host while it still reports A, and exposes it on A through getSelectedAnchors. A host that clears its selection when adopting B then loses the seed. The canvas-owned variant hides and preserves the seed until B opens.
- evidence: read
- severity: medium
- size: design
- cause: pending target ownership bypassed for hosted anchors
- confidence: sure

## Preview classification can turn a custom-painted mark into a rectangle
- where: packages/core/src/domains/paths/editablePath.ts:165 (previewedShape)
- scenario: Register a scene painter whose matches callback checks the node’s layer to draw a custom mark with only a rect pose. The committed storage check sees that painter and rejects the rectangle fallback. liveEditablePath rebuilds the node with only pose, data, and kind, even with an empty preview list. The painter sees no layer and the same mark now yields four rectangle anchors if asked to draw the edit overlay.
- evidence: read
- severity: medium
- size: function
- cause: preview strips fields read by painter predicates
- confidence: sure

## A collapsed stored RectPath stays collapsed in path edit after its pose expands
- where: packages/core/src/domains/paths/editablePath.ts:66 (classifyPathStorage)
- scenario: A data.path RectPath of width 0 is drawn with a rect pose that has been widened to 40. The painter gives the RectPath the pose width through pathInPoseBox, so the visible mark is a rectangle. Path edit converts the stored path to a polygon before fitting it to the pose, and fitting a polygon cannot expand a zero-width axis. Both pairs of anchors stay on the same vertical edge.
- evidence: read
- severity: low
- size: function
- cause: rectangle promotion runs before the pose-box fit
- confidence: sure

## Panning displaces the edit outline’s implicit start from its anchor
- where: packages/core/src/domains/paths/anchorMarkers.ts:69 (onScreen)
- scenario: Open a path built with new PathBuilder().lineTo(100, 0).build(), the implicit-start form covered by geom tests. At camera x = 25 and unit scale, the first anchor is drawn at screen x = -25. The outline projects the stored endpoint to x = 75 but still starts at screen x = 0 because the initial pen is implicit. The outline should start at the projected anchor.
- evidence: read
- severity: low
- size: function
- cause: coordinate projection omits the implicit initial pen
- confidence: sure

## Anchor edits turn missing stroke colors into transparent black
- where: packages/core/src/domains/paths/anchorData.ts:63 (anchorDataPatch)
- scenario: Give a three-anchor path a stroke with one explicit RGBA entry, using the documented plain-paint fallback for anchors beyond the array. Drag an anchor without changing the topology. The remapper writes four zeros for each previously absent entry, so the stroke now sees explicit transparent colors at those anchors instead of taking its paint.
- evidence: read
- severity: medium
- size: function
- cause: color remap uses zero for a missing channel
- confidence: sure

## Path edit ignores a composing scene’s frame for polygon poses
- where: packages/core/src/domains/paths/nodeFrame.ts:46 (nodeFramesOf)
- scenario: Configure a Path-pose scene with geom’s documented composePath and decomposePath pair. Put a polygon line with local x = 10 under a parent path at x = 90. The scene composition draws the line at x = 100, while nodeFramesOf returns null and the edit overlay reads x = 10. documentFramesOf has the same guard, so writes also bypass the frame inverse.
- evidence: read
- severity: medium
- size: function
- cause: frame lookup assumes polygon poses always use identity composition
- confidence: sure

## A path can recover stale edit state after a host closes and reopens it
- where: packages/core/src/domains/paths/pathEditState.ts:146 (createPathEditState, getEditingId)
- scenario: Use a host that owns the edit id while the canvas owns the anchors. Select anchor 2 on A, then switch out of the host’s path-edit mode and let the overlay redraw. It reads getEditingId, sees no open path, and exits before reading the selection or marquee. Reenter the mode on A. The old selection reappears because the closed id was observed only through getEditingId, which never settles the path-owned state.
- evidence: read
- severity: medium
- size: function
- cause: id reads bypass edit-state reconciliation
- confidence: sure

## Inserting an anchor changes the taper of a pixel-width stroke
- where: packages/core/src/domains/paths/anchorData.ts:65 (anchorDataPatch)
- scenario: On a straight two-anchor stroke with width { px: 8 } and vertexWidths [20], insert an anchor at the midpoint at unit scale. The second anchor falls back to 8, so the existing taper is 14 world units wide at the midpoint. The remap blends against NaN and stores an unset width at the new anchor, which renders at 8. An insertion that leaves the line geometry alone should preserve its taper.
- evidence: read
- severity: medium
- fix: packages/paint/src/vertexWidth.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: interpolation discards a mixture of explicit world width and screen-width fallback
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

<!-- done: 10 findings, files read: 10 -->
