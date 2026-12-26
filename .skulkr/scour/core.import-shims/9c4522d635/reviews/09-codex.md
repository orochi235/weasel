## Importing the engine entry loads the 2D polygon clipper
- where: packages/core/src/import-shims/engine.ts:20 (booleanOfPaths)
- scenario: A 3D host imports `createScene` from `@weasel-js/core/engine` with native ESM. Loading the entry also evaluates its static re-exports, including `booleanOfPaths`, which imports `@weasel-js/geom/booleans`. That entry reaches `polygon-clipping` through `ops.ts` and `clipper.ts`, so the host loads a 2D dependency even when it creates only 3D scenes. The engine entry promises to leave that stack out.
- evidence: read
- severity: medium
- fix: scripts/gen-engine-entry.mjs, scripts/check-engine-boundary.mjs, packages/core/src/core/scene/derivedParts.ts, packages/core/src/core/scene/booleanOfChildren.ts
- size: design
- cause: the boundary check stops at sibling package imports, and 2D boolean evaluation is statically linked into the engine
- confidence: sure

## Loading mesh helpers can replace an active custom mesh paint kind
- where: packages/core/src/import-shims/mesh.ts:3 (mesh registration import)
- scenario: An app overrides the built-in `mesh-gradient` kind through `registerPaintKind`, then dynamically imports `@weasel-js/core/mesh` for its mesh editor. The import installs the built-in kind above the app's registration, so paint-kind lookup returns the built-in and the app's custom behavior disappears. Loading the helpers before registering the override preserves the app's behavior. The eager built-in registration should fill the default slot in either order.
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/mesh.ts, packages/paint-kinds/src/paintKinds.ts
- size: function
- cause: the eager registration pushes a same-rank default, and the fallback flag affects clash reporting rather than stack order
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
