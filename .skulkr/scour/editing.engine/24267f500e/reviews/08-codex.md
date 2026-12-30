## A mixed PNG and unpacked SVG drop gives both files the first cascade slot
- where: packages/editing/src/ingest/svgHandler.ts:144 (kitSvgHandler.handle)
- scenario: Drop a PNG followed by an SVG into WeaselDraw, which configures unpackSvgFiles in Workspace.tsx. The ghost gives them slots zero and one, and the raster handler centers the PNG at slot zero. The SVG handler passes only its files to the unpacker, whose private counter starts at zero, so the SVG lands on the PNG's center instead of at slot one.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/unpackFiles.ts
- size: function
- cause: unpacker indexes its own successful files instead of the original arrival
- confidence: sure

## An SVG clipboard flavor carrying native nodes is flattened when it arrives without plain text
- where: packages/editing/src/ingest/weaselJsonHandler.ts:66 (kitWeaselJsonHandler.match)
- scenario: Copy through useClipboardOps with produceFlavors returning a single image/svg+xml string made with embedWeaselMetadataInSvg. Its async clipboard path writes web image/svg+xml. On a canvas with a native clipboard adapter the same markup passed as text/plain replays the native nodes, but as web image/svg+xml it goes to kit:svg and lands as an image or imported SVG geometry, losing the native snapshot.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: embedded snapshot recognition is tied to text/plain
- confidence: sure

## Mounting a second selection consumer can restore a selection the user cleared
- where: packages/editing/src/selection/useSelection.ts:128 (useSelection)
- scenario: Use the documented shared scene option with initial containing one id. Clear the selection, then mount another consumer of the same scene with the same initial option, such as a panel that opens on demand. The new hook's WeakSet is empty and it writes the initial id again, changing the selection for the first consumer too. The documented seed is for a store that has never had a selection.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: initialization is tracked per hook instance instead of per store
- confidence: sure

## A method-based selection store loses its receiver on subscription
- where: packages/editing/src/selection/useSelection.ts:118 (useSelection)
- scenario: Pass a custom SelectionStore through the documented scene option whose subscribe method reads a listener set on this. The hook gives React the bare method, so subscription runs with no store receiver and throws. Reads and writes call methods on the store itself and work with the same implementation.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: unbound subscription method
- confidence: sure

## Custom outline painters are bypassed when their content happens to be called path
- where: packages/editing/src/deps/sceneLeaves.ts:107 (createSceneBooleansAdapter.getOutline)
- scenario: Register a node shape with an outline and store its SVG path string in data.path, declaring that field in contentKeys as the NodeShapeEntry API allows. For a mark of that kind, leafPath cannot read the string as a kit Path. The outline fallback also refuses it because path is defined. Create Outlines and Pathfinder therefore skip the mark even though its registered painter supplies an outline.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: field presence is used as a proxy for a derived kit path
- confidence: sure

## Scene-piece creation can remove the replacement geometry while stripping source content
- where: packages/editing/src/deps/sceneLeaves.ts:66 (createScenePiece)
- scenario: Use the exported createScenePiece with its default carry option to replace a mark whose documented custom painter declares contentKeys containing path. The helper installs the new path and then strips keys named by the original painter, deleting the new path. The created mark lacks the geometry it was asked to store.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: source-content stripping runs after replacement fields are installed
- confidence: sure

## The binding sweep skips a preset whose only behavior comes from build
- where: packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:48 (isPreset)
- scenario: Export a FeaturePreset using its documented build callback to return a tool or contribution, with only id, label and build on the preset itself. The sweep's preset discriminator omits build and its generic object traversal never reads that field. The binding checks receive no bindings from that preset, and the companion test requiring every exported build to run reports it as missed.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: preset detection omits the build field
- confidence: sure

## Files read

packages/editing/src/deps/presetDeps.tsx
packages/editing/src/deps/resizePolicy.ts
packages/editing/src/deps/sceneLeaves.ts
packages/editing/src/engine.ts
packages/editing/src/engineStandardActions.ts
packages/editing/src/groups.ts
packages/editing/src/icons.gen.ts
packages/editing/src/icons.table.ts
packages/editing/src/index.ts
packages/editing/src/ingest/ghost.ts
packages/editing/src/ingest/imageHandler.ts
packages/editing/src/ingest/kitHandlers.ts
packages/editing/src/ingest/svgHandler.ts
packages/editing/src/ingest/weaselJsonHandler.ts
packages/editing/src/integration/core/canvas/SceneCanvas/kitActionParams.allow.ts
packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx
packages/editing/src/integration/interactions/actions/pbt.fixture.ts
packages/editing/src/namedPresets.ts
packages/editing/src/presets.ts
packages/editing/src/selection/useSelection.ts
packages/editing/src/test-seams.ts
packages/editing/src/useStandardActions.ts

<!-- done: 7 findings, files read: 22 -->
