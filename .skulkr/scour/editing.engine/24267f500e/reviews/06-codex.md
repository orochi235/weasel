## A deferred scene adapter makes repeated OS paste use page-local coordinates as world coordinates
- where: packages/editing/src/ingest/weaselJsonHandler.ts:97 (kitWeaselJsonHandler.handle)
- scenario: Paste OS clipboard JSON onto a page whose world origin is x=100 using a React-state adapter like the deferred adapter exercised in clipboardOps.test.tsx. The immediate snapshot is empty, so the handler caches the newly created nodes in page-local coordinates. Once the insert flushes, a second paste still uses that local data as a world snapshot and shifts the copy by the page origin in addition to the cascade offset. The in-memory paste path rereads the inserted IDs on the second paste and cascades from their world poses.
- evidence: read
- severity: medium
- size: function
- cause: cached local fallback without retrying the world snapshot
- confidence: sure

## A failed preferred clipboard flavor suppresses usable SVG text
- where: packages/editing/src/ingest/weaselJsonHandler.ts:64 (kitWeaselJsonHandler.handle)
- scenario: An app's documented produceFlavors hook supplies a custom weasel MIME and plain SVG as alternate flavors. If the custom payload cannot be parsed or revived, the handler has already set consumedWeaselPayload, and the SVG handler declines the valid plain SVG. The paste should fall back to the SVG when native paste fails.
- evidence: read
- severity: medium
- size: function
- cause: marks the clipboard consumed before validating its payload
- confidence: sure

## Plain SVG is discarded when the arrival also contains an unclaimed file
- where: packages/editing/src/ingest/svgHandler.ts:107 (kitSvgHandler.handle)
- scenario: Drop plain SVG markup together with a PDF on a canvas using the kit handlers. The PDF matches no handler, and ghostBounds shows the string ghost. On drop, the mere presence of the PDF suppresses the SVG string and nothing is inserted.
- evidence: read
- severity: medium
- size: function
- cause: tests for file presence instead of file ownership
- confidence: sure

## Disabling native clipboard paste also drops the embedded SVG fallback
- where: packages/editing/src/ingest/weaselJsonHandler.ts:50 (kitWeaselJsonHandler.match)
- scenario: Paste a WeaselDraw SVG through its plain-text flavor into an ingest canvas with clipboard.enabled false. The JSON handler claims the metadata-bearing SVG, then returns because there is no clipboard adapter. runIngest assigns the string to only that handler, so the SVG handler never gets to embed or unpack an otherwise valid SVG.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/ingestion/contentHandlers.ts, packages/editing/src/ingest/svgHandler.ts
- size: design
- cause: exclusive match before checking canvas capabilities
- confidence: sure

## The SVG handler ignores clipboard strings explicitly typed as SVG
- where: packages/editing/src/ingest/svgHandler.ts:97 (kitSvgHandler.match)
- scenario: An app copies an SVG-only flavor using the documented produceFlavors hook, as exercised by clipboardOps.test.tsx. A receive path supplying the resulting SVG as a string with MIME web image/svg+xml or image/svg+xml has no kit handler for it. The same markup supplied as text/plain is imported.
- evidence: read
- severity: medium
- size: line
- cause: only recognizes the plain-text string flavor
- confidence: sure

## External selection changes can resurrect an obsolete range anchor
- where: packages/editing/src/selection/useSelection.ts:83 (createSelection.applyClick)
- scenario: With order A, B, C, D in multiple mode, click A and Shift-click C, anchoring the selection A through C at A. Clear the selection, then set A, B, C through the SelectionApi as a marquee could. Shift-click D. The saved ids equal the new ids, so the range starts at A and includes A and B. The replacement selection should range from its last id C.
- evidence: read
- severity: medium
- size: function
- cause: value equality cannot distinguish a restored selection from the original
- confidence: sure

## The kit binding sweep skips the image and opacity scrub tools
- where: packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:132 (builtinTools)
- scenario: Run the kit binding ID or phase checks. The sweep sees useImageTool and useOpacityScrubTool as uncalled exports, so it never inspects the image drag binding used by ImageDemo or the opacity scrub bindings used by WeaselDraw. A broken binding in either tool can pass those kit-wide checks.
- evidence: read
- severity: low
- size: function
- cause: missing hook instances in the sweep
- confidence: sure

## The preset sweep skips actions registered with the tool fleet
- where: packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:98 (Sweep.preset)
- scenario: A preset registers an action through FeaturePreset.toolActions, which the canvas collects as part of its enabled presets. The sweep visits actions and tools but never visits toolActions, so it cannot check a binding supplied exclusively by that registration path.
- evidence: read
- severity: low
- size: line
- cause: preset traversal omits toolActions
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
<!-- done: 8 findings, files read: 22 -->
