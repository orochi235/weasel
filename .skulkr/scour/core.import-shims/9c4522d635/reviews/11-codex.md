## The engine entry loads polygon-clipping for a host that only creates scenes
- where: packages/core/src/import-shims/engine.ts:131 (createScene / loadScene)
- scenario: A 3D host imports createScene from @weasel-js/core/engine to open an empty scene. The static import reaches polygon-clipping even with no path or boolean nodes, although the engine boundary expressly excludes that dependency.
- evidence: read
- severity: medium
- fix: scripts/gen-engine-entry.mjs, scripts/check-engine-boundary.mjs, packages/core/src/core/scene/kitRegistry.ts, packages/core/src/core/scene/booleanOfChildren.ts
- size: design
- cause: eager boolean registry import through geom/booleans and a boundary check that stops at sibling-package imports. The separate booleanOfPaths re-export at line 20 also loads the same dependency.
- confidence: sure

## Worker draw wrappers cannot reuse default paint bounds through the worker entry
- where: packages/core/src/import-shims/render-worker.ts:15 (defaultDrawOne re-export)
- scenario: A page enables culling and its worker wraps defaultDrawOne to instrument paint calls while leaving the commands intact. The host checks drawOne by identity and therefore stops using defaultPaintBounds. The worker entry exports defaultDrawOne but leaves its matching bounds helper on the main barrel, so a worker using this entry alone loses the default pre-paint cull and calls the wrapper for offscreen nodes the default would skip.
- evidence: read
- severity: low
- fix: packages/core/src/import-shims/render-worker.ts
- size: line
- cause: the worker subpath exports only the draw half of the default painter pair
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
