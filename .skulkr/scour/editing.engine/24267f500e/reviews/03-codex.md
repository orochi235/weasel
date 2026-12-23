## The binding sweep skips the image and opacity scrub tools
- where: packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:132 (builtinTools)
- scenario: The kit exports useImageTool and useOpacityScrubTool as functions, which the module scan ignores. Neither hook is invoked by builtinTools, so their bindings never reach the binding-id or collision checks.
- evidence: read
- severity: low
- size: function
- cause: incomplete hook enumeration
- confidence: sure

## The binding sweep misses double-click group entry and Escape group exit
- where: packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:95 (Sweep.preset)
- scenario: The select preset creates the group-entry contribution through its build callback. The sweep visits only static fields and ambient, and no factory call in the sweep creates that contribution separately. The group.enter and group.leave.key bindings escape both checks even though they run on the bundled select canvas.
- evidence: read
- severity: low
- size: function
- cause: ignores contributions built by presets
- confidence: sure

## Swapping selection stores seeds the new scene with the first scene's IDs
- where: packages/editing/src/selection/useSelection.ts:130 (useSelection)
- scenario: Mount with scene A and initial [a], then switch the same component to empty scene B with initial [b]. The hook takes [a] from its mount-only ref and sends it to scene B, which never receives [b]. The equivalent canvas selection hook reads the initial IDs passed with each newly attached scene.
- evidence: read
- severity: medium
- size: line
- cause: mount-only initial value reused across stores
- confidence: sure

## Range selection can resurrect an anchor after selection is cleared and replaced
- where: packages/editing/src/selection/useSelection.ts:83 (createSelection.applyClick)
- scenario: In order A, B, C, D, click A and Shift-click C to select A through C from A. Clear selection and set [A, B, C] through the selection API, as a marquee can do. Shift-click D. The range starts at A because the final IDs equal the old click's IDs. A replacement is supposed to anchor at its last ID C, giving C through D.
- evidence: read
- severity: low
- size: function
- cause: ID equality conflates distinct selection writes
- confidence: sure

## An invalid first clipboard flavor blocks a valid second Weasel flavor
- where: packages/editing/src/ingest/weaselJsonHandler.ts:65 (kitWeaselJsonHandler.handle)
- scenario: Paste an event with a listed but empty Weasel custom MIME before a valid Weasel text/plain flavor, or pass those items through SceneCanvasApi.ingest. The clipboard materializer preserves offered empty strings, and the handler matches the custom MIME regardless of contents. It claims both items but tries only the first and inserts nothing. A parseable sibling flavor should still be pasted once.
- evidence: read
- severity: medium
- size: function
- cause: chooses first matched flavor before validation
- confidence: sure

## A drop restarts the next clipboard paste cascade from its drop point
- where: packages/editing/src/ingest/weaselJsonHandler.ts:97 (kitWeaselJsonHandler.handle)
- scenario: Paste a Weasel payload, then use SceneCanvasApi.ingest with the same payload and an explicit point elsewhere. Paste the same clipboard payload again. The handler correctly ignores the paste cache on the pointed arrival but then replaces it with the drop result, so the next Cmd+V continues from the drop instead of the previous paste.
- evidence: read
- severity: low
- size: line
- cause: pointed arrivals overwrite the paste-only cascade cache
- confidence: sure

## An unsupported file suppresses otherwise importable SVG text
- where: packages/editing/src/ingest/svgHandler.ts:108 (kitSvgHandler.handle)
- scenario: Pass an unsupported PDF and a text/plain SVG item together to SceneCanvasApi.ingest with the kit handlers. No kit handler claims the PDF, and the SVG handler claims the text but discards it because a file was present. The same SVG text lands when provided alone. The file is treated as a substitute even though it never inserts.
- evidence: read
- severity: low
- size: function
- cause: suppresses text based on file presence instead of a usable equivalent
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
