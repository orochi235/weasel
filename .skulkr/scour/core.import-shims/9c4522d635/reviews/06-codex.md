## Engine-only history restore misses built-in op factories
- where: packages/core/src/import-shims/engine.ts:115 (loadScene)
- scenario: An editor saves a scene and its undo history after moving a node to another layer with `ops.setLayer`. A fresh host imports `loadScene` from `@weasel-js/core/engine` and restores that history on the loaded scene. The engine entry never evaluates the `setLayer` factory module, so the default registry cannot rebuild the edit and undo cannot return the node to its original layer. The saved edit should replay without the host having to import the authoring factory.
- evidence: read
- severity: medium
- fix: scripts/gen-engine-entry.mjs, packages/core/src/core/ops/registry.ts
- size: design
- cause: built-in replay factories register only when their individual authoring modules load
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
<!-- done: 1 findings, files read: 13 -->
