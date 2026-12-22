## Path snapping compares anchors in different parallax coordinate systems

- where: packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:45 (pathSnapSource)
- scenario: Draw a line on a parallax layer after panning so its plane is offset from the base layer. Put the pointer on a visible base-layer corner. The probe is in the line's plane, but the scene index supplies the corner in base-layer coordinates. The corner can be missed at its drawn location and offered at a different screen point.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathSnap/sceneIndex.ts
- size: design
- cause: indexed paths never projected into the gesture's plane
- confidence: sure

## Path node data types retain the type of the path they replace

- where: packages/core/src/domains/paths/pathNode.ts:20 (PathNodeSpec)
- scenario: Build a node from SVG data and pass existing data containing a rect path, as the replacement contract permits. The return type still allows assigning the result's data.path to RectPath and doing arithmetic on its width, but pathFromD stored a polygon without a width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: intersection with the overwritten data field
- confidence: sure

## Shape regeneration treats an open polygon outline as the generated closed shape

- where: packages/core/src/domains/paths/shapeGenerator.ts:118 (pathMatches)
- scenario: Replace a generated polygon's stored path with the same vertices and omit the close command while keeping its generator metadata. The anchor coordinates and bounds still match. Changing the side count regenerates a closed polygon and loses the open outline, although a path that no longer matches the generator should remain plain geometry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coordinate comparison omits path commands
- confidence: sure

## Outline Stroke measures absolute trim in screen units on a stretched view

- where: packages/core/src/domains/paths/strokeRegion.ts:34 (strokeRegion)
- scenario: Outline a horizontal line with a pixel-width stroke and an absolute trim starting ten path units in, under a view with x scale 2 and y scale 1. The renderer builds the pixel-width ribbon in its screen metric while keeping the trim on the original path. Outline Stroke first transforms the path into screen space and applies the same trim there, so the outline begins five world units in instead of ten.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: design
- cause: path transformed before measuring stroke trim
- confidence: sure

## Outline Stroke stretches pixel-sized arrowheads on transformed paths

- where: packages/core/src/domains/paths/strokeRegion.ts:36 (strokeRegion)
- scenario: Apply Outline Stroke to a world-width line with a 12 px end marker and a node transform that stretches x by two. At unit camera scale, the outline resolves the marker in the node frame and then stretches it with that frame. The renderer puts pixel-sized heads in their own screen metric, so the converted arrowhead and its join to the shaft change shape.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: design
- cause: ribbon frame also applied to independently sized markers
- confidence: sure

## Default path editing changes controlled host state during render

- where: packages/core/src/domains/paths/usePathEdit.ts:42 (usePathEditState)
- scenario: Mount a SceneCanvas with defaultPathEdit and a pathEdit host that uses parent React state for its editing id. The lazy state initializer calls the host's setter during the child's render, producing a cross-component render update and changing the host even if the child render is discarded. A committed mount should initiate the opening.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: controlled writes in a render initializer
- confidence: sure

## Set Anchor Field accepts requests that leave their value ambiguous

- where: packages/core/src/domains/paths/useAnchorFields.ts:16 (SetAnchorFieldParams)
- scenario: Trigger setAnchorField with a field alone and the command makes no edit. Supply both to and by and the action silently ignores by. Both calls typecheck even though the documented contract requires one absolute value or one increment.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEdit/anchorFields.ts
- size: design
- cause: independent optional fields for mutually exclusive inputs
- confidence: sure

## Path edit draws anchor handles that a singular parent frame makes unusable

- where: packages/core/src/domains/paths/usePathEdit.ts:73 (usePathEditOverlayLayer)
- scenario: While editing a path inside a frame-defining container, animate the parent scale on one axis to zero. The overlay still projects the path and paints its flattened anchors. The edit dep's editablePathIn rejects the same frame through storesEdits, so the anchors it shows cannot be grabbed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlay projects the frame without checking invertibility
- confidence: sure

## The shared snap index exposes hidden Boolean operands

- where: packages/core/src/domains/paths/pathSnap/sceneIndex.ts:59 (createSceneSnapIndexer)
- scenario: Use a Boolean difference group as a move subject with a geometry snap source. A press near an original operand corner cut away by the difference can place the move probe on that corner. ownGeometryAt accepts descendants of the subject and reads the bare index, which includes the consumed operands because hidden only checks hidden flags and layer visibility.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: index uses hidden rather than the drawn-parts gate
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
packages/core/src/domains/paths/shapeGenerator.ts
packages/core/src/domains/paths/strokeOutline.ts
packages/core/src/domains/paths/strokeRegion.ts
packages/core/src/domains/paths/useAnchorFields.ts
packages/core/src/domains/paths/usePathEdit.ts

<!-- done: 9 findings, files read: 13 -->
