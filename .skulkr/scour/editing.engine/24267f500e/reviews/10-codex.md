## The standard-action id list claims to filter an id it includes
- where: packages/editing/src/useStandardActions.ts:25 (KIT_STANDARD_ACTION_IDS)
- scenario: Read KIT_STANDARD_ACTION_IDS to list the default registrations, as its comment describes. The list includes both ingest and clipboard.pasteEvent, while the default registration suppresses clipboard.pasteEvent through useActionSet. The comment should identify the array as the list of possible registrations and describe suppression as behavior of the hook.
- evidence: read
- severity: low
- fix:
- size: line
- cause: registration rule documented on the unfiltered list
- confidence: sure

## Marquee and lasso keep reading pre-update canvas values
- where: packages/editing/src/deps/presetDeps.tsx:12 (RegionSelectDeps)
- scenario: Mount a selectable canvas with no alphaFor, then pass one returning zero for a mark. Click picking reads the current picker and skips the transparent mark. The region deps captured pick.alphaOf() during render, while the canvas getter still exposed the previous committed picker, so a marquee or lasso can still select the transparent mark until a further render. The scene, selection, and pose descriptor are also captured through committed getters in the same render.
- evidence: read
- severity: medium
- fix: packages/editing/src/deps/areaSelect.ts, packages/editing/src/deps/lassoSelect.ts
- size: function
- cause: committed context getters sampled during render
- confidence: sure

## A mixed SVG and raster drop can place both files at the same center
- where: packages/editing/src/ingest/svgHandler.ts:144 (kitSvgHandler.handle)
- scenario: On the Draw workspace, which sets svg.unpack to unpackSvgFiles, drop a PNG followed by an SVG. The preview shows two cascaded slots. The image handler uses the PNG's arrival index zero, and the unpack path passes only the SVG subset to an unpacker that starts its own index at zero, so both results are centered at the drop point. The unpack path should preserve original arrival positions.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/unpackFiles.ts
- size: function
- cause: unpacker computes placement from handler-local indexes
- confidence: sure

## Plain-text paste can reject SVG with a valid XML stylesheet preamble
- where: packages/editing/src/ingest/svgHandler.ts:50 (sniffSvgText)
- scenario: Paste a valid SVG document as text/plain with an XML declaration followed by an xml-stylesheet processing instruction and then the svg root. The sniff stops on that instruction and classifies the document as ordinary text, so the SVG handler never imports it. The SVG detection should reach the root past valid prolog processing instructions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: XML prolog scan omits processing instructions
- confidence: sure

## The binding sweep skips build-only presets
- where: packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:48 (isPreset)
- scenario: Give Sweep.value a preset of the form used in the core SceneCanvas preset-build tests, with id and build returning a stamp tool. The field whitelist misses the preset, so the stamp and its bindings escape the sweep. The coverage test treats exports with build as requiring a sweep, so the fixture should recognize and run those builds directly.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preset field detection excludes build
- confidence: sure

## Selection hooks detach custom store subscription methods from their receiver
- where: packages/editing/src/selection/useSelection.ts:118 (useSelection)
- scenario: Pass a SelectionStore implemented as a class, as permitted by the three-method contract, with subscribe(listener) delegating to an emitter stored on this. React receives subscribe as a bare callback, so mounting the hook throws when it reads this.emitter. Subscribing through the original store should preserve the method receiver.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbound store subscription method
- confidence: sure

## A custom outline painter can strip the replacement path from its own output
- where: packages/editing/src/deps/sceneLeaves.ts:65 (createScenePiece)
- scenario: Register a custom node shape whose contentKeys includes fill because the field has shape-specific meaning, and whose outline provides a part with a replacement fill. Create Outlines passes that part's paint to createScenePiece. The function combines the new paint with the old data before removing the source painter's content keys, so it deletes the replacement fill as if it still belonged to the original node. Strip the original fields before installing the replacement path and supplied paint.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source content stripping runs after replacement data is installed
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
