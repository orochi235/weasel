## Selected anchors ignore the configured anchor stroke as their default fill
- where: packages/core/src/domains/paths/anchorMarkers.ts:55 (pathOverlayStyleOf)
- scenario: Set anchorStroke to red and leave anchorFillSelected unset. Selected markers have a red outline and the theme's anchor fill color, although the documented default is the anchor stroke color.
- evidence: read
- severity: low
- fix:
- size: line
- cause: default resolved before the stroke override
- confidence: sure

## Inserting an anchor loses the interpolated width when the stroke uses its default width
- where: packages/core/src/domains/paths/anchorData.ts:54 (carryWidths)
- scenario: Split a straight segment halfway on a stroke with no width field and vertexWidths of [NaN, 5]. Rendering uses width 1 at the first endpoint. The new anchor should have width 3, but interpolation uses NaN for the first endpoint and stores NaN, so the inserted point renders at width 1 and changes the stroke profile.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted stroke width resolved differently from rendering
- confidence: sure

## Host-driven target changes carry the previous path's anchor selection
- where: packages/core/src/domains/paths/pathEditState.ts:132 (createPathEditState)
- scenario: A SceneCanvas pathEdit host owns the edited id and omits both optional anchor-selection methods. Select anchor 2 on A, then have the host's mode machine switch directly to selected path B. The overlay and edit dep read B with anchor 2 still selected from A, so Delete can remove B's anchor 2 without selecting it there. The canvas's own id setter is bypassed on a host-driven switch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: locally owned selection is stored without its target id
- confidence: sure

## A custom painter in another scene can disable editing this scene's fallback marks
- where: packages/core/src/domains/paths/editablePath.ts:35 (drawsPoseAlone)
- scenario: Mount two scenes. The first draws a rect-posed mark through the default fallback. The second installs a scene-local painter whose predicate also matches that mark. scopedShapeClaims scans all scoped registries, so the first scene's plain rectangle stops qualifying for anchor editing even though its own paint lookup still chooses the fallback.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: global painter claims substitute for the owning scene's paint lookup
- confidence: sure

## Extension follower removals and data edits are missing from drag previews
- where: packages/core/src/domains/paths/pathEditExtension.ts:133 (FinishedPathEdit)
- scenario: A finishEdit extension returns a follower with remove: true when dragging across a threshold, or returns a data patch that changes its paint. The follower remains visible and its paint remains unchanged during the drag even though others is documented to preview with the edit. The preview-facing finishEdit in editAnchors.ts forwards only paths of non-removed followers, while otherOps applies the removal or data patch at commit.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts, packages/core/src/interactions/actions/editAnchorsDep.ts
- size: design
- cause: preview result projects away follower removal and data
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
<!-- done: 5 findings, files read: 10 -->
