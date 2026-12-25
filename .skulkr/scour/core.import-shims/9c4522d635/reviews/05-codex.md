## Engine-only history restore cannot rebuild some built-in operations
- where: packages/core/src/import-shims/engine.ts:115 (loadScene)
- scenario: An editor saves undo history after applying a `setLayer` op from `@weasel-js/core/ops`. A fresh host imports its scene and history APIs from `@weasel-js/core/engine` and restores the save with strict history restoration. The built-in factory is missing and restoration throws `HistoryRestoreError`. The same gap affects `setDependsOn` and `setText`. The engine entry can restore these records once the corresponding op modules have been evaluated.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/registry.ts, scripts/gen-engine-entry.mjs, packages/core/package.json
- size: design
- cause: Built-in factories register when their implementation modules load. The engine entry omits those runtime imports.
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
