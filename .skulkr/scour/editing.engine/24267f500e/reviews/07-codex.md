## The SVG string ghost is centered one cascade step away from the inserted image
- where: packages/editing/src/ingest/ghost.ts:38 (ghostBounds)
- scenario: A drop carries an unclaimed PDF file and a recognized SVG string. With the kit SVG image handler, the ghost centers the string on the pointer, but the handler converts the string to a new File and the image embedder cascades it by the number of original files. The image lands 24 CSS pixels down and right from the ghost in each axis.
- evidence: read
- severity: low
- fix: packages/editing/src/ingest/svgHandler.ts
- size: function
- cause: different cascade indices for preview and commit
- confidence: sure

## Editing preset deps can act on the previous canvas scene after a live swap
- where: packages/editing/src/deps/presetDeps.tsx:14 (RegionSelectDeps), packages/editing/src/deps/presetDeps.tsx:21 (InsertDeps), packages/editing/src/deps/presetDeps.tsx:43 (BooleansDeps)
- scenario: Replace live scene A with live scene B in a mounted draw canvas while preserving the preset components. In the render for B, these components call build-context getters whose useLatest ref still holds A. The dep hooks commit those captured values. After that render, a marquee can still read and select in A, an insert can still mint and commit to A, and Pathfinder can still use A's leaves and applier while its live operands come from B. These deps should use B from the first committed render that displays it.
- evidence: read
- severity: high
- fix: packages/core/src/canvas/SceneCanvas/PresetComponents.tsx, packages/core/src/canvas/SceneCanvas.tsx, packages/editing/src/deps/areaSelect.ts, packages/editing/src/deps/lassoSelect.ts, packages/editing/src/deps/insert.ts, packages/editing/src/deps/booleans.ts
- size: design
- cause: render-time reads of last-committed build context
- confidence: sure

## Moving a minted piece to the root applies the source parent's inverse transform
- where: packages/editing/src/deps/sceneLeaves.ts:73 (createScenePiece)
- scenario: In a scene with framed groups, cut a world-space path from a leaf under a group translated by 100 units and call createScenePiece with parent null. The returned pose subtracts the source group's translation even though the returned node goes at the root, so the inserted piece is 100 units away from the supplied world path.
- evidence: read
- severity: medium
- fix: packages/editing/src/deps/sceneLeaves.ts
- size: function
- cause: rebasing with the old parent after assigning a new one
- confidence: sure

## Creating a piece can strip its freshly generated path or paint
- where: packages/editing/src/deps/sceneLeaves.ts:66 (createScenePiece)
- scenario: Register a custom outlined shape whose contentKeys include path because its own geometry field uses a custom format. Convert a leaf of that kind to a single path via Create Outlines. With carry enabled, pieceData deletes the new canonical path after it has been written into the payload, so the replacement loses the geometry it was made to hold. A custom painter that lists fill as content can likewise erase an explicitly supplied replacement fill.
- evidence: read
- severity: medium
- fix: packages/editing/src/deps/sceneLeaves.ts
- size: line
- cause: source-content stripping after constructing the replacement payload
- confidence: sure

## Plain-text SVG paste rejects a document with a stylesheet processing instruction
- where: packages/editing/src/ingest/svgHandler.ts:59 (sniffSvgText)
- scenario: Paste valid SVG source from an editor as text/plain, with <?xml version="1.0"?> followed by <?xml-stylesheet type="text/css" href="drawing.css"?> and then the SVG root. After stripping the declaration, the sniffer stops on the processing instruction and never sees the root, so the kit SVG handler does not offer the drawing for insertion.
- evidence: read
- severity: low
- fix: packages/editing/src/ingest/svgHandler.ts
- size: function
- cause: incomplete XML prolog scan
- confidence: sure

## The SVG fallback changes the embedding MIME only after trying to decode the original file
- where: packages/editing/src/ingest/svgHandler.ts:105 (defaultMeasure)
- scenario: Ingest a valid logo.svg whose File.type is application/octet-stream. The extension fallback accepts the file, but measurement gives Image.decode an object URL made from the original generic-MIME blob. Browsers that require the SVG MIME for image decoding reject it there, so the file is skipped before the corrected data URI can be made.
- evidence: read
- severity: medium
- fix: packages/editing/src/ingest/svgHandler.ts
- size: line
- cause: MIME repair happens after the first image decode
- confidence: likely

## useSelection loses the receiver of a custom store's subscription method
- where: packages/editing/src/selection/useSelection.ts:118 (useSelection)
- scenario: Pass a SelectionStore implemented as a class whose subscribe(listener) calls this.emitter.subscribe(listener). The three-method store contract accepts it, but React receives the unbound subscribe method and calls it without the store, so mounting the hook throws instead of subscribing.
- evidence: read
- severity: low
- fix: packages/editing/src/selection/useSelection.ts
- size: line
- cause: passing a method as an unbound callback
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
