## Path layers throw for null node tokens

- where: packages/core/src/domains/paths/pathLayer.ts:119 (createPathLayer)
- scenario: A layer uses `getNodes: () => [null]` for a single implicit path and `getPath: () => path`. The generic callbacks typecheck, but reading the token's id throws even with no overrides. The layer should render the path using the same index fallback as other tokens without an id.
- evidence: read
- severity: low
- fix: packages/core/src/domains/paths/pathLayer.ts
- size: line
- cause: unchecked property read on generic node token
- confidence: sure

## Path node data retains the type of a field the factory overwrites

- where: packages/core/src/domains/paths/pathNode.ts:20 (PathNodeSpec)
- scenario: Pass a built polygon and data `{ path: { label: 'original' } }`. The documented replacement happens at runtime, but the returned type advertises `data.path.label` as a string. Calling `toUpperCase()` on it typechecks and throws. The returned data type should reflect the replacement.
- evidence: read
- severity: low
- fix: packages/core/src/domains/paths/pathNode.ts
- size: design
- cause: intersection models an overwrite as retaining both fields
- confidence: sure

## Path snaps can land on a target's undrawn position across parallax planes

- where: packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:45 (pathSnapSource.collect)
- scenario: Pan a canvas with a background parallax plane and draw a line in the default plane near a visible background path endpoint. The scene index retains the endpoint in the background plane's coordinates. Collection queries it with the line's default-plane probe and yields it in that same probe frame, so the visible endpoint can be missed and the line can snap at an empty location. The target should be mapped from its drawing plane into the gesture's plane.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathSnap/sceneIndex.ts, packages/core/src/domains/snap/session2d.ts
- size: design
- cause: scene path coordinates and gesture probe coordinates share an index without plane conversion
- confidence: sure

## The gesture origin suppresses on-path snapping before the origin itself is discarded

- where: packages/core/src/domains/paths/pathSnap/pathSnapSource.ts:45 (pathSnapSource.collect)
- scenario: Start a line at an eligible scene path's endpoint and move the pointer a few pixels along that path, away from all its other features. The endpoint is in reach, so findPathSnaps suppresses nearest-on-path hits. gatherSnapCandidates then discards the endpoint because it equals the gesture origin. The line loses the otherwise eligible on-path snap.
- evidence: read
- severity: medium
- fix: packages/geom/src/snap/pathSnap.ts
- size: function
- cause: nearest fallback runs before origin rejection
- confidence: sure

## Generator validation accepts a closed polygon whose closing edge was removed

- where: packages/core/src/domains/paths/shapeGenerator.ts:114 (pathMatches)
- scenario: A data writer replaces a generated polygon's path with the same SVG vertices but omits the final Z, retaining the generator. The coordinates and bounds match and the validator accepts the open stroke as the generated shape. Changing the side count silently closes it again. A generator that no longer matches the path should be dropped.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/shapeGenerator.ts
- size: function
- cause: coordinate comparison omits path commands
- confidence: sure

## Mounting path edit can publish an open path during an abandoned render

- where: packages/core/src/domains/paths/usePathEdit.ts:41 (usePathEditState)
- scenario: Mount SceneCanvas with both a pathEdit host created by createPathEditHost and defaultPathEdit for a selected path. The state initializer calls the external host setter, which can change the mode and notify subscribers while React is rendering. If that render suspends and is discarded, the host still holds the requested edit target even though the canvas never mounted. The opening should be applied on commit.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/usePathEdit.ts
- size: function
- cause: external state writes inside a React state initializer
- confidence: sure

## Anchor field action accepts both value modes and silently ignores the relative one

- where: packages/core/src/domains/paths/useAnchorFields.ts:16 (SetAnchorFieldParams)
- scenario: A typed action binding supplies field x, to 100 and by 5. The action unconditionally picks to and drops by even though the public type allows both. It also allows a field alone, which the action cannot apply. The type should require exactly one value mode.
- evidence: read
- severity: low
- fix: packages/core/src/domains/paths/useAnchorFields.ts, packages/path-tools/src/pathEdit/anchorFields.ts
- size: design
- cause: mutually exclusive action modes modeled as independent optional fields
- confidence: sure

## Stroke regions measure arrowheads in the ribbon's frame even when their units differ

- where: packages/core/src/domains/paths/strokeRegion.ts:32 (strokeRegion)
- scenario: Outline an arrow with a pixel-width ribbon, a numeric marker size, and a view scaled 2× horizontally and 1× vertically. strokeRegion builds the entire outline in screen space, including the numeric marker, so its horizontal world extent is halved. The renderer keeps explicitly numeric marker sizes in the line's local frame. The reverse mix also disagrees because a pixel-sized marker on a world-width stroke is resolved with the scalar mean and outlined in the ribbon frame.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: design
- cause: one outline frame used for independently sized ribbon and heads
- confidence: sure

## Path-only property writes retain a generator that no longer describes the path

- where: packages/core/src/domains/paths/shapeGenerator.ts:176 (settleShapeGenerator)
- scenario: Update a generated star through the node properties writer, replacing data.path with a differently shaped polygon while carrying forward data.generator. The unchanged-generator shortcut stores the now-invalid generator. Reading the node still reports a star generator, then the first attempt to change its point count rejects the mismatch and drops it without changing the shape. The invalid generator should be dropped on the path write.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/shapeGenerator.ts
- size: function
- cause: unchanged generator shortcut ignores changes to its geometry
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
