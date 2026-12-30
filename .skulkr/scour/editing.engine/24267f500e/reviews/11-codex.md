## A receiver-dependent selection store throws when the hook subscribes
- where: packages/editing/src/selection/useSelection.ts:118 (useSelection)
- scenario: Supply a documented custom three-method SelectionStore implemented as a class, with subscribe(listener) forwarding to this.emitter. React calls the detached store.subscribe without the store as receiver, so mounting throws during subscription. The hook should subscribe through the supplied store.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: detached subscribe method
- confidence: sure

## Changing the replacement path’s parent can drop its inherited paint
- where: packages/editing/src/deps/sceneLeaves.ts:64 (createScenePiece)
- scenario: Use the documented parent override to store a piece under a different frameless group. If the source path has fill set to inherit under a red group, the replacement keeps the inherit token and takes the new group's fill. It should keep the source's red fill when paint is omitted, as ScenePieceOptions promises.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: copied paint tokens resolved in the destination
- confidence: sure

## Unpacking SVG restarts the cascade and overlaps raster images from the same drop
- where: packages/editing/src/ingest/svgHandler.ts:144 (kitSvgHandler.handle)
- scenario: Drop a PNG followed by an SVG on a canvas configured with the documented unpackSvgFiles option. The ghost shows the PNG centered and the SVG one cascade step away. embedFilesAsImageNodes assigns the PNG slot zero, and unpackSvgFiles independently starts the SVG at slot zero. It should use the SVG's position in the full arrival as the embed path does.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/unpackFiles.ts
- size: function
- cause: unpacker numbers only its own handler's files
- confidence: sure

## Extension-sniffed SVG files reach the image decoder with their original MIME
- where: packages/editing/src/ingest/svgHandler.ts:105 (defaultMeasure)
- scenario: Drop a valid diagram.svg supplied as application/octet-stream into a canvas using default SVG embedding. isSvgFileItem recognizes it by name, but the object URL still serves application/octet-stream to the SVG decoder. Browsers that require the SVG MIME reject the decode before the later data-URI MIME override runs, so the file is skipped. Measuring should use an SVG-typed blob too.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: MIME normalization happens after decode
- confidence: likely

## A typed SVG clipboard flavor loses the native nodes in its metadata
- where: packages/editing/src/ingest/weaselJsonHandler.ts:63 (kitWeaselJsonHandler.match)
- scenario: Supply the metadata-bearing SVG emitted by WeaselDraw's Toolbar as the sole image/svg+xml or web image/svg+xml string flavor to a clipboard-capable ingest canvas. The weasel handler rejects that MIME and the SVG handler embeds or unpacks the picture. The same bytes as text/plain restore the original nodes, including data absent from the picture.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: metadata detection limited to plain text
- confidence: sure

## OS paste writes the same selection twice
- where: packages/editing/src/ingest/weaselJsonHandler.ts:106 (pasteNodes)
- scenario: Paste a copied node through the standard fallback in ingestFromEvent with a consumer-supplied selection API. The SetSelectionOp in result.ops already writes newIds through defaultCommitAdapter and operandMethods. The following operands.set calls the same consumer setter again. A setter that notifies on each write produces two notifications for the single paste selection, while in-memory paste writes it once.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: direct selection write duplicates the batch op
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

<!-- done: 6 findings, files read: 22 -->
