## Loading scene history through the engine entry can leave layout edits unreplayable
- where: packages/core/src/import-shims/engine.ts:115 (loadScene)
- scenario: Save a scene after committing an ops.setLayout edit with a registered layout, then open it in a fresh host that imports only core/engine. The setLayout factory is registered by evaluating the module reached through core/ops. The engine entry does not load it, so the default registry cannot rebuild the saved edit for undo or redo. A host loading the saved history should be able to replay the built-in edit with the layout registered.
- evidence: read
- severity: medium
- fix: scripts/gen-engine-entry.mjs, packages/core/src/core/ops/setLayout.ts
- size: function
- cause: built-in replay factory initialized only by the authoring import
- confidence: sure

## Render workers have no worker-entry export for registering custom node painters
- where: packages/core/src/import-shims/render-worker.ts:4 (serveSceneRender)
- scenario: A worker uses the default draw path with an app-specific painter registered on the page. The worker needs to register the same painter in its own realm, as the worker options document. The worker entry does not export registerNodeShape or its painter type, so the documented registration path requires importing the main canvas barrel and relying on bundler pruning to preserve the worker entry's component-free graph.
- evidence: read
- severity: low
- size: line
- cause: painter registration omitted from worker entry
- confidence: sure

## Files read

packages/core/src/import-shims/engine.ts
packages/core/src/import-shims/groups.ts
packages/core/src/import-shims/icons.ts
packages/core/src/import-shims/json.ts
packages/core/src/import-shims/math.ts
packages/core/src/import-shims/mesh.ts
packages/core/src/import-shims/ops.ts
packages/core/src/import-shims/patterns-builtin.ts
packages/core/src/import-shims/presets.ts
packages/core/src/import-shims/render-worker.ts
packages/core/src/import-shims/renderer.ts
packages/core/src/import-shims/routing.ts
packages/core/src/import-shims/test-seams.ts

<!-- done: 2 findings, files read: 13 -->
